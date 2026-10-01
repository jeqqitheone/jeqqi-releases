/** @jsxImportSource https://esm.sh/react@18.2.0 */

interface ContainerProps {
  children: React.ReactNode;
  size?: "md" | "lg";
  className?: string;
}

const sizeClasses = {
  md: "max-w-2xl mx-auto p-6",
  lg: "max-w-5xl mx-auto p-4",
};

export function Container({ children, size = "md", className = "" }: ContainerProps) {
  return (
    <div className={`${sizeClasses[size]} ${className}`}>
      {children}
    </div>
  );
}
