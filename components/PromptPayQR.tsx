"use client";

import { useEffect, useState } from "react";
import qrcode from "qrcode-generator";
import Modal from "./ui/Modal";
import Button from "./ui/Button";
import { maskPromptPay, promptPayPayload } from "@/lib/promptpay";

interface Props {
  promptPay: string;
  amount: number;
  subtitle: string;
  onPaid?: () => void;
  onClose: () => void;
}

const amountText = (amount: number) =>
  `฿${amount.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// One white card with everything, so the shared picture is readable on its own
function drawCard(promptPay: string, amount: number, caption: string): HTMLCanvasElement {
  const qr = qrcode(0, "M");
  qr.addData(promptPayPayload(promptPay, amount));
  qr.make();

  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 960;
  const ctx = canvas.getContext("2d")!;
  const font = getComputedStyle(document.body).fontFamily;
  const text = (value: string, y: number, size: number, color: string, weight = 700) => {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.textAlign = "center";
    ctx.fillText(value, 360, y, 660);
  };

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 720, 960);
  text("พร้อมเพย์", 82, 44, "#113566");
  text(caption, 132, 28, "#5b6472", 500);

  const modules = qr.getModuleCount();
  const cell = Math.floor(600 / modules);
  const left = (720 - cell * modules) / 2;
  ctx.fillStyle = "#000000";
  for (let row = 0; row < modules; row++) {
    for (let col = 0; col < modules; col++) {
      if (qr.isDark(row, col)) ctx.fillRect(left + col * cell, 170 + row * cell, cell, cell);
    }
  }

  text(amountText(amount), 860, 72, "#0e1117");
  text(maskPromptPay(promptPay), 916, 30, "#5b6472", 500);
  return canvas;
}

export default function PromptPayQR({ promptPay, amount, subtitle, onPaid, onClose }: Props) {
  const [card, setCard] = useState<{ url: string; file?: File }>();

  // the file is prepared up front: iOS only opens the share sheet directly from the tap
  useEffect(() => {
    let cancelled = false;
    document.fonts.ready.then(() => {
      if (cancelled) return;
      const canvas = drawCard(promptPay, amount, subtitle);
      const url = canvas.toDataURL("image/png");
      setCard({ url });
      canvas.toBlob((blob) => {
        if (!cancelled && blob) setCard({ url, file: new File([blob], "promptpay.png", { type: "image/png" }) });
      }, "image/png");
    });
    return () => { cancelled = true; };
  }, [promptPay, amount, subtitle]);

  async function share() {
    if (!card?.file) return;
    if (navigator.canShare?.({ files: [card.file] })) {
      try {
        await navigator.share({ files: [card.file] });
        return;
      } catch (err) {
        if ((err as Error).name === "AbortError") return; // closed by the user
      }
    }
    const link = document.createElement("a");
    link.href = card.url;
    link.download = "promptpay.png";
    link.click();
  }

  return (
    <Modal title="QR พร้อมเพย์" subtitle={subtitle} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <div className="flex min-h-64 items-center justify-center overflow-hidden rounded-3xl bg-white">
          {card && (
            // a plain img so the picture can also be saved with a long press
            // eslint-disable-next-line @next/next/no-img-element
            <img src={card.url} alt={`QR พร้อมเพย์ ${amountText(amount)}`} className="w-full max-w-[300px]" />
          )}
        </div>
        <p className="text-center text-xs text-muted">ให้สแกนจากหน้าจอ หรือส่งรูปนี้ให้</p>
        <Button variant="line" fullWidth onClick={share} disabled={!card?.file}>แชร์รูป QR</Button>
        {onPaid && (
          <Button variant="secondary" fullWidth onClick={onPaid}>ได้รับเงินแล้ว · ปิดรอบ</Button>
        )}
      </div>
    </Modal>
  );
}
