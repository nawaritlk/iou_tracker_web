import type { Contact, Cycle, Expense } from "./types";

export function formatBaht(amount: number): string {
  const abs = Math.abs(amount);
  const formatted = abs.toLocaleString("th-TH", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  return amount < 0 ? `-฿${formatted}` : `฿${formatted}`;
}

export function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// Local calendar date; toISOString() would give the UTC date (yesterday before 07:00 in Thailand)
export function todayISO(): string {
  const d = new Date();
  return toISO(d.getFullYear(), d.getMonth(), d.getDate());
}

export function roundMoney(amount: number): number {
  return Math.round(amount * 100) / 100 || 0;
}

// ─── Cycle periods ───────────────────────────────────────────────────────────

function toISO(year: number, monthIndex: number, day: number): string {
  return new Date(Date.UTC(year, monthIndex, day)).toISOString().split("T")[0];
}

function parts(iso: string): [number, number, number] {
  const [y, m, d] = iso.split("-").map(Number);
  return [y, m - 1, d];
}

function lastDayOfMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = parts(iso);
  return toISO(y, m, d + days);
}

// One month minus a day: 25 Nov → 24 Dec, 1 Feb → 28 Feb
export function defaultPeriodEnd(start: string): string {
  const [y, m, d] = parts(start);
  const last = lastDayOfMonth(y, m + 1);
  return d > last ? toISO(y, m + 1, last) : toISO(y, m + 1, d - 1);
}

// Same day next month; a month-end stays a month-end
export function nextPeriodEnd(end: string): string {
  const [y, m, d] = parts(end);
  const last = lastDayOfMonth(y, m + 1);
  return toISO(y, m + 1, d === lastDayOfMonth(y, m) ? last : Math.min(d, last));
}

export function cycleName(iso: string): string {
  const months = ["มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน",
    "กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"];
  const [y, m] = parts(iso);
  return `${months[m]} ${y + 543}`;
}

// Positive: leftover to transfer once the cycle ends. Negative: overspent.
export function budgetBalance(cycle: Cycle, budget: number, spent: number): number {
  return roundMoney(budget + cycle.carryover - spent);
}

// Leftover is transferred, so only overspending is carried to the next cycle
export function carryoverFrom(cycle: Cycle, budget: number, spent: number): number {
  return Math.min(0, budgetBalance(cycle, budget, spent));
}

export function pendingTransfer(cycle: Cycle, budget: number, expenses: Expense[]): number {
  if (!cycle.transferPending) return 0;
  const spent = expenses.reduce((s, e) => s + e.amount, 0);
  return Math.max(0, budgetBalance(cycle, budget, spent));
}

export function isDueForRollover(cycle: Cycle, today: string): boolean {
  return cycle.status === "open" && !cycle.rolledOver && !!cycle.periodEnd && cycle.periodEnd < today;
}

// closedOn is only needed for a cycle without periodEnd
export function planNextCycle(cycle: Cycle, budget: number, spent: number, closedOn = todayISO()): Cycle {
  // the schedule is kept even when a cycle is closed early
  const startDate = addDays(cycle.periodEnd ?? closedOn, 1);
  return {
    // fixed id: two tabs or devices cannot create two next cycles
    id: `${cycle.id}-next`,
    contactId: cycle.contactId,
    name: cycleName(startDate),
    startDate,
    ...(cycle.periodEnd ? { periodEnd: nextPeriodEnd(cycle.periodEnd) } : {}),
    status: "open",
    carryover: carryoverFrom(cycle, budget, spent),
  };
}

// ─── Installments ────────────────────────────────────────────────────────────

export function installmentLabel(e: Expense): string {
  return e.installment ? ` (${e.installment.no}/${e.installment.total})` : "";
}

// Items of the previous cycle that still have rounds left, as items of the new cycle
export function planInstallments(previous: Expense[], cycle: Cycle, now = Date.now()): Expense[] {
  return sortByEntryOrder(previous)
    .filter((e) => e.installment && e.installment.no < e.installment.total)
    .map((e, i) => ({
      id: `${cycle.id}-i${i}`,
      cycleId: cycle.id,
      name: e.name,
      amount: e.amount,
      date: cycle.startDate,
      ...(e.note ? { note: e.note } : {}),
      createdAt: now + i,
      installment: { no: e.installment!.no + 1, total: e.installment!.total },
    }));
}

export function generateId(): string {
  return crypto.randomUUID();
}

// Oldest entry first. Items saved before createdAt existed come first, ordered by date.
export function sortByEntryOrder(expenses: Expense[]): Expense[] {
  return [...expenses].sort(
    (a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0) || a.date.localeCompare(b.date)
  );
}

function itemLines(expenses: Expense[]): string[] {
  if (expenses.length === 0) return ["ยังไม่มีรายการ"];
  return expenses.map(
    (e, i) => `${i + 1}. ${e.name}${installmentLabel(e)} ${formatBaht(e.amount)}${e.note ? ` (${e.note})` : ""}`
  );
}

export function buildBudgetMessage(
  contact: Contact,
  cycle: Cycle,
  expenses: Expense[]
): string {
  const budget = contact.monthlyBudget ?? 0;
  const spent = expenses.reduce((s, e) => s + e.amount, 0);
  const balance = budgetBalance(cycle, budget, spent);
  return [
    `${contact.name} · ${cycle.name}`,
    "",
    ...itemLines(expenses),
    "",
    `งบ ${formatBaht(budget)}`,
    ...(cycle.carryover !== 0 ? [`ยอดยกมา ${formatBaht(cycle.carryover)}`] : []),
    `ใช้ไป ${formatBaht(roundMoney(spent))}`,
    balance >= 0 ? `ยอดโอน ${formatBaht(balance)}` : `ใช้เกินงบ ${formatBaht(-balance)}`,
  ].join("\n");
}

// Opens the LINE app with the text ready to send to a chosen chat
export function lineShareUrl(text: string): string {
  return `https://line.me/R/share?text=${encodeURIComponent(text)}`;
}

export function buildIOUMessage(
  contact: Contact,
  cycle: Cycle,
  expenses: Expense[],
  totalSettled: number,
  promptPay?: string
): string {
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const remaining = roundMoney(total - totalSettled);
  const status =
    remaining > 0 ? `ยังค้างอยู่ ${formatBaht(remaining)}`
    : remaining < 0 ? `ชำระเกิน ${formatBaht(-remaining)}`
    : "ครบแล้ว ✓";
  return [
    `${contact.name} · ${cycle.name}`,
    "",
    ...itemLines(expenses),
    "",
    `รวม ${formatBaht(total)}`,
    ...(totalSettled > 0 ? [`ชำระแล้ว ${formatBaht(totalSettled)}`] : []),
    status,
    ...(remaining > 0 && promptPay ? ["", `โอนผ่านพร้อมเพย์: ${promptPay}`] : []),
  ].join("\n");
}

// Accepts a phone number (10), national ID (13) or e-Wallet ID (15); null if not one of these
export function normalizePromptPay(input: string): string | null {
  const digits = input.replace(/[\s-]/g, "");
  return /^(0\d{9}|\d{13}|\d{15})$/.test(digits) ? digits : null;
}

// Most used names first; ties go to the most recently added
export function frequentExpenseNames(expenses: Expense[], limit = 6): string[] {
  const stats = new Map<string, { count: number; last: number }>();
  for (const e of expenses) {
    // carried installments are not something the user typed again
    if (e.installment && e.installment.no > 1) continue;
    const prev = stats.get(e.name) ?? { count: 0, last: 0 };
    stats.set(e.name, { count: prev.count + 1, last: Math.max(prev.last, e.createdAt ?? 0) });
  }
  return [...stats]
    .sort(([, a], [, b]) => b.count - a.count || b.last - a.last)
    .slice(0, limit)
    .map(([name]) => name);
}

// Share of the available budget (budget + carryover) already used
export function budgetUsedPercent(budget: number, carryover: number, spent: number): number {
  const available = budget + carryover;
  if (available <= 0) return spent > 0 || available < 0 ? 101 : 100;
  return (spent / available) * 100;
}
