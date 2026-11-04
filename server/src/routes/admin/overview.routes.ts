/**
 * Admin overview route.
 * GET /api/admin/overview
 */

import { Router, Request, Response } from "express";
import { createAdminClient } from "../../config/supabase.js";
import { authenticateUser, requireAdmin } from "../../middleware/auth.js";
import { asyncHandler } from "../../middleware/error-handler.js";

const router = Router();

router.get(
  "/",
  authenticateUser,
  requireAdmin("GET /api/admin/overview"),
  asyncHandler(async (_req: Request, res: Response) => {
    const admin = createAdminClient();
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const yesterdayISO = yesterday.toISOString();

    const [
      usersResult,
      filesResult,
      recentFilesResult,
      auditResult,
      storageResult,
      codesResult,
      announcementsResult,
    ] = await Promise.all([
      // Total user count
      admin.auth.admin.listUsers({ perPage: 1000 }),
      // Total active files
      admin
        .from("files")
        .select("id", { count: "exact", head: true })
        .eq("status", "active"),
      // Files uploaded in last 24h
      admin
        .from("files")
        .select("id", { count: "exact", head: true })
        .gte("created_at", yesterdayISO),
      // Recent audit events (last 10)
      admin
        .from("audit_logs")
        .select("id, action, target_type, target_name, result, created_at, actor_user_id")
        .order("created_at", { ascending: false })
        .limit(10),
      // Total storage used
      admin.rpc("get_total_storage_used"),
      // Total codes
      admin.from("codes").select("id", { count: "exact", head: true }),
      // Total announcements
      admin.from("announcements").select("id", { count: "exact", head: true }),
    ]);

    const totalUsers = usersResult.data?.users?.length ?? 0;
    const totalFiles = filesResult.count ?? 0;
    const recentUploads = recentFilesResult.count ?? 0;
    const recentEvents = auditResult.data || [];
    const storageUsedBytes =
      typeof storageResult.data === "number" ? storageResult.data : 0;
    const totalCodes = codesResult.count ?? 0;
    const totalAnnouncements = announcementsResult.count ?? 0;

    res.json({
      totalUsers,
      totalFiles,
      totalCodes,
      totalAnnouncements,
      recentUploads,
      storageUsedBytes,
      storageCapBytes: 8 * 1024 * 1024 * 1024, // 8GB
      recentEvents,
    });
  })
);

export default router;
