import { NextRequest, NextResponse } from "next/server";
import path from "node:path";
import fs from "node:fs/promises";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/db";
import { documents, outreachDrafts, suppressionContacts, userEmailAccounts } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { sendOutreachEmail, type SmtpConfig } from "@/lib/outreach/email-sender";
import { decryptSecret } from "@/lib/crypto";
import { checkRateLimit } from "@/lib/rate-limit";
import { logAuditEvent } from "@/lib/audit";
import { z } from "zod";

const sendSchema = z.object({
  draftId: z.string().min(1).max(36),
  approved: z.literal(true),
});

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.profileId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rl = checkRateLimit(`outreach-send:${user.id}`, 20, 60 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Hourly outreach send limit reached. Please try again later." },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = sendSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Explicit user approval (approved: true) and draftId are required." },
        { status: 400 }
      );
    }

    const draft = await db.query.outreachDrafts.findFirst({
      where: and(
        eq(outreachDrafts.id, parsed.data.draftId),
        eq(outreachDrafts.candidateId, user.profileId)
      ),
    });

    if (!draft) {
      return NextResponse.json({ error: "Outreach draft not found" }, { status: 404 });
    }

    if (draft.status === "accepted" || draft.status === "delivered" || draft.status === "sending") {
      return NextResponse.json(
        { error: `Draft already in status "${draft.status}"` },
        { status: 409 }
      );
    }

    // Check suppression list before sending
    const suppressed = await db.query.suppressionContacts.findFirst({
      where: and(
        eq(suppressionContacts.candidateId, user.profileId),
        eq(suppressionContacts.email, draft.recipientEmail.toLowerCase())
      ),
    });

    if (suppressed) {
      return NextResponse.json(
        { error: "Recipient is on your suppression / do-not-contact list" },
        { status: 409 }
      );
    }

    // Load the logged-in user's own email account (multi-tenant)
    let smtpConfig: SmtpConfig | undefined;
    const emailAccount = await db.query.userEmailAccounts.findFirst({
      where: eq(userEmailAccounts.candidateId, user.profileId),
    });

    if (
      emailAccount &&
      emailAccount.provider === "smtp" &&
      emailAccount.smtpHost &&
      emailAccount.smtpUser &&
      emailAccount.encryptedPassword
    ) {
      smtpConfig = {
        host: emailAccount.smtpHost,
        port: emailAccount.smtpPort ?? 587,
        user: emailAccount.smtpUser,
        password: decryptSecret(emailAccount.encryptedPassword),
        fromEmail: emailAccount.fromEmail,
        fromName: emailAccount.fromName,
      };
    }

    // Attach the user's selected resume PDF if linked to the draft
    const attachments: Array<{ filename: string; content: Buffer; contentType: string }> = [];
    if (draft.resumeDocumentId) {
      const doc = await db.query.documents.findFirst({
        where: and(
          eq(documents.id, draft.resumeDocumentId),
          eq(documents.candidateId, user.profileId)
        ),
      });

      if (doc && doc.fileUrl) {
        let pdfBuffer: Buffer | null = null;
        if (doc.fileUrl.startsWith("https://") || doc.fileUrl.startsWith("http://")) {
          const res = await fetch(doc.fileUrl);
          if (res.ok) {
            pdfBuffer = Buffer.from(await res.arrayBuffer());
          }
        } else {
          const uploadsRoot = path.resolve(process.cwd(), "public", "uploads");
          const resolved = path.resolve(process.cwd(), "public", doc.fileUrl.replace(/^\/+/, ""));
          if (resolved.startsWith(uploadsRoot + path.sep)) {
            pdfBuffer = await fs.readFile(resolved).catch(() => null);
          }
        }

        if (pdfBuffer && pdfBuffer.length > 0) {
          attachments.push({
            filename: doc.name.endsWith(".pdf") ? doc.name : `${doc.name}.pdf`,
            content: pdfBuffer,
            contentType: "application/pdf",
          });
        }
      }
    }

    await db
      .update(outreachDrafts)
      .set({ status: "sending", approvedAt: new Date(), updatedAt: new Date() })
      .where(eq(outreachDrafts.id, draft.id));

    const result = await sendOutreachEmail({
      to: draft.recipientEmail,
      subject: draft.subject,
      text: draft.bodyText,
      html: draft.bodyHtml,
      smtpConfig,
      attachments: attachments.length > 0 ? attachments : undefined,
    });

    await db
      .update(outreachDrafts)
      .set({
        status: result.status,
        providerMessageId: result.providerMessageId,
        errorMessage: result.error || null,
        sentAt: result.status === "accepted" ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(eq(outreachDrafts.id, draft.id));

    if (result.status === "failed") {
      await logAuditEvent({
        userId: user.id,
        action: "outreach_email_failed",
        resourceType: "outreach_draft",
        resourceId: draft.id,
        metadata: { recipientEmail: draft.recipientEmail },
      });
      return NextResponse.json(
        { error: result.error || "Email send failed", status: "failed" },
        { status: 502 }
      );
    }

    await logAuditEvent({
      userId: user.id,
      action: "outreach_email_sent",
      resourceType: "outreach_draft",
      resourceId: draft.id,
      metadata: {
        recipientEmail: draft.recipientEmail,
        providerMessageId: result.providerMessageId,
        hasAttachment: attachments.length > 0,
      },
    });

    return NextResponse.json({
      success: true,
      status: "accepted",
      providerMessageId: result.providerMessageId,
    });
  } catch (error) {
    console.error("[POST /api/outreach/send-email] Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
