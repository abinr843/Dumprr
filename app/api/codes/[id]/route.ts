import { NextRequest } from "next/server";
import { ok, notFound, badRequest, internalError } from "@/lib/api/response";
import { createAdminClient } from "@/lib/supabase/admin";
import { authenticateAdminApi, getRequestContext } from "@/lib/permissions/api-guard";
import { codeUpdateSchema } from "@/lib/validation/schema";
import { logAction } from "@/lib/logging/log-action";
import { AUDIT_ACTIONS } from "@/types/audit";
import type { CodeItem } from "@/types/code";
import type { Database } from "@/types/database.types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/codes/:id — Fetch single code snippet.
 */
export async function GET(_req: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  const adminClient = createAdminClient();

  const { data, error } = await adminClient
    .from("codes")
    .select(`
      id,
      author_id,
      title,
      filename,
      language,
      code,
      description,
      subject,
      is_pinned,
      created_at,
      updated_at,
      author:profiles(username, full_name)
    `)
    .eq("id", id)
    .single();

  if (error || !data) {
    return notFound("Code snippet not found");
  }

  return ok({ code: data as unknown as CodeItem });
}

/**
 * PATCH /api/codes/:id — Update code snippet.
 * Admin only.
 */
export async function PATCH(req: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  const { auth, error: authError } = await authenticateAdminApi(req, "Update Code");
  if (authError) return authError;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequest("Invalid JSON body");
  }

  const parsed = codeUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest(parsed.error.issues[0]?.message || "Validation failed");
  }

  const { ipAddress, userAgent } = getRequestContext(req);
  const adminClient = createAdminClient();

  type CodeUpdate = Database["public"]["Tables"]["codes"]["Update"];
  const updatePayload: CodeUpdate = {
    updated_at: new Date().toISOString(),
  };

  if (parsed.data.title !== undefined) updatePayload.title = parsed.data.title;
  if (parsed.data.filename !== undefined) updatePayload.filename = parsed.data.filename;
  if (parsed.data.language !== undefined) updatePayload.language = parsed.data.language.toLowerCase();
  if (parsed.data.subject !== undefined) updatePayload.subject = parsed.data.subject;
  if (parsed.data.code !== undefined) updatePayload.code = parsed.data.code;
  if (parsed.data.description !== undefined) updatePayload.description = parsed.data.description;
  if (parsed.data.is_pinned !== undefined) updatePayload.is_pinned = parsed.data.is_pinned;

  const { data, error } = await adminClient
    .from("codes")
    .update(updatePayload)
    .eq("id", id)
    .select(`
      id,
      author_id,
      title,
      filename,
      language,
      code,
      description,
      subject,
      is_pinned,
      created_at,
      updated_at
    `)
    .single();

  if (error || !data) {
    return internalError(error, "Failed to update code snippet");
  }

  await logAction({
    actor_user_id: auth.user.id,
    action: AUDIT_ACTIONS.CODE_UPDATED,
    target_type: "code",
    target_id: data.id,
    target_name: data.title,
    result: "SUCCESS",
    ip_address: ipAddress,
    user_agent: userAgent,
    metadata: {
      updated_fields: Object.keys(updatePayload),
    },
  });

  return ok({ code: data });
}

/**
 * DELETE /api/codes/:id — Delete code snippet.
 * Admin only.
 */
export async function DELETE(req: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  const { auth, error: authError } = await authenticateAdminApi(req, "Delete Code");
  if (authError) return authError;

  const { ipAddress, userAgent } = getRequestContext(req);
  const adminClient = createAdminClient();

  const { data: existing } = await adminClient
    .from("codes")
    .select("id, title")
    .eq("id", id)
    .single();

  if (!existing) {
    return notFound("Code snippet not found");
  }

  const { error } = await adminClient
    .from("codes")
    .delete()
    .eq("id", id);

  if (error) {
    return internalError(error, "Failed to delete code snippet");
  }

  await logAction({
    actor_user_id: auth.user.id,
    action: AUDIT_ACTIONS.CODE_DELETED,
    target_type: "code",
    target_id: id,
    target_name: existing.title,
    result: "SUCCESS",
    ip_address: ipAddress,
    user_agent: userAgent,
  });

  return ok({ success: true, deletedId: id });
}
