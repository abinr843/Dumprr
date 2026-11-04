-- ============================================================================
-- Migration: 00010_codes_and_announcements.sql
-- Description: Independent tables for Codes and Announcements with RLS policies
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. CODES TABLE (Dedicated Code Repository)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.codes (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id       UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title           TEXT NOT NULL,
    filename        TEXT NOT NULL,
    language        TEXT NOT NULL DEFAULT 'c',
    code            TEXT NOT NULL,
    description     TEXT DEFAULT NULL,
    subject         TEXT DEFAULT 'General',
    is_pinned       BOOLEAN NOT NULL DEFAULT false,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Optimized indexes for filtering & sorting
CREATE INDEX IF NOT EXISTS idx_codes_language ON public.codes (language);
CREATE INDEX IF NOT EXISTS idx_codes_subject ON public.codes (subject);
CREATE INDEX IF NOT EXISTS idx_codes_pinned_created ON public.codes (is_pinned DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_codes_author ON public.codes (author_id);

-- Enable Row Level Security
ALTER TABLE public.codes ENABLE ROW LEVEL SECURITY;

-- Read policy: Accessible to public visitors and authenticated users
CREATE POLICY "Allow read access to codes" 
    ON public.codes
    FOR SELECT 
    USING (true);

-- Admin mutation policy: Strictly admins and superadmins
CREATE POLICY "Allow admin full access to codes" 
    ON public.codes
    FOR ALL 
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid() 
              AND profiles.role IN ('admin', 'superadmin')
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid() 
              AND profiles.role IN ('admin', 'superadmin')
        )
    );

-- ----------------------------------------------------------------------------
-- 2. ANNOUNCEMENTS TABLE (Official Broadcasts & Alerts)
-- ----------------------------------------------------------------------------
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'announcement_priority') THEN
        CREATE TYPE public.announcement_priority AS ENUM ('info', 'important', 'urgent');
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.announcements (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id          UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title              TEXT NOT NULL,
    message            TEXT NOT NULL,
    priority           public.announcement_priority NOT NULL DEFAULT 'info',
    is_pinned          BOOLEAN NOT NULL DEFAULT false,
    attached_file_id   UUID REFERENCES public.files(id) ON DELETE SET NULL,
    expires_at         TIMESTAMPTZ DEFAULT NULL,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Indexes for active sorting and file attachment joins
CREATE INDEX IF NOT EXISTS idx_announcements_active ON public.announcements (is_pinned DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_announcements_attached_file ON public.announcements (attached_file_id);
CREATE INDEX IF NOT EXISTS idx_announcements_expires ON public.announcements (expires_at);

-- Enable Row Level Security
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

-- Read policy: Anyone can read non-expired announcements
CREATE POLICY "Allow read active announcements" 
    ON public.announcements
    FOR SELECT 
    USING (expires_at IS NULL OR expires_at > now());

-- Admin mutation policy: Only admins can create, edit, or delete announcements
CREATE POLICY "Allow admin manage announcements" 
    ON public.announcements
    FOR ALL 
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid() 
              AND profiles.role IN ('admin', 'superadmin')
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid() 
              AND profiles.role IN ('admin', 'superadmin')
        )
    );

