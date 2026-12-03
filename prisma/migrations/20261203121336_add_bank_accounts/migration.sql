-- AlterTable
ALTER TABLE "Expense" ADD COLUMN     "destinationBank" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "sourceBank" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "BankAccount" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "BankAccount_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BankAccount_name_key" ON "BankAccount"("name");
