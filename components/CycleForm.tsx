"use client";

import { useState } from "react";
import Modal from "./ui/Modal";
import Input from "./ui/Input";
import Button from "./ui/Button";
import { Cycle } from "@/lib/types";
import { generateId, todayISO, cycleName, defaultPeriodEnd } from "@/lib/utils";

import { saveCycle, deleteCycle } from "@/lib/firestore";
import { useAuth } from "@/context/AuthContext";

interface Props {
  contactId: string;
  isBudget: boolean;
  cycle?: Cycle;
  defaultCarryover?: number;
  onClose: () => void;
  onSaved: () => void;
}

export default function CycleForm({ contactId, isBudget, cycle, defaultCarryover, onClose, onSaved }: Props) {
  const { uid } = useAuth();
  const [name, setName] = useState(cycle?.name ?? "");
  const [startDate, setStartDate] = useState(cycle?.startDate ?? todayISO());
  // null = not edited: new cycles follow the start date, existing ones keep their value
  const [periodEndInput, setPeriodEndInput] = useState<string | null>(null);
  const periodEnd = periodEndInput
    ?? (cycle ? cycle.periodEnd ?? "" : startDate ? defaultPeriodEnd(startDate) : "");
  const [carryover, setCarryover] = useState(
    cycle?.carryover?.toString() ?? defaultCarryover?.toFixed(2) ?? "0"
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  function validate() {
    const e: Record<string, string> = {};
    if (!startDate) e.startDate = "กรุณาเลือกวันเริ่ม";
    if (isBudget && periodEnd && periodEnd < startDate) e.periodEnd = "วันสิ้นสุดต้องไม่อยู่ก่อนวันเริ่มต้น";
    return e;
  }

  async function handleSubmit() {
    const e = validate();
    if (Object.keys(e).length > 0) { setErrors(e); return; }
    if (!uid) return;
    const c: Cycle = {
      ...cycle,
      id: cycle?.id ?? generateId(),
      contactId,
      name: name.trim() || cycleName(todayISO()),
      startDate,
      endDate: cycle?.endDate,
      periodEnd: isBudget && periodEnd ? periodEnd : undefined,
      status: cycle?.status ?? "open",
      carryover: parseFloat(carryover) || 0,
    };
    try {
      await saveCycle(uid, c);
      onSaved();
    } catch (err) {
      console.error("saveCycle failed:", err);
      alert("บันทึกไม่สำเร็จ: " + (err instanceof Error ? err.message : String(err)));
    }
  }

  async function handleDelete() {
    if (!cycle || !uid) return;
    if (confirm(`ลบรอบ "${cycle.name}"? รายการทั้งหมดจะถูกลบด้วย`)) {
      await deleteCycle(uid, cycle.id);
      onSaved();
    }
  }

  return (
    <Modal title={cycle ? "แก้ไขรอบ" : "เพิ่มรอบใหม่"} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <Input label="ชื่อรอบ (ไม่กรอกก็ได้)" value={name} onChange={(e) => setName(e.target.value)}
          placeholder={cycleName(todayISO())} />

        <Input label="วันเริ่มต้น" type="date" value={startDate}
          onChange={(e) => setStartDate(e.target.value)} error={errors.startDate} />

        {isBudget && (
          <div className="flex flex-col gap-1">
            <Input label="วันสิ้นสุดรอบ" type="date" value={periodEnd} min={startDate}
              onChange={(e) => setPeriodEndInput(e.target.value)} error={errors.periodEnd} />
            <p className="text-xs" style={{ color: "#888780" }}>
              เมื่อเลยวันนี้ ระบบจะปิดรอบและสร้างรอบใหม่ให้ตอนเปิดแอป (เว้นว่างถ้าไม่ต้องการ)
            </p>
          </div>
        )}

        <Input label="ยอดยกมา (฿) — ใส่ค่าลบถ้าเดือนก่อนใช้เกิน"
          type="number" value={carryover}
          onChange={(e) => setCarryover(e.target.value)}
          placeholder="0" step="100" />

        <div className="flex gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>ยกเลิก</Button>
          <Button variant="primary" fullWidth onClick={handleSubmit}>
            {cycle ? "บันทึก" : "เพิ่ม"}
          </Button>
        </div>

        {cycle && (
          <button onClick={handleDelete} className="text-sm text-center py-1"
            style={{ color: "#A32D2D" }}>
            ลบรอบนี้
          </button>
        )}
      </div>
    </Modal>
  );
}
