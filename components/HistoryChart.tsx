"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Contact, Cycle, Expense, Settlement } from "@/lib/types";
import { formatBaht, roundMoney } from "@/lib/utils";

interface Props {
  contact: Contact;
  cycles: Cycle[];
  expenses: Map<string, Expense[]>;
  settlements: Map<string, Settlement[]>;
}

const HEIGHT = 160;

const total = (list: { amount: number }[] | undefined) =>
  roundMoney((list ?? []).reduce((s, e) => s + e.amount, 0));

// One bar per cycle: what was spent (budget) or paid on their behalf (IOU)
export default function HistoryChart({ contact, cycles, expenses, settlements }: Props) {
  const isBudget = contact.type === "budget";
  const budget = contact.monthlyBudget ?? 0;
  const rows = [...cycles]
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .map((cycle) => {
      const spent = total(expenses.get(cycle.id));
      const balance = roundMoney(isBudget
        ? budget + cycle.carryover - spent
        : spent - total(settlements.get(cycle.id)));
      const over = isBudget && balance < 0;
      const note = isBudget
        ? over ? `เกินงบ ${formatBaht(-balance)}`
          : cycle.status === "open" ? `เหลือได้อีก ${formatBaht(balance)}` : `เหลือ ${formatBaht(balance)}`
        : balance > 0 ? `ค้าง ${formatBaht(balance)}` : balance < 0 ? `ชำระเกิน ${formatBaht(-balance)}` : "ครบแล้ว";
      const carried = isBudget && cycle.carryover !== 0 ? ` · ยกมา ${formatBaht(cycle.carryover)}` : "";
      return { cycle, spent, over, note: note + carried };
    });

  const [picked, setPicked] = useState<string>();
  const selected = rows.find((r) => r.cycle.id === picked)
    ?? [...rows].reverse().find((r) => r.spent > 0)
    ?? rows[rows.length - 1];

  // start at the newest cycle
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth;
  }, [rows.length]);

  const top = Math.max(1, isBudget ? budget * 1.15 : 0, ...rows.map((r) => r.spent));
  const color = (over: boolean) => (over ? "var(--color-coral)" : isBudget ? "var(--color-lime)" : "var(--color-cyan)");
  const closed = rows.filter((r) => r.cycle.status === "closed");
  const average = closed.length ? roundMoney(closed.reduce((s, r) => s + r.spent, 0) / closed.length) : 0;
  const month = (iso: string) => new Date(iso).toLocaleDateString("th-TH", { month: "short" });

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-3xl border border-line bg-card px-4 pt-4 pb-3">
        <div className="flex items-center justify-between gap-3 text-xs text-muted">
          <span className="min-w-0 truncate">{selected.cycle.name}</span>
          {isBudget && (
            // kept out of the plot so it never sits on a bar
            <span className="flex flex-none items-center gap-1.5">
              <span className="w-4 border-t border-dashed border-muted" />งบ {formatBaht(budget)}
            </span>
          )}
        </div>
        <div className="text-3xl font-bold">{formatBaht(selected.spent)}</div>
        <div className={`text-xs ${selected.over ? "text-coral" : "text-muted"}`}>{selected.note}</div>

        <div className="relative mt-7">
          <div ref={scroller} className="flex gap-0.5 overflow-x-auto [scrollbar-width:none]">
            {rows.map(({ cycle, spent, over }) => (
              <button key={cycle.id} type="button" onClick={() => setPicked(cycle.id)}
                aria-label={`${cycle.name} ${formatBaht(spent)}`} aria-pressed={cycle.id === selected.cycle.id}
                className="flex min-w-0 flex-none basis-[calc((100%-10px)/6)] flex-col items-center">
                <span className="flex w-full items-end justify-center border-b border-line" style={{ height: HEIGHT }}>
                  <span className="w-7 rounded-t"
                    style={{
                      height: Math.max(2, (spent / top) * HEIGHT),
                      background: color(over),
                      opacity: cycle.id === selected.cycle.id ? 1 : 0.5,
                    }} />
                </span>
                <span className={`pt-1.5 text-xs leading-5 ${cycle.id === selected.cycle.id ? "font-bold text-ink" : "text-muted"}`}>
                  {month(cycle.startDate)}
                </span>
              </button>
            ))}
          </div>
          {isBudget && (
            <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-muted"
              style={{ top: HEIGHT - (budget / top) * HEIGHT }} />
          )}
        </div>
      </div>

      {closed.length > 0 && (
        <div className="flex justify-between px-1 text-[13px] text-muted">
          <span>เฉลี่ย {closed.length} รอบที่ปิดแล้ว</span>
          <b className="text-ink">{formatBaht(average)}</b>
        </div>
      )}

      <ul className="px-1">
        {[...rows].reverse().map(({ cycle, spent, over, note }) => (
          <li key={cycle.id} className="border-t border-line">
            <Link href={`/cycle?id=${cycle.id}`} className="flex min-h-12 items-center justify-between gap-3 py-2 text-sm">
              <span className="min-w-0 truncate">{cycle.name}</span>
              <span className="flex-none text-right">
                <b>{formatBaht(spent)}</b>
                <span className={`block text-xs ${over ? "text-coral" : "text-muted"}`}>{note}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
