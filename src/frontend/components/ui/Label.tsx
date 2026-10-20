import { layoutEditingBuild } from "../../utils/layout-tags.ts";
/** @jsxImportSource react */

interface LabelProps {
  children: React.ReactNode;
  htmlFor?: string;
  hint?: string;
  className?: string;
}

export function Label({ children, htmlFor, hint, className = "" }: LabelProps) {
  return (
    <>
      <label htmlFor={htmlFor} className={`block text-xs text-gray-500 mb-0.5 ${className}`} data-layout-id={layoutEditingBuild ? "label-label-c1d064" : undefined}>
        {children}
      </label>
      {hint && <p className="text-xs text-gray-400 mb-1" data-layout-id={layoutEditingBuild ? "label-p-6f3a80" : undefined}>{hint}</p>}
    </>
  );
}


