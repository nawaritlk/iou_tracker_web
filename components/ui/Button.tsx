"use client";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "sm" | "md";
  fullWidth?: boolean;
}

export default function Button({
  variant = "primary",
  size = "md",
  fullWidth,
  className = "",
  children,
  ...props
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center font-medium rounded-xl transition-opacity active:opacity-70 disabled:opacity-40";

  const sizes = {
    sm: "px-3 py-1.5 text-sm",
    md: "px-4 py-2.5 text-sm",
  };

  const variants = {
    primary: "text-white",
    secondary: "border",
    danger: "text-white",
    ghost: "",
  };

  const styles: Record<string, React.CSSProperties> = {
    primary: { backgroundColor: "#2C2C2A", color: "#fff" },
    secondary: {
      backgroundColor: "#E8E6DF",
      color: "#2C2C2A",
      border: "1px solid #D8D6CF",
    },
    danger: { backgroundColor: "#A32D2D", color: "#fff" },
    ghost: { color: "#888780", backgroundColor: "transparent" },
  };

  return (
    <button
      className={`${base} ${sizes[size]} ${variants[variant]} ${fullWidth ? "w-full" : ""} ${className}`}
      style={styles[variant]}
      {...props}
    >
      {children}
    </button>
  );
}
