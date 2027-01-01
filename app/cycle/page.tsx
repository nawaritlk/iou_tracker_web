"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Contact, Cycle, Expense, Settlement } from "@/lib/types";
import {
  listenContacts,
  listenCycle,
  listenExpensesByCycle,
  listenSettlementsByCycle,
  saveCycle,
  closeBudgetCycle,
  settleAndCloseCycle,
  listenPromptPay,
} from "@/lib/firestore";
import { formatBaht, formatDate, sortByEntryOrder, buildIOUMessage, buildBudgetMessage, lineShareUrl, roundMoney, todayISO, generateId, pendingTransfer, budgetUsedPercent, installmentLabel } from "@/lib/utils";
import ExpenseForm from "@/components/ExpenseForm";
import SettlementForm from "@/components/SettlementForm";
import CycleForm from "@/components/CycleForm";
import PromptPayForm from "@/components/PromptPayForm";
import PromptPayQR from "@/components/PromptPayQR";
import CloseSuccess from "@/components/CloseSuccess";
import Button, { buttonBase, buttonSizes } from "@/components/ui/Button";
import LucideIcon, { LucideName } from "@/components/ui/LucideIcon";
import { contactIcon } from "@/lib/contactIcon";
import Icon, { iconButton } from "@/components/ui/Icons";
import Ring, { budgetColor } from "@/components/ui/Ring";
import { useTween, tweenedAmount } from "@/components/ui/useTween";
import { useAuth } from "@/context/AuthContext";

function CycleDetailContent() {
  const router = useRouter();
  const params = useSearchParams();
  const cycleId = params.get("id") ?? "";
  const { uid } = useAuth();

  const [cycle, setCycle] = useState<Cycle | undefined>();
  const [contact, setContact] = useState<Contact | undefined>();
  const [loadedExpenses, setExpenses] = useState<Expense[]>();
  const [loadedSettlements, setSettlements] = useState<Settlement[]>();
  const [justClosed, setJustClosed] = useState(false);
  const [created, setCreated] = useState<{ next: Cycle; installments: number }>();

  const [modal, setModal] = useState<
    | null
    | { type: "expense"; item?: Expense }
    | { type: "settlement"; item?: Settlement }
    | { type: "cycle" }
    | { type: "promptpay" }
    | { type: "qr" }
  >(null);
  const [promptPay, setPromptPay] = useState("");

  useEffect(() => {
    if (!uid) return;
    return listenPromptPay(uid, setPromptPay);
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    let found: string | undefined;
    return listenCycle(uid, cycleId, (next) => {
      // deleted while open: go back to the contact
      if (found && !next) router.replace(`/contact?id=${found}`);
      found = next?.contactId ?? found;
      setCycle(next);
    });
  }, [uid, cycleId, router]);

  useEffect(() => {
    if (!uid || !cycle) return;
    return listenContacts(uid, (all) => {
      setContact(all.find((c) => c.id === cycle.contactId));
    });
  }, [uid, cycle?.contactId]);

  useEffect(() => {
    if (!uid) return;
    return listenExpensesByCycle(uid, cycleId, (exps) => {
      setExpenses(sortByEntryOrder(exps));
    });
  }, [uid, cycleId]);

  useEffect(() => {
    if (!uid) return;
    return listenSettlementsByCycle(uid, cycleId, (setts) => {
      setSettlements([...setts].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
    });
  }, [uid, cycleId]);

  if (!cycle || !contact || !loadedExpenses || !loadedSettlements) {
    return (
      <div className="flex items-center justify-center h-dvh">
        <p className="text-muted">กำลังโหลด...</p>
      </div>
    );
  }
  const expenses = loadedExpenses;
  const settlements = loadedSettlements;

  const isOpen = cycle.status === "open";
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const totalSettled = settlements.reduce((s, s2) => s + s2.amount, 0);
  const isBudget = contact.type === "budget";
  const budget = contact.monthlyBudget ?? 0;
  const transfer = budget + cycle.carryover - totalExpenses;
  const remaining = roundMoney(totalExpenses - totalSettled);
  const editingSettlement = modal?.type === "settlement" ? modal.item : undefined;
  const maxSettlement = Math.max(0, roundMoney(remaining + (editingSettlement?.amount ?? 0)));

  async function closeCycle() {
    if (!cycle || !uid) return;
    const note = !isBudget
      ? remaining > 0 ? `\nยังค้างอยู่ ${formatBaht(remaining)}` : ""
      : contact?.autoCreate !== false ? "\nระบบจะสร้างรอบถัดไปให้ (ถ้ายังไม่มี)" : "";
    if (!confirm(`ปิดรอบ "${cycle.name}"? ปิดแล้วจะแก้ไขหรือเปิดใหม่ไม่ได้${note}`)) return;
    try {
      if (isBudget && contact) setCreated(await closeBudgetCycle(uid, contact, cycle));
      else await saveCycle(uid, { ...cycle, status: "closed", endDate: todayISO() });
      setJustClosed(true);
    } catch (err) {
      console.error("close cycle failed:", err);
      alert("บันทึกไม่สำเร็จ กรุณาลองอีกครั้ง");
    }
  }

  const pending = isBudget ? pendingTransfer(cycle, budget, expenses) : 0;

  async function markTransferred() {
    if (!cycle || !uid) return;
    if (!confirm(`ยืนยันว่าโอน ${formatBaht(pending)} แล้ว?`)) return;
    await saveCycle(uid, { ...cycle, transferPending: undefined });
  }

  const shareText = isBudget
    ? buildBudgetMessage(contact, cycle, expenses)
    : buildIOUMessage(contact, cycle, expenses, totalSettled, promptPay);

  async function payInFull() {
    if (!cycle || !uid || remaining <= 0) return;
    if (!confirm(`บันทึกการชำระ ${formatBaht(remaining)} และปิดรอบนี้?`)) return;
    try {
      await settleAndCloseCycle(uid, cycle, {
        id: generateId(),
        cycleId: cycle.id,
        amount: remaining,
        date: todayISO(),
        note: "จ่ายเต็มจำนวน",
      });
      setJustClosed(true);
      setModal(null);
    } catch (err) {
      console.error("settleAndCloseCycle failed:", err);
      alert("บันทึกไม่สำเร็จ กรุณาลองอีกครั้ง");
    }
  }

  const itemCount = `${expenses.length} รายการ`;
  const success = isBudget
    ? {
        heading: "ปิดรอบสำเร็จ",
        amountLabel: transfer < 0 ? "ใช้เกินงบ" : pending > 0 ? `ต้องโอนให้${contact.name}` : transfer > 0 ? "โอนแล้ว ✓" : "ยอดโอน",
        amount: Math.abs(transfer),
        amountColor: transfer < 0 ? "var(--color-coral)" : "var(--color-lime)",
        rows: [
          { label: "งบรายเดือน", value: formatBaht(budget) },
          ...(cycle.carryover !== 0 ? [{ label: "ยอดยกมา", value: formatBaht(cycle.carryover) }] : []),
          { label: `ใช้ไป · ${itemCount}`, value: formatBaht(totalExpenses) },
          ...(created ? [{ label: "รอบถัดไป", value: created.next.name }] : []),
          ...(created?.installments ? [{ label: "รายการที่ยกไป", value: `${created.installments} รายการ` }] : []),
        ],
      }
    : {
        heading: remaining > 0 || totalExpenses === 0 ? "ปิดรอบสำเร็จ" : "รับเงินครบแล้ว",
        amountLabel: remaining > 0 ? "ปิดโดยยังค้างอยู่" : "ชำระแล้วทั้งหมด",
        amount: remaining > 0 ? remaining : totalSettled,
        amountColor: remaining > 0 ? "var(--color-coral)" : "var(--color-lime)",
        rows: [
          { label: `จ่ายไป · ${itemCount}`, value: formatBaht(totalExpenses) },
          { label: "ชำระแล้ว", value: formatBaht(totalSettled) },
        ],
      };

  return (
    <div className="mx-auto min-h-dvh max-w-md pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <header className="flex items-center gap-3 px-5 pt-6 pb-2">
        <Link href={`/contact?id=${contact.id}`} aria-label="กลับ" className={iconButton}><Icon name="back" /></Link>
        <div className="flex-1 min-w-0 text-center">
          <h1 className="truncate text-lg font-bold">{cycle.name}</h1>
          <div className="truncate text-xs text-muted">
            <LucideIcon name={contactIcon(contact)} size={12} className="mr-1 inline align-[-1px]" />
            {contact.name} · {isOpen ? "เปิดอยู่" : "ปิดแล้ว"}
          </div>
        </div>
        {isOpen ? (
          <button type="button" aria-label="แก้ไขรอบ" className={iconButton}
            onClick={() => setModal({ type: "cycle" })}><Icon name="edit" /></button>
        ) : (
          <span className="w-11" />
        )}
      </header>

      <div className="px-5">
        {isBudget ? (
          <BudgetSummary budget={budget} carryover={cycle.carryover}
            totalExpenses={totalExpenses} transfer={transfer} isOpen={isOpen} />
        ) : (
          <IOUSummary totalExpenses={totalExpenses} totalSettled={totalSettled} remaining={remaining} />
        )}

        <div className="mt-4 flex flex-col gap-2">
          {!isOpen && pending > 0 && (
            <Button fullWidth onClick={markTransferred}>โอน {formatBaht(pending)} แล้ว</Button>
          )}
          {!isBudget && isOpen && remaining > 0 && (
            <Button fullWidth onClick={payInFull}>จ่ายเต็มจำนวน {formatBaht(remaining)} และปิดรอบ</Button>
          )}
          {!isBudget && remaining > 0 ? (
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" onClick={() => setModal({ type: promptPay ? "qr" : "promptpay" })}>
                QR พร้อมเพย์
              </Button>
              {(!isOpen || promptPay) && <div className="flex-1"><ShareToLineButton text={shareText} /></div>}
            </div>
          ) : (
            !isOpen && <ShareToLineButton text={shareText} />
          )}
          {(!isOpen || !isBudget) && <CopyButton text={shareText} />}
          {!isBudget && (
            <button type="button" className="min-h-11 text-xs text-muted"
              onClick={() => setModal({ type: "promptpay" })}>
              {promptPay ? `พร้อมเพย์ ${promptPay} · แก้ไข` : "+ ใส่เลขพร้อมเพย์ในข้อความ"}
            </button>
          )}
        </div>

        <section className="mt-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">รายการ ({expenses.length})</h2>
            {isOpen && (
              <Button size="sm" onClick={() => setModal({ type: "expense" })}>
                <Icon name="plus" size={18} />เพิ่ม
              </Button>
            )}
          </div>
          {expenses.length === 0 ? (
            <Empty icon="receipt" text="ยังไม่มีรายการ" />
          ) : (
            <div className="flex flex-col gap-2.5">
              {expenses.map((exp) => (
                <ExpenseItem key={exp.id} expense={exp}
                  onClick={isOpen ? () => setModal({ type: "expense", item: exp }) : undefined} />
              ))}
            </div>
          )}
        </section>

        {!isBudget && (
          <section className="mt-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">การชำระ ({settlements.length})</h2>
              {isOpen && (
                <Button variant="secondary" size="sm" disabled={remaining <= 0}
                  onClick={() => setModal({ type: "settlement" })}>
                  + ชำระ
                </Button>
              )}
            </div>
            {settlements.length === 0 ? (
              <Empty text="ยังไม่มีการชำระ" />
            ) : (
              <div className="flex flex-col gap-2.5">
                {settlements.map((s) => (
                  <SettlementItem key={s.id} settlement={s}
                    onClick={isOpen ? () => setModal({ type: "settlement", item: s }) : undefined} />
                ))}
              </div>
            )}
          </section>
        )}

        {isOpen && (
          <div className="mt-6">
            {/* an unpaid IOU can still be closed, but is not offered as the main action */}
            <Button variant={!isBudget && remaining > 0 ? "ghost" : "secondary"} fullWidth onClick={closeCycle}>
              {!isBudget && remaining > 0 ? "ปิดรอบโดยยังค้างอยู่" : "ปิดรอบ"}
            </Button>
          </div>
        )}
      </div>

      {justClosed && (
        <CloseSuccess {...success}
          subtitle={`${contact.name} · ${cycle.name}`}
          shareHref={lineShareUrl(shareText)}
          transferAmount={pending}
          onTransferred={markTransferred}
          onClose={() => setJustClosed(false)} />
      )}
      {modal?.type === "promptpay" && (
        <PromptPayForm promptPay={promptPay} onClose={() => setModal(null)} />
      )}
      {modal?.type === "qr" && remaining > 0 && (
        <PromptPayQR promptPay={promptPay} amount={remaining} subtitle={`${contact.name} · ${cycle.name}`}
          onPaid={isOpen ? payInFull : undefined} onClose={() => setModal(null)} />
      )}
      {modal?.type === "expense" && (
        <ExpenseForm cycleId={cycleId} expense={modal.item} budget={isBudget}
          subtitle={`${contact.name} · ${cycle.name}`}
          onClose={() => setModal(null)} onSaved={() => setModal(null)} />
      )}
      {modal?.type === "settlement" && (
        <SettlementForm cycleId={cycleId} settlement={modal.item} maxAmount={maxSettlement}
          onClose={() => setModal(null)} onSaved={() => setModal(null)} />
      )}
      {modal?.type === "cycle" && (
        <CycleForm contactId={contact.id} isBudget={isBudget} cycle={cycle}
          onClose={() => setModal(null)} onSaved={() => setModal(null)} />
      )}
    </div>
  );
}

// fits the amount inside the ring
function amountSize(amount: number) {
  const length = formatBaht(amount).length;
  return length > 12 ? "text-xl" : length > 9 ? "text-3xl" : "text-4xl";
}

function BudgetSummary({ budget, carryover, totalExpenses, transfer, isOpen }: {
  budget: number; carryover: number; totalExpenses: number; transfer: number; isOpen: boolean;
}) {
  const percent = budgetUsedPercent(budget, carryover, totalExpenses);
  const color = budgetColor(percent);
  const shownPercent = useTween(percent);
  const amount = Math.abs(transfer);
  const shownAmount = useTween(amount);
  const shownSpent = useTween(totalExpenses);
  return (
    <>
      <div className="flex justify-center py-2">
        <Ring size={220} stroke={2.4} percent={shownPercent} color={color}>
          <div className="text-[13px] text-muted">
            {transfer < 0 ? "ใช้เกินงบ" : isOpen ? "ยอดโอน" : "คงเหลือ"}
          </div>
          <div className={`font-bold leading-snug ${amountSize(amount)}`} style={{ color }}>{formatBaht(tweenedAmount(shownAmount, amount))}</div>
          <div className="text-xs text-muted">
            ใช้ {formatBaht(tweenedAmount(shownSpent, totalExpenses))} / {formatBaht(budget + carryover)}
          </div>
        </Ring>
      </div>
      {carryover !== 0 && (
        <div className="text-center text-xs text-muted">
          งบ {formatBaht(budget)} · {carryover > 0 ? "ยกมา (เหลือ)" : "ยกมา (ขาด)"}{" "}
          <span className={carryover > 0 ? "text-lime" : "text-coral"}>{formatBaht(carryover)}</span>
        </div>
      )}
    </>
  );
}

function IOUSummary({ totalExpenses, totalSettled, remaining }: {
  totalExpenses: number; totalSettled: number; remaining: number;
}) {
  const percent = totalExpenses > 0 ? (totalSettled / totalExpenses) * 100 : 0;
  const color = remaining > 0 || totalExpenses === 0 ? "var(--color-cyan)" : "var(--color-lime)";
  const shownPercent = useTween(percent);
  const amount = Math.abs(remaining);
  const shownAmount = useTween(amount);
  return (
    <>
      <div className="flex justify-center py-2">
        <Ring size={220} stroke={2.4} percent={shownPercent} color={color}>
          <div className="text-[13px] text-muted">
            {remaining > 0 ? "ยังค้างอยู่" : remaining < 0 ? "ชำระเกิน" : totalExpenses > 0 ? "ครบแล้ว ✓" : "ยังค้างอยู่"}
          </div>
          <div className={`font-bold leading-snug ${amountSize(amount)}`} style={{ color }}>{formatBaht(tweenedAmount(shownAmount, amount))}</div>
          <div className="text-xs text-muted">ชำระแล้ว {Math.round(percent)}%</div>
        </Ring>
      </div>
      <div className="text-center text-xs text-muted">
        จ่ายไป {formatBaht(totalExpenses)} · ชำระแล้ว {formatBaht(totalSettled)}
      </div>
    </>
  );
}

function ShareToLineButton({ text }: { text: string }) {
  return (
    <a href={lineShareUrl(text)} target="_blank" rel="noopener noreferrer"
      className={`${buttonBase} ${buttonSizes.md} w-full bg-linegreen text-[#06210f]`}>
      แชร์ไป LINE
    </a>
  );
}
function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      // some in-app browsers block the Clipboard API
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      if (ok) setCopied(true);
      else alert("คัดลอกไม่สำเร็จ กรุณาลองอีกครั้ง");
    }
  }

  return (
    <Button variant="secondary" fullWidth onClick={handleCopy}>
      {copied ? "คัดลอกแล้ว ✓" : <><LucideIcon name="copy" size={18} />คัดลอกข้อความ</>}
    </Button>
  );
}

function Empty({ icon, text }: { icon?: LucideName; text: string }) {
  return (
    <div className="rounded-3xl border border-line bg-card p-5 text-center">
      {icon && <LucideIcon name={icon} size={32} className="mx-auto mb-2 text-muted" />}
      <div className="text-sm text-muted">{text}</div>
    </div>
  );
}

const STRIPES = ["#FFD84D", "#9EE7FF", "#FF9C8A", "#C9F45C", "#C7B3FF"];

// same name, same color
function stripeColor(name: string) {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return STRIPES[hash % STRIPES.length];
}

function Row({ stripe, title, detail, amount, amountClass = "", onClick }: {
  stripe: string; title: string; detail: string; amount: string; amountClass?: string; onClick?: () => void;
}) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag {...(onClick ? { type: "button" as const, onClick } : {})}
      className={`flex w-full items-center gap-3 rounded-[18px] border border-line bg-card px-4 py-3 text-left ${onClick ? "active:opacity-70" : ""}`}>
      <span className="h-9 w-2 flex-none rounded-full" style={{ background: stripe }} />
      <span className="min-w-0 flex-1">
        <span className="block break-words text-[15px] font-semibold">{title}</span>
        <span className="block text-xs text-muted">{detail}</span>
      </span>
      <span className={`flex-none text-[17px] font-bold ${amountClass}`}>{amount}</span>
    </Tag>
  );
}

function roundsLeft({ installment }: Expense) {
  if (!installment) return "";
  const left = installment.total - installment.no;
  return left > 0 ? ` · เหลืออีก ${left} รอบ` : " · รอบสุดท้าย";
}

function ExpenseItem({ expense, onClick }: { expense: Expense; onClick?: () => void }) {
  return (
    <Row stripe={stripeColor(expense.name)} title={`${expense.name}${installmentLabel(expense)}`}
      amount={formatBaht(expense.amount)} onClick={onClick}
      detail={`${formatDate(expense.date)}${roundsLeft(expense)}${expense.note ? ` · ${expense.note}` : ""}`} />
  );
}

function SettlementItem({ settlement, onClick }: { settlement: Settlement; onClick?: () => void }) {
  return (
    <Row stripe="var(--color-lime)" title="ชำระ" amount={`+${formatBaht(settlement.amount)}`} amountClass="text-lime"
      onClick={onClick}
      detail={`${formatDate(settlement.date)}${settlement.note ? ` · ${settlement.note}` : ""}`} />
  );
}

export default function CyclePage() {
  return <Suspense><CycleDetailContent /></Suspense>;
}
