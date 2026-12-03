-- CreateTable
CREATE TABLE "LoanPerson" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "LoanPerson_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LoanPerson_name_key" ON "LoanPerson"("name");
