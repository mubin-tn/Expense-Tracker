"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import TransactionFiltersProvider from "./TransactionFilters";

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
      {children}
    </TransactionFiltersProvider>
  );
}
