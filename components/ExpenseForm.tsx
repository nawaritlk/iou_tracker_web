"use client";

import { useState } from "react";
import Modal from "./ui/Modal";
import Input, { TextArea } from "./ui/Input";
import Button from "./ui/Button";
import { Expense } from "@/lib/types";
import { generateId, todayISO } from "@/lib/utils";
import { saveExpense, deleteExpense } from "@/lib/firestore";
import { useAuth } from "@/context/AuthContext";

interface Props {
  cycleId: string;
  expense?: Expense;
  onClose: () => void;
  onSaved: () => void;
}

export default function ExpenseForm({ cycleId, expense, onClose, onSaved }: Props) {
  const { uid } = useAuth();
  const [name, setName] = useState(expense?.name ?? "");
  const [amount, setAmount] = useState(expense?.amount?.toString() ?? "");
  const [date, setDate] = useState(expense?.date ?? todayISO());
  const [note, setNote] = useState(expense?.note ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});

  function validate() {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = "กรุณาใส่รายการ";
    const val = parseFloat(amount);
    if (isNaN(val) || val <= 0) e.amount = "กรุณาใส่จำนวนเงิน";
    if (!date) e.date = "กรุณาเลือกวันที่";
    return e;
  }

  async function handleSubmit() {
    const e = validate();
    if (Object.keys(e).length > 0) { setErrors(e); return; }
    if (!uid) return;
    const exp: Expense = {
      id: expense?.id ?? generateId(),
      cycleId,
      name: name.trim(),
      amount: parseFloat(amount),
      date,
      note: note.trim() || undefined,
      // keep the original value on edit so the item does not move; older items have none
      createdAt: expense ? expense.createdAt : Date.now(),
    };
    await saveExpense(uid, exp);
    onSaved();
  }

  async function handleDelete() {
    if (!expense || !uid) return;
    if (confirm(`ลบรายการ "${expense.name}"?`)) {
      await deleteExpense(uid, expense.id);
      onSaved();
    }
  }

  return (
    <Modal title={expense ? "แก้ไขรายการ" : "เพิ่มรายการ"} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <Input label="รายการ" value={name} onChange={(e) => setName(e.target.value)}
          placeholder="เช่น ค่าอาหาร, ค่าเดินทาง" error={errors.name} />

        <Input label="จำนวนเงิน (฿)" type="number" value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="0" min="0" step="10" error={errors.amount} />

        <Input label="วันที่" type="date" value={date}
          onChange={(e) => setDate(e.target.value)} error={errors.date} />

        <TextArea label="หมายเหตุ (ถ้ามี)" value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="รายละเอียดเพิ่มเติม..." />

        <div className="flex gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>ยกเลิก</Button>
          <Button variant="primary" fullWidth onClick={handleSubmit}>
            {expense ? "บันทึก" : "เพิ่ม"}
          </Button>
        </div>

        {expense && (
          <button onClick={handleDelete} className="text-sm text-center py-1"
            style={{ color: "#A32D2D" }}>
            ลบรายการนี้
          </button>
        )}
      </div>
    </Modal>
  );
}
