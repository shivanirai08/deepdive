-- ============================================================
-- DeepDive: Supabase schema
-- ============================================================
-- HOW TO USE:
--   Supabase dashboard -> SQL Editor -> New query -> paste this
--   whole file -> Run. Safe to run more than once (idempotent).
--
-- Auth is handled by Supabase Auth (auth.users). This file only
-- creates the research_tasks table, indexes, trigger and RLS.
-- ============================================================

-- 1. TABLE -------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.research_tasks (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Owner. NOT NULL so RLS can never leave an orphaned, invisible row.
    user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

    -- The user's research question
    query       TEXT NOT NULL CHECK (length(btrim(query)) > 0),

    -- pending -> in_progress -> completed | failed
    status      TEXT NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending', 'in_progress', 'completed', 'failed')),

    sub_tasks   JSONB,   -- Planner agent output
    sources     JSONB,   -- Search agent output
    analysis    TEXT,    -- Analyzer agent output
    report      TEXT,    -- Writer agent output (Markdown)

    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. INDEXES -----------------------------------------------------
-- History sidebar: WHERE user_id = ? ORDER BY created_at DESC
CREATE INDEX IF NOT EXISTS idx_research_tasks_user_created
    ON public.research_tasks (user_id, created_at DESC);

-- 3. updated_at TRIGGER -----------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_research_tasks_updated_at ON public.research_tasks;
CREATE TRIGGER trg_research_tasks_updated_at
    BEFORE UPDATE ON public.research_tasks
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. ROW LEVEL SECURITY -----------------------------------------
ALTER TABLE public.research_tasks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own research"   ON public.research_tasks;
DROP POLICY IF EXISTS "Users can insert their own research" ON public.research_tasks;
DROP POLICY IF EXISTS "Users can update their own research" ON public.research_tasks;
DROP POLICY IF EXISTS "Users can delete their own research" ON public.research_tasks;

CREATE POLICY "Users can view their own research"
    ON public.research_tasks FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own research"
    ON public.research_tasks FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own research"
    ON public.research_tasks FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own research"
    ON public.research_tasks FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);

-- 5. GRANTS ------------------------------------------------------
-- Logged-in users only; anonymous visitors get nothing.
REVOKE ALL ON public.research_tasks FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.research_tasks TO authenticated;
