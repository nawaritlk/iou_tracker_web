"use client";

import { useState } from "react";
import Link from "next/link";
import Icon from "./ui/Icons";
import AccountSheet from "./AccountSheet";
import QuickAdd from "./QuickAdd";

// contactId: the + button adds straight to that contact
export default function BottomNav({ contactId, atHome }: { contactId?: string; atHome?: boolean }) {
  const [sheet, setSheet] = useState<"add" | "account" | null>(null);
  const item = "flex h-12 w-12 items-center justify-center rounded-full";

  return (
    <>
      <nav className="fixed inset-x-5 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 mx-auto flex h-[68px] max-w-sm items-center justify-around rounded-full bg-raised shadow-lg shadow-black/50">
        <Link href="/" aria-label="หน้าแรก" className={`${item} ${atHome ? "text-lime" : "text-muted"}`}>
          <Icon name="home" size={24} />
        </Link>
        <button type="button" aria-label="เพิ่มรายการด่วน" onClick={() => setSheet("add")}
          className="flex h-[60px] w-[60px] items-center justify-center rounded-full bg-lime text-bg active:scale-95">
          <Icon name="plus" size={28} strokeWidth={2.8} />
        </button>
        <button type="button" aria-label="บัญชีของฉัน" onClick={() => setSheet("account")}
          className={`${item} text-muted`}>
          <Icon name="user" size={24} />
        </button>
      </nav>
      {sheet === "add" && <QuickAdd contactId={contactId} onClose={() => setSheet(null)} />}
      {sheet === "account" && <AccountSheet onClose={() => setSheet(null)} />}
    </>
  );
}
