"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Contact, Cycle, Expense, Settlement } from "@/lib/types";
import {
  listenContacts,
  listenCyclesByContact,
  listenExpensesByCycle,
  listenSettlementsByCycle,
} from "@/lib/firestore";
import { formatBaht, formatDate, carryoverFrom, pendingTransfer, budgetUsedPercent } from "@/lib/utils";
import CycleForm from "@/components/CycleForm";
import ContactForm from "@/components/ContactForm";
import HistoryChart from "@/components/HistoryChart";
import BottomNav from "@/components/BottomNav";
import Button from "@/components/ui/Button";
import LucideIcon from "@/components/ui/LucideIcon";
import { contactIcon } from "@/lib/contactIcon";
import Icon, { iconButton } from "@/components/ui/Icons";
import { useAuth } from "@/context/AuthContext";

function ContactDetailContent() {
  const router = useRouter();
  const params = useSearchParams();
  const contactId = params.get("id") ?? "";
  const { uid } = useAuth();

  const [contact, setContact] = useState<Contact | undefined>();
  const [cycles, setCycles] = useState<Cycle[]>();
  const [expenses, setExpenses] = useState<Map<string, Expense[]>>(new Map());
  const [settlements, setSettlements] = useState<Map<string, Settlement[]>>(new Map());
  const [showForm, setShowForm] = useState(false);
  const [tab, setTab] = useState<"cycles" | "history">("cycles");
  const [showContactForm, setShowContactForm] = useState(false);
  const [autoCarryover, setAutoCarryover] = useState<number | undefined>();

  // Listen to contact
  useEffect(() => {
    if (!uid) return;
    let found = false;
    return listenContacts(uid, (all) => {
      const next = all.find((c) => c.id === contactId);
      // deleted while open: nothing left to show here
      if (found && !next) router.replace("/");
      found ||= !!next;
      setContact(next);
    });
  }, [uid, contactId, router]);

  // Listen to cycles
  useEffect(() => {
    if (!uid) return;
    return listenCyclesByContact(uid, contactId, (cys) => {
      setCycles([...cys].sort((a, b) =>
        new Date(b.startDate).getTime() - new Date(a.startDate).getTime()
      ));
    });
  }, [uid, contactId]);

  // Listen to expenses + settlements for all cycles
  useEffect(() => {
    if (!uid || !cycles?.length) return;
    const expUnsubs = cycles.map((cy) =>
      listenExpensesByCycle(uid, cy.id, (exps) => {
        setExpenses((prev) => new Map(prev).set(cy.id, exps));
      })
    );
    const settUnsubs = cycles.map((cy) =>
      listenSettlementsByCycle(uid, cy.id, (setts) => {
        setSettlements((prev) => new Map(prev).set(cy.id, setts));
      })
    );
    return () => { [...expUnsubs, ...settUnsubs].forEach((u) => u()); };
  }, [uid, cycles]);

  // /contact?id=…&new=1 opens the new-cycle form once the data needed for carryover is there
  const wantsNew = params.get("new") === "1";
  const ready = !!contact && !!cycles && cycles.every((c) => expenses.has(c.id));
  useEffect(() => {
    if (!wantsNew || !ready) return;
    router.replace(`/contact?id=${contactId}`);
    openNewCycle();
  });

  if (!contact || !cycles) {
    return (
      <div className="flex items-center justify-center h-dvh">
        <p className="text-muted">กำลังโหลด...</p>
      </div>
    );
  }

  function calcAutoCarryover(): number | undefined {
    if (!contact || contact.type !== "budget" || !cycles?.length) return undefined;
    const last = [...cycles].sort(
      (a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime()
    )[0];
    const exps = expenses.get(last.id) ?? [];
    const total = exps.reduce((s, e) => s + e.amount, 0);
    return carryoverFrom(last, contact.monthlyBudget ?? 0, total);
  }

  function openNewCycle() {
    setAutoCarryover(calcAutoCarryover());
    setShowForm(true);
  }

  const openCycles = cycles.filter((c) => c.status === "open");
  const closedCycles = cycles.filter((c) => c.status === "closed");
  const cardProps = (cycle: Cycle) => ({
    cycle, contact,
    cycleExpenses: expenses.get(cycle.id) ?? [],
    cycleSettlements: settlements.get(cycle.id) ?? [],
    href: `/cycle?id=${cycle.id}`,
    // amounts stay hidden until loaded, or the full budget would flash
    loaded: expenses.has(cycle.id) && (contact.type === "budget" || settlements.has(cycle.id)),
  });

  return (
    <div className="mx-auto min-h-dvh max-w-md pb-32">
      <header className="flex items-center gap-3 px-5 pt-6 pb-4">
        <Link href="/" aria-label="กลับ" className={iconButton}><Icon name="back" /></Link>
        <div className="flex-1 min-w-0">
          <h1 className="flex items-center gap-2 text-xl font-bold">
            <LucideIcon name={contactIcon(contact)} size={20} className="flex-none text-muted" />
            <span className="truncate">{contact.name}</span>
          </h1>
          <div className="text-xs text-muted">
            {contact.type === "budget" ? `Budget ${formatBaht(contact.monthlyBudget ?? 0)}/เดือน` : "IOU"}
          </div>
        </div>
        <button type="button" aria-label="แก้ไขรายชื่อ" className={iconButton}
          onClick={() => setShowContactForm(true)}><Icon name="edit" /></button>
        <button type="button" aria-label="เพิ่มรอบ" className={iconButton}
          onClick={openNewCycle}><Icon name="plus" /></button>
      </header>

      <div className="px-5">
        {cycles.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <LucideIcon name="calendar" size={40} className="mb-3 text-muted" />
            <div className="font-semibold mb-1">ยังไม่มีรอบ</div>
            <div className="text-sm mb-5 text-muted">เพิ่มรอบแรกเพื่อเริ่มบันทึก</div>
            <Button onClick={openNewCycle}>เพิ่มรอบแรก</Button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div role="tablist" className="flex rounded-full bg-card p-1 text-sm font-bold">
              {([["cycles", "รอบ"], ["history", "ย้อนหลัง"]] as const).map(([value, label]) => (
                <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => setTab(value)}
                  className={`min-h-10 flex-1 rounded-full ${tab === value ? "bg-lime text-bg" : "text-muted"}`}>
                  {label}
                </button>
              ))}
            </div>
            {tab === "history" ? (
              // bars wait for the data, otherwise they would all read zero
              cycles.every((c) => cardProps(c).loaded) ? (
                <HistoryChart contact={contact} cycles={cycles} expenses={expenses} settlements={settlements} />
              ) : (
                <p className="py-10 text-center text-sm text-muted">กำลังโหลด...</p>
              )
            ) : (
              <>
                {openCycles.map((cy) => <OpenCycleCard key={cy.id} {...cardProps(cy)} />)}
                {openCycles.length === 0 && (
                  <Button variant="secondary" fullWidth onClick={openNewCycle}>+ เปิดรอบใหม่</Button>
                )}
                {closedCycles.length > 0 && (
                  <>
                    <h2 className="mt-3 text-[13px] font-semibold text-muted">
                      ประวัติรอบที่ปิดแล้ว ({closedCycles.length})
                    </h2>
                    <div className="ml-2 flex flex-col gap-2 border-l-2 border-line pl-5">
                      {closedCycles.map((cy) => <ClosedCycleRow key={cy.id} {...cardProps(cy)} />)}
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        )}
      </div>

      <BottomNav contactId={contact.id} />

      {showContactForm && (
        <ContactForm contact={contact}
          onClose={() => setShowContactForm(false)}
          onSaved={() => setShowContactForm(false)} />
      )}
      {showForm && (
        <CycleForm contactId={contactId} isBudget={contact.type === "budget"}
          defaultCarryover={autoCarryover}
          onClose={() => setShowForm(false)}
          onSaved={() => setShowForm(false)} />
      )}
    </div>
  );
}

interface CycleCardProps {
  cycle: Cycle; contact: Contact;
  cycleExpenses: Expense[]; cycleSettlements: Settlement[];
  href: string;
  loaded: boolean;
}

function cycleStats({ cycle, contact, cycleExpenses, cycleSettlements }: CycleCardProps) {
  const spent = cycleExpenses.reduce((s, e) => s + e.amount, 0);
  const paid = cycleSettlements.reduce((s, e) => s + e.amount, 0);
  const dates = formatDate(cycle.startDate)
    + ((cycle.endDate ?? cycle.periodEnd) ? ` – ${formatDate((cycle.endDate ?? cycle.periodEnd)!)}` : "");
  if (contact.type === "budget") {
    const budget = contact.monthlyBudget ?? 0;
    const balance = budget + cycle.carryover - spent;
    return {
      spent, dates, balance,
      percent: budgetUsedPercent(budget, cycle.carryover, spent),
      label: balance < 0 ? "ใช้เกิน" : cycle.status === "open" ? "จะต้องโอน" : "คงเหลือ",
    };
  }
  const balance = spent - paid;
  return {
    spent, dates, balance,
    percent: spent > 0 ? (paid / spent) * 100 : 0,
    label: balance > 0 ? "ยังค้าง" : balance < 0 ? "ชำระเกิน" : "ครบแล้ว",
  };
}

function OpenCycleCard(props: CycleCardProps) {
  const { cycle, contact, cycleExpenses, href, loaded } = props;
  const { spent, dates, balance, percent, label } = cycleStats(props);
  const isBudget = contact.type === "budget";
  const alert = loaded && isBudget && balance < 0;

  return (
    <Link href={href}
      className={`flex items-center gap-4 rounded-[28px] p-5 text-bg animate-rise active:scale-[0.99] ${alert ? "bg-coral" : isBudget ? "bg-lime" : "bg-cyan"}`}>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-bold">● เปิดอยู่</div>
        <div className="truncate text-xl font-bold">{cycle.name}</div>
        <div className="text-xs">{dates}</div>
        <div className="mt-2.5 text-[13px]">{loaded ? label : "กำลังโหลด..."}</div>
        <div className="break-words text-4xl font-bold leading-tight">{loaded ? formatBaht(Math.abs(balance)) : "–"}</div>
        <div className="text-[13px]">
          {loaded ? `${isBudget ? "ใช้ไป" : "จ่ายไป"} ${formatBaht(spent)} · ${cycleExpenses.length} รายการ` : "\u00a0"}
        </div>
      </div>
      <div className="flex flex-col items-center gap-1.5 text-[17px] font-bold">
        {loaded ? `${Math.round(percent)}%` : "–"}
        <div className="flex h-28 w-2.5 items-end overflow-hidden rounded-full bg-bg/25">
          <div className="w-full rounded-full bg-bg" style={{ height: `${loaded ? Math.min(100, Math.max(0, percent)) : 0}%` }} />
        </div>
        <span className="text-[11px] font-semibold">{isBudget ? "ใช้แล้ว" : "ชำระแล้ว"}</span>
      </div>
    </Link>
  );
}

function ClosedCycleRow(props: CycleCardProps) {
  const { cycle, contact, cycleExpenses, href, loaded } = props;
  const { spent, dates, balance, label } = cycleStats(props);
  const pending = !loaded ? 0 : pendingTransfer(cycle, contact.monthlyBudget ?? 0, cycleExpenses);

  return (
    <Link href={href} className="relative flex min-h-14 items-center justify-between gap-3 py-1 active:opacity-70">
      <span className="absolute -left-[27px] top-1/2 h-3 w-3 -translate-y-1/2 rounded-full bg-line ring-4 ring-bg" />
      <span className="min-w-0">
        <span className="block truncate text-[15px] font-semibold">{cycle.name}</span>
        <span className="block text-xs text-muted">{dates}</span>
        <span className="block text-xs text-muted">ปิดแล้ว{loaded && ` · ${cycleExpenses.length} รายการ · ${formatBaht(spent)}`}</span>
      </span>
      {loaded && <span className="flex-none text-right text-[13px] text-muted">
        {label} <b className="text-ink">{balance === 0 && contact.type === "iou" ? "✓" : formatBaht(Math.abs(balance))}</b>
        {pending > 0 && <b className="block text-coral">รอโอน {formatBaht(pending)}</b>}
      </span>}
    </Link>
  );
}

export default function ContactPage() {
  return <Suspense><ContactDetailContent /></Suspense>;
}
