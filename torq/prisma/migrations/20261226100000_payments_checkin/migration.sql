-- AlterTable
ALTER TABLE "Gym" ADD COLUMN     "checkinToken" UUID NOT NULL DEFAULT gen_random_uuid(),
ADD COLUMN     "gstin" TEXT,
ADD COLUMN     "invoiceSeq" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "upiId" TEXT;

-- AlterTable
ALTER TABLE "Membership" ADD COLUMN     "invoiceNo" INTEGER,
ADD COLUMN     "paidAt" TIMESTAMP(3),
ADD COLUMN     "paymentClaimedAt" TIMESTAMP(3),
ADD COLUMN     "paymentMethod" TEXT;

-- CreateTable
CREATE TABLE "CheckIn" (
    "id" UUID NOT NULL,
    "gymId" UUID NOT NULL,
    "memberId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "method" TEXT NOT NULL DEFAULT 'QR',

    CONSTRAINT "CheckIn_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CheckIn_gymId_date_idx" ON "CheckIn"("gymId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "CheckIn_memberId_date_key" ON "CheckIn"("memberId", "date");

-- CreateIndex
CREATE INDEX "Membership_gymId_paidAt_idx" ON "Membership"("gymId", "paidAt");

-- CreateIndex
CREATE UNIQUE INDEX "Membership_gymId_invoiceNo_key" ON "Membership"("gymId", "invoiceNo");

-- AddForeignKey
ALTER TABLE "CheckIn" ADD CONSTRAINT "CheckIn_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "Gym"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckIn" ADD CONSTRAINT "CheckIn_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Memberships recorded before payments existed were paid at the desk: mark them paid
-- and number them per gym in the order they were created.
UPDATE "Membership" m SET "paidAt" = m."createdAt", "invoiceNo" = n.rn
FROM (SELECT id, ROW_NUMBER() OVER (PARTITION BY "gymId" ORDER BY "createdAt", id) AS rn FROM "Membership") n
WHERE n.id = m.id;
UPDATE "Gym" g SET "invoiceSeq" = COALESCE((SELECT MAX("invoiceNo") FROM "Membership" WHERE "gymId" = g.id), 0);

-- Server-only access, like every other table.
ALTER TABLE "CheckIn" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "CheckIn" FROM anon, authenticated;
