"use client";

import { ReactNode, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import DataProvider, { useData } from "./DataProvider";
import { LogoutIcon, MoonIcon } from "./Icons";

const tabs = [
  { href: "/", label: "Balance Summary" },
  { href: "/loans", label: "Loan Summary" },
  { href: "/banks", label: "Banks & MFS" },
  { href: "/transactions", label: "Transactions" },
  { href: "/prayers", label: "Prayers" },
  { href: "/quran", label: "Quran" },
];

/** A tab stays active on its sub-pages, e.g. /quran/hifz for /quran. */
const isActive = (pathname: string, href: string) =>
  pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));

async function loadNextPrayer(): Promise<string> {
  try {
    const today = new Date();
    const date = `${String(today.getDate()).padStart(2, "0")}-${String(today.getMonth() + 1).padStart(2, "0")}-${today.getFullYear()}`;
    const response = await fetch(
      `https://api.aladhan.com/v1/timingsByCity/${date}?city=Dhaka&country=Bangladesh&method=3`
    );
    const data = await response.json();
    const timings = data?.data?.timings as Record<string, string> | undefined;
    if (!timings) throw new Error("Prayer times unavailable");

    const nowParts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Dhaka",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date());
    const nowValues = Object.fromEntries(nowParts.map((part) => [part.type, part.value]));
    const nowMinutes = Number(nowValues.hour) * 60 + Number(nowValues.minute);

    const upcoming = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"].map((name) => {
      const time = timings[name].split(" ")[0];
      const [hour, minute] = time.split(":").map(Number);
      return { name, hour, minute, minutes: hour * 60 + minute };
    }).find((prayer) => prayer.minutes > nowMinutes);

    if (!upcoming) return "Fajr · Tomorrow · Dhaka";
    // Friday in Dhaka: Dhuhr is Jummah.
    const weekday = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Dhaka", weekday: "short" }).format(new Date());
    if (upcoming.name === "Dhuhr" && weekday === "Fri") upcoming.name = "Jummah";
    const displayTime = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" })
      .format(new Date(2000, 0, 1, upcoming.hour, upcoming.minute));
    return `${upcoming.name} · ${displayTime} · Dhaka`;
  } catch {
    return "Prayer times unavailable";
  }
}

function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { openAdd } = useData();
  const [prayerStatus, setPrayerStatus] = useState("Next prayer loading...");

  useEffect(() => {
    loadNextPrayer().then(setPrayerStatus);
  }, []);

  // Prayer and Quran pages have nothing to do with money.
  const hideAddButton = ["/prayers", "/quran"].some((path) => pathname === path || pathname.startsWith(`${path}/`));

  return (
    <main className="dashboard">
      <header className="topbar">
        <div>
          <span className="brandMark">ET</span>
          <div>
            <strong className="brandName">Expense Tracker</strong>
            <small>Personal finance dashboard</small>
          </div>
        </div>
        <div className="topbarActions">
          {pathname === "/" && (
            <div className="prayerStatus" title="Next prayer time in Dhaka">
              <span className="prayerIcon" aria-hidden="true"><MoonIcon size={18} /></span>
              <div>
                <small>Next prayer</small>
                <strong>{prayerStatus}</strong>
              </div>
            </div>
          )}
          <div className="accountActions">
            <UserMenu />
            {!hideAddButton && (
              <button className="primary addTransactionButton" onClick={() => openAdd()} aria-label="Add transaction" title="Add transaction">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M6 3h9l4 4v6" />
                  <path d="M15 3v4h4" />
                  <path d="M6 3v18h8" />
                  <path d="M9 9h4M9 13h5M9 17h3" />
                  <path d="M19 16v6M16 19h6" />
                </svg>
                <span>Add transaction</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <nav className="pageTabs" aria-label="Dashboard pages">
        <div className="tabList">
          {tabs.map((tab) => (
            <button
              key={tab.href}
              type="button"
              className={isActive(pathname, tab.href) ? "tab active" : "tab"}
              onClick={() => router.push(tab.href)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </nav>

      {children}
    </main>
  );
}

/** Signed-in user's name and a Log out button. */
function UserMenu() {
  const { data: session } = authClient.useSession();
  const [busy, setBusy] = useState(false);
  if (!session) return null;

  async function logOut() {
    setBusy(true);
    await authClient.signOut();
    window.location.href = "/sign-in";
  }

  return (
    <div className="userMenu">
      <span className="userName" title={session.user.email}>{session.user.name}</span>
      <button type="button" className="logoutButton" onClick={logOut} disabled={busy} aria-label="Log out" title="Log out">
        <LogoutIcon />
      </button>
    </div>
  );
}

export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // The sign-in page has no header, tabs or user data.
  if (pathname === "/sign-in") return <>{children}</>;

  return (
    <DataProvider>
      <Shell>{children}</Shell>
    </DataProvider>
  );
}
