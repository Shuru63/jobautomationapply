import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { logAuditEvent } from "@/lib/audit";
import { z } from "zod";

const updateUserSchema = z.object({
  action: z.enum(["suspend", "activate", "promote", "demote"]),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    if (!id || id.length > 36) {
      return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
    }

    if (id === currentUser.id) {
      return NextResponse.json({ error: "Cannot modify your own account" }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    const existing = await db.query.users.findFirst({ where: eq(users.id, id) });
    if (!existing) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const updateData: { isActive?: boolean; role?: "admin" | "candidate"; updatedAt: Date } = {
      updatedAt: new Date(),
    };

    switch (parsed.data.action) {
      case "suspend":
        updateData.isActive = false;
        break;
      case "activate":
        updateData.isActive = true;
        break;
      case "promote":
        updateData.role = "admin";
        break;
      case "demote":
        updateData.role = "candidate";
        break;
    }

    await db.update(users).set(updateData).where(eq(users.id, id));
    await logAuditEvent({
      userId: currentUser.id,
      action: `admin_user_${parsed.data.action}`,
      resourceType: "user",
      resourceId: id,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[PATCH /api/admin/users/[id]] Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
