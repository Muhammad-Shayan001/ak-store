/**
 * Server-side helper to log admin actions.
 * Always call from server-side API routes/actions.
 */
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export async function logAdminAction(params: {
  adminId: string | null;
  adminEmail: string;
  action: string;
  entityType: string;
  entityId?: string;
  details?: Record<string, unknown>;
}) {
  try {
    const adminDb = createAdminSupabaseClient();
    await adminDb.from("admin_activity_logs").insert({
      admin_id: params.adminId,
      admin_email: params.adminEmail,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId ?? "",
      details: params.details ?? {},
    });
  } catch (err) {
    // Activity logging must never break main operations
    console.error("[AdminLog] Failed to write activity log:", err);
  }
}
