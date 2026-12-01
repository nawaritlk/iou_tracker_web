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
import { formatBaht, pendingTransfer } from "@/lib/utils";
import ContactForm from "@/components/ContactForm";
import ExpenseForm from "@/components/ExpenseForm";
import LoginScreen from "@/components/LoginScreen";
import Button from "@/components/ui/Button";
import { useAuth } from "@/context/AuthContext";

// ─── Summary helpers ──────────────────────────────────────────────────────────

function calcBudgetSummary(contact: Contact, cycles: Cycle[], expenses: Map<string, Expense[]>) {
  const open = cycles.filter((c) => c.status === "open");
  if (cycles.length === 0) return { text: "ยังไม่มีรอบ", color: "#888780" };
  const target = open.length > 0 ? open : [cycles[cycles.length - 1]];
  const transfer = target.reduce((sum, cy) => {
    const spent = (expenses.get(cy.id) ?? []).reduce((s, e) => s + e.amount, 0);
    return sum + ((contact.monthlyBudget ?? 0) + cy.carryover - spent);
  }, 0);
  const label = open.length > 1 ? ` (${open.length} รอบ)` : "";
  return { text: `โอน ${formatBaht(transfer)}${label}`, color: transfer >= 0 ? "#3B6D11" : "#A32D2D" };
}

function calcIOUSummary(cycles: Cycle[], expenses: Map<string, Expense[]>, settlements: Map<string, Settlement[]>) {
  const open = cycles.filter((c) => c.status === "open");
  if (open.length === 0) return { text: "ไม่มียอดค้าง", color: "#888780" };
  const remaining = open.reduce((sum, cy) => {
    const spent = (expenses.get(cy.id) ?? []).reduce((s, e) => s + e.amount, 0);
    const paid = (settlements.get(cy.id) ?? []).reduce((s, s2) => s + s2.amount, 0);
    return sum + (spent - paid);
  }, 0);
  return { text: `ค้าง ${formatBaht(remaining)}`, color: remaining > 0 ? "#A32D2D" : "#3B6D11" };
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
  const { uid, loading, signOut } = useAuth();
  const router = useRouter();

  const [contacts, setContacts] = useState<Contact[]>([]);
  const [cycles, setCycles] = useState<Map<string, Cycle[]>>(new Map());
  const [expenses, setExpenses] = useState<Map<string, Expense[]>>(new Map());
  const [settlements, setSettlements] = useState<Map<string, Settlement[]>>(new Map());

  const [showContactForm, setShowContactForm] = useState(false);
  const [editContact, setEditContact] = useState<Contact | undefined>();
  const [reorderMode, setReorderMode] = useState(false);
  const [quickAddCycleId, setQuickAddCycleId] = useState<string | null>(null);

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
          const spent = (expenses.get(cy.id) ?? []).reduce((s, e) => s + e.amount, 0);
          totalTransfer += (contact.monthlyBudget ?? 0) + cy.carryover - spent;
        }
      } else {
        for (const cy of open) {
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

  function handleQuickAdd(contact: Contact) {
    const cys = cycles.get(contact.id) ?? [];
    const openCycle = [...cys]
      .filter((c) => c.status === "open")
      .sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime())[0];
    if (!openCycle) {
      alert("ยังไม่มีรอบที่เปิดอยู่\nกรุณาเพิ่มรอบก่อนบันทึกรายการ");
      return;
    }
    setQuickAddCycleId(openCycle.id);
  }

  const totalPending = contacts.reduce(
    (sum, c) => sum + calcPendingTransfer(c, cycles.get(c.id) ?? [], expenses), 0
  );

  const hasDashboard = contacts.some((c) => {
    const cys = cycles.get(c.id) ?? [];
    return cys.some((cy) => cy.status === "open");
  });

  return (
    <div className="min-h-screen" style={{ backgroundColor: "#F1EFE8" }}>
      {/* Header */}
      <div className="sticky top-0 z-10 px-4 py-4 flex items-center justify-between"
        style={{ backgroundColor: "#2C2C2A" }}>
        <h1 className="text-lg font-semibold text-white">
          IOU Tracker
          <span className="ml-2 text-xs font-normal" style={{ color: "#888780" }}>
            v{process.env.NEXT_PUBLIC_APP_VERSION}
          </span>
        </h1>
        <div className="flex items-center gap-1">
          {contacts.length > 1 && (
            <button
              onClick={() => setReorderMode((v) => !v)}
              className="text-sm px-2 py-1 rounded-lg transition-colors"
              style={{
                backgroundColor: reorderMode ? "#F1EFE8" : "transparent",
                color: reorderMode ? "#2C2C2A" : "#888780",
              }}>
              ⇅
            </button>
          )}
          <button onClick={signOut} className="text-sm px-2 py-1" style={{ color: "#888780" }}>ออก</button>
          <Button variant="ghost" size="sm"
            onClick={() => { setEditContact(undefined); setShowContactForm(true); }}
            className="text-white text-xl leading-none px-2">+</Button>
        </div>
      </div>

      <div className="px-4 py-4">
        {totalPending > 0 && (
          <div className="rounded-2xl p-4 mb-4 flex items-center justify-between"
            style={{ backgroundColor: "#A32D2D" }}>
            <span className="text-sm text-white">รอโอน (จบรอบแล้ว)</span>
            <span className="text-base font-bold text-white">{formatBaht(totalPending)}</span>
          </div>
        )}

        {/* Dashboard */}
        {hasDashboard && (
          <div className="rounded-2xl p-4 mb-4 flex gap-3"
            style={{ backgroundColor: "#2C2C2A" }}>
            <div className="flex-1 text-center">
              <div className="text-xs mb-1" style={{ color: "#B4B2A9" }}>โอนรวม (Budget)</div>
              <div className="text-base font-bold"
                style={{ color: totalTransfer >= 0 ? "#7EC45B" : "#E06060" }}>
                {formatBaht(totalTransfer)}
              </div>
            </div>
            <div className="w-px self-stretch" style={{ backgroundColor: "#3C3C3A" }} />
            <div className="flex-1 text-center">
              <div className="text-xs mb-1" style={{ color: "#B4B2A9" }}>ค้างรวม (IOU)</div>
              <div className="text-base font-bold"
                style={{ color: totalOwed > 0 ? "#E06060" : "#7EC45B" }}>
                {formatBaht(totalOwed)}
              </div>
            </div>
          </div>
        )}

        {contacts.length === 0 ? (
          <EmptyState onAdd={() => { setEditContact(undefined); setShowContactForm(true); }} />
        ) : (
          <div className="flex flex-col gap-3">
            {sortedContacts.map((contact, idx) => {
              const cys = cycles.get(contact.id) ?? [];
              const { text, color } = contact.type === "budget"
                ? calcBudgetSummary(contact, cys, expenses)
                : calcIOUSummary(cys, expenses, settlements);
              return (
                <ContactCard key={contact.id}
                  contact={contact} summary={text} summaryColor={color}
                  pending={calcPendingTransfer(contact, cys, expenses)}
                  reorderMode={reorderMode}
                  canMoveUp={idx > 0}
                  canMoveDown={idx < sortedContacts.length - 1}
                  onClick={() => router.push(`/contact?id=${contact.id}`)}
                  onEdit={() => { setEditContact(contact); setShowContactForm(true); }}
                  onQuickAdd={() => handleQuickAdd(contact)}
                  onMoveUp={() => handleMove(idx, idx - 1)}
                  onMoveDown={() => handleMove(idx, idx + 1)} />
              );
            })}
          </div>
        )}
      </div>

      {showContactForm && (
        <ContactForm contact={editContact}
          onClose={() => setShowContactForm(false)}
          onSaved={() => setShowContactForm(false)} />
      )}
      {quickAddCycleId && (
        <ExpenseForm cycleId={quickAddCycleId}
          onClose={() => setQuickAddCycleId(null)}
          onSaved={() => setQuickAddCycleId(null)} />
      )}
    </div>
  );
}

function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: "#F1EFE8" }}>
      <div className="text-sm" style={{ color: "#888780" }}>กำลังโหลด...</div>
    </div>
  );
}

function ContactCard({
  contact, summary, summaryColor, pending,
  reorderMode, canMoveUp, canMoveDown,
  onClick, onEdit, onQuickAdd, onMoveUp, onMoveDown,
}: {
  contact: Contact; summary: string; summaryColor: string; pending: number;
  reorderMode: boolean; canMoveUp: boolean; canMoveDown: boolean;
  onClick: () => void; onEdit: () => void; onQuickAdd: () => void;
  onMoveUp: () => void; onMoveDown: () => void;
}) {
  return (
    <div className="rounded-2xl p-4 flex items-center gap-3 cursor-pointer active:opacity-80"
      style={{ backgroundColor: "#E8E6DF" }} onClick={onClick}>
      <div className="w-11 h-11 rounded-full flex items-center justify-center text-2xl flex-shrink-0"
        style={{ backgroundColor: "#D8D6CF" }}>{contact.emoji}</div>
      <div className="flex-1 min-w-0">
        <div className="font-medium text-sm" style={{ color: "#2C2C2A" }}>{contact.name}</div>
        <div className="text-xs mt-0.5" style={{ color: "#888780" }}>
          {contact.type === "budget" ? `Budget · ${formatBaht(contact.monthlyBudget ?? 0)}/เดือน` : "IOU"}
        </div>
        <div className="text-xs mt-1 font-medium" style={{ color: summaryColor }}>{summary}</div>
        {pending > 0 && (
          <div className="text-xs mt-0.5 font-medium" style={{ color: "#A32D2D" }}>
            รอโอน {formatBaht(pending)}
          </div>
        )}
      </div>

      {reorderMode ? (
        <div className="flex flex-col gap-1">
          <button className="text-base px-2 py-0.5 rounded disabled:opacity-30"
            style={{ color: "#2C2C2A" }}
            disabled={!canMoveUp}
            onClick={(e) => { e.stopPropagation(); onMoveUp(); }}>↑</button>
          <button className="text-base px-2 py-0.5 rounded disabled:opacity-30"
            style={{ color: "#2C2C2A" }}
            disabled={!canMoveDown}
            onClick={(e) => { e.stopPropagation(); onMoveDown(); }}>↓</button>
        </div>
      ) : (
        <div className="flex gap-1">
          <button className="p-2 rounded-xl text-sm"
            style={{ color: "#888780" }}
            onClick={(e) => { e.stopPropagation(); onQuickAdd(); }}>
            🧾+
          </button>
          <button className="p-2 rounded-xl"
            style={{ color: "#888780" }}
            onClick={(e) => { e.stopPropagation(); onEdit(); }}>✏️</button>
        </div>
      )}
    </div>
  );
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-8 text-center">
      <div className="text-5xl mb-4">👥</div>
      <div className="text-base font-medium mb-2" style={{ color: "#2C2C2A" }}>ยังไม่มีรายชื่อ</div>
      <div className="text-sm mb-6" style={{ color: "#888780" }}>เพิ่มคนที่คุณออกเงินให้หรือจัดงบประมาณ</div>
      <Button variant="primary" onClick={onAdd}>เพิ่มรายชื่อแรก</Button>
    </div>
  );
}
