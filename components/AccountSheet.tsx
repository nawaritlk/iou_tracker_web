"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Modal from "./ui/Modal";
import Button from "./ui/Button";
import PromptPayForm from "./PromptPayForm";
import { listenPromptPay } from "@/lib/firestore";
import { useAuth } from "@/context/AuthContext";

export default function AccountSheet({ onClose }: { onClose: () => void }) {
  const { uid, user, signOut } = useAuth();
  const router = useRouter();
  const [promptPay, setPromptPay] = useState("");
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!uid) return;
    return listenPromptPay(uid, setPromptPay);
  }, [uid]);

  async function handleSignOut() {
    if (!confirm("ออกจากระบบ?")) return;
    await signOut();
    router.replace("/");
  }

  if (editing) return <PromptPayForm promptPay={promptPay} onClose={() => setEditing(false)} />;

  return (
    <Modal title="บัญชีของฉัน" subtitle={user?.email ?? undefined} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <button type="button" onClick={() => setEditing(true)}
          className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-bg px-4 py-3 text-left">
          <span>
            <span className="block text-[13px] text-muted">พร้อมเพย์</span>
            <span className="block text-base font-semibold">{promptPay || "ยังไม่ได้ใส่"}</span>
          </span>
          <span className="text-sm font-semibold text-lime">{promptPay ? "แก้ไข" : "เพิ่ม"}</span>
        </button>
        <Button variant="secondary" fullWidth onClick={handleSignOut}>ออกจากระบบ</Button>
        <p className="text-center text-xs text-muted">version {process.env.NEXT_PUBLIC_APP_VERSION}</p>
      </div>
    </Modal>
  );
}
