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
  saveCycle,
} from "@/lib/firestore";
import { formatBaht, formatDate, todayISO, carryoverFrom, pendingTransfer } from "@/lib/utils";
import CycleForm from "@/components/CycleForm";
import Button from "@/components/ui/Button";
import { useAuth } from "@/context/AuthContext";

function ContactDetailContent() {
  const router = useRouter();
  const params = useSearchParams();
  const contactId = params.get("id") ?? "";
  const { uid } = useAuth();

  const [contact, setContact] = useState<Contact | undefined>();
  const [cycles, setCycles] = useState<Cycle[]>([]);
  const [expenses, setExpenses] = useState<Map<string, Expense[]>>(new Map());
  const [settlements, setSettlements] = useState<Map<string, Settlement[]>>(new Map());
  const [showForm, setShowForm] = useState(false);
  const [editCycle, setEditCycle] = useState<Cycle | undefined>();
  const [autoCarryover, setAutoCarryover] = useState<number | undefined>();

  // Listen to contact
  useEffect(() => {
    if (!uid) return;
    return listenContacts(uid, (all) => {
      setContact(all.find((c) => c.id === contactId));
    });
  }, [uid, contactId]);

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
    if (!uid || cycles.length === 0) return;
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

  if (!contact) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p style={{ color: "#888780" }}>กำลังโหลด...</p>
      </div>
    );
  }

  function calcAutoCarryover(): number | undefined {
    if (!contact || contact.type !== "budget" || cycles.length === 0) return undefined;
    const last = [...cycles].sort(
      (a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime()
    )[0];
    const exps = expenses.get(last.id) ?? [];
    const total = exps.reduce((s, e) => s + e.amount, 0);
    return carryoverFrom(last, contact.monthlyBudget ?? 0, total);
  }

  function openNewCycle() {
    setEditCycle(undefined);
    setAutoCarryover(calcAutoCarryover());
    setShowForm(true);
  }

  async function toggleStatus(cycle: Cycle) {
    if (!uid) return;
    await saveCycle(uid, {
      ...cycle,
      status: cycle.status === "open" ? "closed" : "open",
      endDate: cycle.status === "open" ? todayISO() : undefined,
      transferPending: cycle.status === "open" && contact?.type === "budget" ? true : undefined,
    });
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: "#F1EFE8" }}>
      <div className="sticky top-0 z-10 px-4 py-4 flex items-center gap-3"
        style={{ backgroundColor: "#2C2C2A" }}>
        <Link href="/" className="text-white text-lg p-2 -ml-2 leading-none">←</Link>
        <div className="w-9 h-9 rounded-full flex items-center justify-center text-xl"
          style={{ backgroundColor: "#3C3C3A" }}>{contact.emoji}</div>
        <div className="flex-1 min-w-0">
          <div className="font-semibold text-white text-sm">{contact.name}</div>
          <div className="text-xs" style={{ color: "#B4B2A9" }}>
            {contact.type === "budget" ? `Budget · ${formatBaht(contact.monthlyBudget ?? 0)}/เดือน` : "IOU"}
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={openNewCycle}
          className="text-white text-xl leading-none px-2">+</Button>
      </div>

      <div className="px-4 py-4">
        {cycles.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="text-4xl mb-3">📅</div>
            <div className="font-medium mb-1" style={{ color: "#2C2C2A" }}>ยังไม่มีรอบ</div>
            <div className="text-sm mb-5" style={{ color: "#888780" }}>เพิ่มรอบแรกเพื่อเริ่มบันทึก</div>
            <Button variant="primary" onClick={openNewCycle}>เพิ่มรอบแรก</Button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {cycles.map((cycle) => (
              <CycleCard key={cycle.id} cycle={cycle} contact={contact}
                cycleExpenses={expenses.get(cycle.id) ?? []}
                cycleSettlements={settlements.get(cycle.id) ?? []}
                onClick={() => router.push(`/cycle?id=${cycle.id}`)}
                onEdit={() => { setEditCycle(cycle); setShowForm(true); }}
                onToggle={() => toggleStatus(cycle)} />
            ))}
          </div>
        )}
      </div>

      {showForm && (
        <CycleForm contactId={contactId} isBudget={contact.type === "budget"} cycle={editCycle}
          defaultCarryover={editCycle ? undefined : autoCarryover}
          onClose={() => setShowForm(false)}
          onSaved={() => setShowForm(false)} />
      )}
    </div>
  );
}

function CycleCard({ cycle, contact, cycleExpenses, cycleSettlements, onClick, onEdit, onToggle }: {
  cycle: Cycle; contact: Contact;
  cycleExpenses: Expense[]; cycleSettlements: Settlement[];
  onClick: () => void; onEdit: () => void; onToggle: () => void;
}) {
  const totalExpenses = cycleExpenses.reduce((s, e) => s + e.amount, 0);
  const pending = pendingTransfer(cycle, contact.monthlyBudget ?? 0, cycleExpenses);
  let summaryLine = "";
  let summaryColor = "#888780";

  if (contact.type === "budget") {
    const transfer = (contact.monthlyBudget ?? 0) + cycle.carryover - totalExpenses;
    summaryLine = transfer >= 0 ? `โอน ${formatBaht(transfer)}` : `ใช้เกิน ${formatBaht(-transfer)}`;
    summaryColor = transfer >= 0 ? "#3B6D11" : "#A32D2D";
  } else {
    const totalSettled = cycleSettlements.reduce((s, s2) => s + s2.amount, 0);
    const remaining = totalExpenses - totalSettled;
    summaryLine = remaining > 0 ? `ค้าง ${formatBaht(remaining)}`
      : remaining < 0 ? `เกิน ${formatBaht(Math.abs(remaining))}` : "ครบแล้ว";
    summaryColor = remaining > 0 ? "#A32D2D" : remaining < 0 ? "#2C6DAD" : "#3B6D11";
  }

  return (
    <div className="rounded-2xl p-4 cursor-pointer active:opacity-80"
      style={{ backgroundColor: "#E8E6DF" }} onClick={onClick}>
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm" style={{ color: "#2C2C2A" }}>{cycle.name}</span>
            <span className="text-xs px-2 py-0.5 rounded-full" style={{
              backgroundColor: cycle.status === "open" ? "#D6EDCA" : "#E8E6DF",
              color: cycle.status === "open" ? "#3B6D11" : "#888780",
              border: `1px solid ${cycle.status === "open" ? "#B8D9A8" : "#D8D6CF"}`,
            }}>{cycle.status === "open" ? "เปิด" : "ปิด"}</span>
          </div>
          <div className="text-xs mt-1" style={{ color: "#888780" }}>
            {formatDate(cycle.startDate)}
            {(cycle.endDate ?? cycle.periodEnd) ? ` – ${formatDate(cycle.endDate ?? cycle.periodEnd!)}` : ""}
          </div>
          <div className="text-sm font-medium mt-2" style={{ color: summaryColor }}>{summaryLine}</div>
          {pending > 0 && (
            <div className="text-xs mt-0.5 font-medium" style={{ color: "#A32D2D" }}>
              รอโอน {formatBaht(pending)}
            </div>
          )}
          <div className="text-xs mt-0.5" style={{ color: "#888780" }}>
            {cycleExpenses.length} รายการ · {formatBaht(totalExpenses)}
          </div>
        </div>
        <div className="flex gap-1 ml-2">
          <button className="text-xs px-2 py-1 rounded-lg"
            style={{ backgroundColor: "#D8D6CF", color: "#2C2C2A" }}
            onClick={(e) => { e.stopPropagation(); onToggle(); }}>
            {cycle.status === "open" ? "ปิด" : "เปิด"}
          </button>
          <button className="p-1.5 rounded-xl" style={{ color: "#888780" }}
            onClick={(e) => { e.stopPropagation(); onEdit(); }}>✏️</button>
        </div>
      </div>
    </div>
  );
}

export default function ContactPage() {
  return <Suspense><ContactDetailContent /></Suspense>;
}
