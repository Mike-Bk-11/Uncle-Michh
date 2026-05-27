-- Add PARENT to the Role enum.
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'PARENT';

-- Create CapsuleMember table.
CREATE TABLE "CapsuleMember" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "capsuleId" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CapsuleMember_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CapsuleMember_userId_capsuleId_key" ON "CapsuleMember"("userId", "capsuleId");
CREATE INDEX "CapsuleMember_capsuleId_idx" ON "CapsuleMember"("capsuleId");

ALTER TABLE "CapsuleMember"
    ADD CONSTRAINT "CapsuleMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CapsuleMember"
    ADD CONSTRAINT "CapsuleMember_capsuleId_fkey" FOREIGN KEY ("capsuleId") REFERENCES "Capsule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: copy every existing CHILD user's User.capsuleId into CapsuleMember.
INSERT INTO "CapsuleMember" ("id", "userId", "capsuleId", "role", "createdAt")
SELECT
    -- A deterministic id good enough for one-time backfill.
    'cm_' || substr(md5("id" || "capsuleId"), 1, 22),
    "id",
    "capsuleId",
    'CHILD'::"Role",
    CURRENT_TIMESTAMP
FROM "User"
WHERE "capsuleId" IS NOT NULL;

-- Drop the obsolete User.capsuleId column (and its unique index / FK).
ALTER TABLE "User" DROP CONSTRAINT IF EXISTS "User_capsuleId_fkey";
DROP INDEX IF EXISTS "User_capsuleId_key";
ALTER TABLE "User" DROP COLUMN IF EXISTS "capsuleId";
