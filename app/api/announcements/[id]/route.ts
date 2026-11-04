import { NextRequest } from "next/server";
import { ok, notFound, badRequest, internalError } from "@/lib/api/response";
import { createAdminClient } from "@/lib/supabase/admin";
import { authenticateAdminApi, getRequestContext } from "@/lib/permissions/api-guard";
import { announcementUpdateSchema } from "@/lib/validation/schema";
import { logAction } from "@/lib/logging/log-action";
import { AUDIT_ACTIONS } from "@/types/audit";
import type { AnnouncementItem } from "@/types/announcement";
import type { Database } from "@/types/database.types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/announcements/:id — Fetch single announcement.
 */
export async function GET(_req: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  const adminClient = createAdminClient();

  const { data, error } = await adminClient
    .from("announcements")
    .select(`
      id,
      author_id,
      title,
      message,
      priority,
      is_pinned,
      attached_file_id,
      expires_at,
      created_at,
      updated_at,
      author:profiles(username, full_name)
    `)
    .eq("id", id)
    .single();

  if (error || !data) {
    return notFound("Announcement not found");
  }

  let attachedFile = null;
  if (data.attached_file_id) {
    try {
      const { data: file } = await adminClient
        .from("files")
        .select("id, name, display_name, size_bytes, mime_type")
        .eq("id", data.attached_file_id)
        .single();
      attachedFile = file || null;
    } catch {
      /* ignore */
    }
  }

  const result = {
    ...data,
    attached_file: attachedFile,
  };

  return ok({ announcement: result as unknown as AnnouncementItem });
}

/**
 * PATCH /api/announcements/:id — Update announcement.
 * Admin only.
 */
export async function PATCH(req: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  const { auth, error: authError } = await authenticateAdminApi(req, "Update Announcement");
  if (authError) return authError;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequest("Invalid JSON body");
  }

  const parsed = announcementUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest(parsed.error.issues[0]?.message || "Validation failed");
  }

  const { ipAddress, userAgent } = getRequestContext(req);
  const adminClient = createAdminClient();

  type AnnouncementUpdate = Database["public"]["Tables"]["announcements"]["Update"];
  const updatePayload: AnnouncementUpdate = {
    updated_at: new Date().toISOString(),
  };

  if (parsed.data.title !== undefined) updatePayload.title = parsed.data.title;
  if (parsed.data.message !== undefined) updatePayload.message = parsed.data.message;
  if (parsed.data.priority !== undefined) updatePayload.priority = parsed.data.priority;
  if (parsed.data.is_pinned !== undefined) updatePayload.is_pinned = parsed.data.is_pinned;
  if (parsed.data.attached_file_id !== undefined) updatePayload.attached_file_id = parsed.data.attached_file_id;
  if (parsed.data.expires_at !== undefined) updatePayload.expires_at = parsed.data.expires_at;

  const { data, error } = await adminClient
    .from("announcements")
    .update(updatePayload)
    .eq("id", id)
    .select(`
      id,
      author_id,
      title,
      message,
      priority,
      is_pinned,
      attached_file_id,
      expires_at,
      created_at,
      updated_at
    `)
    .single();

  if (error || !data) {
    return internalError(error, "Failed to update announcement");
  }

  await logAction({
    actor_user_id: auth.user.id,
    action: AUDIT_ACTIONS.ANNOUNCEMENT_UPDATED,
    target_type: "announcement",
    target_id: data.id,
    target_name: data.title,
    result: "SUCCESS",
    ip_address: ipAddress,
    user_agent: userAgent,
    metadata: {
      updated_fields: Object.keys(updatePayload),
    },
  });

  return ok({ announcement: data });
}

/**
 * DELETE /api/announcements/:id — Delete announcement.
 * Admin only.
 */
export async function DELETE(req: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  const { auth, error: authError } = await authenticateAdminApi(req, "Delete Announcement");
  if (authError) return authError;

  const { ipAddress, userAgent } = getRequestContext(req);
  const adminClient = createAdminClient();

  const { data: existing } = await adminClient
    .from("announcements")
    .select("id, title")
    .eq("id", id)
    .single();

  if (!existing) {
    return notFound("Announcement not found");
  }

  const { error } = await adminClient
    .from("announcements")
    .delete()
    .eq("id", id);

  if (error) {
    return internalError(error, "Failed to delete announcement");
  }

  await logAction({
    actor_user_id: auth.user.id,
    action: AUDIT_ACTIONS.ANNOUNCEMENT_DELETED,
    target_type: "announcement",
    target_id: id,
    target_name: existing.title,
    result: "SUCCESS",
    ip_address: ipAddress,
    user_agent: userAgent,
  });

  return ok({ success: true, deletedId: id });
}
