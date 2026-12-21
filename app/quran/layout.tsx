"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import QuranProvider from "./QuranProvider";

const subTabs = [
  { href: "/quran/read", label: "আল কুরআন" },
  { href: "/quran/hifz", label: "হিফজুল কুরআন" },
  { href: "/quran/word-by-word", label: "শব্দে শব্দে" },
];

export default function QuranLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <QuranProvider>
      <nav className="quranSubTabs" aria-label="Quran views">
        {subTabs.map((tab) => (
          <Link key={tab.href} href={tab.href} className={pathname === tab.href ? "quranSubTab active" : "quranSubTab"}>
            {tab.label}
          </Link>
        ))}
      </nav>
      {children}
    </QuranProvider>
  );
}
