import { layoutEditingBuild } from "../utils/layout-tags.ts";
/** @jsxImportSource react */

interface ButtonProps {
  children: React.ReactNode;
  onClick: React.MouseEventHandler<HTMLButtonElement>;
  variant?:
    | "primary"
    | "secondary"
    | "info"
    | "warning"
    | "purple"
    | "danger"
    | "neutral";
  size?: "sm" | "md" | "lg";
  className?: string;
  layoutId?: string;
  type?: "button" | "submit" | "reset";
  title?: string;
  disabled?: boolean;
}

export function Button({
  children,
  onClick,
  variant = "primary",
  size = "md",
  className = "",
  layoutId,
  type = "button",
  title,
  disabled = false,
}: ButtonProps) {
  const baseClasses =
    "border-2 border-black text-black font-semibold rounded-lg transition-colors";

  const variantClasses = {
    primary: "bg-green(300 hover:400)",
    secondary: "bg-gray(100 hover:200)",
    info: "bg-blue(300 hover:400)",
    warning: "bg-yellow(300 hover:400)",
    purple: "bg-purple(300 hover:400)",
    danger: "bg-red(300 hover:400)",
    neutral: "",
  };

  const sizeClasses = {
    sm: "py-2 px-4 text-sm",
    md: "py-3 px-6",
    lg: "py-3 px-6 text-lg",
  };

  return (
    <button
      data-tone={({ primary: "success", secondary: "neutral", info: "accent", warning: "warning", purple: "accent", danger: "danger", neutral: "neutral" } as const)[variant]}
      type={type}
      onClick={onClick}
      className={`${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      title={title}
      disabled={disabled}
     data-layout-id={layoutEditingBuild ? layoutId ?? "button-button-1a0fcf" : undefined}>
      {children}
    </button>
  );
}


