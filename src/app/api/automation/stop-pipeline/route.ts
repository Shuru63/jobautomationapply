import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/db";
import { automationRuns } from "@/db/schema";
import { eq, and } from "drizzle-orm";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.profileId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const runId = typeof body?.runId === "string" ? body.runId.trim() : "";
    if (!runId) {
      return NextResponse.json({ error: "runId is required" }, { status: 400 });
    }

    const existing = await db.query.automationRuns.findFirst({
      where:
        user.role === "admin"
          ? eq(automationRuns.id, runId)
          : and(eq(automationRuns.id, runId), eq(automationRuns.candidateId, user.profileId)),
    });

    if (!existing) {
      return NextResponse.json({ error: "Automation run not found" }, { status: 404 });
    }

    if (existing.status === "completed" || existing.status === "failed" || existing.status === "cancelled") {
      return NextResponse.json(
        { error: `Cannot cancel run with status "${existing.status}"` },
        { status: 409 }
      );
    }

    await db
      .update(automationRuns)
      .set({ status: "cancelled", completedAt: new Date() })
      .where(eq(automationRuns.id, runId));

    return NextResponse.json({ success: true, message: "Pipeline cancelled" });
  } catch (error) {
    console.error("[POST /api/automation/stop-pipeline] Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
