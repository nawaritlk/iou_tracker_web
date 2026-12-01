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

export function planNextCycle(cycle: Cycle & { periodEnd: string }, budget: number, spent: number): Cycle {
  const startDate = addDays(cycle.periodEnd, 1);
  return {
    // fixed id: two tabs or devices cannot create two next cycles
    id: `${cycle.id}-next`,
    contactId: cycle.contactId,
    name: cycleName(startDate),
    startDate,
    periodEnd: nextPeriodEnd(cycle.periodEnd),
    status: "open",
    carryover: carryoverFrom(cycle, budget, spent),
  };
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

export function buildIOUMessage(
  contact: Contact,
  cycle: Cycle,
  expenses: Expense[],
  totalSettled: number
): string {
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const remaining = total - totalSettled;
  const items = expenses.map(
    (e, i) => `${i + 1}. ${e.name} ${formatBaht(e.amount)}${e.note ? ` (${e.note})` : ""}`
  );
  const status =
    remaining > 0 ? `ยังค้างอยู่ ${formatBaht(remaining)}`
    : remaining < 0 ? `ชำระเกิน ${formatBaht(-remaining)}`
    : "ครบแล้ว ✓";
  return [
    `${contact.emoji} ${contact.name} · ${cycle.name}`,
    "",
    ...(items.length > 0 ? items : ["ยังไม่มีรายการ"]),
    "",
    `รวม ${formatBaht(total)}`,
    ...(totalSettled > 0 ? [`ชำระแล้ว ${formatBaht(totalSettled)}`] : []),
    status,
  ].join("\n");
}
