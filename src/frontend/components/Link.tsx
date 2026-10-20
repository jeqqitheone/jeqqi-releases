import { layoutEditingBuild } from "../utils/layout-tags.ts";
/** @jsxImportSource react */

export const Link = ({
  children,
  href,
  className = "",
}: {
  children: React.ReactNode;
  href: string;
  className?: string;
}) => (
  <a
    className={`text-blue-500 hover:underline ${className}`}
    href={href}
    rel="noreferrer"
    target="_blank"
   data-layout-id={layoutEditingBuild ? "link-a-777b1e" : undefined}>
    {children}
  </a>
);


