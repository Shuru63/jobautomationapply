import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/db";
import { outreachContacts } from "@/db/schema";
import { desc, eq } from "drizzle-orm";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user || !user.profileId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const contacts = await db.query.outreachContacts.findMany({
      where: eq(outreachContacts.candidateId, user.profileId),
      orderBy: [desc(outreachContacts.discoveredAt)],
      limit: 200,
    });

    return NextResponse.json({ contacts });
  } catch (error) {
    console.error("[GET /api/outreach/contacts] Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
