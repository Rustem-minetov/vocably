-- AlterTable
ALTER TABLE "UserWord" ADD COLUMN     "folderId" TEXT;

-- CreateTable
CREATE TABLE "WordFolder" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WordFolder_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WordFolder_userId_position_idx" ON "WordFolder"("userId", "position");

-- CreateIndex
CREATE INDEX "UserWord_userId_folderId_idx" ON "UserWord"("userId", "folderId");

-- AddForeignKey
ALTER TABLE "WordFolder" ADD CONSTRAINT "WordFolder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserWord" ADD CONSTRAINT "UserWord_folderId_fkey" FOREIGN KEY ("folderId") REFERENCES "WordFolder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

