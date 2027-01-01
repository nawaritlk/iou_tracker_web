"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Contact, Expense, Settlement, Cycle } from "@/lib/types";
import {
  listenContacts,
  listenCyclesByContact,
  listenExpensesByCycle,
  listenSettlementsByCycle,
  swapContactOrder,
} from "@/lib/firestore";
import { formatBaht, pendingTransfer, budgetUsedPercent } from "@/lib/utils";
import ContactForm from "@/components/ContactForm";
import BottomNav from "@/components/BottomNav";
import LoginScreen from "@/components/LoginScreen";
import Button from "@/components/ui/Button";
import LucideIcon from "@/components/ui/LucideIcon";
import { contactIcon } from "@/lib/contactIcon";
import Icon, { iconButton } from "@/components/ui/Icons";
import Logo from "@/components/ui/Logo";
import Ring, { budgetColor } from "@/components/ui/Ring";
import { useTween, tweenedAmount } from "@/components/ui/useTween";
import { useAuth } from "@/context/AuthContext";

// ─── Summary helpers ──────────────────────────────────────────────────────────

interface Summary {
  label: string;
  amount?: number;
  color: string;
  note: string;
  percent?: number; // budget used in the open cycle(s), drawn as a ring
}

const sum = (list: { amount: number }[] | undefined) => (list ?? []).reduce((s, e) => s + e.amount, 0);

function calcBudgetSummary(contact: Contact, cycles: Cycle[], expenses: Map<string, Expense[]>): Summary {
  const budget = contact.monthlyBudget ?? 0;
  const note = `งบ ${formatBaht(budget)}/เดือน`;
  const open = cycles.filter((c) => c.status === "open");
  // an unconfirmed transfer from a closed cycle is shown on its own "รอโอน" line
  if (open.length === 0) {
    return { label: "", color: "", note: cycles.length === 0 ? "ยังไม่มีรอบ" : "ยังไม่มีรอบใหม่" };
  }
  // wait for the expenses, otherwise the full budget would flash as the amount to transfer
  if (open.some((cy) => !expenses.has(cy.id))) return { label: "", color: "", note };
  const carryover = open.reduce((s, cy) => s + cy.carryover, 0);
  const spent = open.reduce((s, cy) => s + sum(expenses.get(cy.id)), 0);
  const transfer = budget * open.length + carryover - spent;
  const percent = budgetUsedPercent(budget * open.length, carryover, spent);
  return {
    label: transfer >= 0 ? "โอน" : "ใช้เกิน",
    amount: Math.abs(transfer),
    color: budgetColor(percent),
    note: `ใช้ไป ${Math.round(percent)}% ของงบ${open.length > 1 ? ` (${open.length} รอบ)` : ""}`,
    percent,
  };
}

function calcIOUSummary(cycles: Cycle[], expenses: Map<string, Expense[]>, settlements: Map<string, Settlement[]>): Summary {
  const open = cycles.filter((c) => c.status === "open");
  if (open.length === 0) return { label: "", color: "", note: "IOU · ไม่มียอดค้าง" };
  if (open.some((cy) => !expenses.has(cy.id) || !settlements.has(cy.id))) {
    return { label: "", color: "", note: "IOU" };
  }
  const items = open.reduce((n, cy) => n + (expenses.get(cy.id) ?? []).length, 0);
  const remaining = open.reduce((s, cy) => s + sum(expenses.get(cy.id)) - sum(settlements.get(cy.id)), 0);
  return {
    label: remaining > 0 ? "ค้าง" : remaining < 0 ? "ชำระเกิน" : "ครบแล้ว",
    amount: Math.abs(remaining),
    color: remaining > 0 ? "var(--color-cyan)" : "var(--color-lime)",
    note: `IOU · ${items} รายการ`,
  };
}

function calcPendingTransfer(contact: Contact, cycles: Cycle[], expenses: Map<string, Expense[]>) {
  if (contact.type !== "budget") return 0;
  return cycles.reduce((sum, cy) => {
    // wait for the expenses to load, otherwise the full budget would flash as pending
    const exps = expenses.get(cy.id);
    return exps ? sum + pendingTransfer(cy, contact.monthlyBudget ?? 0, exps) : sum;
  }, 0);
}

// ─── Main page ───────────────────────────────────────────────────────────────

export default function HomePage() {
  const { uid, loading } = useAuth();
  const router = useRouter();

  const [contacts, setContacts] = useState<Contact[]>([]);
  const [cycles, setCycles] = useState<Map<string, Cycle[]>>(new Map());
  const [expenses, setExpenses] = useState<Map<string, Expense[]>>(new Map());
  const [settlements, setSettlements] = useState<Map<string, Settlement[]>>(new Map());

  const [showContactForm, setShowContactForm] = useState(false);
  const [reorderMode, setReorderMode] = useState(false);

  useEffect(() => {
    if (!uid) return;
    return listenContacts(uid, setContacts);
  }, [uid]);

  useEffect(() => {
    if (!uid || contacts.length === 0) return;
    const unsubs = contacts.map((c) =>
      listenCyclesByContact(uid, c.id, (cys) => {
        setCycles((prev) => new Map(prev).set(c.id, cys));
      })
    );
    return () => unsubs.forEach((u) => u());
  }, [uid, contacts]);

  useEffect(() => {
    if (!uid) return;
    const allCycles = Array.from(cycles.values()).flat();
    const expUnsubs = allCycles.map((cy) =>
      listenExpensesByCycle(uid, cy.id, (exps) => {
        setExpenses((prev) => new Map(prev).set(cy.id, exps));
      })
    );
    const settUnsubs = allCycles.map((cy) =>
      listenSettlementsByCycle(uid, cy.id, (setts) => {
        setSettlements((prev) => new Map(prev).set(cy.id, setts));
      })
    );
    return () => { [...expUnsubs, ...settUnsubs].forEach((u) => u()); };
  }, [uid, cycles]);

  const sortedContacts = useMemo(() =>
    [...contacts].sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity)),
    [contacts]
  );

  // Dashboard totals
  const { totalTransfer, totalOwed } = useMemo(() => {
    let totalTransfer = 0;
    let totalOwed = 0;
    for (const contact of contacts) {
      const cys = cycles.get(contact.id) ?? [];
      const open = cys.filter((c) => c.status === "open");
      if (contact.type === "budget") {
        for (const cy of open) {
          if (!expenses.has(cy.id)) continue; // not loaded yet
          const spent = (expenses.get(cy.id) ?? []).reduce((s, e) => s + e.amount, 0);
          totalTransfer += (contact.monthlyBudget ?? 0) + cy.carryover - spent;
        }
      } else {
        for (const cy of open) {
          if (!expenses.has(cy.id) || !settlements.has(cy.id)) continue;
          const spent = (expenses.get(cy.id) ?? []).reduce((s, e) => s + e.amount, 0);
          const paid = (settlements.get(cy.id) ?? []).reduce((s, s2) => s + s2.amount, 0);
          totalOwed += spent - paid;
        }
      }
    }
    return { totalTransfer, totalOwed };
  }, [contacts, cycles, expenses, settlements]);

  if (loading) return <LoadingScreen />;
  if (!uid) return <LoginScreen />;

  async function handleMove(fromIdx: number, toIdx: number) {
    if (!uid) return;
    const a = sortedContacts[fromIdx];
    const b = sortedContacts[toIdx];
    const aOrder = a.order ?? fromIdx * 1000;
    const bOrder = b.order ?? toIdx * 1000;
    await swapContactOrder(uid, a, aOrder, b, bOrder);
  }

  const totalPending = contacts.reduce(
    (total, c) => total + calcPendingTransfer(c, cycles.get(c.id) ?? [], expenses), 0
  );

  const hasOpen = (type: Contact["type"]) => contacts.some(
    (c) => c.type === type && (cycles.get(c.id) ?? []).some((cy) => cy.status === "open")
  );
  const hasBudget = hasOpen("budget");
  const hasIOU = hasOpen("iou");

  return (
    <div className="mx-auto min-h-dvh max-w-md pb-32">
      {/* Header */}
      <header className="flex items-center justify-between px-5 pt-6 pb-2">
        <h1 className="flex items-center gap-2.5 text-[22px] font-bold tracking-tight">
          <Logo className="h-11 w-11" />
          <span>Tod<span className="text-lime">wai</span></span>
        </h1>
        {contacts.length > 1 && (
          <button type="button" aria-label="เรียงลำดับ" aria-pressed={reorderMode}
            onClick={() => setReorderMode((v) => !v)}
            className={`${iconButton} ${reorderMode ? "!bg-lime !text-bg" : ""}`}>
            <Icon name="sort" />
          </button>
        )}
      </header>

      <div className="px-5">
        {/* Totals */}
        {(hasBudget || hasIOU || totalPending > 0) && (
          <div className="pt-3 pb-5">
            {hasBudget ? (
              <Hero label={totalTransfer >= 0 ? "ต้องโอนรอบนี้" : "ใช้เกินงบรอบนี้"} amount={Math.abs(totalTransfer)}
                className={totalTransfer >= 0 ? "text-lime" : "text-coral"} />
            ) : hasIOU ? (
              <Hero label="เขาค้างเรา" amount={totalOwed} className="text-cyan" />
            ) : (
              <Hero label="รอโอน (จบรอบแล้ว)" amount={totalPending} className="text-coral" />
            )}
            <div className="mt-2 flex flex-wrap gap-2 text-[13px] font-semibold">
              {hasBudget && hasIOU && (
                <span className="rounded-full bg-cyan/15 px-3 py-1.5 text-cyan">เขาค้างเรา {formatBaht(totalOwed)}</span>
              )}
              {(hasBudget || hasIOU) && totalPending > 0 && (
                <span className="rounded-full bg-coral/15 px-3 py-1.5 text-coral">รอโอน {formatBaht(totalPending)}</span>
              )}
            </div>
          </div>
        )}

        {contacts.length === 0 ? (
          <EmptyState onAdd={() => setShowContactForm(true)} />
        ) : (
          <div className="flex flex-col gap-3">
            {sortedContacts.map((contact, idx) => {
              const cys = cycles.get(contact.id) ?? [];
              return (
                <ContactCard key={contact.id}
                  contact={contact} delay={idx * 0.06}
                  summary={contact.type === "budget"
                    ? calcBudgetSummary(contact, cys, expenses)
                    : calcIOUSummary(cys, expenses, settlements)}
                  pending={calcPendingTransfer(contact, cys, expenses)}
                  reorderMode={reorderMode}
                  canMoveUp={idx > 0}
                  canMoveDown={idx < sortedContacts.length - 1}
                  onClick={() => router.push(`/contact?id=${contact.id}`)}
                  onMoveUp={() => handleMove(idx, idx - 1)}
                  onMoveDown={() => handleMove(idx, idx + 1)} />
              );
            })}
          </div>
        )}
      </div>

      <BottomNav atHome />

      {showContactForm && (
        <ContactForm
          onClose={() => setShowContactForm(false)}
          onSaved={() => setShowContactForm(false)} />
      )}
    </div>
  );
}

function LoadingScreen() {
  return (
    <div className="min-h-dvh flex items-center justify-center">
      <div className="text-sm text-muted">กำลังโหลด...</div>
    </div>
  );
}

function Hero({ label, amount, className }: { label: string; amount: number; className: string }) {
  const shown = useTween(amount);
  return (
    <>
      <div className="text-sm text-muted">{label}</div>
      {/* long amounts get a smaller size so they stay on one line */}
      <div className={`leading-tight font-bold tracking-tight ${formatBaht(amount).length > 9 ? "text-[clamp(32px,10vw,44px)]" : "text-[clamp(40px,15vw,64px)]"} ${className}`}>
        {formatBaht(tweenedAmount(shown, amount))}
      </div>
    </>
  );
}

function ContactCard({
  contact, summary, pending, delay,
  reorderMode, canMoveUp, canMoveDown,
  onClick, onMoveUp, onMoveDown,
}: {
  contact: Contact; summary: Summary; pending: number; delay: number;
  reorderMode: boolean; canMoveUp: boolean; canMoveDown: boolean;
  onClick: () => void; onMoveUp: () => void; onMoveDown: () => void;
}) {
  // a budget contact with nothing open still shows what is left to transfer
  const onlyPending = summary.amount === undefined && pending > 0;
  const amount = onlyPending ? pending : summary.amount;
  // the icon takes the color of the amount; neutral when there is nothing to show
  const tone = onlyPending ? "var(--color-coral)" : summary.color || "var(--color-muted)";
  const arrow = "flex h-9 w-11 items-center justify-center rounded-xl bg-raised disabled:opacity-30";

  return (
    <div role="link" tabIndex={0} onClick={onClick}
      onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) onClick(); }}
      className="flex cursor-pointer items-center gap-3.5 rounded-3xl border border-line bg-card px-4 py-3.5 animate-rise active:opacity-80"
      style={{ animationDelay: `${delay}s` }}>
      {summary.percent === undefined ? (
        <div className="flex h-[52px] w-[52px] flex-none items-center justify-center rounded-full"
          style={{ color: tone, background: `color-mix(in srgb, ${tone} 14%, transparent)` }}>
          <LucideIcon name={contactIcon(contact)} />
        </div>
      ) : (
        <AnimatedRing percent={summary.percent}>
          <span className="flex" style={{ color: tone }}><LucideIcon name={contactIcon(contact)} size={22} /></span>
        </AnimatedRing>
      )}
      <div className="min-w-0 flex-1">
        <div className="truncate text-[17px] font-semibold">{contact.name}</div>
        <div className="text-[13px] text-muted">{summary.note}</div>
        {pending > 0 && !onlyPending && (
          <div className="text-[13px] font-semibold text-coral">รอโอน {formatBaht(pending)}</div>
        )}
      </div>

      {reorderMode ? (
        <div className="flex flex-col gap-1">
          <button type="button" aria-label="เลื่อนขึ้น" className={arrow} disabled={!canMoveUp}
            onClick={(e) => { e.stopPropagation(); onMoveUp(); }}><Icon name="up" /></button>
          <button type="button" aria-label="เลื่อนลง" className={arrow} disabled={!canMoveDown}
            onClick={(e) => { e.stopPropagation(); onMoveDown(); }}><Icon name="down" /></button>
        </div>
      ) : amount !== undefined && (
        <div className="text-right">
          <div className="text-xl font-bold" style={{ color: tone }}>
            {formatBaht(amount)}
          </div>
          <div className="text-xs text-muted">{onlyPending ? "รอโอน" : summary.label}</div>
        </div>
      )}
    </div>
  );
}

function AnimatedRing({ percent, children }: { percent: number; children: React.ReactNode }) {
  const shown = useTween(percent);
  return <Ring size={52} percent={shown} color={budgetColor(percent)}>{children}</Ring>;
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-8 text-center">
      <LucideIcon name="family" size={48} className="mb-4 text-muted" />
      <div className="text-base font-semibold mb-2">ยังไม่มีรายชื่อ</div>
      <div className="text-sm mb-6 text-muted">เพิ่มคนที่คุณออกเงินให้หรือจัดงบประมาณ</div>
      <Button onClick={onAdd}>เพิ่มรายชื่อแรก</Button>
    </div>
  );
}
