CREATE TABLE "PrayerRecord" (
    "id" SERIAL NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "fajr" TEXT NOT NULL DEFAULT '',
    "dhuhr" TEXT NOT NULL DEFAULT '',
    "asr" TEXT NOT NULL DEFAULT '',
    "maghrib" TEXT NOT NULL DEFAULT '',
    "isha" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PrayerRecord_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PrayerRecord_date_key" ON "PrayerRecord"("date");
