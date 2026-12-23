"use client";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export default function Input({ label, error, ...props }: InputProps) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-sm font-medium" style={{ color: "#2C2C2A" }}>
        {label}
      </label>
      <input
        className="w-full px-3 py-2.5 rounded-xl text-base outline-none focus:ring-2"
        style={{
          backgroundColor: "#E8E6DF",
          color: "#2C2C2A",
          border: `1px solid ${error ? "#A32D2D" : "#D8D6CF"}`,
        }}
        {...props}
      />
      {error && (
        <p className="text-xs" style={{ color: "#A32D2D" }}>
          {error}
        </p>
      )}
    </div>
  );
}

interface TextAreaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
}

export function TextArea({ label, error, ...props }: TextAreaProps) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-sm font-medium" style={{ color: "#2C2C2A" }}>
        {label}
      </label>
      <textarea
        className="w-full px-3 py-2.5 rounded-xl text-base outline-none focus:ring-2 resize-none"
        style={{
          backgroundColor: "#E8E6DF",
          color: "#2C2C2A",
          border: `1px solid ${error ? "#A32D2D" : "#D8D6CF"}`,
        }}
        rows={3}
        {...props}
      />
      {error && (
        <p className="text-xs" style={{ color: "#A32D2D" }}>
          {error}
        </p>
      )}
    </div>
  );
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  options: { value: string; label: string }[];
}

export function Select({ label, options, ...props }: SelectProps) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-sm font-medium" style={{ color: "#2C2C2A" }}>
        {label}
      </label>
      <select
        className="w-full px-3 py-2.5 rounded-xl text-base outline-none"
        style={{
          backgroundColor: "#E8E6DF",
          color: "#2C2C2A",
          border: "1px solid #D8D6CF",
        }}
        {...props}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
