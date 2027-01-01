"use client";

import { useState, useEffect } from "react";
import Modal from "./ui/Modal";
import Input, { TextArea } from "./ui/Input";
import Button from "./ui/Button";
import Toggle from "./ui/Toggle";
import { Expense } from "@/lib/types";
import { generateId, todayISO, frequentExpenseNames } from "@/lib/utils";
import { saveExpense, deleteExpense, getAllExpenses } from "@/lib/firestore";
import { useAuth } from "@/context/AuthContext";

interface Props {
  cycleId: string;
  expense?: Expense;
  subtitle?: string;
  budget?: boolean; // installments are only offered for budget contacts
  onClose: () => void;
  onSaved: () => void;
}

export default function ExpenseForm({ cycleId, expense, subtitle, budget, onClose, onSaved }: Props) {
  const { uid } = useAuth();
  const [name, setName] = useState(expense?.name ?? "");
  const [amount, setAmount] = useState(expense?.amount?.toString() ?? "");
  const [date, setDate] = useState(expense?.date ?? todayISO());
  const [note, setNote] = useState(expense?.note ?? "");
  const [repeats, setRepeats] = useState(!!expense?.installment);
  const [roundNo, setRoundNo] = useState(expense?.installment?.no.toString() ?? "1");
  const [roundTotal, setRoundTotal] = useState(expense?.installment?.total.toString() ?? "");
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
    if (budget && repeats) {
      const no = Number(roundNo);
      const total = Number(roundTotal);
      if (!Number.isInteger(total) || total < 2) e.total = "ใส่อย่างน้อย 2 รอบ";
      else if (!Number.isInteger(no) || no < 1 || no > total) e.no = `ใส่ 1 ถึง ${total}`;
    }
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
      installment: budget && repeats ? { no: Number(roundNo), total: Number(roundTotal) } : undefined,
    };
    await saveExpense(uid, exp);
    onSaved();
  }

  async function handleDelete() {
    if (!expense || !uid) return;
    const left = expense.installment && expense.installment.no < expense.installment.total;
    if (confirm(`ลบรายการ "${expense.name}"?${left ? "\nรอบถัดไปจะไม่ถูกสร้างอีก" : ""}`)) {
      await deleteExpense(uid, expense.id);
      onSaved();
    }
  }

  return (
    <Modal title={expense ? "แก้ไขรายการ" : "เพิ่มรายการ"} subtitle={subtitle} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <label className="flex flex-col items-center">
          <span className="text-[13px] text-muted">จำนวนเงิน</span>
          <span className="flex items-center justify-center gap-1 font-bold text-lime">
            <span className="text-3xl">฿</span>
            <input type="number" inputMode="numeric" min="0" step="10" placeholder="0" autoFocus={isNew}
              value={amount} onChange={(e) => setAmount(e.target.value)}
              className={`w-64 max-w-full border-b-2 bg-transparent text-center font-bold ${amount.length > 9 ? "text-3xl" : amount.length > 6 ? "text-4xl" : "text-6xl"} outline-none placeholder:text-line [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none ${errors.amount ? "border-coral" : "border-lime"}`} />
          </span>
          {errors.amount && <span className="mt-1 text-xs text-coral">{errors.amount}</span>}
        </label>

        <Input label="รายการ" value={name} onChange={(e) => setName(e.target.value)}
          placeholder="เช่น ค่าอาหาร, ค่าเดินทาง" error={errors.name} />

        {suggestions.length > 0 && (
          <div className="flex flex-wrap gap-2 -mt-2">
            {suggestions.map((s) => (
              <button key={s} type="button" onClick={() => setName(s)}
                className={`min-h-11 max-w-full truncate rounded-full border px-4 text-sm font-semibold ${name === s ? "border-lime bg-lime text-bg" : "border-line bg-raised text-ink"}`}>
                {s}
              </button>
            ))}
          </div>
        )}

        {budget && (
          <>
            <Toggle label="จ่ายหลายรอบ" hint="ใส่ให้ในรอบใหม่จนครบจำนวน" checked={repeats} onChange={setRepeats} />
            {repeats && (
              <div className="grid grid-cols-2 gap-3">
                <Input label="รอบนี้คือรอบที่" type="number" inputMode="numeric" min="1" value={roundNo}
                  onChange={(e) => setRoundNo(e.target.value)} error={errors.no} />
                <Input label="จากทั้งหมด (รอบ)" type="number" inputMode="numeric" min="2" value={roundTotal}
                  onChange={(e) => setRoundTotal(e.target.value)} placeholder="6" error={errors.total} />
              </div>
            )}
          </>
        )}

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
          <button type="button" onClick={handleDelete} className="min-h-11 text-sm text-center text-coral">
            ลบรายการนี้
          </button>
        )}
      </div>
    </Modal>
  );
}
