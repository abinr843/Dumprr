import { Metadata } from "next";
import { LayoutShell } from "@/components/layout/LayoutShell";
import { CodesManager } from "@/components/codes/CodesManager";
import { getSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAdmin } from "@/lib/auth/roles";
import type { UserRole } from "@/types/database.types";
import type { CodeItem } from "@/types/code";

export const metadata: Metadata = {
  title: "Code Repository — DUMPR",
  description: "Academic lab programs, scripts, algorithms, and source code archive.",
};

export const dynamic = "force-dynamic";

export default async function CodesPage() {
  const session = await getSession();
  const userIsAdmin = session?.profile ? isAdmin(session.profile.role as UserRole) : false;

  let initialCodes: CodeItem[] = [];

  try {
    const adminClient = createAdminClient();
    const { data: codes, error } = await adminClient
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
        updated_at
      `)
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      console.warn("[CodesPage] Query warning:", error.message);
    } else if (codes) {
      initialCodes = codes as unknown as CodeItem[];
    }
  } catch (err) {
    console.error("[CodesPage] Resilient catch — failed to fetch codes:", err);
  }

  return (
    <LayoutShell userEmail={session?.user?.email} userRole={session?.profile?.role}>
      <CodesManager
        initialCodes={initialCodes}
        isAdmin={userIsAdmin}
      />
    </LayoutShell>
  );
}
