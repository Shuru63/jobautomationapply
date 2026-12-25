import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, removeAuthCookie } from "@/lib/auth";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { z } from "zod";

const deleteSchema = z.object({
  confirm: z.literal("DELETE_MY_ACCOUNT"),
});

export async function DELETE(request: NextRequest) {
  try {
    const authUser = await getCurrentUser();
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = deleteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Please send { "confirm": "DELETE_MY_ACCOUNT" } to delete your account.' },
        { status: 400 }
      );
    }

    // All candidate profile data, resumes, applications, outreach records,
    // and connected email credentials cascade-delete via foreign key constraints.
    await db.delete(users).where(eq(users.id, authUser.id));
    await removeAuthCookie();

    return NextResponse.json({
      success: true,
      message: "Your account and associated data have been permanently deleted.",
    });
  } catch (error) {
    console.error("[DELETE /api/account] Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
