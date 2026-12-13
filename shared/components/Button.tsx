import type { ButtonHTMLAttributes, ReactNode } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: "primary" | "secondary" | "danger" | "ghost";
}

export default function Button({
  children,
  variant = "primary",
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  const variants = {
    primary:
      "bg-[#BE185D] text-white shadow-xs hover:bg-[#9D174D] focus-visible:ring-pink-300",
    secondary:
      "border border-gray-200 bg-white text-[#111827] hover:border-pink-300 hover:bg-gray-50 focus-visible:ring-pink-200",
    danger:
      "border border-red-200 bg-white text-red-700 hover:bg-red-50 focus-visible:ring-red-200",
    ghost: "text-[#111827] hover:bg-gray-100 focus-visible:ring-gray-200",
  };

  return (
    <button
      type={type}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-all duration-200 ease-out active:scale-[0.985] focus:outline-none focus-visible:ring-4 disabled:pointer-events-none disabled:opacity-50 ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
