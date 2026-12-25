import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { verifyEmailAddress } from "@/lib/outreach/email-verifier";
import { z } from "zod";

const verifySchema = z.object({
  email: z.string().min(3).max(255),
  sourceUrl: z.string().url().optional(),
  publiclyListed: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }

    const result = await verifyEmailAddress(parsed.data.email, {
      publiclyListed: Boolean(parsed.data.publiclyListed && parsed.data.sourceUrl),
    });

    return NextResponse.json({
      ...result,
      sourceUrl: parsed.data.sourceUrl || null,
    });
  } catch (error) {
    console.error("[POST /api/outreach/verify-email] Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
