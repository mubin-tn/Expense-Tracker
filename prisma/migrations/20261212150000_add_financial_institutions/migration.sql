-- CreateTable
CREATE TABLE "FinancialInstitution" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,

    CONSTRAINT "FinancialInstitution_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FinancialInstitution_kind_name_key" ON "FinancialInstitution"("kind", "name");

-- Starter list: Bangladeshi banks and mobile banking services. Edit freely.
INSERT INTO "FinancialInstitution" ("name", "kind") VALUES
  ('AB Bank', 'bank'),
  ('Agrani Bank', 'bank'),
  ('Al-Arafah Islami Bank', 'bank'),
  ('Bangladesh Krishi Bank', 'bank'),
  ('Bank Asia', 'bank'),
  ('BASIC Bank', 'bank'),
  ('Bengal Commercial Bank', 'bank'),
  ('BRAC Bank', 'bank'),
  ('Citibank N.A.', 'bank'),
  ('Community Bank Bangladesh', 'bank'),
  ('Dhaka Bank', 'bank'),
  ('Dutch-Bangla Bank', 'bank'),
  ('Eastern Bank', 'bank'),
  ('EXIM Bank', 'bank'),
  ('First Security Islami Bank', 'bank'),
  ('Global Islami Bank', 'bank'),
  ('HSBC', 'bank'),
  ('IFIC Bank', 'bank'),
  ('Islami Bank Bangladesh', 'bank'),
  ('Jamuna Bank', 'bank'),
  ('Janata Bank', 'bank'),
  ('Meghna Bank', 'bank'),
  ('Mercantile Bank', 'bank'),
  ('Midland Bank', 'bank'),
  ('Modhumoti Bank', 'bank'),
  ('Mutual Trust Bank', 'bank'),
  ('National Bank', 'bank'),
  ('NCC Bank', 'bank'),
  ('NRB Bank', 'bank'),
  ('NRBC Bank', 'bank'),
  ('ONE Bank', 'bank'),
  ('Padma Bank', 'bank'),
  ('Premier Bank', 'bank'),
  ('Prime Bank', 'bank'),
  ('Pubali Bank', 'bank'),
  ('Rajshahi Krishi Unnayan Bank', 'bank'),
  ('Rupali Bank', 'bank'),
  ('Shahjalal Islami Bank', 'bank'),
  ('Shimanto Bank', 'bank'),
  ('Social Islami Bank', 'bank'),
  ('Sonali Bank', 'bank'),
  ('Southeast Bank', 'bank'),
  ('Standard Bank', 'bank'),
  ('Standard Chartered Bank', 'bank'),
  ('Trust Bank', 'bank'),
  ('Union Bank', 'bank'),
  ('United Commercial Bank', 'bank'),
  ('Uttara Bank', 'bank'),
  ('bKash', 'mfs'),
  ('Nagad', 'mfs'),
  ('Rocket', 'mfs'),
  ('Upay', 'mfs'),
  ('Tap', 'mfs'),
  ('OK Wallet', 'mfs'),
  ('mCash', 'mfs')
ON CONFLICT DO NOTHING;

-- Keep every bank / wallet name already in use, so existing accounts stay valid.
INSERT INTO "FinancialInstitution" ("name", "kind")
SELECT DISTINCT "name", "kind" FROM "BankAccount"
ON CONFLICT DO NOTHING;
