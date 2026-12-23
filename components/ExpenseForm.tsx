"use client";

import { useState, useEffect } from "react";
import Modal from "./ui/Modal";
import Input, { TextArea } from "./ui/Input";
import Button from "./ui/Button";
import { Expense } from "@/lib/types";
import { generateId, todayISO, frequentExpenseNames } from "@/lib/utils";
import { saveExpense, deleteExpense, getAllExpenses } from "@/lib/firestore";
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

  const [suggestions, setSuggestions] = useState<string[]>([]);
  const isNew = !expense;

  useEffect(() => {
    if (!uid || !isNew) return;
    getAllExpenses(uid)
      .then((all) => setSuggestions(frequentExpenseNames(all)))
      .catch((err) => console.error("load suggestions failed:", err));
  }, [uid, isNew]);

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

        {suggestions.length > 0 && (
          <div className="flex flex-wrap gap-2 -mt-2">
            {suggestions.map((s) => (
              <button key={s} type="button" onClick={() => setName(s)}
                className="text-sm px-3 py-1.5 rounded-full"
                style={{
                  backgroundColor: name === s ? "#2C2C2A" : "#E8E6DF",
                  color: name === s ? "#fff" : "#2C2C2A",
                }}>
                {s}
              </button>
            ))}
          </div>
        )}

        <Input label="จำนวนเงิน (฿)" type="number" inputMode="numeric" value={amount}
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
