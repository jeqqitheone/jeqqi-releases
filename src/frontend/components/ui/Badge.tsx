import { layoutEditingBuild } from "../../utils/layout-tags.ts";
/** @jsxImportSource react */

type BadgeColor = "green" | "blue" | "gray" | "red" | "yellow" | "purple";

interface BadgeProps {
  children?: React.ReactNode;
  color?: BadgeColor;
  variant?: "dot" | "label";
  className?: string;
}

const dotColorClasses: Record<BadgeColor, string> = {
  green: "bg-green-500",
  blue: "bg-blue-500",
  gray: "bg-gray-400",
  red: "bg-red-500",
  yellow: "bg-yellow-500",
  purple: "bg-purple-500",
};

const labelColorClasses: Record<BadgeColor, string> = {
  green: "bg-green-100 text-green-700",
  blue: "bg-blue-100 text-blue-700",
  gray: "bg-gray-100 text-gray-700",
  red: "bg-red-100 text-red-700",
  yellow: "bg-yellow-100 text-yellow-700",
  purple: "bg-purple-100 text-purple-700",
};

export function Badge({
  children,
  color = "gray",
  variant = "dot",
  className = "",
}: BadgeProps) {
  if (variant === "dot") {
    return (
      <span
        className={`inline-block w-2 h-2 rounded-full ${dotColorClasses[color]} ${className}`}
       data-layout-id={layoutEditingBuild ? "badge-span-ead0e4" : undefined}/>
    );
  }

  return (
    <span
      className={`inline-block px-2 py-0.5 text-xs font-medium rounded ${labelColorClasses[color]} ${className}`}
     data-layout-id={layoutEditingBuild ? "badge-span-e24299" : undefined}>
      {children}
    </span>
  );
}


