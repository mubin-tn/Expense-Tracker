-- CreateTable
CREATE TABLE "QuranTafsirEntry" (
    "resourceId" INTEGER NOT NULL,
    "id" INTEGER NOT NULL,
    "verseKey" TEXT NOT NULL,
    "chapterId" INTEGER NOT NULL,
    "fromVerse" INTEGER NOT NULL,
    "toVerse" INTEGER NOT NULL,
    "text" TEXT NOT NULL,

    CONSTRAINT "QuranTafsirEntry_pkey" PRIMARY KEY ("resourceId","id")
);

-- CreateIndex
CREATE INDEX "QuranTafsirEntry_resourceId_chapterId_fromVerse_idx" ON "QuranTafsirEntry"("resourceId", "chapterId", "fromVerse");

