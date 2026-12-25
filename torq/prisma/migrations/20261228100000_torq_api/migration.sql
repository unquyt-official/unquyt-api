-- AlterTable
ALTER TABLE "Gym" ADD COLUMN     "addressCheck" TEXT,
ADD COLUMN     "addressKey" TEXT,
ADD COLUMN     "aiTokenLimitOverride" INTEGER,
ADD COLUMN     "gstVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "memberLimitOverride" INTEGER,
ADD COLUMN     "overageMemberPaise" INTEGER,
ADD COLUMN     "overageMode" TEXT NOT NULL DEFAULT 'BLOCK',
ADD COLUMN     "overageTokenPaise" INTEGER,
ADD COLUMN     "ownerEmailNorm" TEXT,
ADD COLUMN     "pan" TEXT,
ADD COLUMN     "phoneNorm" TEXT,
ADD COLUMN     "pincode" TEXT,
ADD COLUMN     "riskNotes" TEXT,
ADD COLUMN     "riskStatus" TEXT NOT NULL DEFAULT 'OK',
ADD COLUMN     "signupIpHash" TEXT,
ADD COLUMN     "state" TEXT,
ADD COLUMN     "suspendReason" TEXT,
ADD COLUMN     "suspendedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Profile" ADD COLUMN     "aiDailyTokenLimit" INTEGER;

-- CreateTable
CREATE TABLE "AuthUser" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "tokenVersion" INTEGER NOT NULL DEFAULT 0,
    "lastLoginAt" TIMESTAMP(3),
    "lastLoginIp" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuthUser_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiUsage" (
    "id" UUID NOT NULL,
    "gymId" UUID,
    "profileId" UUID,
    "feature" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "ok" BOOLEAN NOT NULL DEFAULT true,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiUsage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlatformSetting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlatformSetting_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "AdminAlert" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "severity" TEXT NOT NULL DEFAULT 'info',
    "title" TEXT NOT NULL,
    "body" TEXT,
    "gymId" UUID,
    "emailedAt" TIMESTAMP(3),
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminAlert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UsageSnapshot" (
    "id" UUID NOT NULL,
    "gymId" UUID NOT NULL,
    "period" TEXT NOT NULL,
    "peakMembers" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UsageSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OverageCharge" (
    "id" UUID NOT NULL,
    "gymId" UUID NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "period" TEXT,
    "kind" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "lines" JSONB,
    "amountPaise" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "razorpayLinkId" TEXT,
    "razorpayLinkUrl" TEXT,
    "razorpayPaymentId" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidAt" TIMESTAMP(3),

    CONSTRAINT "OverageCharge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BillingIntent" (
    "id" UUID NOT NULL,
    "gymId" UUID NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "plan" TEXT NOT NULL,
    "cycle" TEXT NOT NULL,
    "razorpaySubId" TEXT,
    "shortUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'CREATING',
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BillingIntent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RazorpayEvent" (
    "id" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RazorpayEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AuthUser_email_key" ON "AuthUser"("email");

-- CreateIndex
CREATE INDEX "AiUsage_gymId_createdAt_idx" ON "AiUsage"("gymId", "createdAt");

-- CreateIndex
CREATE INDEX "AiUsage_profileId_createdAt_idx" ON "AiUsage"("profileId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AdminAlert_key_key" ON "AdminAlert"("key");

-- CreateIndex
CREATE INDEX "AdminAlert_createdAt_idx" ON "AdminAlert"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "UsageSnapshot_gymId_period_key" ON "UsageSnapshot"("gymId", "period");

-- CreateIndex
CREATE UNIQUE INDEX "OverageCharge_idempotencyKey_key" ON "OverageCharge"("idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "OverageCharge_razorpayLinkId_key" ON "OverageCharge"("razorpayLinkId");

-- CreateIndex
CREATE UNIQUE INDEX "OverageCharge_razorpayPaymentId_key" ON "OverageCharge"("razorpayPaymentId");

-- CreateIndex
CREATE INDEX "OverageCharge_gymId_createdAt_idx" ON "OverageCharge"("gymId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "BillingIntent_idempotencyKey_key" ON "BillingIntent"("idempotencyKey");

-- CreateIndex
CREATE INDEX "BillingIntent_gymId_createdAt_idx" ON "BillingIntent"("gymId", "createdAt");

-- CreateIndex
CREATE INDEX "Gym_ownerEmailNorm_idx" ON "Gym"("ownerEmailNorm");

-- CreateIndex
CREATE INDEX "Gym_phoneNorm_idx" ON "Gym"("phoneNorm");

-- CreateIndex
CREATE INDEX "Gym_pan_idx" ON "Gym"("pan");

-- CreateIndex
CREATE INDEX "Gym_addressKey_idx" ON "Gym"("addressKey");

-- AddForeignKey
ALTER TABLE "AiUsage" ADD CONSTRAINT "AiUsage_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "Gym"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiUsage" ADD CONSTRAINT "AiUsage_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UsageSnapshot" ADD CONSTRAINT "UsageSnapshot_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "Gym"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OverageCharge" ADD CONSTRAINT "OverageCharge_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "Gym"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BillingIntent" ADD CONSTRAINT "BillingIntent_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "Gym"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Row Level Security: these tables are only reached through the server, never the anon/authenticated keys.
ALTER TABLE "AuthUser" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AiUsage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PlatformSetting" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AdminAlert" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "UsageSnapshot" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OverageCharge" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "BillingIntent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RazorpayEvent" ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON "AuthUser", "AiUsage", "PlatformSetting", "AdminAlert", "UsageSnapshot",
      "OverageCharge", "BillingIntent", "RazorpayEvent" FROM anon, authenticated;
  END IF;
END $$;

-- Move existing Supabase logins into Torq's own AuthUser table.
-- Supabase stores bcrypt hashes; Django verifies them as "bcrypt$<hash>" and
-- upgrades them to PBKDF2 on the next successful login. Passwords don't change.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'auth' AND table_name = 'users') THEN
    INSERT INTO "AuthUser" ("id", "email", "passwordHash", "createdAt", "updatedAt")
    SELECT u.id, lower(u.email), 'bcrypt$' || u.encrypted_password, u.created_at, now()
    FROM auth.users u
    WHERE u.email IS NOT NULL AND coalesce(u.encrypted_password, '') <> ''
    ON CONFLICT DO NOTHING;
  END IF;
END $$;

-- Duplicate-account signals for gyms that already exist.
UPDATE "Gym" SET "phoneNorm" = right(regexp_replace("phone", '\D', '', 'g'), 10)
WHERE "phone" IS NOT NULL AND length(regexp_replace("phone", '\D', '', 'g')) >= 10;
UPDATE "Gym" g SET "ownerEmailNorm" = lower(p."email")
FROM "Profile" p WHERE p."gymId" = g."id" AND p."role" = 'OWNER' AND p."email" IS NOT NULL;
UPDATE "Gym" SET "pan" = substr(upper("gstin"), 3, 10) WHERE "gstin" ~* '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$';
