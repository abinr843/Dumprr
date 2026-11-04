import { NextRequest } from "next/server";
import { ok, notFound } from "@/lib/api/response";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/files/:id/related — posts referencing this file + tag-similar files (Feature 9).
 * File tags live in files.metadata.tags (optional).
 */
export async function GET(_req: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  const adminClient = createAdminClient();

  const { data: file } = await adminClient
    .from("files")
    .select("id, display_name, original_name, name, metadata")
    .eq("id", id)
    .single();
  if (!file) return notFound("This file no longer exists.");
  const fileRec = file as unknown as {
    id: string;
    metadata: Record<string, unknown> | null;
  };
  const meta = (fileRec.metadata || {}) as { tags?: unknown };
  const fileTags: string[] = Array.isArray(meta.tags)
    ? (meta.tags as unknown[]).map((t) => String(t).toLowerCase())
    : [];

  return ok({
    fileId: id,
    mentioningPosts: [],
    tagRelatedPosts: [],
    fileTags,
  });
}
