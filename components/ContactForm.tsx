"use client";

import { useState } from "react";
import Modal from "./ui/Modal";
import Input from "./ui/Input";
import { Select } from "./ui/Input";
import Button from "./ui/Button";
import { Contact, ContactType } from "@/lib/types";
import { generateId } from "@/lib/utils";
import { saveContact, deleteContact } from "@/lib/firestore";
import { useAuth } from "@/context/AuthContext";

const EMOJI_OPTIONS = [
  "👩", "👨", "👴", "👵", "🧑", "👦", "👧",
  "👩‍❤️‍👨", "🏠", "🏢", "💼", "🎓", "🌟", "💫", "🤝",
];

interface Props {
  contact?: Contact;
  onClose: () => void;
  onSaved: () => void;
}

export default function ContactForm({ contact, onClose, onSaved }: Props) {
  const { uid } = useAuth();
  const [name, setName] = useState(contact?.name ?? "");
  const [emoji, setEmoji] = useState(contact?.emoji ?? "👩");
  const [type, setType] = useState<ContactType>(contact?.type ?? "budget");
  const [monthlyBudget, setMonthlyBudget] = useState(
    contact?.monthlyBudget?.toString() ?? ""
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  function validate() {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = "กรุณาใส่ชื่อ";
    if (type === "budget") {
      const val = parseFloat(monthlyBudget);
      if (isNaN(val) || val <= 0) e.monthlyBudget = "กรุณาใส่งบประมาณที่ถูกต้อง";
    }
    return e;
  }

  async function handleSubmit() {
    const e = validate();
    if (Object.keys(e).length > 0) { setErrors(e); return; }
    if (!uid) return;
    const c: Contact = {
      id: contact?.id ?? generateId(),
      name: name.trim(),
      emoji,
      type,
      monthlyBudget: type === "budget" ? parseFloat(monthlyBudget) : undefined,
      order: contact?.order ?? Date.now(),
    };
    try {
      await saveContact(uid, c);
      onSaved();
    } catch (err) {
      console.error("saveContact failed:", err);
      alert("บันทึกไม่สำเร็จ: " + (err instanceof Error ? err.message : String(err)));
    }
  }

  async function handleDelete() {
    if (!contact || !uid) return;
    if (confirm(`ลบ ${contact.name}? รายการทั้งหมดจะถูกลบด้วย`)) {
      await deleteContact(uid, contact.id);
      onSaved();
    }
  }

  return (
    <Modal title={contact ? "แก้ไขรายชื่อ" : "เพิ่มรายชื่อ"} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium" style={{ color: "#2C2C2A" }}>อีโมจิ</label>
          <div className="flex flex-wrap gap-2">
            {EMOJI_OPTIONS.map((e) => (
              <button
                key={e}
                onClick={() => setEmoji(e)}
                className="text-2xl w-10 h-10 rounded-xl flex items-center justify-center transition-all"
                style={{ backgroundColor: emoji === e ? "#2C2C2A" : "#E8E6DF" }}
              >
                {e}
              </button>
            ))}
          </div>
        </div>

        <Input label="ชื่อ" value={name} onChange={(e) => setName(e.target.value)}
          placeholder="เช่น แม่, เพื่อน, ออฟฟิศ" error={errors.name} />

        <Select label="ประเภท" value={type}
          onChange={(e) => setType(e.target.value as ContactType)}
          options={[
            { value: "budget", label: "Budget — งบรายเดือน" },
            { value: "iou", label: "IOU — จ่ายแทน รอเก็บคืน" },
          ]} />

        {type === "budget" && (
          <Input label="งบรายเดือน (฿)" type="number" inputMode="numeric" value={monthlyBudget}
            onChange={(e) => setMonthlyBudget(e.target.value)}
            placeholder="3000" min="0" step="100" error={errors.monthlyBudget} />
        )}

        <div className="flex gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>ยกเลิก</Button>
          <Button variant="primary" fullWidth onClick={handleSubmit}>
            {contact ? "บันทึก" : "เพิ่ม"}
          </Button>
        </div>

        {contact && (
          <button onClick={handleDelete} className="text-sm text-center py-1"
            style={{ color: "#A32D2D" }}>
            ลบรายชื่อนี้
          </button>
        )}
      </div>
    </Modal>
  );
}
