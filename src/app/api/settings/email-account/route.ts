import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/db";
import { userEmailAccounts } from "@/db/schema";
import { eq } from "drizzle-orm";
import { encryptSecret } from "@/lib/crypto";
import { z } from "zod";

const saveEmailAccountSchema = z.object({
  fromEmail: z.string().email(),
  fromName: z.string().max(255).optional(),
  smtpHost: z.string().min(1).max(255),
  smtpPort: z.number().int().min(1).max(65535).default(587),
  smtpUser: z.string().min(1).max(255),
  smtpPassword: z.string().min(1).max(500),
});

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user || !user.profileId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const account = await db.query.userEmailAccounts.findFirst({
      where: eq(userEmailAccounts.candidateId, user.profileId),
    });

    if (!account) {
      return NextResponse.json({ connected: false, account: null });
    }

    return NextResponse.json({
      connected: true,
      account: {
        id: account.id,
        provider: account.provider,
        fromEmail: account.fromEmail,
        fromName: account.fromName,
        smtpHost: account.smtpHost,
        smtpPort: account.smtpPort,
        smtpUser: account.smtpUser,
        isVerified: account.isVerified,
        updatedAt: account.updatedAt,
      },
    });
  } catch (error) {
    console.error("[GET /api/settings/email-account] Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.profileId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = saveEmailAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid SMTP configuration" },
        { status: 400 }
      );
    }

    const encryptedPassword = encryptSecret(parsed.data.smtpPassword);
    const existing = await db.query.userEmailAccounts.findFirst({
      where: eq(userEmailAccounts.candidateId, user.profileId),
    });

    if (existing) {
      await db
        .update(userEmailAccounts)
        .set({
          provider: "smtp",
          fromEmail: parsed.data.fromEmail.toLowerCase().trim(),
          fromName: parsed.data.fromName?.trim() || user.fullName,
          smtpHost: parsed.data.smtpHost.trim(),
          smtpPort: parsed.data.smtpPort,
          smtpUser: parsed.data.smtpUser.trim(),
          encryptedPassword,
          updatedAt: new Date(),
        })
        .where(eq(userEmailAccounts.id, existing.id));
    } else {
      await db.insert(userEmailAccounts).values({
        candidateId: user.profileId,
        provider: "smtp",
        fromEmail: parsed.data.fromEmail.toLowerCase().trim(),
        fromName: parsed.data.fromName?.trim() || user.fullName,
        smtpHost: parsed.data.smtpHost.trim(),
        smtpPort: parsed.data.smtpPort,
        smtpUser: parsed.data.smtpUser.trim(),
        encryptedPassword,
      });
    }

    return NextResponse.json({
      success: true,
      message: "Email account saved securely",
    });
  } catch (error) {
    console.error("[POST /api/settings/email-account] Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const user = await getCurrentUser();
    if (!user || !user.profileId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await db
      .delete(userEmailAccounts)
      .where(eq(userEmailAccounts.candidateId, user.profileId));

    return NextResponse.json({ success: true, message: "Email account disconnected" });
  } catch (error) {
    console.error("[DELETE /api/settings/email-account] Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
