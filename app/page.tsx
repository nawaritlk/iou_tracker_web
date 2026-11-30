"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Contact } from "@/lib/types";
import {
  getContacts,
  getCyclesByContact,
  getExpensesByCycle,
  getSettlementsByCycle,
} from "@/lib/storage";
import { formatBaht } from "@/lib/utils";
import ContactForm from "@/components/ContactForm";
import Button from "@/components/ui/Button";

interface ContactSummary {
  contact: Contact;
  summary: string;
  summaryColor: string;
}

function buildSummary(contact: Contact): { text: string; color: string } {
  const cycles = getCyclesByContact(contact.id);
  const openCycles = cycles.filter((c) => c.status === "open");

  if (cycles.length === 0) {
    return { text: "ยังไม่มีรอบ", color: "#888780" };
  }

  if (contact.type === "budget") {
    const totalTransfer = openCycles.reduce((sum, cycle) => {
      const expenses = getExpensesByCycle(cycle.id);
      const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
      const budget = contact.monthlyBudget ?? 0;
      const transfer = budget + cycle.carryover - totalExpenses;
      return sum + transfer;
    }, 0);

    if (openCycles.length === 0) {
      const lastCycle = cycles[cycles.length - 1];
      const expenses = getExpensesByCycle(lastCycle.id);
      const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
      const budget = contact.monthlyBudget ?? 0;
      const transfer = budget + lastCycle.carryover - totalExpenses;
      return {
        text: `โอน ${formatBaht(transfer)}`,
        color: transfer >= 0 ? "#3B6D11" : "#A32D2D",
      };
    }

    return {
      text: `โอน ${formatBaht(totalTransfer)} (${openCycles.length} รอบ)`,
      color: totalTransfer >= 0 ? "#3B6D11" : "#A32D2D",
    };
  } else {
    const totalOwed = openCycles.reduce((sum, cycle) => {
      const expenses = getExpensesByCycle(cycle.id);
      const settlements = getSettlementsByCycle(cycle.id);
      const totalExp = expenses.reduce((s, e) => s + e.amount, 0);
      const totalSet = settlements.reduce((s, s2) => s + s2.amount, 0);
      return sum + (totalExp - totalSet);
    }, 0);

    if (openCycles.length === 0) {
      return { text: "ไม่มียอดค้าง", color: "#888780" };
    }

    return {
      text: `ค้าง ${formatBaht(totalOwed)}`,
      color: totalOwed > 0 ? "#A32D2D" : "#3B6D11",
    };
  }
}

export default function HomePage() {
  const router = useRouter();
  const [contacts, setContacts] = useState<ContactSummary[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editContact, setEditContact] = useState<Contact | undefined>();

  const refresh = useCallback(() => {
    const list = getContacts();
    setContacts(
      list.map((c) => {
        const { text, color } = buildSummary(c);
        return { contact: c, summary: text, summaryColor: color };
      }),
    );
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  function openAdd() {
    setEditContact(undefined);
    setShowForm(true);
  }

  function openEdit(c: Contact) {
    setEditContact(c);
    setShowForm(true);
  }

  function handleSaved() {
    setShowForm(false);
    refresh();
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: "#F1EFE8" }}>
      {/* Header */}
      <div
        className="sticky top-0 z-10 px-4 py-4 flex items-center justify-between"
        style={{ backgroundColor: "#2C2C2A" }}
      >
        <h1 className="text-lg font-semibold text-white">IOU Tracker</h1>
        <Button
          variant="ghost"
          size="sm"
          onClick={openAdd}
          className="text-white text-xl leading-none px-2"
        >
          +
        </Button>
      </div>

      {/* Content */}
      <div className="px-4 py-4">
        {contacts.length === 0 ? (
          <EmptyState onAdd={openAdd} />
        ) : (
          <div className="flex flex-col gap-3">
            {contacts.map(({ contact, summary, summaryColor }) => (
              <ContactCard
                key={contact.id}
                contact={contact}
                summary={summary}
                summaryColor={summaryColor}
                onClick={() => router.push(`/contact?id=${contact.id}`)}
                onEdit={() => openEdit(contact)}
              />
            ))}
          </div>
        )}
      </div>

      {showForm && (
        <ContactForm
          contact={editContact}
          onClose={() => setShowForm(false)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}

function ContactCard({
  contact,
  summary,
  summaryColor,
  onClick,
  onEdit,
}: {
  contact: Contact;
  summary: string;
  summaryColor: string;
  onClick: () => void;
  onEdit: () => void;
}) {
  return (
    <div
      className="rounded-2xl p-4 flex items-center gap-3 cursor-pointer active:opacity-80"
      style={{ backgroundColor: "#E8E6DF" }}
      onClick={onClick}
    >
      <div
        className="w-11 h-11 rounded-full flex items-center justify-center text-2xl flex-shrink-0"
        style={{ backgroundColor: "#D8D6CF" }}
      >
        {contact.emoji}
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-medium text-sm" style={{ color: "#2C2C2A" }}>
          {contact.name}
        </div>
        <div className="text-xs mt-0.5" style={{ color: "#888780" }}>
          {contact.type === "budget"
            ? `Budget · ${formatBaht(contact.monthlyBudget ?? 0)}/เดือน`
            : "IOU"}
        </div>
        <div
          className="text-xs mt-1 font-medium"
          style={{ color: summaryColor }}
        >
          {summary}
        </div>
      </div>
      <button
        className="p-2 rounded-xl"
        style={{ color: "#888780" }}
        onClick={(e) => {
          e.stopPropagation();
          onEdit();
        }}
      >
        ✏️
      </button>
    </div>
  );
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-8 text-center">
      <div className="text-5xl mb-4">👥</div>
      <div className="text-base font-medium mb-2" style={{ color: "#2C2C2A" }}>
        ยังไม่มีรายชื่อ
      </div>
      <div className="text-sm mb-6" style={{ color: "#888780" }}>
        เพิ่มคนที่คุณออกเงินให้หรือจัดงบประมาณ
      </div>
      <Button variant="primary" onClick={onAdd}>
        เพิ่มรายชื่อแรก
      </Button>
    </div>
  );
}
