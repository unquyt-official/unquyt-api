-- Profiles no longer have to be login accounts. A member added by the owner gets a
-- Profile straight away; Profile.userId links it to a Supabase auth user if/when
-- they get portal access.

ALTER TABLE "Profile" ADD COLUMN "userId" UUID;

-- Until now Profile.id WAS the auth user id: carry that link over.
UPDATE "Profile" SET "userId" = "id";

CREATE UNIQUE INDEX "Profile_userId_key" ON "Profile"("userId");
CREATE INDEX "Profile_trainerId_idx" ON "Profile"("trainerId");
CREATE UNIQUE INDEX "Profile_gymId_email_key" ON "Profile"("gymId", "email");
