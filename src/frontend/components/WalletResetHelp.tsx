import { useId, type CSSProperties } from "react";

export function WalletResetHelp() {
  return <InfoHelp label="About manual Break Wallet reset" text="Manual Break Wallet reset is available on Saturday and Sunday." />;
}

export function InfoHelp({ label, text, className = "wallet-reset-help" }: { label: string; text: string; className?: string }) {
  const id = useId();
  return <span className={className} data-info-help style={{ "--help-anchor": `--jeqqi-help-${id.replaceAll(":", "")}` } as CSSProperties}>
    <button type="button" aria-label={label} aria-describedby={id}><svg viewBox="0 0 16 16" aria-hidden={true} focusable="false"><circle cx="8" cy="3" r="1" /><path d="M7 6h2v8H7z" /></svg></button>
    <span role="tooltip" id={id}>{text}</span>
  </span>;
}
