"use client";

import { useState } from "react";
import Modal from "./ui/Modal";
import Input from "./ui/Input";
import Button from "./ui/Button";
import { normalizePromptPay } from "@/lib/utils";
import { savePromptPay } from "@/lib/firestore";
import { useAuth } from "@/context/AuthContext";

interface Props {
  promptPay: string;
  onClose: () => void;
}

export default function PromptPayForm({ promptPay, onClose }: Props) {
  const { uid } = useAuth();
  const [value, setValue] = useState(promptPay);
  const [error, setError] = useState("");

  async function handleSubmit() {
    if (!uid) return;
    const normalized = value.trim() ? normalizePromptPay(value) : "";
    if (normalized === null) {
      setError("ใส่เบอร์มือถือ 10 หลัก เลขบัตรประชาชน 13 หลัก หรือ e-Wallet 15 หลัก");
      return;
    }
    try {
      await savePromptPay(uid, normalized);
      onClose();
    } catch (err) {
      console.error("savePromptPay failed:", err);
      alert("บันทึกไม่สำเร็จ: " + (err instanceof Error ? err.message : String(err)));
    }
  }

  return (
    <Modal title="เลขพร้อมเพย์" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <Input label="เลขพร้อมเพย์ของคุณ (เว้นว่างเพื่อลบ)" value={value} inputMode="numeric"
          onChange={(e) => setValue(e.target.value)} placeholder="08xxxxxxxx" error={error} />
        <p className="text-xs" style={{ color: "#888780" }}>
          เลขนี้จะแสดงท้ายข้อความ IOU ที่คัดลอกหรือแชร์ เมื่อยังมียอดค้าง
        </p>
        <div className="flex gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>ยกเลิก</Button>
          <Button variant="primary" fullWidth onClick={handleSubmit}>บันทึก</Button>
        </div>
      </div>
    </Modal>
  );
}
