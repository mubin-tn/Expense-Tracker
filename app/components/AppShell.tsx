"use client";

import { ReactNode, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import DataProvider, { useData } from "./DataProvider";
import { CloseOnBack } from "./Modal";
import { LogoutIcon, MoonIcon } from "./Icons";
import { timingsUrl, usePrayerLocation, zonedNow, type PrayerLocation } from "../lib/prayerLocation";

const tabs = [
  { href: "/", label: "Balance Summary" },
  { href: "/loans", label: "Loan Summary" },
  { href: "/banks", label: "Banks & MFS" },
  { href: "/transactions", label: "Transactions" },
  { href: "/prayers", label: "Prayers" },
  { href: "/quran", label: "Quran" },
];

/** Sub-pages listed under their section in the ☰ menu. */
const subPages: Record<string, string> = {
  "/prayers": "Prayer tracker",
  "/prayers/zikr": "Zikr",
  "/quran/read": "আল কুরআন",
  "/quran/hifz": "হিফজুল কুরআন",
  "/quran/word-by-word": "শব্দে শব্দে",
};

/** A tab stays active on its sub-pages, e.g. /quran/hifz for /quran. */
const isActive = (pathname: string, href: string) =>
  pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));

/** The next prayer in the chosen city (prayer page settings), on its own clock. */
async function loadNextPrayer(location: PrayerLocation): Promise<string> {
  try {
    // Today in the city: ask for the device's date first, then check it against the city's time zone.
    const fetchDay = async (day: string) => {
      const [year, month, date] = day.split("-");
      const response = await fetch(timingsUrl(`${date}-${month}-${year}`, location));
      const data = await response.json();
      const timings = data?.data?.timings as Record<string, string> | undefined;
      if (!timings) throw new Error("Prayer times unavailable");
      return { timings, zone: typeof data?.data?.meta?.timezone === "string" ? data.data.meta.timezone as string : undefined };
    };
    let day = zonedNow().date;
    let { timings, zone } = await fetchDay(day);
    const here = zonedNow(zone);
    if (here.date !== day) {
      day = here.date;
      ({ timings, zone } = await fetchDay(day));
    }
    const nowMinutes = here.minute;

    const upcoming = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"].map((name) => {
      const time = timings[name].split(" ")[0];
      const [hour, minute] = time.split(":").map(Number);
      return { name, hour, minute, minutes: hour * 60 + minute };
    }).find((prayer) => prayer.minutes > nowMinutes);

    if (!upcoming) return `Fajr · Tomorrow · ${location.city}`;
    // Friday there: Dhuhr is Jummah.
    if (upcoming.name === "Dhuhr" && new Date(`${day}T12:00:00`).getDay() === 5) upcoming.name = "Jummah";
    const displayTime = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" })
      .format(new Date(2000, 0, 1, upcoming.hour, upcoming.minute));
    return `${upcoming.name} · ${displayTime} · ${location.city}`;
  } catch {
    return "Prayer times unavailable";
  }
}

function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { openAdd } = useData();
  const [prayerStatus, setPrayerStatus] = useState("Next prayer loading...");

  const prayerLocation = usePrayerLocation();
  useEffect(() => {
    let current = true;
    loadNextPrayer(prayerLocation).then((status) => current && setPrayerStatus(status));
    return () => { current = false; };
  }, [prayerLocation]);

  // Once the page tabs scroll out of view, a ☰ button stays in the corner;
  // it opens the whole menu over the page, so you keep your place.
  const tabsRef = useRef<HTMLElement>(null);
  const [tabsGone, setTabsGone] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    const tabsEl = tabsRef.current;
    if (!tabsEl) return;
    const observer = new IntersectionObserver(([entry]) => setTabsGone(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    observer.observe(tabsEl);
    return () => observer.disconnect();
  }, []);
  useEffect(() => setMenuOpen(false), [pathname]);
  useEffect(() => {
    if (!tabsGone) setMenuOpen(false);
  }, [tabsGone]);

  // Prayer and Quran pages have nothing to do with money.
  const hideAddButton = ["/prayers", "/quran"].some((path) => pathname === path || pathname.startsWith(`${path}/`));

  const addButton = (
    <button className="primary addTransactionButton" onClick={() => { setMenuOpen(false); openAdd(); }} aria-label="Add transaction" title="Add transaction">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 3h9l4 4v6" />
        <path d="M15 3v4h4" />
        <path d="M6 3v18h8" />
        <path d="M9 9h4M9 13h5M9 17h3" />
        <path d="M19 16v6M16 19h6" />
      </svg>
      <span>Add transaction</span>
    </button>
  );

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
            <div className="prayerStatus" title={`Next prayer time in ${prayerLocation.city}`}>
              <span className="prayerIcon" aria-hidden="true"><MoonIcon size={18} /></span>
              <div>
                <small>Next prayer</small>
                <strong>{prayerStatus}</strong>
              </div>
            </div>
          )}
          <div className="accountActions">
            <UserMenu />
            {!hideAddButton && addButton}
          </div>
        </div>
      </header>

      <nav className="pageTabs" aria-label="Dashboard pages" ref={tabsRef}>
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

      {tabsGone && (
        <button
          type="button"
          className={menuOpen ? "menuFab open" : "menuFab"}
          onClick={() => setMenuOpen((open) => !open)}
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            {menuOpen ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      )}

      {menuOpen && (
        <>
          <CloseOnBack onClose={() => setMenuOpen(false)} />
          <div className="menuSheetBackdrop" onClick={() => setMenuOpen(false)} />
          <nav className="menuSheet" aria-label="Menu">
            {tabs.map((tab) => {
              const subs = Object.entries(subPages).filter(([href]) => href.startsWith(`${tab.href}/`) || (href === tab.href && tab.href !== "/"));
              const active = isActive(pathname, tab.href);
              return (
                <div key={tab.href} className={active ? "menuSheetGroup active" : "menuSheetGroup"}>
                  {subs.length ? (
                    <>
                      <span className="menuSheetTitle">{tab.label}</span>
                      <div className="menuSheetSubs">
                        {subs.map(([href, label]) => (
                          <button key={href} type="button" className={pathname === href ? "active" : ""} onClick={() => router.push(href)}>{label}</button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <button type="button" className="menuSheetLink" onClick={() => router.push(tab.href)}>{tab.label}</button>
                  )}
                </div>
              );
            })}
            {!hideAddButton && <div className="menuSheetAdd">{addButton}</div>}
          </nav>
        </>
      )}

      {children}
    </main>
  );
}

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
