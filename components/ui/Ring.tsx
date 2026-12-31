// Circular progress; percent is clamped to 0–100
export default function Ring({ percent, size, stroke = 3.2, color, children }: {
  percent: number; size: number; stroke?: number; color: string; children?: React.ReactNode;
}) {
  const shown = Math.min(100, Math.max(0, percent));
  return (
    <div className="relative flex-none" style={{ width: size, height: size }}>
      <svg aria-hidden="true" width={size} height={size} viewBox="0 0 36 36" className="-rotate-90">
        <circle cx="18" cy="18" r="15.9" fill="none" strokeWidth={stroke} className="stroke-line" />
        {shown > 0 && (
          <circle cx="18" cy="18" r="15.9" fill="none" stroke={color} strokeWidth={stroke}
            strokeLinecap="round" pathLength={100} strokeDasharray={`${shown} 100`} />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

// how much of the budget is used: fine, nearly gone, over
export function budgetColor(percent: number): string {
  if (percent > 100) return "var(--color-coral)";
  if (percent >= 80) return "var(--color-amber)";
  return "var(--color-lime)";
}
