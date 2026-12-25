-- AlterTable
ALTER TABLE "Gym" ADD COLUMN     "billingCycle" TEXT NOT NULL DEFAULT 'MONTHLY',
ADD COLUMN     "currentPeriodEnd" TIMESTAMP(3),
ADD COLUMN     "isDemo" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "razorpaySubId" TEXT,
ADD COLUMN     "referralRewardAt" TIMESTAMP(3),
ADD COLUMN     "referralRewardDue" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "referredById" UUID,
ADD COLUMN     "saasPlan" TEXT NOT NULL DEFAULT 'PRO',
ADD COLUMN     "subStatus" TEXT NOT NULL DEFAULT 'TRIAL',
ADD COLUMN     "trialEndsAt" TIMESTAMP(3) NOT NULL DEFAULT (now() + '14 days'::interval);

-- CreateTable
CREATE TABLE "RazorpayPlan" (
    "key" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RazorpayPlan_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "SaasPayment" (
    "id" UUID NOT NULL,
    "gymId" UUID NOT NULL,
    "razorpayPaymentId" TEXT NOT NULL,
    "razorpaySubId" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "plan" TEXT NOT NULL,
    "periodEnd" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SaasPayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RazorpayPlan_planId_key" ON "RazorpayPlan"("planId");

-- CreateIndex
CREATE UNIQUE INDEX "SaasPayment_razorpayPaymentId_key" ON "SaasPayment"("razorpayPaymentId");

-- CreateIndex
CREATE INDEX "SaasPayment_gymId_paidAt_idx" ON "SaasPayment"("gymId", "paidAt");

-- CreateIndex
CREATE UNIQUE INDEX "Gym_razorpaySubId_key" ON "Gym"("razorpaySubId");

-- AddForeignKey
ALTER TABLE "Gym" ADD CONSTRAINT "Gym_referredById_fkey" FOREIGN KEY ("referredById") REFERENCES "Gym"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaasPayment" ADD CONSTRAINT "SaasPayment_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "Gym"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Existing gyms start a fresh 14-day trial from today.
UPDATE "Gym" SET "trialEndsAt" = now() + interval '14 days';

ALTER TABLE "RazorpayPlan" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SaasPayment" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "RazorpayPlan", "SaasPayment" FROM anon, authenticated;
