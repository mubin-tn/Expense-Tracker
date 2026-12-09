"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type Expense = {
  id: number;
  title: string;
  amount: number;
  type: string;
  category: string;
  account: string;
  moneyIn: number;
  moneyOut: number;
  notes: string;
  person?: string;
  sourceBank?: string;
  destinationBank?: string;
  createdAt: string;
};

const demoExpenses: Expense[] = [];

const categories = [
  "Salary",
  "Business Income",
  "Gift Received",
  "Other Income",
  "Food & Groceries",
  "Rent / Housing",
  "Utilities (Electric, Water, Internet)",
  "Transport / Fuel",
  "Phone",
  "Health",
  "Education",
  "Clothing",
  "Shopping",
  "Entertainment",
  "Family & Gifts",
  "Bank Fees",
  "Loan Interest",
  "Loan Taken",
  "Loan Repayment",
  "Loan Given",
  "Loan Returned",
  "Cash Withdraw",
  "Cash Deposit",
  "Bank to Bank Transfer",
  "Personal Expenses",
  "Reserve",
  "Personal Fooding",
  "Other Expense",
];
const getLocalDateString = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
};

const money = (value: number) =>
  value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const loanPeople: string[] = [];

type PeriodOption = "currentMonth" | "lastMonth" | "last2Months" | "lastQuarter" | "currentQuarter" | "lastYear" | "currentYear";

const periodOptions: { value: PeriodOption; label: string }[] = [
  { value: "currentMonth", label: "Current month" },
  { value: "lastMonth", label: "Last month" },
  { value: "last2Months", label: "Last 2 months" },
  { value: "lastQuarter", label: "Last quarter" },
  { value: "currentQuarter", label: "Current quarter" },
  { value: "lastYear", label: "Last year" },
  { value: "currentYear", label: "Current year" },
];

const getPeriodRange = (period: PeriodOption, referenceYear = new Date().getFullYear()) => {
  const now = new Date();
  const year = period === "currentYear" ? referenceYear : now.getFullYear();
  const month = now.getMonth();

  if (period === "lastMonth") {
    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 0, 23, 59, 59, 999);
    return { start, end, label: start.toLocaleDateString("en-US", { month: "long", year: "numeric" }) };
  }
  if (period === "last2Months") {
    const start = new Date(year, month - 2, 1);
    const end = new Date(year, month, 0, 23, 59, 59, 999);
    return { start, end, label: "Last 2 months" };
  }
  if (period === "lastQuarter" || period === "currentQuarter") {
    const currentQuarterStart = Math.floor(month / 3) * 3;
    const quarterStartMonth = period === "currentQuarter" ? currentQuarterStart : currentQuarterStart - 3;
    const start = new Date(year, quarterStartMonth, 1);
    const end = period === "currentQuarter"
      ? new Date(year, quarterStartMonth + 3, 0, 23, 59, 59, 999)
      : new Date(year, currentQuarterStart, 0, 23, 59, 59, 999);
    const quarter = Math.floor(start.getMonth() / 3) + 1;
    return { start, end, label: `Q${quarter} ${start.getFullYear()}` };
  }
  if (period === "lastYear") {
    return {
      start: new Date(year - 1, 0, 1),
      end: new Date(year - 1, 11, 31, 23, 59, 59, 999),
      label: String(year - 1),
    };
  }

  if (period === "currentMonth") {
    const start = new Date(year, month, 1);
    const end = new Date(year, month + 1, 0, 23, 59, 59, 999);
    return { start, end, label: start.toLocaleDateString("en-US", { month: "long", year: "numeric" }) };
  }

  return {
    start: new Date(year, 0, 1),
    end: new Date(year, 11, 31, 23, 59, 59, 999),
    label: String(year),
  };
};

type DashboardTab = "all" | "loans" | "banks" | "transactions" | "prayers";

type PrayerStatus = "mosque" | "jamat" | "alone" | "kaja" | "no" | "na";

type PrayerRecord = {
  id: number;
  date: string;
  fajr: PrayerStatus | "";
  dhuhr: PrayerStatus | "";
  asr: PrayerStatus | "";
  maghrib: PrayerStatus | "";
  isha: PrayerStatus | "";
};

type PrayerPeriod = "last40" | "currentMonth" | "lastMonth" | "lastQuarter" | "currentQuarter" | "last6Months" | "lastYear" | "currentYear";

const prayerPeriodOptions: { value: PrayerPeriod; label: string }[] = [
  { value: "last40", label: "Last 40 days" },
  { value: "currentMonth", label: "Current month" },
  { value: "lastMonth", label: "Last month" },
  { value: "lastQuarter", label: "Last quarter" },
  { value: "currentQuarter", label: "Current quarter" },
  { value: "last6Months", label: "Last 6 months" },
  { value: "lastYear", label: "Last year" },
  { value: "currentYear", label: "Current year" },
];

export default function Home({ initialTab = "all" }: { initialTab?: DashboardTab }) {
  const router = useRouter();
  const [expenses, setExpenses] = useState<Expense[]>(demoExpenses);
  const [loanPeopleList, setLoanPeopleList] = useState<string[]>(loanPeople);
  const [showPeopleForm, setShowPeopleForm] = useState(false);
  const [newPerson, setNewPerson] = useState("");
  const [bankAccounts, setBankAccounts] = useState<string[]>([]);
  const [showBankForm, setShowBankForm] = useState(false);
  const [newBank, setNewBank] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodOption>("currentYear");
  const [form, setForm] = useState({
    title: "",
    amount: "",
    type: "Expense",
    category: "Other Expense",
    account: "Cash",
    date: getLocalDateString(),
    notes: "",
    person: "",
    sourceBank: "",
    destinationBank: "",
  });
  const [activeTab, setActiveTab] = useState<DashboardTab>(initialTab);
  const [selectedBank, setSelectedBank] = useState("All Banks");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loanPage, setLoanPage] = useState(1);
  const [loanPageSize, setLoanPageSize] = useState(10);
  const [bankPage, setBankPage] = useState(1);
  const [bankPageSize, setBankPageSize] = useState(10);
  const [prayerStatus, setPrayerStatus] = useState("Next prayer loading...");
  const [selectedLoanPerson, setSelectedLoanPerson] = useState<string | null>(null);
  const [selectedTransactionBank, setSelectedTransactionBank] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState(getLocalDateString());
  const [prayerTimes, setPrayerTimes] = useState<Record<string, string> | null>(null);
  const [prayerRecords, setPrayerRecords] = useState<PrayerRecord[]>([]);
  const [prayerPeriod, setPrayerPeriod] = useState<PrayerPeriod>("last40");
  const [prayerSaving, setPrayerSaving] = useState(false);
  const [showPrayerHistory, setShowPrayerHistory] = useState(false);

  function navigateTab(tab: DashboardTab) {
    setActiveTab(tab);
    const routes: Record<DashboardTab, string> = {
      all: "/",
      loans: "/loans",
      banks: "/banks",
      transactions: "/transactions",
      prayers: "/prayers",
    };
    router.push(routes[tab]);
  }

  async function load() {
    try {
      const response = await fetch("/api/expenses");
      const data = await response.json();
      if (Array.isArray(data) && data.length) setExpenses(data);
    } catch {
      /* keep demo data */
    }
  }

  async function loadPeople() {
    try {
      const response = await fetch("/api/loan-people");
      const data = await response.json();
      if (Array.isArray(data)) {
        setLoanPeopleList(Array.from(new Set([
          ...loanPeople,
          ...data.map((person: { name: string }) => person.name),
        ])));
      }
    } catch {
      /* keep starter people */
    }
  }

  async function loadBanks() {
    try {
      const response = await fetch("/api/bank-accounts");
      const data = await response.json();
      if (Array.isArray(data)) {
        setBankAccounts(Array.from(new Set(data.map((bank: { name: string }) => bank.name))));
      }
    } catch {
      /* keep default bank */
    }
  }

  async function loadNextPrayer() {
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

      const prayers = [
        ["Fajr", timings.Fajr],
        ["Dhuhr", timings.Dhuhr],
        ["Asr", timings.Asr],
        ["Maghrib", timings.Maghrib],
        ["Isha", timings.Isha],
      ] as [string, string][];

      const upcoming = prayers.map(([name, time]) => {
        const cleanTime = time.split(" ")[0];
        const [hour, minute] = cleanTime.split(":").map(Number);
        return { name, time: cleanTime, minutes: hour * 60 + minute };
      }).find((prayer) => prayer.minutes > nowMinutes);

      if (upcoming) {
        const [hour, minute] = upcoming.time.split(":").map(Number);
        const displayTime = new Intl.DateTimeFormat("en-US", {
          hour: "numeric",
          minute: "2-digit",
        }).format(new Date(2000, 0, 1, hour, minute));
        setPrayerStatus(`${upcoming.name} · ${displayTime} · Dhaka`);
      } else {
        setPrayerStatus("Fajr · Tomorrow · Dhaka");
      }
    } catch {
      setPrayerStatus("Prayer times unavailable");
    }
  }

  async function loadPrayerRecords() {
    try {
      const response = await fetch("/api/prayers");
      const data = await response.json();
      if (Array.isArray(data)) setPrayerRecords(data);
    } catch {
      /* keep local state */
    }
  }

  async function loadPrayerTimes(dateValue: string) {
    try {
      const [year, month, day] = dateValue.split("-");
      const response = await fetch(
        `https://api.aladhan.com/v1/timingsByCity/${day}-${month}-${year}?city=Dhaka&country=Bangladesh&method=3`
      );
      const data = await response.json();
      const timings = data?.data?.timings as Record<string, string> | undefined;
      if (!timings) throw new Error("Prayer times unavailable");
      setPrayerTimes(Object.fromEntries(["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha", "Sunrise"].map((name) => [name, timings[name]?.split(" ")[0] ?? ""])));
    } catch {
      setPrayerTimes(null);
    }
  }

  async function savePrayerStatus(prayer: "fajr" | "dhuhr" | "asr" | "maghrib" | "isha", status: PrayerStatus) {
    setPrayerSaving(true);
    const current = prayerRecords.find((record) => record.date.slice(0, 10) === selectedDate);
    const body = {
      date: selectedDate,
      fajr: prayer === "fajr" ? status : current?.fajr ?? "",
      dhuhr: prayer === "dhuhr" ? status : current?.dhuhr ?? "",
      asr: prayer === "asr" ? status : current?.asr ?? "",
      maghrib: prayer === "maghrib" ? status : current?.maghrib ?? "",
      isha: prayer === "isha" ? status : current?.isha ?? "",
    };
    try {
      const response = await fetch("/api/prayers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const saved = await response.json();
      if (saved?.id) {
        setPrayerRecords((records) => {
          const normalized = { ...saved, date: String(saved.date).slice(0, 10) } as PrayerRecord;
          return [normalized, ...records.filter((record) => record.date.slice(0, 10) !== selectedDate)];
        });
      }
    } finally {
      setPrayerSaving(false);
    }
  }

  useEffect(() => {
    load();
    loadPeople();
    loadBanks();
    loadNextPrayer();
    loadPrayerRecords();

    loadPrayerTimes(selectedDate);

    const params = new URLSearchParams(window.location.search);
    const page = Number(params.get("page"));
    const size = Number(params.get("pageSize"));
    setCurrentPage(Number.isFinite(page) && page > 0 ? page : 1);
    setPageSize([10, 25, 50, 100].includes(size) ? size : 10);

    const onPopState = () => {
      const nextParams = new URLSearchParams(window.location.search);
      const nextPage = Number(nextParams.get("page"));
      const nextSize = Number(nextParams.get("pageSize"));
      setCurrentPage(Number.isFinite(nextPage) && nextPage > 0 ? nextPage : 1);
      setPageSize([10, 25, 50, 100].includes(nextSize) ? nextSize : 10);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    loadPrayerTimes(selectedDate);
  }, [selectedDate]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (form.account === "Bank" && bankAccounts.length > 0 && !form.destinationBank && !form.sourceBank) return;
    const method = editingId === null ? "POST" : "PATCH";
    const url = editingId === null ? "/api/expenses" : `/api/expenses/${editingId}`;
    await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setForm({
      title: "",
      amount: "",
      type: "Expense",
      category: "Other Expense",
      account: "Cash",
      date: getLocalDateString(),
      notes: "",
      person: "",
      sourceBank: "",
      destinationBank: "",
    });
    setEditingId(null);
    setShowForm(false);
    load();
  }

  async function remove(id: number) {
    await fetch(`/api/expenses/${id}`, { method: "DELETE" });
    setExpenses((items) => items.filter((item) => item.id !== id));
  }

  const periodRange = useMemo(() => getPeriodRange(selectedPeriod), [selectedPeriod]);
  const yearExpenses = useMemo(
    () => expenses.filter((item) => {
      const date = new Date(item.createdAt);
      if (selectedPeriod === "currentYear") return date.getFullYear() === selectedYear;
      return date >= periodRange.start && date <= periodRange.end;
    }),
    [expenses, selectedPeriod, selectedYear, periodRange]
  );
  const income = yearExpenses.reduce(
    (sum, item) => sum + (item.moneyIn || (["Income", "Loan Taken", "Loan Returned"].includes(item.type) ? item.amount : 0)),
    0
  );
  const expense = yearExpenses.reduce(
    (sum, item) => sum + (item.moneyOut || (["Expense", "Loan Repayment", "Loan Given"].includes(item.type) ? item.amount : 0)),
    0
  );
  const loansStillOwed = expenses.reduce((sum, item) => {
    if (item.type === "Loan Taken") return sum + item.amount;
    if (item.type === "Loan Repayment") return sum - item.amount;
    return sum;
  }, 0);
  const loansOwedToMe = expenses.reduce((sum, item) => {
    if (item.type === "Loan Given") return sum + item.amount;
    if (item.type === "Loan Returned") return sum - item.amount;
    return sum;
  }, 0);

  const bank = yearExpenses.reduce((sum, item) => {
    if (item.type === "Cash Withdraw") return sum - item.amount;
    if (item.type === "Cash Deposit") return sum + item.amount;
    if (item.type === "Loan Taken" || item.type === "Income") return item.account === "Bank" ? sum + item.amount : sum;
    if (item.type === "Loan Repayment" || item.type === "Loan Given" || item.type === "Expense") return item.account === "Bank" ? sum - item.amount : sum;
    if (item.type === "Loan Returned") return item.account === "Bank" ? sum + item.amount : sum;
    return sum;
  }, 0);

  const cash = yearExpenses.reduce((sum, item) => {
    if (item.type === "Cash Withdraw") return sum + item.amount;
    if (item.type === "Cash Deposit") return sum - item.amount;
    if (item.type === "Loan Taken" || item.type === "Income" || item.type === "Loan Returned") return item.account !== "Bank" ? sum + item.amount : sum;
    if (item.type === "Loan Repayment" || item.type === "Loan Given" || item.type === "Expense") return item.account !== "Bank" ? sum - item.amount : sum;
    if (item.type === "Bank to Bank Transfer") return sum;
    return sum;
  }, 0);

  const bankSummary = useMemo(() => {
    return bankAccounts.map((bankName) => {
      let moneyIn = 0;
      let moneyOut = 0;

      for (const item of yearExpenses) {
        if (item.type === "Bank to Bank Transfer") {
          if (item.destinationBank === bankName) moneyIn += item.amount;
          if (item.sourceBank === bankName) moneyOut += item.amount;
          continue;
        }
        if (item.type === "Cash Withdraw") {
          if (item.sourceBank === bankName) moneyOut += item.amount;
          continue;
        }
        if (item.type === "Cash Deposit") {
          if (item.destinationBank === bankName) moneyIn += item.amount;
          continue;
        }
        if (item.account === "Bank" && item.moneyIn) moneyIn += item.moneyIn;
        if (item.account === "Bank" && item.moneyOut) moneyOut += item.moneyOut;
      }

      return { name: bankName, moneyIn, moneyOut, net: moneyIn - moneyOut };
    }).filter((row) => selectedBank === "All Banks" || row.name === selectedBank);
  }, [bankAccounts, yearExpenses, selectedBank]);

  const loanSummary = useMemo(() => {
    const people = new Map<string, { name: string; taken: number; repaid: number; given: number; returned: number }>();
    for (const item of expenses) {
      if (!["Loan Taken", "Loan Repayment", "Loan Given", "Loan Returned"].includes(item.type)) continue;
      const name = (item.person || item.title || "Unknown").trim();
      const row = people.get(name) ?? { name, taken: 0, repaid: 0, given: 0, returned: 0 };
      if (item.type === "Loan Taken") row.taken += item.amount;
      if (item.type === "Loan Repayment") row.repaid += item.amount;
      if (item.type === "Loan Given") row.given += item.amount;
      if (item.type === "Loan Returned") row.returned += item.amount;
      people.set(name, row);
    }
    return Array.from(people.values()).map((row) => ({
      ...row,
      owedByMe: row.taken - row.repaid,
      owedToMe: row.given - row.returned,
    })).sort((a, b) => a.name.localeCompare(b.name));
  }, [expenses]);

  const categoryTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    yearExpenses
      .filter((item) => ["Expense", "Loan Repayment", "Loan Given"].includes(item.type))
      .forEach((item) => {
        totals[item.category] = (totals[item.category] ?? 0) + (item.moneyOut || item.amount);
      });
    return Object.entries(totals).sort((a, b) => b[1] - a[1]);
  }, [yearExpenses]);

  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const monthData = months.map((name, index) => {
    const rows = yearExpenses.filter((item) => {
      const date = new Date(item.createdAt);
      return date.getFullYear() === periodRange.start.getFullYear()
        ? date.getMonth() === index
        : date.getFullYear() === periodRange.end.getFullYear() && date.getMonth() === index;
    });
    return {
      name,
      year: periodRange.start.getFullYear(),
      income: rows.reduce((sum, item) => sum + (item.moneyIn || (["Income", "Loan Taken", "Loan Returned"].includes(item.type) ? item.amount : 0)), 0),
      expense: rows.reduce((sum, item) => sum + (item.moneyOut || (["Expense", "Loan Repayment", "Loan Given"].includes(item.type) ? item.amount : 0)), 0),
    };
  }).filter((month) => {
    const index = months.indexOf(month.name);
    return index >= periodRange.start.getMonth() && index <= periodRange.end.getMonth()
      || periodRange.start.getFullYear() !== periodRange.end.getFullYear();
  });

  const chartMaximum = useMemo(() => {
    const highestValue = monthData.reduce(
      (highest, month) => Math.max(highest, month.income, month.expense),
      0
    );
    if (highestValue <= 0) return 100;

    const roughStep = highestValue / 4;
    const magnitude = 10 ** Math.floor(Math.log10(roughStep));
    const normalized = roughStep / magnitude;
    const roundedStep = (normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10) * magnitude;
    return Math.max(roundedStep * 4, 100);
  }, [monthData]);

  function openEdit(item: Expense) {
    const date = new Date(item.createdAt);
    const localDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    setEditingId(item.id);
    setForm({
      title: item.title,
      amount: String(item.amount),
      type: item.type,
      category: item.category,
      account: item.account,
      date: localDate,
      notes: item.notes ?? "",
      person: item.person ?? "",
      sourceBank: item.sourceBank ?? "",
      destinationBank: item.destinationBank ?? "",
    });
    setShowForm(true);
  }

  function openAdd() {
    setEditingId(null);
    setForm({
      title: "",
      amount: "",
      type: "Expense",
      category: "Other Expense",
      account: "Cash",
      date: getLocalDateString(),
      notes: "",
      person: "",
      sourceBank: "",
      destinationBank: "",
    });
    setShowForm(true);
  }

  function openPeopleForm() {
    setShowPeopleForm(true);
  }

  function closePeopleForm() {
    setShowPeopleForm(false);
  }

  async function createPerson(e: FormEvent) {
    e.preventDefault();
    const name = newPerson.trim();
    if (!name) return;
    await fetch("/api/loan-people", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    setLoanPeopleList((people) => Array.from(new Set([...people, name])));
    setForm((current) => ({ ...current, person: name }));
    setNewPerson("");
    setShowPeopleForm(false);
  }

  function openBankForm() {
    setShowBankForm(true);
  }

  function closeBankForm() {
    setShowBankForm(false);
  }

  async function createBank(e: FormEvent) {
    e.preventDefault();
    const name = newBank.trim();
    if (!name) return;
    await fetch("/api/bank-accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    setBankAccounts((banks) => Array.from(new Set([...banks, name])));
    setNewBank("");
  }

  useEffect(() => {
    load();
    loadPeople();
    loadBanks();
  }, []);

  const sortedTransactions = useMemo(
    () => [...yearExpenses].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [yearExpenses]
  );
  const totalPages = Math.max(1, Math.ceil(sortedTransactions.length / pageSize));
  const pagedTransactions = sortedTransactions.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const totalLoanPages = Math.max(1, Math.ceil(loanSummary.length / loanPageSize));
  const pagedLoanSummary = loanSummary.slice((loanPage - 1) * loanPageSize, loanPage * loanPageSize);

  const totalBankPages = Math.max(1, Math.ceil(bankSummary.length / bankPageSize));
  const pagedBankSummary = bankSummary.slice((bankPage - 1) * bankPageSize, bankPage * bankPageSize);

  const loanTransactions = useMemo(
    () => [...expenses]
      .filter((item) => ["Loan Taken", "Loan Repayment", "Loan Given", "Loan Returned"].includes(item.type))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [expenses]
  );
  const loanTotalPages = Math.max(1, Math.ceil(loanTransactions.length / loanPageSize));
  const pagedLoanTransactions = loanTransactions.slice((loanPage - 1) * loanPageSize, loanPage * loanPageSize);

  const bankTransactions = useMemo(
    () => [...expenses]
      .filter((item) => item.account === "Bank" || ["Cash Withdraw", "Cash Deposit", "Bank to Bank Transfer"].includes(item.type))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [expenses]
  );
  const bankTotalPages = Math.max(1, Math.ceil(bankTransactions.length / bankPageSize));
  const pagedBankTransactions = bankTransactions.slice((bankPage - 1) * bankPageSize, bankPage * bankPageSize);

  function updatePagination(page: number, size = pageSize) {
    const safePage = Math.max(1, Math.min(page, Math.max(1, Math.ceil(sortedTransactions.length / size))));
    setCurrentPage(safePage);
    setPageSize(size);

    const params = new URLSearchParams(window.location.search);
    params.set("page", String(safePage));
    params.set("pageSize", String(size));
    window.history.pushState({}, "", `${window.location.pathname}?${params.toString()}`);
  }

  function updateLoanPagination(page: number, size = loanPageSize) {
    const safePage = Math.max(1, Math.min(page, Math.max(1, Math.ceil(loanSummary.length / size))));
    setLoanPage(safePage);
    setLoanPageSize(size);
  }

  function updateBankPagination(page: number, size = bankPageSize) {
    const safePage = Math.max(1, Math.min(page, Math.max(1, Math.ceil(bankSummary.length / size))));
    setBankPage(safePage);
    setBankPageSize(size);
  }

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  useEffect(() => {
    if (loanPage > totalLoanPages) setLoanPage(totalLoanPages);
  }, [loanPage, totalLoanPages]);

  useEffect(() => {
    if (bankPage > totalBankPages) setBankPage(totalBankPages);
  }, [bankPage, totalBankPages]);

  useEffect(() => {
    if (!showForm && !showPeopleForm && !showBankForm && !selectedLoanPerson && !selectedTransactionBank && !showPrayerHistory) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [showForm, showPeopleForm, showBankForm, selectedLoanPerson, selectedTransactionBank, showPrayerHistory]);

  useEffect(() => {
    if (showForm) {
      const frame = window.requestAnimationFrame(() => {
        document.querySelector(".transactionForm")?.scrollTo({ top: 0 });
      });
      return () => window.cancelAnimationFrame(frame);
    }
  }, [showForm]);

  useEffect(() => {
    if (form.account !== "Bank" || bankAccounts.length !== 1) return;

    const onlyBank = bankAccounts[0];
    if (form.sourceBank === onlyBank && form.destinationBank === onlyBank) return;

    setForm((current) => ({
      ...current,
      sourceBank: onlyBank,
      destinationBank: onlyBank,
    }));
  }, [form.account, bankAccounts]);

  const pieColors = [
    "#4e79a7", "#f28e2b", "#e15759", "#76b7b2", "#59a14f",
    "#edc949", "#af7aa1", "#ff9da7", "#9c755f", "#bab0ac",
    "#6b77a4", "#b07aa1",
  ];

  const pieChart = useMemo(() => {
    const total = categoryTotals.reduce((sum, [, value]) => sum + value, 0);
    if (!total) return { total: 0, gradient: "conic-gradient(#e5e9ef 0 100%)", rows: [] };

    let cumulative = 0;
    const rows = categoryTotals.map(([name, value], index) => {
      const percentage = (value / total) * 100;
      const start = cumulative;
      cumulative += percentage;
      return {
        name,
        value,
        percentage,
        color: pieColors[index % pieColors.length],
        start,
        end: cumulative,
      };
    });

    const gradient = `conic-gradient(${rows.map((row) =>
      `${row.color} ${row.start.toFixed(2)}% ${row.end.toFixed(2)}%`
    ).join(", ")})`;

    return { total, gradient, rows };
  }, [categoryTotals]);

  const filteredPrayerRecords = useMemo(() => {
    const now = new Date();
    const start = new Date();
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    if (prayerPeriod === "last40") start.setDate(now.getDate() - 39);
    if (prayerPeriod === "currentMonth") start.setTime(new Date(now.getFullYear(), now.getMonth(), 1).getTime());
    if (prayerPeriod === "lastMonth") {
      start.setTime(new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime());
      end.setTime(new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999).getTime());
    }
    if (prayerPeriod === "lastQuarter") {
      const quarter = Math.floor(now.getMonth() / 3) * 3;
      start.setTime(new Date(now.getFullYear(), quarter - 3, 1).getTime());
      end.setTime(new Date(now.getFullYear(), quarter, 0, 23, 59, 59, 999).getTime());
    }
    if (prayerPeriod === "currentQuarter") {
      const quarterStartMonth = Math.floor(now.getMonth() / 3) * 3;
      start.setTime(new Date(now.getFullYear(), quarterStartMonth, 1).getTime());
    }
    if (prayerPeriod === "last6Months") start.setTime(new Date(now.getFullYear(), now.getMonth() - 5, 1).getTime());
    if (prayerPeriod === "lastYear") {
      start.setTime(new Date(now.getFullYear() - 1, 0, 1).getTime());
      end.setTime(new Date(now.getFullYear() - 1, 11, 31, 23, 59, 59, 999).getTime());
    }
    if (prayerPeriod === "currentYear") start.setTime(new Date(now.getFullYear(), 0, 1).getTime());

    return [...prayerRecords]
      .filter((record) => {
        const date = new Date(`${record.date.slice(0, 10)}T12:00:00`);
        return date >= start && date <= end;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [prayerRecords, prayerPeriod]);

  const selectedPrayerRecord = prayerRecords.find((record) => record.date.slice(0, 10) === selectedDate);

  const selectedBankTransactions = useMemo(
    () => selectedTransactionBank
      ? expenses
          .filter((item) => item.destinationBank === selectedTransactionBank || item.sourceBank === selectedTransactionBank || (item.account === "Bank" && !item.destinationBank && !item.sourceBank))
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      : [],
    [expenses, selectedTransactionBank]
  );

  const selectedLoanTransactions = useMemo(
    () => selectedLoanPerson
      ? expenses
          .filter((item) => ["Loan Taken", "Loan Repayment", "Loan Given", "Loan Returned"].includes(item.type))
          .filter((item) => (item.person || item.title || "Unknown") === selectedLoanPerson)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      : [],
    [expenses, selectedLoanPerson]
  );

  const formatPrayerTime = (time: string) => {
    const [hour, minute] = time.split(":").map(Number);
    if (!Number.isFinite(hour) || !Number.isFinite(minute)) return time;
    return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" })
      .format(new Date(2000, 0, 1, hour, minute));
  };

  const prayerStatusLabel = (status?: PrayerStatus | "") => ({
    mosque: "Mosjid",
    jamat: "Jamat",
    alone: "Alone",
    kaja: "Kaja",
    no: "No",
    na: "N/A",
    "": "—",
  }[status ?? ""]);

  return (
    <main className="dashboard">
      <header className="topbar">
        <div>
          <span className="brandMark">ET</span>
          <div>
            <strong>Expense Tracker</strong>
            <small>Personal finance dashboard</small>
          </div>
        </div>
        <div className="topbarActions">
          {activeTab === "all" && (
            <div className="prayerStatus" title="Next prayer time in Dhaka">
              <span className="prayerIcon" aria-hidden="true">☾</span>
              <div>
                <small>Next prayer</small>
                <strong>{prayerStatus}</strong>
              </div>
            </div>
          )}
          <button className="primary" onClick={openAdd}>+ Add transaction</button>
        </div>
      </header>

      <nav className="pageTabs" aria-label="Dashboard pages">
        <div className="tabList">
          <button type="button" className={activeTab === "all" ? "tab active" : "tab"} onClick={() => navigateTab("all")}>Balance Summary</button>
          <button type="button" className={activeTab === "loans" ? "tab active" : "tab"} onClick={() => navigateTab("loans")}>Loan Summary</button>
          <button type="button" className={activeTab === "banks" ? "tab active" : "tab"} onClick={() => navigateTab("banks")}>Banks Summary</button>
          <button type="button" className={activeTab === "transactions" ? "tab active" : "tab"} onClick={() => navigateTab("transactions")}>Transactions</button>
          <button type="button" className={activeTab === "prayers" ? "tab active" : "tab"} onClick={() => navigateTab("prayers")}>Prayers</button>
        </div>
      </nav>

      {activeTab === "all" && (
        <section className="summaryCard">
          <div className="summaryTitle">
            Summary <span>All time</span>
          </div>
          <div className="summaryGrid">
            <div>
              <span>Bank balance</span>
              <strong>{money(0 + bank)}</strong>
            </div>
            <div>
              <span>Cash in hand</span>
              <strong>{money(0 + cash)}</strong>
            </div>
            <div>
              <span>Total money</span>
              <strong>{money(0 + bank + cash)}</strong>
            </div>
            <div>
              <span>Loans still owed</span>
              <strong>{money(loansStillOwed)}</strong>
            </div>
            <div>
              <span>Loans owed to me</span>
              <strong>{money(loansOwedToMe)}</strong>
            </div>
            <div className="net">
              <span>Net worth</span>
              <strong>{money(0 + bank + cash - loansStillOwed + loansOwedToMe)}</strong>
            </div>
          </div>
        </section>
      )}

      {activeTab === "loans" && (
        <section className="panel loansSummaryPanel">
          <div className="sectionHeader loanHeader">
            <div>
              <h2>Loans Summary</h2>
              <p>Borrowed and lent amounts grouped by lender or borrower.</p>
            </div>
            <div className="summaryHeaderActions">
              <button className="secondaryButton" type="button" onClick={openPeopleForm}>Manage lenders / borrowers</button>
            </div>
          </div>
          <div className="loanSummaryCards">
            <div><span>Total borrowed</span><strong>{money(expenses.filter((item) => item.type === "Loan Taken").reduce((sum, item) => sum + item.amount, 0))}</strong></div>
            <div><span>Loan repayments</span><strong>{money(expenses.filter((item) => item.type === "Loan Repayment").reduce((sum, item) => sum + item.amount, 0))}</strong></div>
            <div><span>Total lent</span><strong>{money(expenses.filter((item) => item.type === "Loan Given").reduce((sum, item) => sum + item.amount, 0))}</strong></div>
            <div><span>Amounts returned</span><strong>{money(expenses.filter((item) => item.type === "Loan Returned").reduce((sum, item) => sum + item.amount, 0))}</strong></div>
          </div>
          <div className="tableWrap">
            <table>
              <thead><tr><th>Person</th><th>Loan Taken</th><th>Repaid</th><th>I Owe</th><th>Loan Given</th><th>Returned to Me</th><th>Owed to Me</th><th>Status</th><th>View transactions</th></tr></thead>
              <tbody>
                {pagedLoanSummary.map((row) => (
                  <tr key={row.name}>
                    <td><strong>{row.name}</strong></td>
                    <td>{money(row.taken)}</td>
                    <td>{money(row.repaid)}</td>
                    <td className="moneyOut">{row.owedByMe > 0 ? money(row.owedByMe) : "-"}</td>
                    <td>{money(row.given)}</td>
                    <td>{money(row.returned)}</td>
                    <td className="moneyIn">{row.owedToMe > 0 ? money(row.owedToMe) : "-"}</td>
                    <td>{row.owedByMe > 0 && row.owedToMe > 0 ? "Both" : row.owedByMe > 0 ? "I owe" : row.owedToMe > 0 ? "Owes me" : "Settled"}</td>
                    <td><button type="button" className="viewTransactionsButton" onClick={() => setSelectedLoanPerson(row.name)}>View transactions</button></td>
                  </tr>
                ))}
                {!loanSummary.length && <tr><td colSpan={9} className="emptyLoanSummary">No loan transactions yet</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="pagination">
            <label>
              Rows per page
              <select value={loanPageSize} onChange={(e) => updateLoanPagination(1, Number(e.target.value))}>
                {[10, 25, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
            </label>
            <span>{pagedLoanSummary.length ? (loanPage - 1) * loanPageSize + 1 : 0}-{Math.min(loanPage * loanPageSize, pagedLoanSummary.length)} of {pagedLoanSummary.length}</span>
            <button
              className="prevPage"
              onClick={() => updateLoanPagination(loanPage - 1)}
              disabled={loanPage === 1}
            >
              ◀️ Previous
            </button>
            <button
              className="nextPage"
              onClick={() => updateLoanPagination(loanPage + 1)}
              disabled={loanPage === totalLoanPages}
            >
              Next ▶️
            </button>
          </div>
        </section>
      )}

      {activeTab === "all" && (
        <>
          <section className="controls">
            <label>
              View period
              <select
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(e.target.value as PeriodOption)}
              >
                {periodOptions.map((period) => (
                  <option key={period.value} value={period.value}>{period.label}</option>
                ))}
              </select>
            </label>
            {selectedPeriod === "currentYear" && (
              <label>
                Year to show
                <input
                  type="number"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                />
              </label>
            )}
            <span className="periodLabel">{periodRange.label}</span>
          </section>

          <section className="middleGrid">
            <div className="panel monthlyPanel">
              <h2>Month by month <span>({periodRange.label})</span></h2>
              <div className="tableWrap">
                <table>
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th>Income</th>
                      <th>Expenses</th>
                      <th>Saved / Expense</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthData.map((month) => (
                      <tr key={month.name}>
                        <td>
                          {month.name} {month.year}
                        </td>
                        <td>{month.income ? money(month.income) : "-"}</td>
                        <td>{month.expense ? money(month.expense) : "-"}</td>
                        <td>
                          {month.income || month.expense ? money(month.income - month.expense) : "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="panel categoryPanel">
              <h2>
                Spending by category <span>({periodRange.label})</span>
              </h2>
              <div className="categoryList">
                {categoryTotals.length ? (
                  categoryTotals.map(([name, value]) => (
                    <div key={name}>
                      <span>{name}</span>
                      <strong>{money(value)}</strong>
                    </div>
                  ))
                ) : (
                  <p>No spending for current year</p>
                )}
              </div>
            </div>
          </section>

          <section className="chartCard panel">
            <h2>Income vs Expenses</h2>
            <div className="barChart">
              {monthData.map((month) => (
                <div className="barMonth" key={month.name}>
                  <div className="bars">
                    <i
                      className="incomeBar"
                      style={{ height: `${Math.min(100, Math.max(3, (month.income / chartMaximum) * 100))}%` }}
                    />
                    <i
                      className="expenseBar"
                      style={{ height: `${Math.min(100, Math.max(3, (month.expense / chartMaximum) * 100))}%` }}
                    />
                  </div>
                  <span>{month.name.slice(0, 3)}</span>
                </div>
              ))}
            </div>
            <div className="legend">
              <i />Income <i />Expenses
            </div>
          </section>

          <section className="chartCard pieChartCard panel">
            <h2>Expense distribution <span>({periodRange.label})</span></h2>
            {pieChart.total > 0 ? (
              <div className="pieChartContent">
                <div
                  className="pieChart"
                  style={{ background: pieChart.gradient }}
                  role="img"
                  aria-label="Pie chart of expenses by category"
                >
                  <div className="pieChartCenter">
                    <strong>{money(pieChart.total)}</strong>
                    <span>Total expenses</span>
                  </div>
                </div>
                <div className="pieLegend">
                  {pieChart.rows.map((row) => (
                    <div className="pieLegendRow" key={row.name}>
                      <span className="pieColor" style={{ background: row.color }} />
                      <span className="pieName">{row.name}</span>
                      <strong>{row.percentage.toFixed(1)}%</strong>
                      <span className="pieValue">{money(row.value)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="pieEmpty">No expense data for this period</p>
            )}
          </section>
        </>
      )}

      {activeTab === "transactions" && (
        <section className="panel transactionsPanel">
          <div className="sectionHeader">
            <div>
              <h2>Transactions</h2>
              <p>One row per money movement. Fill yellow columns only. Use Data.</p>
            </div>
          </div>
          <div className="tableWrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Type</th>
                  <th>Category</th>
                  <th>Account</th>
                  <th>Money In</th>
                  <th>Money Out</th>
                  <th>Notes</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {pagedTransactions.map((item) => (
                  <tr key={item.id}>
                    <td>{new Date(item.createdAt).toLocaleDateString("en-GB")}</td>
                    <td>{item.title}</td>
                    <td>{item.type}</td>
                    <td>{item.category}</td>
                    <td>{item.account}</td>
                    <td className="moneyIn">{item.moneyIn ? money(item.moneyIn) : ""}</td>
                    <td className="moneyOut">{item.moneyOut ? money(item.moneyOut) : ""}</td>
                    <td>{item.notes}</td>
                    <td>
                      <div className="rowActions">
                        <button
                          className="edit"
                          onClick={() => openEdit(item)}
                          aria-label="Edit transaction"
                        >
                          Edit
                        </button>
                        <button
                          className="delete"
                          onClick={() => remove(item.id)}
                          aria-label="Delete transaction"
                        >
                          ×
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pagination">
            <label>
              Rows per page
              <select value={pageSize} onChange={(e) => updatePagination(1, Number(e.target.value))}>
                {[10, 25, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
            </label>
            <span>{sortedTransactions.length ? (currentPage - 1) * pageSize + 1 : 0}-{Math.min(currentPage * pageSize, sortedTransactions.length)} of {sortedTransactions.length}</span>
            <button
              className="prevPage"
              onClick={() => updatePagination(currentPage - 1)}
              disabled={currentPage === 1}
            >
              ◀️ Previous
            </button>
            <button
              className="nextPage"
              onClick={() => updatePagination(currentPage + 1)}
              disabled={currentPage === totalPages}
            >
              Next ▶️
            </button>
          </div>
        </section>
      )}

      {showForm && (
        <div
          className="modalBackdrop"
          onMouseDown={() => setShowForm(false)}
        >
          <form
            className="transactionForm"
            onSubmit={save}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="formHead">
              <h2>{editingId !== null ? "Edit transaction" : "New transaction"}</h2>
              <button type="button" onClick={() => setShowForm(false)}>
                ×
              </button>
            </div>
            <label>
              Description
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
            </label>
            <div className="formRow">
              <label>
                Amount
                <input
                  type="number"
                  step="0.01"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  required
                />
              </label>
              <label>
                Date
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                />
              </label>
            </div>
            <div className="formRow">
              <label>
                Type
                <select
                  value={form.type}
                  onChange={(e) => {
                    const type = e.target.value;
                    setForm({
                      ...form,
                      type,
                      account: type === "Cash Withdraw" || type === "Cash Deposit" || type === "Bank to Bank Transfer" ? (bankAccounts.length > 0 ? "Bank" : "Cash") : form.account,
                      sourceBank: (type === "Cash Withdraw" || type === "Bank to Bank Transfer") && bankAccounts.length === 1 ? bankAccounts[0] : "",
                      destinationBank: (type === "Cash Deposit" || type === "Bank to Bank Transfer") && bankAccounts.length === 1 ? bankAccounts[0] : "",
                      category:
                        type === "Loan Taken"
                          ? "Loan Taken"
                          : type === "Loan Repayment"
                            ? "Loan Repayment"
                            : type === "Loan Given"
                              ? "Loan Given"
                              : type === "Loan Returned"
                                ? "Loan Returned"
                                : type === "Cash Withdraw"
                                  ? "Cash Withdraw"
                                  : type === "Cash Deposit"
                                    ? "Cash Deposit"
                                    : type === "Bank to Bank Transfer"
                                      ? "Bank to Bank Transfer"
                                      : form.category,
                    });
                  }}
                >
                  <option>Expense</option>
                  <option>Income</option>
                  <option>Loan Taken</option>
                  <option>Loan Repayment</option>
                  <option>Loan Given</option>
                  <option>Loan Returned</option>
                  {bankAccounts.length > 0 && <option>Cash Withdraw</option>}
                  {bankAccounts.length > 0 && <option>Cash Deposit</option>}
                  {bankAccounts.length > 0 && <option>Bank to Bank Transfer</option>}
                </select>
              </label>
              <label>
                Account
                <select
                  value={form.account}
                  onChange={(e) => {
                    const account = e.target.value;
                    setForm({
                      ...form,
                      account,
                      sourceBank: account === "Bank" && bankAccounts.length === 1 ? bankAccounts[0] : "",
                      destinationBank: account === "Bank" && bankAccounts.length === 1 ? bankAccounts[0] : "",
                    });
                  }}
                >
                  <option>Cash</option>
                  {bankAccounts.length > 0 && <option>Bank</option>}
                </select>
              </label>
            </div>
            <label>
              Category
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {categories.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </select>
            </label>
            <label>
              Notes
              <input
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </label>
            {["Loan Taken", "Loan Repayment", "Loan Given", "Loan Returned"].includes(form.type) && (
              <label>
                Lender / Borrower
                <select
                  value={form.person}
                  onChange={(e) => setForm({ ...form, person: e.target.value })}
                  required
                >
                  <option value="">Select lender / borrower</option>
                  {Array.from(new Set([
                    ...loanPeopleList,
                    ...expenses.map((item) => item.person).filter((person): person is string => Boolean(person)),
                  ])).map((person) => (
                    <option key={person} value={person}>{person}</option>
                  ))}
                </select>
              </label>
            )}
            {(form.type === "Cash Deposit" || form.type === "Cash Withdraw") && (
              <label>
                {form.type === "Cash Deposit" ? "Deposit to bank" : "Withdraw from bank"}
                <select
                  value={form.type === "Cash Deposit" ? form.destinationBank : form.sourceBank}
                  onChange={(e) => setForm(form.type === "Cash Deposit" ? { ...form, destinationBank: e.target.value } : { ...form, sourceBank: e.target.value })}
                  required
                >
                  <option value="">Select bank</option>
                  {bankAccounts.map((bank) => <option key={bank}>{bank}</option>)}
                </select>
              </label>
            )}
            {form.type === "Bank to Bank Transfer" && (
              <div className="formRow">
                <label>
                  From bank
                  <select value={form.sourceBank} onChange={(e) => setForm({ ...form, sourceBank: e.target.value })} required>
                    <option value="">Select source bank</option>
                    {bankAccounts.map((bank) => <option key={bank}>{bank}</option>)}
                  </select>
                </label>
                <label>
                  To bank
                  <select value={form.destinationBank} onChange={(e) => setForm({ ...form, destinationBank: e.target.value })} required>
                    <option value="">Select destination bank</option>
                    {bankAccounts.map((bank) => <option key={bank}>{bank}</option>)}
                  </select>
                </label>
              </div>
            )}
            {form.account === "Bank" && !["Cash Deposit", "Cash Withdraw", "Bank to Bank Transfer"].includes(form.type) && (
              <label>
                Bank name
                <select
                  value={form.destinationBank || form.sourceBank}
                  onChange={(e) => setForm({ ...form, sourceBank: e.target.value, destinationBank: e.target.value })}
                  required
                >
                  <option value="">Select bank</option>
                  {bankAccounts.map((bank) => <option key={bank}>{bank}</option>)}
                </select>
              </label>
            )}
            <button className="primary submit" type="submit">
              {editingId !== null ? "Update transaction" : "Save transaction"}
            </button>
          </form>
        </div>
      )}

      {showPeopleForm && (
        <div
          className="modalBackdrop"
          onMouseDown={closePeopleForm}
        >
          <form
            className="peopleForm"
            onSubmit={createPerson}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="formHead">
              <h2>Manage Lenders / Borrowers</h2>
              <button type="button" onClick={closePeopleForm}>
                ×
              </button>
            </div>
            <label>
              Add new person
              <input
                value={newPerson}
                onChange={(e) => setNewPerson(e.target.value)}
                placeholder="Enter a name"
                required
              />
            </label>
            <button className="primary submit" type="submit">
              Add person
            </button>
            <div className="existingPeople">
              <h3>Existing people</h3>
              {loanPeopleList.length ? (
                <ul>
                  {loanPeopleList.map((person) => (
                    <li key={person}>
                      {person}
                      <button
                        className="delete"
                        onClick={() => setLoanPeopleList((prev) => prev.filter((p) => p !== person))}
                        aria-label="Remove person"
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No people added yet</p>
              )}
            </div>
          </form>
        </div>
      )}

      {showBankForm && (
        <div
          className="modalBackdrop"
          onMouseDown={closeBankForm}
        >
          <form
            className="peopleForm bankForm"
            onSubmit={createBank}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="formHead">
              <h2>Manage Bank Accounts</h2>
              <button type="button" onClick={closeBankForm}>
                ×
              </button>
            </div>
            <label>
              Add new bank account
              <input
                value={newBank}
                onChange={(e) => setNewBank(e.target.value)}
                placeholder="Enter a bank name"
                required
              />
            </label>
            <button className="primary submit" type="submit">
              Add bank
            </button>
            <div className="existingPeople existingBanks">
              <h3>Existing bank accounts</h3>
              {bankAccounts.length ? (
                <ul>
                  {bankAccounts.map((account) => (
                    <li key={account}>
                      {account}
                      <button
                        className="delete"
                        onClick={() => setBankAccounts((prev) => prev.filter((a) => a !== account))}
                        aria-label="Remove bank account"
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No bank accounts added yet</p>
              )}
            </div>
          </form>
        </div>
      )}

      {activeTab === "banks" && (
        <section className="panel banksSummaryPanel">
          <div className="sectionHeader banksHeader">
            <div>
              <h2>Banks Summary</h2>
              <p>Money movement grouped by bank account.</p>
            </div>
            <div className="bankHeaderActions">
              <label>
                Choose bank
                <select value={selectedBank} onChange={(e) => setSelectedBank(e.target.value)}>
                  <option>All Banks</option>
                  {bankAccounts.map((bank) => <option key={bank}>{bank}</option>)}
                </select>
              </label>
              <button className="secondaryButton" type="button" onClick={openBankForm}>Manage banks</button>
            </div>
          </div>
          <div className="tableWrap">
            <table>
              <thead><tr><th>Bank</th><th>Money In</th><th>Money Out</th><th>Net Movement</th><th>View transactions</th></tr></thead>
              <tbody>
                {pagedBankSummary.map((row) => (
                  <tr key={row.name}>
                    <td><strong>{row.name}</strong></td>
                    <td className="moneyIn">{money(row.moneyIn)}</td>
                    <td className="moneyOut">{money(row.moneyOut)}</td>
                    <td>{money(row.net)}</td>
                    <td><button type="button" className="viewTransactionsButton" onClick={() => setSelectedTransactionBank(row.name)}>View transactions</button></td>
                  </tr>
                ))}
                {!bankSummary.length && <tr><td colSpan={5} className="emptyLoanSummary">No bank accounts yet</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="pagination">
            <label>
              Rows per page
              <select value={bankPageSize} onChange={(e) => updateBankPagination(1, Number(e.target.value))}>
                {[10, 25, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
            </label>
            <span>{pagedBankSummary.length ? (bankPage - 1) * bankPageSize + 1 : 0}-{Math.min(bankPage * bankPageSize, pagedBankSummary.length)} of {pagedBankSummary.length}</span>
            <button
              className="prevPage"
              onClick={() => updateBankPagination(bankPage - 1)}
              disabled={bankPage === 1}
            >
              ◀️ Previous
            </button>
            <button
              className="nextPage"
              onClick={() => updateBankPagination(bankPage + 1)}
              disabled={bankPage === totalBankPages}
            >
              Next ▶️
            </button>
          </div>
        </section>
      )}

      {selectedLoanPerson && (
        <div className="modalBackdrop" onMouseDown={() => setSelectedLoanPerson(null)}>
          <div className="transactionDetailModal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="formHead">
              <div>
                <h2>Loan transactions</h2>
                <p>{selectedLoanPerson}</p>
              </div>
              <button type="button" onClick={() => setSelectedLoanPerson(null)}>×</button>
            </div>
            <div className="tableWrap">
              <table>
                <thead><tr><th>Date</th><th>Description</th><th>Type</th><th>Money In</th><th>Money Out</th><th>Notes</th></tr></thead>
                <tbody>
                  {selectedLoanTransactions.map((item) => (
                    <tr key={item.id}>
                      <td>{new Date(item.createdAt).toLocaleDateString("en-GB")}</td>
                      <td>{item.title}</td>
                      <td>{item.type}</td>
                      <td className="moneyIn">{item.moneyIn ? money(item.moneyIn) : ""}</td>
                      <td className="moneyOut">{item.moneyOut ? money(item.moneyOut) : ""}</td>
                      <td>{item.notes}</td>
                    </tr>
                  ))}
                  {!selectedLoanTransactions.length && <tr><td colSpan={6} className="emptyLoanSummary">No loan transactions for this person</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {selectedTransactionBank && (
        <div className="modalBackdrop" onMouseDown={() => setSelectedTransactionBank(null)}>
          <div className="transactionDetailModal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="formHead">
              <div>
                <h2>Bank transactions</h2>
                <p>{selectedTransactionBank}</p>
              </div>
              <button type="button" onClick={() => setSelectedTransactionBank(null)}>×</button>
            </div>
            <div className="tableWrap">
              <table>
                <thead><tr><th>Date</th><th>Description</th><th>Type</th><th>Money In</th><th>Money Out</th><th>Notes</th></tr></thead>
                <tbody>
                  {selectedBankTransactions.map((item) => (
                    <tr key={item.id}>
                      <td>{new Date(item.createdAt).toLocaleDateString("en-GB")}</td>
                      <td>{item.title}</td>
                      <td>{item.type}</td>
                      <td className="moneyIn">{item.moneyIn ? money(item.moneyIn) : ""}</td>
                      <td className="moneyOut">{item.moneyOut ? money(item.moneyOut) : ""}</td>
                      <td>{item.notes}</td>
                    </tr>
                  ))}
                  {!selectedBankTransactions.length && <tr><td colSpan={6} className="emptyLoanSummary">No transactions for this bank</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === "prayers" && (
        <section className="panel prayerPanel">
          <div className="sectionHeader prayerHeader">
            <div>
              <h2>Prayer Tracker</h2>
              <p>Prayer times from Aladhan · Dhaka, Bangladesh</p>
            </div>
            <div className="prayerHeaderActions">
              <button
                type="button"
                className="viewTransactionsButton prayerHistoryButton"
                onClick={() => setShowPrayerHistory(true)}
              >
                🕒 Prayer history
              </button>
              <label className="prayerDateLabel">
                Calendar date
                <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} />
              </label>
            </div>
          </div>

          <div className="prayerEntryGrid">
            {([
              ["fajr", "Fajr"],
              ["dhuhr", "Dhuhr"],
              ["asr", "Asr"],
              ["maghrib", "Maghrib"],
              ["isha", "Isha"],
            ] as ["fajr" | "dhuhr" | "asr" | "maghrib" | "isha", string][]).map(([key, label]) => (
              <div className="prayerEntryRow" key={key}>
                <div className="prayerName">
                  <strong>{label}</strong>
                  <span>{prayerTimes?.[label] ? formatPrayerTime(prayerTimes[label]) : "Loading…"}</span>
                </div>
                <div className="prayerOptions">
                  {([
                    ["mosque", "Mosjid", "prayer-mosque", "green -5"],
                    ["jamat", "Jamat", "prayer-jamat", "green -2"],
                    ["alone", "Alone", "prayer-alone", "yellow -3"],
                    ["kaja", "Kaja", "prayer-kaja", "pink -4"],
                    ["no", "No", "prayer-no", "red -5"],
                    ["na", "N/A", "prayer-na", "green -5"],
                  ] as [PrayerStatus, string, string, string][]).map(([status, text, className]) => (
                    <label className={`prayerOption ${className}`} key={status} title={text === "Mosjid" ? "-5" : text === "Jamat" ? "-2" : text === "Alone" ? "-3" : text === "Kaja" ? "-4" : text === "No" ? "-5" : "N/A"}>
                      <input
                        type="radio"
                        name={key}
                        checked={(selectedPrayerRecord?.[key] ?? "") === status}
                        disabled={prayerSaving}
                        onChange={() => savePrayerStatus(key, status)}
                      />
                      <span>{text}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>


        </section>
      )}

      {showPrayerHistory && (
        <div className="modalBackdrop" onMouseDown={() => setShowPrayerHistory(false)}>
          <div className="transactionDetailModal prayerHistoryModal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="formHead">
              <div>
                <h2>🕒 Prayer history</h2>
                <p>Saved prayer records</p>
              </div>
              <div className="prayerModalActions">
                <select value={prayerPeriod} onChange={(e) => setPrayerPeriod(e.target.value as PrayerPeriod)} aria-label="Prayer history period">
                  {prayerPeriodOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
                <button type="button" onClick={() => setShowPrayerHistory(false)}>×</button>
              </div>
            </div>
            <div className="tableWrap">
              <table className="prayerHistoryTable">
                <thead>
                  <tr><th>Date</th><th>Fajr</th><th>Dhuhr</th><th>Asr</th><th>Maghrib</th><th>Isha</th><th>Action</th></tr>
                </thead>
                <tbody>
                  {filteredPrayerRecords.map((record) => (
                    <tr key={record.id}>
                      <td>{new Date(`${record.date.slice(0, 10)}T12:00:00`).toLocaleDateString("en-GB")}</td>
                      {["fajr", "dhuhr", "asr", "maghrib", "isha"].map((key) => (
                        <td key={key}><span className={`prayerBadge prayer-${record[key as keyof PrayerRecord] || "empty"}`}>{prayerStatusLabel(record[key as keyof PrayerRecord] as PrayerStatus)}</span></td>
                      ))}
                      <td>
                        <button type="button" className="edit" onClick={() => { setSelectedDate(record.date.slice(0, 10)); setShowPrayerHistory(false); }}>Edit</button>
                      </td>
                    </tr>
                  ))}
                  {!filteredPrayerRecords.length && <tr><td colSpan={7} className="prayerEmpty">No prayer records in this period</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
