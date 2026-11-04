import { NextRequest } from "next/server";
import { ok, fail, validationFailed } from "@/lib/api/response";
import { humanizeTechnicalError, humanizeZodDetails } from "@/lib/api/human-errors";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSession } from "@/lib/auth/session";
import { isAdmin } from "@/lib/auth/roles";
import { searchQuerySchema } from "@/lib/validation/schema";
import { logAction } from "@/lib/logging/log-action";
import { AUDIT_ACTIONS } from "@/types/audit";
import {
  checkRateLimit,
  getRateLimitIdentifier,
  rateLimitResponse,
} from "@/lib/security/rate-limit";
import { parseSearchOperators, buildSnippet } from "@/lib/search/operators";
import type { UserRole } from "@/types/database.types";
import type { SearchResultItem, SearchResults } from "@/types/search";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/search?q=...&type=all|files|codes|announcements|folders&limit=20
 * Unified search across files, codes, announcements, and folders.
 * Advanced operators: tag:/#, type:, ext:, min-size:, author:
 */
export async function GET(req: NextRequest) {
  const ipAddress =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "127.0.0.1";
  const userAgent = req.headers.get("user-agent") || "unknown";

  // Rate limiting
  const rlIdentifier = getRateLimitIdentifier(req);
  const rlResult = checkRateLimit("search", rlIdentifier);
  if (!rlResult.allowed) {
    return rateLimitResponse("search", rlResult, req);
  }

  const url = new URL(req.url);
  const rawParams = {
    q: url.searchParams.get("q") || "",
    type: url.searchParams.get("type") || url.searchParams.get("category") || "all",
    limit: url.searchParams.get("limit") || "20",
  };

  const parsed = searchQuerySchema.safeParse(rawParams);
  if (!parsed.success) {
    return validationFailed(
      humanizeZodDetails(parsed.error.flatten()),
      parsed.error.flatten()
    );
  }

  const { q: rawQ, type, limit } = parsed.data;
  const ops = parseSearchOperators(rawQ);
  const q = ops.text || "";
  const session = await getSession();

  const adminClient = createAdminClient();
  const searchPattern = q ? `%${q}%` : `%`;

  // Operator-driven category narrowing
  const wantFiles =
    (type === "all" || type === "files") &&
    (ops.typeFilter === "all" || ops.typeFilter === "file");
  const wantCodes =
    (type === "all" || type === "codes") &&
    (ops.typeFilter === "all" || ops.typeFilter === "code");
  const wantAnnouncements =
    (type === "all" || type === "announcements") && ops.typeFilter === "all";
  const wantFolders =
    (type === "all" || type === "folders") && ops.typeFilter === "all";

  const results: SearchResults = {
    files: [],
    codes: [],
    announcements: [],
    folders: [],
  };

  try {
    // 1. Search files
    if (wantFiles) {
      let fileQuery = adminClient
        .from("files")
        .select(
          "id, name, display_name, original_name, extension, size_bytes, mime_type, created_at, updated_at"
        )
        .eq("status", "active")
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (q) {
        fileQuery = fileQuery.or(
          `display_name.ilike.${searchPattern},original_name.ilike.${searchPattern},name.ilike.${searchPattern},extension.ilike.${searchPattern}`
        );
      }
      if (ops.ext) {
        fileQuery = fileQuery.eq("extension", ops.ext);
      }
      if (ops.minSizeBytes != null) {
        fileQuery = fileQuery.gte("size_bytes", ops.minSizeBytes);
      }

      const { data: files } = await fileQuery;
      results.files = (files || []).map(
        (f): SearchResultItem => ({
          id: f.id,
          type: "file",
          title: f.display_name || f.original_name || f.name,
          description: f.original_name,
          extension: f.extension,
          sizeBytes: f.size_bytes,
          mimeType: f.mime_type,
          createdAt: f.created_at,
          updatedAt: f.updated_at,
          snippet: buildSnippet(f.display_name || f.original_name, q),
        })
      );
    }

    // 2. Search codes
    if (wantCodes) {
      let codeQuery = adminClient
        .from("codes")
        .select("id, title, filename, language, subject, description, is_pinned, created_at, updated_at")
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(limit);

      if (q) {
        codeQuery = codeQuery.or(
          `title.ilike.${searchPattern},filename.ilike.${searchPattern},subject.ilike.${searchPattern},language.ilike.${searchPattern},description.ilike.${searchPattern}`
        );
      }
      if (ops.ext) {
        codeQuery = codeQuery.ilike("filename", `%.${ops.ext}`);
      }

      const { data: codes } = await codeQuery;
      results.codes = (codes || []).map(
        (c): SearchResultItem => ({
          id: c.id,
          type: "code",
          title: c.title,
          filename: c.filename,
          language: c.language,
          subject: c.subject,
          description: c.description || undefined,
          snippet: c.description || c.filename,
          createdAt: c.created_at,
          updatedAt: c.updated_at,
        })
      );
    }

    // 3. Search announcements
    if (wantAnnouncements) {
      const nowIso = new Date().toISOString();
      let annQuery = adminClient
        .from("announcements")
        .select("id, title, message, priority, is_pinned, attached_file_id, created_at, updated_at")
        .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(limit);

      if (q) {
        annQuery = annQuery.or(`title.ilike.${searchPattern},message.ilike.${searchPattern}`);
      }

      const { data: announcements } = await annQuery;
      results.announcements = (announcements || []).map(
        (a): SearchResultItem => ({
          id: a.id,
          type: "announcement",
          title: a.title,
          message: a.message,
          priority: a.priority,
          attachedFileId: a.attached_file_id,
          description: a.message,
          snippet: buildSnippet(a.message, q),
          createdAt: a.created_at,
          updatedAt: a.updated_at,
        })
      );
    }

    // 4. Search folders
    if (wantFolders) {
      let folderQuery = adminClient
        .from("folders")
        .select("id, name, color, parent_id, created_at, updated_at")
        .eq("status", "active")
        .is("deleted_at", null)
        .order("name", { ascending: true })
        .limit(limit);

      if (q) {
        folderQuery = folderQuery.ilike("name", searchPattern);
      }

      const { data: folders } = await folderQuery;
      results.folders = (folders || []).map(
        (f): SearchResultItem => ({
          id: f.id,
          type: "folder",
          title: f.name,
          color: f.color,
          parentId: f.parent_id,
          createdAt: f.created_at,
          updatedAt: f.updated_at,
        })
      );
    }

    const totalCount =
      results.files.length +
      results.codes.length +
      results.announcements.length +
      results.folders.length;

    return ok({
      query: rawQ,
      category: type,
      parsed: {
        text: ops.text,
        tags: ops.tags,
        typeFilter: ops.typeFilter,
        ext: ops.ext,
        minSizeBytes: ops.minSizeBytes,
        author: ops.author,
      },
      results,
      totalCount,
    });
  } catch (err) {
    await logAction({
      actor_user_id: session?.user?.id ?? null,
      action: AUDIT_ACTIONS.API_ERROR,
      target_type: "search",
      target_name: rawQ,
      result: "FAILED",
      ip_address: ipAddress,
      user_agent: userAgent,
      metadata: {
        error: err instanceof Error ? err.message : "Unknown error",
        query: rawQ,
      },
    });
    return fail(
      "INTERNAL_ERROR",
      humanizeTechnicalError(err, "Search isn't working right now. Please try again in a moment."),
      500
    );
  }
}
