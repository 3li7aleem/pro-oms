import { createAdminClient, isSupabaseConfigured } from "@/lib/supabase/server";

export interface AuditEntry {
  userId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  ip?: string | null;
}

export async function logAudit(entry: AuditEntry): Promise<void> {
  if (!isSupabaseConfigured()) return;
  try {
    const supabase = createAdminClient();
    await supabase.from("audit_log").insert({
      user_id: entry.userId ?? null,
      action: entry.action,
      entity: entry.entity,
      entity_id: entry.entityId ?? null,
      before: entry.before ?? null,
      after: entry.after ?? null,
      ip: entry.ip ?? null,
      created_by: entry.userId ?? null,
    });
  } catch (err) {
    console.error("Failed to write audit_log:", err);
  }
}

export interface NotificationInput {
  userId?: string | null;
  roleName?: string | null;
  titleKey: string;
  titleParams?: Record<string, string | number>;
  bodyKey: string;
  bodyParams?: Record<string, string | number>;
  link?: string | null;
  createdBy?: string | null;
}

export async function createNotification(input: NotificationInput): Promise<void> {
  if (!isSupabaseConfigured()) return;
  try {
    const supabase = createAdminClient();
    await supabase.from("notifications").insert({
      user_id: input.userId ?? null,
      role_name: input.roleName ?? null,
      title_key: input.titleKey,
      title_params: input.titleParams ?? {},
      body_key: input.bodyKey,
      body_params: input.bodyParams ?? {},
      link: input.link ?? null,
      created_by: input.createdBy ?? null,
    });
  } catch (err) {
    console.error("Failed to write notification:", err);
  }
}
