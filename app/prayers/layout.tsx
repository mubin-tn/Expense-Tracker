"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const subTabs = [
  { href: "/prayers", label: "Prayer tracker" },
  { href: "/prayers/zikr", label: "Zikr" },
];

export default function PrayersLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <>
      <nav className="quranSubTabs" aria-label="Prayer views">
        {subTabs.map((tab) => (
          <Link key={tab.href} href={tab.href} className={pathname === tab.href ? "quranSubTab active" : "quranSubTab"}>
            {tab.label}
          </Link>
        ))}
      </nav>
      {children}
    </>
  );
}
