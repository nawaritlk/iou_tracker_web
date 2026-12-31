"use client";

import Link from "next/link";
import Icon from "./ui/Icons";
import Button, { buttonBase, buttonSizes } from "./ui/Button";
import { formatBaht } from "@/lib/utils";

// kept around the check mark, above the heading
const CONFETTI = [
  ["18%", 66, 10, 18, "#C9F45C", 30, 0.5], ["78%", 56, 12, 12, "#7BE3F5", 15, 0.55],
  ["13%", 140, 9, 9, "#FF9B9B", 0, 0.65], ["85%", 136, 8, 18, "#FFD84D", -35, 0.6],
  ["27%", 30, 8, 8, "#FFD84D", 0, 0.7], ["71%", 170, 10, 10, "#C9F45C", 45, 0.75],
  ["22%", 180, 14, 7, "#7BE3F5", -20, 0.8], ["72%", 96, 7, 16, "#FF9B9B", 50, 0.68],
] as const;

interface Props {
  subtitle: string;
  heading: string;
  amountLabel: string;
  amount: number;
  amountColor: string;
  rows: { label: string; value: string }[];
  shareHref: string;
  transferAmount?: number; // budget leftover still to be sent
  onTransferred: () => void;
  onClose: () => void;
}

export default function CloseSuccess({
  subtitle, heading, amountLabel, amount, amountColor, rows,
  shareHref, transferAmount = 0, onTransferred, onClose,
}: Props) {
  return (
    <div role="dialog" aria-modal="true" aria-label={heading}
      className="fixed inset-0 z-40 overflow-y-auto bg-bg">
      <div className="relative mx-auto flex min-h-full max-w-md flex-col px-5 pt-16 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        {CONFETTI.map(([left, top, w, h, color, turn, delay], i) => (
          <i key={i} aria-hidden="true" className="absolute rounded-[3px] animate-pop"
            style={{ left, top, width: w, height: h, background: color, rotate: `${turn}deg`, animationDelay: `${delay}s` }} />
        ))}
        <div className="flex flex-col items-center text-center">
          <div className="flex h-[132px] w-[132px] items-center justify-center rounded-full bg-lime text-bg animate-pop">
            <svg aria-hidden="true" width="76" height="76" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path className="animate-draw" pathLength={100} strokeDasharray={100} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h1 className="mt-7 text-3xl font-bold">{heading}</h1>
          <p className="text-sm text-muted">{subtitle}</p>
        </div>

        <div className="mt-7 rounded-3xl border border-line bg-card p-5 animate-rise [animation-delay:0.35s]">
          <div className="text-center">
            <div className="text-[13px] text-muted">{amountLabel}</div>
            <div className={`font-bold ${formatBaht(amount).length > 10 ? "text-3xl" : "text-5xl"}`} style={{ color: amountColor }}>{formatBaht(amount)}</div>
          </div>
          <div className="my-3 border-t border-dashed border-line" />
          {rows.map((r) => (
            <div key={r.label} className="flex justify-between gap-3 py-0.5 text-sm text-muted">
              <span>{r.label}</span><span className="text-ink">{r.value}</span>
            </div>
          ))}
        </div>

        <div className="mt-auto flex flex-col gap-2.5 pt-6">
          <a href={shareHref} target="_blank" rel="noopener noreferrer"
            className={`${buttonBase} ${buttonSizes.md} bg-linegreen text-[#06210f]`}>
            แชร์ไป LINE
          </a>
          {transferAmount > 0 && (
            <Button variant="secondary" onClick={onTransferred}>
              โอน {formatBaht(transferAmount)} แล้ว
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={onClose}>
            <Icon name="back" size={16} />ดูรายละเอียดรอบ
          </Button>
          <Link href="/" className={`${buttonBase} ${buttonSizes.sm} text-muted`}>กลับหน้าแรก</Link>
        </div>
      </div>
    </div>
  );
}
