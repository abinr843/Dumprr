import { NextRequest } from "next/server";
import { ok, badRequest, internalError, fail } from "@/lib/api/response";
import { createAdminClient } from "@/lib/supabase/admin";
import { authenticateAdminApi, getRequestContext } from "@/lib/permissions/api-guard";
import { announcementCreateSchema } from "@/lib/validation/schema";
import { logAction } from "@/lib/logging/log-action";
import { AUDIT_ACTIONS } from "@/types/audit";
import type { AnnouncementItem } from "@/types/announcement";
import type { AnnouncementPriority } from "@/types/database.types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/announcements — List active announcements.
 * Returns non-expired announcements ordered by is_pinned DESC, created_at DESC.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const priority = searchParams.get("priority");
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "50", 10)));
    const offset = Math.max(0, parseInt(searchParams.get("offset") || "0", 10));

    const adminClient = createAdminClient();

    let query = adminClient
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
      `, { count: "exact" })
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (priority && priority !== "all") {
      query = query.eq("priority", priority as AnnouncementPriority);
    }

    const { data, count, error } = await query;
    if (error) {
      if ((error as { code?: string })?.code === "PGRST205") {
        return fail(
          "INTERNAL_ERROR",
          "The 'announcements' table is not available in Supabase schema cache yet. Please ensure migration 00010 has run.",
          503
        );
      }
      return internalError(error, "Failed to fetch announcements");
    }

    const now = Date.now();
    const active = (data || []).filter((item) => {
      if (!item.expires_at) return true;
      return new Date(item.expires_at).getTime() > now;
    });

    const fileIds = Array.from(
      new Set(
        active
          .map((a) => a.attached_file_id)
          .filter((id): id is string => Boolean(id))
      )
    );

    let fileMap = new Map<string, any>();
    if (fileIds.length > 0) {
      try {
        const { data: files } = await adminClient
          .from("files")
          .select("id, name, display_name, size_bytes, mime_type")
          .in("id", fileIds);

        if (files) {
          files.forEach((f) => fileMap.set(f.id, f));
        }
      } catch {
        /* ignore */
      }
    }

    const announcements = active.map((a) => ({
      ...a,
      attached_file: a.attached_file_id ? fileMap.get(a.attached_file_id) || null : null,
    }));

    return ok({
      announcements: announcements as unknown as AnnouncementItem[],
      total: count || 0,
    });
  } catch (err) {
    return internalError(err, "Error retrieving announcements");
  }
}

/**
 * POST /api/announcements — Broadcast a new announcement.
 * Admin only.
 */
export async function POST(req: NextRequest) {
  const { auth, error: authError } = await authenticateAdminApi(req, "Create Announcement");
  if (authError) return authError;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequest("Invalid JSON body");
  }

  const parsed = announcementCreateSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest(parsed.error.issues[0]?.message || "Validation failed");
  }

  const { ipAddress, userAgent } = getRequestContext(req);
  const adminClient = createAdminClient();

  const { data, error } = await adminClient
    .from("announcements")
    .insert({
      author_id: auth.user.id,
      title: parsed.data.title,
      message: parsed.data.message,
      priority: parsed.data.priority,
      is_pinned: parsed.data.is_pinned ?? false,
      attached_file_id: parsed.data.attached_file_id ?? null,
      expires_at: parsed.data.expires_at ?? null,
    })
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
    if ((error as { code?: string })?.code === "PGRST205") {
      return fail(
        "INTERNAL_ERROR",
        "The 'announcements' table is not recognized in Supabase schema cache yet. Please verify that migration 00010_codes_and_announcements.sql was executed in Supabase SQL editor.",
        503
      );
    }
    return internalError(error, "Failed to create announcement");
  }

  await logAction({
    actor_user_id: auth.user.id,
    action: AUDIT_ACTIONS.ANNOUNCEMENT_CREATED,
    target_type: "announcement",
    target_id: data.id,
    target_name: data.title,
    result: "SUCCESS",
    ip_address: ipAddress,
    user_agent: userAgent,
    metadata: {
      priority: data.priority,
      is_pinned: data.is_pinned,
      attached_file_id: data.attached_file_id,
    },
  });

  return ok({ announcement: data }, { status: 201 });
}
