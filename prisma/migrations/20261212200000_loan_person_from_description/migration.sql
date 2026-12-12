-- Older loan rows without a Lender / Borrower were grouped by their description.
-- Store that as the person, so every loan row names its person the same way.
UPDATE "Expense"
SET "person" = btrim("title")
WHERE "type" IN ('Loan Taken', 'Loan Repayment', 'Loan Given', 'Loan Returned')
  AND btrim("person") = ''
  AND btrim("title") <> '';

-- And put those people in each owner's lender / borrower list.
INSERT INTO "LoanPerson" ("name", "userId")
SELECT DISTINCT btrim(e."person"), e."userId"
FROM "Expense" e
WHERE e."type" IN ('Loan Taken', 'Loan Repayment', 'Loan Given', 'Loan Returned')
  AND btrim(e."person") <> ''
  AND NOT EXISTS (
    SELECT 1 FROM "LoanPerson" p
    WHERE p."name" = btrim(e."person") AND p."userId" IS NOT DISTINCT FROM e."userId"
  );
