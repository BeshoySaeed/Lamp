ALTER TABLE "User"
  ADD COLUMN "emailVerifiedAt" TIMESTAMP(3),
  ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "AccountLink" (
  "digest" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "purpose" TEXT NOT NULL CHECK ("purpose" IN ('reset', 'verify')),
  "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "AccountLink_userId_purpose_idx" ON "AccountLink" ("userId", "purpose");
CREATE INDEX "AccountLink_expiresAt_idx" ON "AccountLink" ("expiresAt");
