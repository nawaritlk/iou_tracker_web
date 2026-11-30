"use client";

import { useState } from "react";
import Modal from "./ui/Modal";
import Input from "./ui/Input";
import Button from "./ui/Button";
import { Cycle } from "@/lib/types";
import { generateId, todayISO } from "@/lib/utils";
import { saveCycle, deleteCycle } from "@/lib/storage";

interface Props {
  contactId: string;
  cycle?: Cycle;
  onClose: () => void;
  onSaved: () => void;
}

export default function CycleForm({
  contactId,
  cycle,
  onClose,
  onSaved,
}: Props) {
  const [name, setName] = useState(cycle?.name ?? "");
  const [startDate, setStartDate] = useState(cycle?.startDate ?? todayISO());
  const [carryover, setCarryover] = useState(
    cycle?.carryover?.toString() ?? "0",
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  function validate() {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = "กรุณาใส่ชื่อรอบ";
    if (!startDate) e.startDate = "กรุณาเลือกวันเริ่ม";
    return e;
  }

  function handleSubmit() {
    const e = validate();
    if (Object.keys(e).length > 0) {
      setErrors(e);
      return;
    }
    const c: Cycle = {
      id: cycle?.id ?? generateId(),
      contactId,
      name: name.trim(),
      startDate,
      endDate: cycle?.endDate,
      status: cycle?.status ?? "open",
      carryover: parseFloat(carryover) || 0,
    };
    saveCycle(c);
    onSaved();
  }

  function handleDelete() {
    if (!cycle) return;
    if (confirm(`ลบรอบ "${cycle.name}"? รายการทั้งหมดจะถูกลบด้วย`)) {
      deleteCycle(cycle.id);
      onSaved();
    }
  }

  return (
    <Modal title={cycle ? "แก้ไขรอบ" : "เพิ่มรอบใหม่"} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <Input
          label="ชื่อรอบ"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="เช่น มีนาคม 2025, Q1 2025"
          error={errors.name}
        />

        <Input
          label="วันเริ่มต้น"
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          error={errors.startDate}
        />

        <Input
          label="ยอดยกมา (฿) — ใส่ค่าลบถ้าเดือนก่อนใช้เกิน"
          type="number"
          value={carryover}
          onChange={(e) => setCarryover(e.target.value)}
          placeholder="0"
          step="100"
        />

        <div className="flex gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            ยกเลิก
          </Button>
          <Button variant="primary" fullWidth onClick={handleSubmit}>
            {cycle ? "บันทึก" : "เพิ่ม"}
          </Button>
        </div>

        {cycle && (
          <button
            onClick={handleDelete}
            className="text-sm text-center py-1"
            style={{ color: "#A32D2D" }}
          >
            ลบรอบนี้
          </button>
        )}
      </div>
    </Modal>
  );
}
