"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import TransactionFiltersProvider, { useTransactionFilters } from "./TransactionFilters";
import { downloadCsv } from "./exportCsv";
import { getLocalDateString } from "../lib/utils";

const subTabs = [
  { href: "/transactions", label: "All transactions" },
  { href: "/transactions/daily", label: "Day by day" },
];

/** Sub-tabs share one set of filters, so switching tabs keeps them. */
export default function TransactionsLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <TransactionFiltersProvider>
      <nav className="quranSubTabs" aria-label="Transaction views">
        {subTabs.map((tab) => (
          <Link key={tab.href} href={tab.href} className={pathname === tab.href ? "quranSubTab active" : "quranSubTab"}>
            {tab.label}
          </Link>
        ))}
      </nav>
      <SearchBar />
      {children}
    </TransactionFiltersProvider>
  );
}

/** Search box and CSV export for the filtered transactions. */
function SearchBar() {
  const { search, setSearch, transactions, periodLabel } = useTransactionFilters();
  return (
    <section className="controls bsToolbar txnToolbar">
      <label className="txnSearch">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
        </svg>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search description, notes, category, bank…"
          aria-label="Search transactions"
        />
      </label>
      <button
        type="button"
        className="secondaryButton bsToolbarAction"
        onClick={() => downloadCsv(transactions, `transactions-${getLocalDateString()}`)}
        disabled={!transactions.length}
        title={`Download the ${transactions.length} transactions shown (${periodLabel}) as a CSV file for Excel`}
      >
        Export CSV
      </button>
    </section>
  );
}
