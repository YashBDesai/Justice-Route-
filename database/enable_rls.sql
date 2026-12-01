-- Enable Row-Level Security (RLS) on all public tables in Supabase.
-- Resolves Supabase Security Advisor critical issues:
--   - rls_disabled_in_public
--   - sensitive_columns_exposed
--
-- JusticeRoute queries PostgreSQL exclusively from server-side Next.js API routes
-- via DATABASE_URL (postgres role), which bypasses RLS by default.
-- Enabling RLS + denying anon/authenticated roles blocks unauthorized public Data API access
-- without breaking any server-side API routes.

DO $$
DECLARE
  tbl RECORD;
  has_supabase_roles BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM pg_roles WHERE rolname IN ('anon', 'authenticated')
  ) INTO has_supabase_roles;

  FOR tbl IN
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl.tablename);

    IF has_supabase_roles THEN
      EXECUTE format('DROP POLICY IF EXISTS "deny_public_api_access" ON public.%I;', tbl.tablename);
      EXECUTE format(
        'CREATE POLICY "deny_public_api_access" ON public.%I FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);',
        tbl.tablename
      );
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated;', tbl.tablename);
    END IF;
  END LOOP;
END $$;
