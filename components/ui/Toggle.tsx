"use client";

export default function Toggle({ label, hint, checked, onChange }: {
  label: string; hint?: string; checked: boolean; onChange: (checked: boolean) => void;
}) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
      className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-line bg-bg px-4 py-2 text-left">
      <span>
        <span className="block text-base font-semibold">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
      <span className={`flex h-7 w-12 flex-none items-center rounded-full p-1 transition-colors ${checked ? "justify-end bg-lime" : "justify-start bg-line"}`}>
        <span className={`h-5 w-5 rounded-full ${checked ? "bg-bg" : "bg-muted"}`} />
      </span>
    </button>
  );
}
