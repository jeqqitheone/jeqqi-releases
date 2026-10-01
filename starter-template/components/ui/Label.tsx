/** @jsxImportSource https://esm.sh/react@18.2.0 */

interface LabelProps {
  children: React.ReactNode;
  htmlFor?: string;
  hint?: string;
  className?: string;
}

export function Label({ children, htmlFor, hint, className = "" }: LabelProps) {
  return (
    <>
      <label htmlFor={htmlFor} className={`block text-xs text-gray-500 mb-0.5 ${className}`}>
        {children}
      </label>
      {hint && <p className="text-xs text-gray-400 mb-1">{hint}</p>}
    </>
  );
}
