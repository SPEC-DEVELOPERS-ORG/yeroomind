import type { InputHTMLAttributes } from "react";
import { useId } from "react";

interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
  helperText?: string;
}

export default function TextInput({
  className = "",
  error = false,
  helperText,
  id,
  "aria-describedby": describedBy,
  "aria-invalid": ariaInvalid,
  ...props
}: TextInputProps) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const helperId = helperText ? `${inputId}-helper` : undefined;
  const descriptionIds = [describedBy, helperId].filter(Boolean).join(" ");

  return (
    <div>
      <input
        id={inputId}
        aria-invalid={error || ariaInvalid || undefined}
        aria-describedby={descriptionIds || undefined}
        className={`min-h-12 w-full rounded-lg border bg-white px-4 text-base leading-6 text-[#111827] outline-none transition-all duration-200 ease-out placeholder:text-gray-500 focus:ring-2 ${
          error
            ? "border-red-500 focus:border-red-600 focus:ring-red-100"
            : "border-gray-200 hover:border-pink-300 focus:border-[#BE185D] focus:ring-pink-200"
        } ${className}`}
        {...props}
      />
      {helperText && (
        <p
          id={helperId}
          className={`mt-1.5 text-sm leading-5 ${
            error ? "font-medium text-red-700" : "text-gray-600"
          }`}
        >
          {helperText}
        </p>
      )}
    </div>
  );
}
