-- Lock down all tables from Supabase's auto-generated REST/GraphQL API.
-- The public anon/publishable key is visible in the browser, so without RLS anyone
-- could read or modify these tables directly. With RLS on and no policies, the API
-- denies everything. Torq's server connects through Prisma as the `postgres` role,
-- which bypasses RLS, so the app itself is unaffected.

ALTER TABLE "Gym"              ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Profile"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MembershipPlan"   ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Membership"       ENABLE ROW LEVEL SECURITY;
-- Prisma's own bookkeeping table (absent in Prisma's temporary shadow database).
DO $$
BEGIN
  IF to_regclass('public._prisma_migrations') IS NOT NULL THEN
    ALTER TABLE "_prisma_migrations" ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

-- Belt and braces: remove API-role privileges on existing and future tables.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
