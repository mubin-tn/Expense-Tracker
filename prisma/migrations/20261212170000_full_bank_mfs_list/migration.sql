-- Full list of Bangladeshi banks and mobile banking (MFS) services, from
-- Bangladesh Bank's scheduled bank and "List Of MFS Providers" pages (Dec 2026).
-- Names are short forms without "PLC" / "Limited". Edit freely.

-- Banks merged into Sammilito Islami Bank, and the old short "mCash" name,
-- leave the list unless someone already uses them as an account.
DELETE FROM "FinancialInstitution" f
WHERE ((f."kind" = 'bank' AND f."name" IN ('First Security Islami Bank', 'Global Islami Bank', 'Social Islami Bank', 'Union Bank', 'EXIM Bank'))
    OR (f."kind" = 'mfs' AND f."name" = 'mCash'))
  AND NOT EXISTS (SELECT 1 FROM "BankAccount" b WHERE b."name" = f."name" AND b."kind" = f."kind");

INSERT INTO "FinancialInstitution" ("name", "kind") VALUES
  -- State-owned commercial
  ('Agrani Bank', 'bank'),
  ('Bangladesh Development Bank', 'bank'),
  ('BASIC Bank', 'bank'),
  ('Janata Bank', 'bank'),
  ('Rupali Bank', 'bank'),
  ('Sonali Bank', 'bank'),
  ('Sammilito Islami Bank', 'bank'),
  -- Specialised
  ('Bangladesh Krishi Bank', 'bank'),
  ('Rajshahi Krishi Unnayan Bank', 'bank'),
  ('Probashi Kallyan Bank', 'bank'),
  -- Private commercial
  ('AB Bank', 'bank'),
  ('Bangladesh Commerce Bank', 'bank'),
  ('Bank Asia', 'bank'),
  ('Bengal Commercial Bank', 'bank'),
  ('BRAC Bank', 'bank'),
  ('Citizens Bank', 'bank'),
  ('City Bank', 'bank'),
  ('Community Bank Bangladesh', 'bank'),
  ('Dhaka Bank', 'bank'),
  ('Dutch-Bangla Bank', 'bank'),
  ('Eastern Bank', 'bank'),
  ('IFIC Bank', 'bank'),
  ('Jamuna Bank', 'bank'),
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
  ('SBAC Bank', 'bank'),
  ('Shimanto Bank', 'bank'),
  ('Southeast Bank', 'bank'),
  ('Trust Bank', 'bank'),
  ('United Commercial Bank', 'bank'),
  ('Uttara Bank', 'bank'),
  -- Private Islamic
  ('Al-Arafah Islami Bank', 'bank'),
  ('ICB Islamic Bank', 'bank'),
  ('Islami Bank Bangladesh', 'bank'),
  ('Shahjalal Islami Bank', 'bank'),
  ('Standard Bank', 'bank'),
  -- Foreign commercial
  ('Citibank N.A.', 'bank'),
  ('Commercial Bank of Ceylon', 'bank'),
  ('Habib Bank', 'bank'),
  ('HSBC', 'bank'),
  ('National Bank of Pakistan', 'bank'),
  ('Standard Chartered Bank', 'bank'),
  ('State Bank of India', 'bank'),
  ('Woori Bank', 'bank'),
  -- Non-scheduled
  ('Ansar VDP Unnayan Bank', 'bank'),
  ('Grameen Bank', 'bank'),
  ('Jubilee Bank', 'bank'),
  ('Karmashangosthan Bank', 'bank'),
  ('Palli Sanchay Bank', 'bank'),
  -- Mobile banking (MFS)
  ('bKash', 'mfs'),
  ('Nagad', 'mfs'),
  ('Rocket', 'mfs'),
  ('Upay', 'mfs'),
  ('Tap', 'mfs'),
  ('Islami Bank mCash', 'mfs'),
  ('MYCash', 'mfs'),
  ('FirstCash', 'mfs'),
  ('OK Wallet', 'mfs'),
  ('RupaliCash', 'mfs'),
  ('TeleCash', 'mfs'),
  ('Islamic Wallet', 'mfs'),
  ('Meghna Pay', 'mfs'),
  ('Lenden', 'mfs')
ON CONFLICT DO NOTHING;
