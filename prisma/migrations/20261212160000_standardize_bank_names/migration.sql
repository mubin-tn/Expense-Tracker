-- Use the standard names from the FinancialInstitution list instead of the
-- older "… Ltd" spellings, everywhere they are stored.
CREATE TEMP TABLE "_rename" ("oldName" TEXT, "newName" TEXT, "kind" TEXT) ON COMMIT DROP;
INSERT INTO "_rename" VALUES
  ('Dutch Bangla Bank Ltd', 'Dutch-Bangla Bank', 'bank'),
  ('Eastern Bank Ltd', 'Eastern Bank', 'bank');

-- Transactions
UPDATE "Expense" e SET "sourceBank" = r."newName" FROM "_rename" r WHERE e."sourceBank" = r."oldName";
UPDATE "Expense" e SET "destinationBank" = r."newName" FROM "_rename" r WHERE e."destinationBank" = r."oldName";

-- A user who already has the standard name: keep that account (and the default
-- flag), drop the old one.
UPDATE "BankAccount" b SET "isDefault" = true
FROM "_rename" r, "BankAccount" o
WHERE b."name" = r."newName" AND o."name" = r."oldName"
  AND o."userId" IS NOT DISTINCT FROM b."userId" AND o."isDefault";
DELETE FROM "BankAccount" o
USING "_rename" r, "BankAccount" b
WHERE o."name" = r."oldName" AND b."name" = r."newName" AND o."userId" IS NOT DISTINCT FROM b."userId";

-- Everyone else: rename the account in place.
UPDATE "BankAccount" b SET "name" = r."newName" FROM "_rename" r WHERE b."name" = r."oldName";

-- The old spellings leave the pick list.
DELETE FROM "FinancialInstitution" f USING "_rename" r WHERE f."name" = r."oldName" AND f."kind" = r."kind";
