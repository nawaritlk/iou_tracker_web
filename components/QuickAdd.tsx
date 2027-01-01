"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Modal from "./ui/Modal";
import Button from "./ui/Button";
import LucideIcon from "./ui/LucideIcon";
import { contactIcon } from "@/lib/contactIcon";
import ContactForm from "./ContactForm";
import ExpenseForm from "./ExpenseForm";
import { listenContacts, listenCyclesByContact } from "@/lib/firestore";
import { Contact, Cycle } from "@/lib/types";
import { useAuth } from "@/context/AuthContext";

// Add an expense from anywhere: pick a contact (skipped when given), then fill in the item
export default function QuickAdd({ contactId, onClose }: { contactId?: string; onClose: () => void }) {
  const { uid } = useAuth();
  const router = useRouter();
  const [contacts, setContacts] = useState<Contact[]>();
  const [pickedId, setPickedId] = useState(contactId);
  const [loaded, setLoaded] = useState<{ contactId: string; cycles: Cycle[] }>();
  const [addingContact, setAddingContact] = useState(false);

  useEffect(() => {
    if (!uid) return;
    return listenContacts(uid, setContacts);
  }, [uid]);

  useEffect(() => {
    if (!uid || !pickedId) return;
    return listenCyclesByContact(uid, pickedId, (cycles) => setLoaded({ contactId: pickedId, cycles }));
  }, [uid, pickedId]);

  if (addingContact) return <ContactForm onClose={onClose} onSaved={onClose} />;

  const contact = contacts?.find((c) => c.id === pickedId);

  if (!pickedId) {
    const sorted = [...(contacts ?? [])].sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity));
    return (
      <Modal title="เพิ่มรายการให้ใคร" onClose={onClose}>
        <div className="flex flex-col gap-2">
          {sorted.map((c) => (
            <button key={c.id} type="button" onClick={() => setPickedId(c.id)}
              className="flex min-h-14 items-center gap-3 rounded-2xl border border-line bg-bg px-4 text-left active:scale-[0.99]">
              <LucideIcon name={contactIcon(c)} className="flex-none text-muted" />
              <span className="min-w-0 flex-1 truncate font-semibold">{c.name}</span>
              <span className="text-xs text-muted">{c.type === "budget" ? "Budget" : "IOU"}</span>
            </button>
          ))}
          <Button variant="secondary" fullWidth onClick={() => setAddingContact(true)}>+ เพิ่มรายชื่อใหม่</Button>
        </div>
      </Modal>
    );
  }

  if (!contact || loaded?.contactId !== pickedId) return null;

  const openCycle = loaded.cycles
    .filter((c) => c.status === "open")
    .sort((a, b) => b.startDate.localeCompare(a.startDate))[0];

  if (!openCycle) {
    return (
      <Modal title="ยังไม่มีรอบที่เปิดอยู่" subtitle={contact.name} onClose={onClose}>
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted">เพิ่มรอบใหม่ก่อน แล้วจึงบันทึกรายการได้</p>
          <Button fullWidth onClick={() => { onClose(); router.push(`/contact?id=${contact.id}&new=1`); }}>
            เพิ่มรอบใหม่
          </Button>
        </div>
      </Modal>
    );
  }

  return (
    <ExpenseForm cycleId={openCycle.id} subtitle={`${contact.name} · ${openCycle.name}`}
      budget={contact.type === "budget"} onClose={onClose} onSaved={onClose} />
  );
}
