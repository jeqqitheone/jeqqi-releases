/** @jsxImportSource react */

interface CardProps {
  children: React.ReactNode;
  className?: string;
}

export function CardHeader({ children, className = "" }: CardProps) {
  return <div className={`mb-3 text-lg font-semibold ${className}`}>{children}</div>;
}

export function Card({ children, className = "" }: CardProps) {
  return (
    <div
      className={`px-4 pt-3 pb-4 sm:px-6 sm:pt-4 sm:pb-6 my-4 bg-white rounded-lg border(2 gray-200) ${className}`}
    >
      {children}
    </div>
  );
}


