-- CreateTable
CREATE TABLE "Category" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Category_name_key" ON "Category"("name");

-- Seed existing and new categories
INSERT INTO "Category" ("name") VALUES
('Salary'),
('Business Income'),
('Gift Received'),
('Other Income'),
('Food & Groceries'),
('Rent / Housing'),
('Utilities (Electric, Water, Internet)'),
('Transport / Fuel'),
('Phone'),
('Health'),
('Education'),
('Clothing'),
('Shopping'),
('Entertainment'),
('Family & Gifts'),
('Bank Fees'),
('Loan Interest'),
('Loan Taken'),
('Loan Repayment'),
('Loan Given'),
('Loan Returned'),
('Cash Withdraw'),
('Cash Deposit'),
('Bank to Bank Transfer'),
('Personal Expenses'),
('Reserve'),
('Personal Fooding'),
('Other Expense')
ON CONFLICT ("name") DO NOTHING;
