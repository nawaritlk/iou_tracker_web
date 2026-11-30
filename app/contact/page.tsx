"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Contact, Cycle } from "@/lib/types";
import {
  getContacts,
  getCyclesByContact,
  getExpensesByCycle,
  getSettlementsByCycle,
  saveCycle,
} from "@/lib/storage";
import { formatBaht, formatDate } from "@/lib/utils";
import CycleForm from "@/components/CycleForm";
import Button from "@/components/ui/Button";

function ContactDetailContent() {
  const router = useRouter();
  const params = useSearchParams();
  const contactId = params.get("id") ?? "";

  const [contact, setContact] = useState<Contact | undefined>();
  const [cycles, setCycles] = useState<Cycle[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editCycle, setEditCycle] = useState<Cycle | undefined>();

  const refresh = useCallback(() => {
    const all = getContacts();
    const c = all.find((x) => x.id === contactId);
    setContact(c);
    if (c) {
      const list = getCyclesByContact(contactId);
      list.sort(
        (a, b) =>
          new Date(b.startDate).getTime() - new Date(a.startDate).getTime(),
      );
      setCycles(list);
    }
  }, [contactId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  if (!contact) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p style={{ color: "#888780" }}>ไม่พบรายชื่อ</p>
      </div>
    );
  }

  function openAdd() {
    setEditCycle(undefined);
    setShowForm(true);
  }

  function openEdit(c: Cycle) {
    setEditCycle(c);
    setShowForm(true);
  }

  function handleSaved() {
    setShowForm(false);
    refresh();
  }

  async function toggleStatus(cycle: Cycle) {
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
          onClick={() => router.push("/")}
          className="text-white text-lg leading-none"
        >
          ←
        </button>
        <div
          className="w-9 h-9 rounded-full flex items-center justify-center text-xl"
          style={{ backgroundColor: "#3C3C3A" }}
        >
          {contact.emoji}
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-semibold text-white text-sm">{contact.name}</div>
          <div className="text-xs" style={{ color: "#B4B2A9" }}>
            {contact.type === "budget"
              ? `Budget · ${formatBaht(contact.monthlyBudget ?? 0)}/เดือน`
              : "IOU"}
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={openAdd}
          className="text-white text-xl leading-none px-2"
        >
          +
        </Button>
      </div>

      {/* Cycles */}
      <div className="px-4 py-4">
        {cycles.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="text-4xl mb-3">📅</div>
            <div className="font-medium mb-1" style={{ color: "#2C2C2A" }}>
              ยังไม่มีรอบ
            </div>
            <div className="text-sm mb-5" style={{ color: "#888780" }}>
              เพิ่มรอบแรกเพื่อเริ่มบันทึก
            </div>
            <Button variant="primary" onClick={openAdd}>
              เพิ่มรอบแรก
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {cycles.map((cycle) => (
              <CycleCard
                key={cycle.id}
                cycle={cycle}
                contact={contact}
                onClick={() => router.push(`/cycle?id=${cycle.id}`)}
                onEdit={() => openEdit(cycle)}
                onToggle={() => toggleStatus(cycle)}
              />
            ))}
          </div>
        )}
      </div>

      {showForm && (
        <CycleForm
          contactId={contactId}
          cycle={editCycle}
          onClose={() => setShowForm(false)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}

function CycleCard({
  cycle,
  contact,
  onClick,
  onEdit,
  onToggle,
}: {
  cycle: Cycle;
  contact: Contact;
  onClick: () => void;
  onEdit: () => void;
  onToggle: () => void;
}) {
  const expenses = getExpensesByCycle(cycle.id);
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);

  let summaryLine = "";
  let summaryColor = "#888780";

  if (contact.type === "budget") {
    const budget = contact.monthlyBudget ?? 0;
    const transfer = budget + cycle.carryover - totalExpenses;
    summaryLine = `โอน ${formatBaht(transfer)}`;
    summaryColor = transfer >= 0 ? "#3B6D11" : "#A32D2D";
  } else {
    const settlements = getSettlementsByCycle(cycle.id);
    const totalSettled = settlements.reduce((s, s2) => s + s2.amount, 0);
    const remaining = totalExpenses - totalSettled;
    summaryLine =
      remaining > 0
        ? `ค้าง ${formatBaht(remaining)}`
        : remaining < 0
          ? `เกิน ${formatBaht(Math.abs(remaining))}`
          : "ครบแล้ว";
    summaryColor =
      remaining > 0 ? "#A32D2D" : remaining < 0 ? "#2C6DAD" : "#3B6D11";
  }

  return (
    <div
      className="rounded-2xl p-4 cursor-pointer active:opacity-80"
      style={{ backgroundColor: "#E8E6DF" }}
      onClick={onClick}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm" style={{ color: "#2C2C2A" }}>
              {cycle.name}
            </span>
            <span
              className="text-xs px-2 py-0.5 rounded-full"
              style={{
                backgroundColor:
                  cycle.status === "open" ? "#D6EDCA" : "#E8E6DF",
                color: cycle.status === "open" ? "#3B6D11" : "#888780",
                border: `1px solid ${cycle.status === "open" ? "#B8D9A8" : "#D8D6CF"}`,
              }}
            >
              {cycle.status === "open" ? "เปิด" : "ปิด"}
            </span>
          </div>
          <div className="text-xs mt-1" style={{ color: "#888780" }}>
            {formatDate(cycle.startDate)}
            {cycle.endDate ? ` – ${formatDate(cycle.endDate)}` : ""}
          </div>
          <div
            className="text-sm font-medium mt-2"
            style={{ color: summaryColor }}
          >
            {summaryLine}
          </div>
          <div className="text-xs mt-0.5" style={{ color: "#888780" }}>
            {expenses.length} รายการ · {formatBaht(totalExpenses)}
          </div>
        </div>
        <div className="flex gap-1 ml-2">
          <button
            className="text-xs px-2 py-1 rounded-lg"
            style={{ backgroundColor: "#D8D6CF", color: "#2C2C2A" }}
            onClick={(e) => {
              e.stopPropagation();
              onToggle();
            }}
          >
            {cycle.status === "open" ? "ปิด" : "เปิด"}
          </button>
          <button
            className="p-1.5 rounded-xl"
            style={{ color: "#888780" }}
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
          >
            ✏️
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ContactPage() {
  return (
    <Suspense>
      <ContactDetailContent />
    </Suspense>
  );
}
