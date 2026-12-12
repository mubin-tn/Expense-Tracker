-- Moving money between your own accounts is not income or spending.
-- Cash Withdraw / Cash Deposit used to be saved as Money Out / Money In.
UPDATE "Expense" SET "moneyIn" = 0, "moneyOut" = 0
WHERE "type" IN ('Cash Withdraw', 'Cash Deposit', 'Bank to Bank Transfer',
                 'MFS to Bank', 'MFS to Cash', 'MFS to MFS', 'Cash to MFS', 'Bank to MFS')
  AND ("moneyIn" <> 0 OR "moneyOut" <> 0);
