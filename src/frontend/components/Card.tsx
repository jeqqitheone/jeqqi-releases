import { layoutEditingBuild } from "../utils/layout-tags.ts";
/** @jsxImportSource react */

interface CardProps {
  children: React.ReactNode;
  className?: string;
  layoutId?: string;
  layoutContext?: string;
  disabled?: boolean;
}

export function CardHeader({ children, className = "", layoutId }: CardProps) {
  return <div className={`mb-3 text-lg font-semibold ${className}`} data-layout-id={layoutEditingBuild ? layoutId ?? "card-header-div-7c8107" : undefined}>{children}</div>;
}

export function Card({ children, className = "", layoutId,layoutContext,disabled }: CardProps) {
  const Tag=disabled===undefined?'div':'fieldset';
  return (
    <Tag disabled={disabled}
      className={`px-4 pt-3 pb-4 sm:px-6 sm:pt-4 sm:pb-6 my-4 bg-white rounded-lg border(2 gray-200) ${className}`}
     data-layout-context={layoutEditingBuild ? layoutContext : undefined} data-layout-id={layoutEditingBuild ? layoutId ?? "card-div-262171" : undefined}>
      {children}
    </Tag>
  );
}


