import { Metadata } from "next";
import { LayoutShell } from "@/components/layout/LayoutShell";
import { AnnouncementsManager } from "@/components/announcements/AnnouncementsManager";
import { getSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAdmin } from "@/lib/auth/roles";
import type { UserRole } from "@/types/database.types";
import type { AnnouncementItem } from "@/types/announcement";

export const metadata: Metadata = {
  title: "Announcements — DUMPR",
  description: "Official notices, exam schedules, deadlines, and workspace alerts.",
};

export const dynamic = "force-dynamic";

export default async function AnnouncementsPage() {
  const session = await getSession();
  const userIsAdmin = session?.profile ? isAdmin(session.profile.role as UserRole) : false;

  let initialAnnouncements: AnnouncementItem[] = [];

  try {
    const adminClient = createAdminClient();

    // Fast direct query on announcements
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
        updated_at
      `)
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      console.warn("[AnnouncementsPage] Query warning:", error?.message);
    }

    const rawItems: any[] = data || [];

    // Filter out expired items safely in memory
    const now = Date.now();
    const active = (rawItems || []).filter((item) => {
      if (!item.expires_at) return true;
      return new Date(item.expires_at).getTime() > now;
    });

    // Populate attached_file details safely if any items reference a vault file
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
        /* file lookup failure is non-fatal */
      }
    }

    initialAnnouncements = active.map((a) => ({
      ...a,
      attached_file: a.attached_file_id ? fileMap.get(a.attached_file_id) || null : null,
    })) as unknown as AnnouncementItem[];
  } catch (err) {
    console.error("[AnnouncementsPage] Resilient catch — failed to fetch announcements:", err);
  }

  return (
    <LayoutShell userEmail={session?.user?.email} userRole={session?.profile?.role}>
      <AnnouncementsManager
        initialAnnouncements={initialAnnouncements}
        isAdmin={userIsAdmin}
      />
    </LayoutShell>
  );
}
