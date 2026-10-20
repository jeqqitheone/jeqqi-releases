import { layoutEditingBuild } from "../../utils/layout-tags.ts";
/** @jsxImportSource react */

interface ContainerProps {
  children: React.ReactNode;
  size?: "md" | "lg";
  className?: string;
}

const sizeClasses = {
  md: "max-w-2xl mx-auto px-4 py-4 sm:p-6",
  lg: "max-w-5xl mx-auto p-4",
};

export function Container({ children, size = "md", className = "" }: ContainerProps) {
  return (
    <div className={`${sizeClasses[size]} ${className}`} data-layout-id={layoutEditingBuild ? "container-div-8f4c7d" : undefined}>
      {children}
    </div>
  );
}


