"use client";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

// text-base (16px) keeps iOS from zooming into the field on focus
export const fieldClass = (error?: string) =>
  `w-full min-h-[50px] px-4 py-3 rounded-2xl bg-bg text-ink text-base border outline-none focus:border-lime ${error ? "border-coral" : "border-line"}`;

function Field({ label, error, children }: {
  label: string; error?: string; children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] text-muted">{label}</span>
      {children}
      {error && <span className="text-xs text-coral">{error}</span>}
    </label>
  );
}

export default function Input({ label, error, ...props }: InputProps) {
  return (
    <Field label={label} error={error}>
      <input className={fieldClass(error)} {...props} />
    </Field>
  );
}

interface TextAreaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
}

export function TextArea({ label, error, ...props }: TextAreaProps) {
  return (
    <Field label={label} error={error}>
      <textarea className={`${fieldClass(error)} resize-none`} rows={2} {...props} />
    </Field>
  );
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  options: { value: string; label: string }[];
}

export function Select({ label, options, ...props }: SelectProps) {
  return (
    <Field label={label}>
      <select className={fieldClass()} {...props}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}
