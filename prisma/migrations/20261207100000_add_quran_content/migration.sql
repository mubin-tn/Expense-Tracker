-- CreateTable
CREATE TABLE "QuranChapter" (
    "id" INTEGER NOT NULL,
    "nameSimple" TEXT NOT NULL,
    "nameArabic" TEXT NOT NULL,
    "versesCount" INTEGER NOT NULL,

    CONSTRAINT "QuranChapter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuranVerse" (
    "id" INTEGER NOT NULL,
    "chapterId" INTEGER NOT NULL,
    "verseNumber" INTEGER NOT NULL,
    "verseKey" TEXT NOT NULL,
    "textUthmani" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "QuranVerse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuranWord" (
    "id" INTEGER NOT NULL,
    "verseId" INTEGER NOT NULL,
    "chapterId" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    "verseKey" TEXT NOT NULL,
    "charTypeName" TEXT NOT NULL,
    "textIndopakNastaleeq" TEXT,
    "textIndopak" TEXT,

    CONSTRAINT "QuranWord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuranWordText" (
    "resourceGroup" TEXT NOT NULL,
    "resourceId" INTEGER NOT NULL,
    "id" INTEGER NOT NULL,
    "wordId" INTEGER NOT NULL,
    "text" TEXT NOT NULL,

    CONSTRAINT "QuranWordText_pkey" PRIMARY KEY ("resourceGroup","resourceId","id")
);

-- CreateTable
CREATE TABLE "QuranTranslation" (
    "resourceId" INTEGER NOT NULL,
    "id" INTEGER NOT NULL,
    "verseKey" TEXT NOT NULL,
    "text" TEXT NOT NULL,

    CONSTRAINT "QuranTranslation_pkey" PRIMARY KEY ("resourceId","id")
);

-- CreateTable
CREATE TABLE "QuranSyncState" (
    "id" TEXT NOT NULL,
    "resources" TEXT NOT NULL,
    "syncToken" TEXT,
    "etags" JSONB NOT NULL DEFAULT '{}',
    "lastSyncedAt" TIMESTAMP(3),
    "lastError" TEXT,

    CONSTRAINT "QuranSyncState_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "QuranVerse_verseKey_key" ON "QuranVerse"("verseKey");

-- CreateIndex
CREATE INDEX "QuranVerse_chapterId_verseNumber_idx" ON "QuranVerse"("chapterId", "verseNumber");

-- CreateIndex
CREATE INDEX "QuranWord_verseId_position_idx" ON "QuranWord"("verseId", "position");

-- CreateIndex
CREATE INDEX "QuranWordText_resourceGroup_resourceId_wordId_idx" ON "QuranWordText"("resourceGroup", "resourceId", "wordId");

-- CreateIndex
CREATE INDEX "QuranTranslation_resourceId_verseKey_idx" ON "QuranTranslation"("resourceId", "verseKey");

