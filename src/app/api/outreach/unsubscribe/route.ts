import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { suppressionContacts } from "@/db/schema";
import { and, eq } from "drizzle-orm";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const candidateId = (searchParams.get("cid") || "").trim();
    const email = (searchParams.get("email") || "").trim().toLowerCase();

    if (!candidateId || !email || !email.includes("@")) {
      return NextResponse.json({ error: "Invalid unsubscribe link" }, { status: 400 });
    }

    const existing = await db.query.suppressionContacts.findFirst({
      where: and(
        eq(suppressionContacts.candidateId, candidateId),
        eq(suppressionContacts.email, email)
      ),
    });

    if (!existing) {
      await db.insert(suppressionContacts).values({
        candidateId,
        email,
        reason: "recipient_unsubscribed",
      });
    }

    return new NextResponse(
      `<!DOCTYPE html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Unsubscribed</title></head>
  <body style="font-family: Arial, sans-serif; padding: 48px; text-align: center; color: #0f172a;">
    <h1>You have been unsubscribed</h1>
    <p>${email.replace(/</g, "&lt;").replace(/>/g, "&gt;")} has been added to the do-not-contact list.</p>
  </body>
</html>`,
      { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
    );
  } catch (error) {
    console.error("[GET /api/outreach/unsubscribe] Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
