"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Contact, Cycle, Expense, Settlement } from "@/lib/types";
import {
  getContacts,
  getCycle,
  getExpensesByCycle,
  getSettlementsByCycle,
  saveCycle,
} from "@/lib/storage";
import { formatBaht, formatDate } from "@/lib/utils";
import ExpenseForm from "@/components/ExpenseForm";
import SettlementForm from "@/components/SettlementForm";
import CycleForm from "@/components/CycleForm";
import Button from "@/components/ui/Button";

function CycleDetailContent() {
  const router = useRouter();
  const params = useSearchParams();
  const cycleId = params.get("id") ?? "";

  const [cycle, setCycle] = useState<Cycle | undefined>();
  const [contact, setContact] = useState<Contact | undefined>();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [settlements, setSettlements] = useState<Settlement[]>([]);

  const [modal, setModal] = useState<
    | null
    | { type: "expense"; item?: Expense }
    | { type: "settlement"; item?: Settlement }
    | { type: "cycle" }
  >(null);

  const refresh = useCallback(() => {
    const cy = getCycle(cycleId);
    setCycle(cy);
    if (cy) {
      const all = getContacts();
      setContact(all.find((c) => c.id === cy.contactId));
      const exps = getExpensesByCycle(cycleId);
      exps.sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
      );
      setExpenses(exps);
      const sett = getSettlementsByCycle(cycleId);
      sett.sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
      );
      setSettlements(sett);
    }
  }, [cycleId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  if (!cycle || !contact) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p style={{ color: "#888780" }}>ไม่พบรอบนี้</p>
      </div>
    );
  }

  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const totalSettled = settlements.reduce((s, s2) => s + s2.amount, 0);

  const isBudget = contact.type === "budget";
  const budget = contact.monthlyBudget ?? 0;
  const transfer = budget + cycle.carryover - totalExpenses;
  const remaining = totalExpenses - totalSettled;

  function handleSaved() {
    setModal(null);
    refresh();
  }

  function toggleStatus() {
    if (!cycle) return;
    const updated: Cycle = {
      ...cycle,
      status: cycle.status === "open" ? "closed" : "open",
      endDate:
        cycle.status === "open"
          ? new Date().toISOString().split("T")[0]
          : undefined,
    };
    saveCycle(updated);
    refresh();
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: "#F1EFE8" }}>
      {/* Header */}
      <div
        className="sticky top-0 z-10 px-4 py-4 flex items-center gap-3"
        style={{ backgroundColor: "#2C2C2A" }}
      >
        <button
          onClick={() => router.push(`/contact?id=${contact.id}`)}
          className="text-white text-lg leading-none"
        >
          ←
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-white text-sm">
              {cycle.name}
            </span>
            <span
              className="text-xs px-2 py-0.5 rounded-full"
              style={{
                backgroundColor:
                  cycle.status === "open" ? "#3B6D11" : "#555553",
                color: "#fff",
              }}
            >
              {cycle.status === "open" ? "เปิด" : "ปิด"}
            </span>
          </div>
          <div className="text-xs mt-0.5" style={{ color: "#B4B2A9" }}>
            {contact.emoji} {contact.name}
          </div>
        </div>
        <button
          className="text-xs px-2.5 py-1.5 rounded-lg"
          style={{ backgroundColor: "#3C3C3A", color: "#E8E6DF" }}
          onClick={() => setModal({ type: "cycle" })}
        >
          ✏️
        </button>
      </div>

      {/* Summary Card */}
      <div className="px-4 pt-4">
        {isBudget ? (
          <BudgetSummaryCard
            budget={budget}
            carryover={cycle.carryover}
            totalExpenses={totalExpenses}
            transfer={transfer}
          />
        ) : (
          <IOUSummaryCard
            totalExpenses={totalExpenses}
            totalSettled={totalSettled}
            remaining={remaining}
          />
        )}
      </div>

      {/* Expenses Section */}
      <div className="px-4 mt-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-sm" style={{ color: "#2C2C2A" }}>
            รายการ ({expenses.length})
          </h2>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setModal({ type: "expense" })}
          >
            + เพิ่ม
          </Button>
        </div>

        {expenses.length === 0 ? (
          <div
            className="rounded-2xl p-6 text-center"
            style={{ backgroundColor: "#E8E6DF" }}
          >
            <div className="text-3xl mb-2">🧾</div>
            <div className="text-sm" style={{ color: "#888780" }}>
              ยังไม่มีรายการ
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {expenses.map((exp) => (
              <ExpenseItem
                key={exp.id}
                expense={exp}
                onClick={() => setModal({ type: "expense", item: exp })}
              />
            ))}
          </div>
        )}
      </div>

      {/* Settlements Section (IOU only) */}
      {!isBudget && (
        <div className="px-4 mt-5 pb-8">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-sm" style={{ color: "#2C2C2A" }}>
              การชำระ ({settlements.length})
            </h2>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setModal({ type: "settlement" })}
            >
              + ชำระ
            </Button>
          </div>

          {settlements.length === 0 ? (
            <div
              className="rounded-2xl p-5 text-center"
              style={{ backgroundColor: "#E8E6DF" }}
            >
              <div className="text-sm" style={{ color: "#888780" }}>
                ยังไม่มีการชำระ
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {settlements.map((s) => (
                <SettlementItem
                  key={s.id}
                  settlement={s}
                  onClick={() => setModal({ type: "settlement", item: s })}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Close button at bottom for budget */}
      {isBudget && (
        <div className="px-4 pb-8 mt-4">
          <Button
            variant={cycle.status === "open" ? "secondary" : "ghost"}
            fullWidth
            onClick={toggleStatus}
          >
            {cycle.status === "open" ? "ปิดรอบ" : "เปิดรอบอีกครั้ง"}
          </Button>
        </div>
      )}

      {/* Modals */}
      {modal?.type === "expense" && (
        <ExpenseForm
          cycleId={cycleId}
          expense={modal.item}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}
      {modal?.type === "settlement" && (
        <SettlementForm
          cycleId={cycleId}
          settlement={modal.item}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}
      {modal?.type === "cycle" && cycle && (
        <CycleForm
          contactId={contact.id}
          cycle={cycle}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            const refreshed = getCycle(cycleId);
            if (refreshed) {
              setCycle(refreshed);
            } else {
              router.push(`/contact?id=${contact.id}`);
            }
            refresh();
          }}
        />
      )}
    </div>
  );
}

function BudgetSummaryCard({
  budget,
  carryover,
  totalExpenses,
  transfer,
}: {
  budget: number;
  carryover: number;
  totalExpenses: number;
  transfer: number;
}) {
  return (
    <div
      className="rounded-2xl p-4"
      style={{ backgroundColor: "#2C2C2A", color: "#fff" }}
    >
      <div className="text-xs mb-3" style={{ color: "#B4B2A9" }}>
        สรุปงบประมาณ
      </div>
      <div className="flex flex-col gap-2">
        <SummaryRow label="งบรายเดือน" value={formatBaht(budget)} />
        {carryover !== 0 && (
          <SummaryRow
            label={carryover > 0 ? "ยอดยกมา (เหลือ)" : "ยอดยกมา (ขาด)"}
            value={formatBaht(carryover)}
            valueColor={carryover > 0 ? "#7EC45B" : "#E06060"}
          />
        )}
        <SummaryRow
          label="ใช้ไปแล้ว"
          value={`-${formatBaht(totalExpenses)}`}
          valueColor="#E06060"
        />
        <div
          className="border-t pt-2 mt-1"
          style={{ borderColor: "#3C3C3A" }}
        />
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold">ยอดโอน</span>
          <span
            className="text-lg font-bold"
            style={{ color: transfer >= 0 ? "#7EC45B" : "#E06060" }}
          >
            {formatBaht(transfer)}
          </span>
        </div>
      </div>
    </div>
  );
}

function IOUSummaryCard({
  totalExpenses,
  totalSettled,
  remaining,
}: {
  totalExpenses: number;
  totalSettled: number;
  remaining: number;
}) {
  return (
    <div
      className="rounded-2xl p-4"
      style={{ backgroundColor: "#2C2C2A", color: "#fff" }}
    >
      <div className="text-xs mb-3" style={{ color: "#B4B2A9" }}>
        สรุป IOU
      </div>
      <div className="flex flex-col gap-2">
        <SummaryRow label="จ่ายไปทั้งหมด" value={formatBaht(totalExpenses)} />
        <SummaryRow
          label="ชำระแล้ว"
          value={`-${formatBaht(totalSettled)}`}
          valueColor="#7EC45B"
        />
        <div
          className="border-t pt-2 mt-1"
          style={{ borderColor: "#3C3C3A" }}
        />
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold">ยังค้างอยู่</span>
          <span
            className="text-lg font-bold"
            style={{
              color:
                remaining > 0
                  ? "#E06060"
                  : remaining < 0
                    ? "#6B9ED4"
                    : "#7EC45B",
            }}
          >
            {remaining === 0 ? "ครบแล้ว ✓" : formatBaht(remaining)}
          </span>
        </div>
      </div>
    </div>
  );
}

function SummaryRow({
  label,
  value,
  valueColor = "#fff",
}: {
  label: string;
  value: string;
  valueColor?: string;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs" style={{ color: "#B4B2A9" }}>
        {label}
      </span>
      <span className="text-sm font-medium" style={{ color: valueColor }}>
        {value}
      </span>
    </div>
  );
}

function ExpenseItem({
  expense,
  onClick,
}: {
  expense: Expense;
  onClick: () => void;
}) {
  return (
    <div
      className="rounded-xl px-4 py-3 flex items-center gap-3 cursor-pointer active:opacity-70"
      style={{ backgroundColor: "#E8E6DF" }}
      onClick={onClick}
    >
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium" style={{ color: "#2C2C2A" }}>
          {expense.name}
        </div>
        <div className="text-xs mt-0.5" style={{ color: "#888780" }}>
          {formatDate(expense.date)}
          {expense.note ? ` · ${expense.note}` : ""}
        </div>
      </div>
      <div className="text-sm font-semibold" style={{ color: "#2C2C2A" }}>
        {formatBaht(expense.amount)}
      </div>
    </div>
  );
}

function SettlementItem({
  settlement,
  onClick,
}: {
  settlement: Settlement;
  onClick: () => void;
}) {
  return (
    <div
      className="rounded-xl px-4 py-3 flex items-center gap-3 cursor-pointer active:opacity-70"
      style={{ backgroundColor: "#E8E6DF", border: "1px solid #D6EDCA" }}
      onClick={onClick}
    >
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium" style={{ color: "#3B6D11" }}>
          ชำระ
        </div>
        <div className="text-xs mt-0.5" style={{ color: "#888780" }}>
          {formatDate(settlement.date)}
          {settlement.note ? ` · ${settlement.note}` : ""}
        </div>
      </div>
      <div className="text-sm font-semibold" style={{ color: "#3B6D11" }}>
        +{formatBaht(settlement.amount)}
      </div>
    </div>
  );
}

export default function CyclePage() {
  return (
    <Suspense>
      <CycleDetailContent />
    </Suspense>
  );
}
