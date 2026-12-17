-- CreateTable
CREATE TABLE "CategoryPreference" (
    "id" SERIAL NOT NULL,
    "hidden" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "userId" TEXT NOT NULL,

    CONSTRAINT "CategoryPreference_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CategoryPreference_userId_key" ON "CategoryPreference"("userId");

-- AddForeignKey
ALTER TABLE "CategoryPreference" ADD CONSTRAINT "CategoryPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

