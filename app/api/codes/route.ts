import { NextRequest } from "next/server";
import { ok, badRequest, internalError, fail } from "@/lib/api/response";
import { createAdminClient } from "@/lib/supabase/admin";
import { authenticateAdminApi, getRequestContext } from "@/lib/permissions/api-guard";
import { codeCreateSchema } from "@/lib/validation/schema";
import { logAction } from "@/lib/logging/log-action";
import { AUDIT_ACTIONS } from "@/types/audit";
import type { CodeItem } from "@/types/code";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/codes — List code snippets with optional filters.
 * Public read access.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const subject = searchParams.get("subject");
    const language = searchParams.get("language");
    const q = searchParams.get("q");
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "50", 10)));
    const offset = Math.max(0, parseInt(searchParams.get("offset") || "0", 10));

    const adminClient = createAdminClient();
    let query = adminClient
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
      `, { count: "exact" })
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (subject && subject !== "all") {
      query = query.ilike("subject", subject);
    }
    if (language && language !== "all") {
      query = query.eq("language", language.toLowerCase());
    }
    if (q) {
      query = query.or(`title.ilike.%${q}%,filename.ilike.%${q}%,description.ilike.%${q}%,code.ilike.%${q}%`);
    }

    const { data, count, error } = await query;
    if (error) {
      if ((error as { code?: string })?.code === "PGRST205") {
        return fail(
          "INTERNAL_ERROR",
          "The 'codes' table is not available in Supabase schema cache yet. Please ensure migration 00010 has run.",
          503
        );
      }
      return internalError(error, "Failed to fetch codes");
    }

    return ok({
      codes: (data || []) as unknown as CodeItem[],
      total: count || 0,
    });
  } catch (err) {
    return internalError(err, "Error retrieving codes");
  }
}

/**
 * POST /api/codes — Publish a new code snippet.
 * Admin only.
 */
export async function POST(req: NextRequest) {
  const { auth, error: authError } = await authenticateAdminApi(req, "Create Code");
  if (authError) return authError;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequest("Invalid JSON body");
  }

  const parsed = codeCreateSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest(parsed.error.issues[0]?.message || "Validation failed");
  }

  const { ipAddress, userAgent } = getRequestContext(req);
  const adminClient = createAdminClient();

  const { data, error } = await adminClient
    .from("codes")
    .insert({
      author_id: auth.user.id,
      title: parsed.data.title,
      filename: parsed.data.filename,
      language: parsed.data.language.toLowerCase(),
      subject: parsed.data.subject || "General",
      code: parsed.data.code,
      description: parsed.data.description ?? null,
      is_pinned: parsed.data.is_pinned ?? false,
    })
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
    if ((error as { code?: string })?.code === "PGRST205") {
      return fail(
        "INTERNAL_ERROR",
        "The 'codes' table is not recognized in Supabase schema cache yet. Please verify that migration 00010_codes_and_announcements.sql was executed in Supabase SQL editor.",
        503
      );
    }
    return internalError(error, "Failed to create code snippet");
  }

  await logAction({
    actor_user_id: auth.user.id,
    action: AUDIT_ACTIONS.CODE_CREATED,
    target_type: "code",
    target_id: data.id,
    target_name: data.title,
    result: "SUCCESS",
    ip_address: ipAddress,
    user_agent: userAgent,
    metadata: {
      filename: data.filename,
      language: data.language,
      subject: data.subject,
    },
  });

  return ok({ code: data }, { status: 201 });
}
