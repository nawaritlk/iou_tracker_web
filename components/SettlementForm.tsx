"use client";

import { useState } from "react";
import Modal from "./ui/Modal";
import Input, { TextArea } from "./ui/Input";
import Button from "./ui/Button";
import { Settlement } from "@/lib/types";
import { generateId, todayISO } from "@/lib/utils";
import { saveSettlement, deleteSettlement } from "@/lib/firestore";
import { useAuth } from "@/context/AuthContext";

interface Props {
  cycleId: string;
  settlement?: Settlement;
  onClose: () => void;
  onSaved: () => void;
}

export default function SettlementForm({ cycleId, settlement, onClose, onSaved }: Props) {
  const { uid } = useAuth();
  const [amount, setAmount] = useState(settlement?.amount?.toString() ?? "");
  const [date, setDate] = useState(settlement?.date ?? todayISO());
  const [note, setNote] = useState(settlement?.note ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});

  function validate() {
    const e: Record<string, string> = {};
    const val = parseFloat(amount);
    if (isNaN(val) || val <= 0) e.amount = "กรุณาใส่จำนวนเงิน";
    if (!date) e.date = "กรุณาเลือกวันที่";
    return e;
  }

  async function handleSubmit() {
    const e = validate();
    if (Object.keys(e).length > 0) { setErrors(e); return; }
    if (!uid) return;
    const s: Settlement = {
      id: settlement?.id ?? generateId(),
      cycleId,
      amount: parseFloat(amount),
      date,
      note: note.trim() || undefined,
    };
    await saveSettlement(uid, s);
    onSaved();
  }

  async function handleDelete() {
    if (!settlement || !uid) return;
    if (confirm("ลบรายการชำระนี้?")) {
      await deleteSettlement(uid, settlement.id);
      onSaved();
    }
  }

  return (
    <Modal title={settlement ? "แก้ไขการชำระ" : "บันทึกการชำระ"} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <Input label="จำนวนเงินที่ชำระ (฿)" type="number" value={amount}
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
            {settlement ? "บันทึก" : "บันทึกการชำระ"}
          </Button>
        </div>

        {settlement && (
          <button onClick={handleDelete} className="text-sm text-center py-1"
            style={{ color: "#A32D2D" }}>
            ลบรายการนี้
          </button>
        )}
      </div>
    </Modal>
  );
}
