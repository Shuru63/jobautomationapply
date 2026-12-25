import { db } from "@/db";
import { auditLogs } from "@/db/schema";

export type AuditEntry = {
  userId?: string | null;
  action: string;
  resourceType?: string;
  resourceId?: string;
  metadata?: Record<string, unknown>;
};

export async function logAuditEvent(entry: AuditEntry): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      userId: entry.userId ?? null,
      action: entry.action,
      resourceType: entry.resourceType,
      resourceId: entry.resourceId,
      metadata: entry.metadata,
    });
  } catch (err) {
    console.error("[AuditLog] Failed to write audit event:", err);
  }
}
