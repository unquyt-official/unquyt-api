-- AlterTable
ALTER TABLE "Gym" ADD COLUMN     "brandAccent" TEXT,
ADD COLUMN     "logoUpdatedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "GymLogo" (
    "gymId" UUID NOT NULL,
    "data" BYTEA NOT NULL,
    "mime" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GymLogo_pkey" PRIMARY KEY ("gymId")
);

-- AddForeignKey
ALTER TABLE "GymLogo" ADD CONSTRAINT "GymLogo_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "Gym"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Server-only access, like every other table.
ALTER TABLE "GymLogo" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "GymLogo" FROM anon, authenticated;
