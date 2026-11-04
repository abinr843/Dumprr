/**
 * Code repository routes for Express backend.
 *
 * GET    /api/codes        — List codes (public)
 * POST   /api/codes        — Create code (admin only)
 * GET    /api/codes/:id    — Detail code
 * PATCH  /api/codes/:id    — Update code (admin only)
 * DELETE /api/codes/:id    — Delete code (admin only)
 */

import { Router, Request, Response } from "express";
import { createAdminClient } from "../config/supabase.js";
import { authenticateUser, requireAdmin } from "../middleware/auth.js";
import { logAction } from "../services/audit.service.js";
import { AUDIT_ACTIONS } from "../types/index.js";
import { asyncHandler } from "../middleware/error-handler.js";
import { humanizeTechnicalError } from "../utils/api-response.js";

const router = Router();

// GET /api/codes
router.get(
  "/",
  asyncHandler(async (req: Request, res: Response) => {
    const subject = req.query.subject as string | undefined;
    const language = req.query.language as string | undefined;
    const q = req.query.q as string | undefined;
    const limit = Math.min(100, Math.max(1, parseInt((req.query.limit as string) || "50", 10)));
    const offset = Math.max(0, parseInt((req.query.offset as string) || "0", 10));

    const admin = createAdminClient();
    let query = admin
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
      res.status(500).json({ error: humanizeTechnicalError(error, "Failed to fetch codes.") });
      return;
    }

    res.json({
      codes: data || [],
      total: count || 0,
    });
  })
);

// GET /api/codes/:id
router.get(
  "/:id",
  asyncHandler(async (req: Request, res: Response) => {
    const id = req.params.id as string;
    const admin = createAdminClient();

    const { data, error } = await admin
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
      res.status(404).json({ error: "Code snippet not found" });
      return;
    }

    res.json({ code: data });
  })
);

// POST /api/codes (Admin only)
router.post(
  "/",
  authenticateUser,
  requireAdmin,
  asyncHandler(async (req: Request, res: Response) => {
    const { title, filename, language, subject, code, description, is_pinned } = req.body;

    if (!title || !filename || !code) {
      res.status(400).json({ error: "Title, filename, and code are required." });
      return;
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("codes")
      .insert({
        author_id: req.user!.id,
        title: title.trim(),
        filename: filename.trim(),
        language: (language || "c").toLowerCase(),
        subject: (subject || "General").trim(),
        code,
        description: description?.trim() || null,
        is_pinned: Boolean(is_pinned),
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
      res.status(500).json({ error: humanizeTechnicalError(error, "Failed to create code snippet.") });
      return;
    }

    await logAction({
      actor_user_id: req.user!.id,
      action: AUDIT_ACTIONS.CODE_CREATED,
      target_type: "code",
      target_id: data.id,
      target_name: data.title,
      result: "SUCCESS",
      ip_address: req.ipAddress || null,
      user_agent: req.userAgent || null,
    });

    res.status(201).json({ code: data });
  })
);

// PATCH /api/codes/:id (Admin only)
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
    if (req.body.filename !== undefined) updates.filename = req.body.filename.trim();
    if (req.body.language !== undefined) updates.language = req.body.language.toLowerCase();
    if (req.body.subject !== undefined) updates.subject = req.body.subject.trim();
    if (req.body.code !== undefined) updates.code = req.body.code;
    if (req.body.description !== undefined) updates.description = req.body.description?.trim() || null;
    if (req.body.is_pinned !== undefined) updates.is_pinned = Boolean(req.body.is_pinned);

    const { data, error } = await admin
      .from("codes")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error || !data) {
      res.status(500).json({ error: humanizeTechnicalError(error, "Failed to update code snippet.") });
      return;
    }

    await logAction({
      actor_user_id: req.user!.id,
      action: AUDIT_ACTIONS.CODE_UPDATED,
      target_type: "code",
      target_id: data.id,
      target_name: data.title,
      result: "SUCCESS",
      ip_address: req.ipAddress || null,
      user_agent: req.userAgent || null,
    });

    res.json({ code: data });
  })
);

// DELETE /api/codes/:id (Admin only)
router.delete(
  "/:id",
  authenticateUser,
  requireAdmin,
  asyncHandler(async (req: Request, res: Response) => {
    const id = req.params.id as string;
    const admin = createAdminClient();

    const { data: existing } = await admin
      .from("codes")
      .select("id, title")
      .eq("id", id)
      .single();

    if (!existing) {
      res.status(404).json({ error: "Code snippet not found" });
      return;
    }

    const { error } = await admin
      .from("codes")
      .delete()
      .eq("id", id);

    if (error) {
      res.status(500).json({ error: humanizeTechnicalError(error, "Failed to delete code snippet.") });
      return;
    }

    await logAction({
      actor_user_id: req.user!.id,
      action: AUDIT_ACTIONS.CODE_DELETED,
      target_type: "code",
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
