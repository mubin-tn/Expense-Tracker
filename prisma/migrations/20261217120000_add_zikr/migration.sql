-- CreateTable
CREATE TABLE "Dhikr" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "arabic" TEXT NOT NULL DEFAULT '',
    "target" INTEGER NOT NULL DEFAULT 33,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,

    CONSTRAINT "Dhikr_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DhikrCount" (
    "id" SERIAL NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "dhikrId" INTEGER NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "DhikrCount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdhkarDay" (
    "id" SERIAL NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "morning" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "evening" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "userId" TEXT NOT NULL,

    CONSTRAINT "AdhkarDay_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Dhikr_userId_idx" ON "Dhikr"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "DhikrCount_userId_dhikrId_date_key" ON "DhikrCount"("userId", "dhikrId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "AdhkarDay_userId_date_key" ON "AdhkarDay"("userId", "date");

-- AddForeignKey
ALTER TABLE "Dhikr" ADD CONSTRAINT "Dhikr_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DhikrCount" ADD CONSTRAINT "DhikrCount_dhikrId_fkey" FOREIGN KEY ("dhikrId") REFERENCES "Dhikr"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DhikrCount" ADD CONSTRAINT "DhikrCount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdhkarDay" ADD CONSTRAINT "AdhkarDay_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

