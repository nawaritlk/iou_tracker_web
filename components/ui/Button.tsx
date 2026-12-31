"use client";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "line" | "ghost";
  size?: "sm" | "md";
  fullWidth?: boolean;
}

export const buttonBase =
  "inline-flex items-center justify-center gap-2 rounded-full font-bold transition active:scale-[0.98] disabled:opacity-40";

export const buttonSizes = {
  sm: "min-h-11 px-4 text-sm",
  md: "min-h-13 px-5 text-base",
};

export const buttonVariants = {
  primary: "bg-lime text-bg",
  secondary: "bg-raised text-ink",
  line: "bg-linegreen text-[#06210f]",
  ghost: "text-muted",
};

export default function Button({
  variant = "primary",
  size = "md",
  fullWidth,
  className = "",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      className={`${buttonBase} ${buttonSizes[size]} ${buttonVariants[variant]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
