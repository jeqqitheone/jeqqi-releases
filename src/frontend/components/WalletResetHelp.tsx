import { LayoutGraphic } from "./LayoutGraphic.tsx";
import { layoutEditingBuild } from "../utils/layout-tags.ts";
import { useId, type CSSProperties } from "react";
import type { ProductivityStore } from "../utils/productivity.ts";
import { CARRYOVER_PRESETS, RESET_PRESETS } from "../utils/wallet-reset.ts";

export function WalletResetHelp({ store }: { store?: ProductivityStore }) {
  // TODO: human review of Latin reset details; retained labels come from the specification.
  const reset = store?.walletReset;
  const details = `Reset schedule: ${RESET_PRESETS[reset?.schedule.type ?? "never"]}. Next reset: ${reset?.nextReset ?? "—"}. Carryover: ${CARRYOVER_PRESETS[reset?.carryover?.preset ?? "off"]}.`;
  return <InfoHelp label="About manual Break Wallet reset" text={`Manual Break Wallet reset is available on Saturday and Sunday. ${details}`}  layoutId={layoutEditingBuild ? "wallet-reset-he-info-help-56809f" : undefined}/>;
}

export function InfoHelp({ label, text, className = "wallet-reset-help", layoutId }: { label: string; text: string; className?: string; layoutId?: string }) {
  const id = useId();
  return <span className={className} data-info-help style={{ "--help-anchor": `--jeqqi-help-${id.replaceAll(":", "")}` } as CSSProperties} data-layout-id={layoutEditingBuild ? layoutId ?? "info-help-span-c75fad" : undefined}>
    <button type="button" aria-label={label} aria-describedby={id} data-layout-id={layoutEditingBuild ? "info-help-button-538b85" : undefined}><LayoutGraphic layoutId="info-help-svg-32a283"><svg viewBox="0 0 16 16" aria-hidden={true} focusable="false" data-layout-id={layoutEditingBuild ? "info-help-svg-32a283" : undefined}><circle cx="8" cy="3" r="1" /><path d="M7 6h2v8H7z" /></svg></LayoutGraphic></button>
    <span role="tooltip" id={id} data-layout-id={layoutEditingBuild ? "info-help-span-67862c" : undefined}>{text}</span>
  </span>;
}
