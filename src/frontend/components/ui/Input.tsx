import { layoutEditingBuild } from "../../utils/layout-tags.ts";
/** @jsxImportSource react */

interface InputProps {
  type?: "text" | "password" | "number";
  value: string;
  onChange: (value: string) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  placeholder?: string;
  size?: "sm" | "md";
  autoFocus?: boolean;
  step?: string;
  list?: string;
  className?: string;
  layoutId?: string;
  disabled?: boolean;
}

const sizeClasses = {
  sm: "py-1 px-2 text-sm",
  md: "py-2 px-3",
};

export function Input({
  type = "text",
  value,
  onChange,
  onKeyDown,
  placeholder,
  size = "md",
  autoFocus,
  step,
  list,
  className = "",
  layoutId,
  disabled,
}: InputProps) {
  const baseClasses =
    "border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent";

  return (
    <input
      type={type}
      value={value}
      onInput={(e: any) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      placeholder={placeholder}
      className={`${baseClasses} ${sizeClasses[size]} ${className}`}
      autoFocus={autoFocus}
      step={step}
      list={list}
      disabled={disabled}
     data-layout-id={layoutEditingBuild ? layoutId ?? "input-input-ef755e" : undefined}/>
  );
}


