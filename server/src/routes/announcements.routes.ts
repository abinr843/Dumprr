/**
 * Announcements routes for Express backend.
 *
 * GET    /api/announcements        — List active announcements (public)
 * POST   /api/announcements        — Broadcast announcement (admin only)
 * GET    /api/announcements/:id    — Detail announcement
 * PATCH  /api/announcements/:id    — Update announcement (admin only)
 * DELETE /api/announcements/:id    — Delete announcement (admin only)
 */

import { Router, Request, Response } from "express";
import { createAdminClient } from "../config/supabase.js";
import { authenticateUser, requireAdmin } from "../middleware/auth.js";
import { logAction } from "../services/audit.service.js";
import { AUDIT_ACTIONS } from "../types/index.js";
import { asyncHandler } from "../middleware/error-handler.js";
import { humanizeTechnicalError } from "../utils/api-response.js";

const router = Router();

// GET /api/announcements
router.get(
  "/",
  asyncHandler(async (req: Request, res: Response) => {
    const priority = req.query.priority as string | undefined;
    const limit = Math.min(100, Math.max(1, parseInt((req.query.limit as string) || "50", 10)));
    const offset = Math.max(0, parseInt((req.query.offset as string) || "0", 10));

    const admin = createAdminClient();
    const nowIso = new Date().toISOString();

    let query = admin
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
      query = query.eq("priority", priority);
    }

    const { data, count, error } = await query;
    if (error) {
      res.status(500).json({ error: humanizeTechnicalError(error, "Failed to fetch announcements.") });
      return;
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
        const { data: files } = await admin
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

    res.json({
      announcements,
      total: count || 0,
    });
  })
);

// GET /api/announcements/:id
router.get(
  "/:id",
  asyncHandler(async (req: Request, res: Response) => {
    const id = req.params.id as string;
    const admin = createAdminClient();

    const { data, error } = await admin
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
      res.status(404).json({ error: "Announcement not found" });
      return;
    }

    let attachedFile = null;
    if (data.attached_file_id) {
      try {
        const { data: file } = await admin
          .from("files")
          .select("id, name, display_name, size_bytes, mime_type")
          .eq("id", data.attached_file_id)
          .single();
        attachedFile = file || null;
      } catch {
        /* ignore */
      }
    }

    res.json({
      announcement: {
        ...data,
        attached_file: attachedFile,
      },
    });
  })
);

// POST /api/announcements (Admin only)
router.post(
  "/",
  authenticateUser,
  requireAdmin,
  asyncHandler(async (req: Request, res: Response) => {
    const { title, message, priority, is_pinned, attached_file_id, expires_at } = req.body;

    if (!title || !message) {
      res.status(400).json({ error: "Title and message are required." });
      return;
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("announcements")
      .insert({
        author_id: req.user!.id,
        title: title.trim(),
        message: message.trim(),
        priority: priority || "info",
        is_pinned: Boolean(is_pinned),
        attached_file_id: attached_file_id || null,
        expires_at: expires_at || null,
      })
      .select()
      .single();

    if (error || !data) {
      if ((error as { code?: string })?.code === "PGRST205") {
        res.status(503).json({
          error: "Database table not ready in schema cache. Please verify that migration 00010 was executed.",
          code: "INTERNAL_ERROR",
        });
        return;
      }
      res.status(500).json({ error: humanizeTechnicalError(error, "Failed to broadcast announcement.") });
      return;
    }

    await logAction({
      actor_user_id: req.user!.id,
      action: AUDIT_ACTIONS.ANNOUNCEMENT_CREATED,
      target_type: "announcement",
      target_id: data.id,
      target_name: data.title,
      result: "SUCCESS",
      ip_address: req.ipAddress || null,
      user_agent: req.userAgent || null,
    });

    res.status(201).json({ announcement: data });
  })
);

// PATCH /api/announcements/:id (Admin only)
router.patch(
  "/:id",
  authenticateUser,
  requireAdmin,
  asyncHandler(async (req: Request, res: Response) => {
    const id = req.params.id as string;
    const admin = createAdminClient();

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (req.body.title !== undefined) updates.title = req.body.title.trim();
    if (req.body.message !== undefined) updates.message = req.body.message.trim();
    if (req.body.priority !== undefined) updates.priority = req.body.priority;
    if (req.body.is_pinned !== undefined) updates.is_pinned = Boolean(req.body.is_pinned);
    if (req.body.attached_file_id !== undefined) updates.attached_file_id = req.body.attached_file_id || null;
    if (req.body.expires_at !== undefined) updates.expires_at = req.body.expires_at || null;

    const { data, error } = await admin
      .from("announcements")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error || !data) {
      res.status(500).json({ error: humanizeTechnicalError(error, "Failed to update announcement.") });
      return;
    }

    await logAction({
      actor_user_id: req.user!.id,
      action: AUDIT_ACTIONS.ANNOUNCEMENT_UPDATED,
      target_type: "announcement",
      target_id: data.id,
      target_name: data.title,
      result: "SUCCESS",
      ip_address: req.ipAddress || null,
      user_agent: req.userAgent || null,
    });

    res.json({ announcement: data });
  })
);

// DELETE /api/announcements/:id (Admin only)
router.delete(
  "/:id",
  authenticateUser,
  requireAdmin,
  asyncHandler(async (req: Request, res: Response) => {
    const id = req.params.id as string;
    const admin = createAdminClient();

    const { data: existing } = await admin
      .from("announcements")
      .select("id, title")
      .eq("id", id)
      .single();

    if (!existing) {
      res.status(404).json({ error: "Announcement not found" });
      return;
    }

    const { error } = await admin
      .from("announcements")
      .delete()
      .eq("id", id);

    if (error) {
      res.status(500).json({ error: humanizeTechnicalError(error, "Failed to delete announcement.") });
      return;
    }

    await logAction({
      actor_user_id: req.user!.id,
      action: AUDIT_ACTIONS.ANNOUNCEMENT_DELETED,
      target_type: "announcement",
      target_id: id,
      target_name: existing.title,
      result: "SUCCESS",
      ip_address: req.ipAddress || null,
      user_agent: req.userAgent || null,
    });

    res.json({ success: true, deletedId: id });
  })
);

export default router;
