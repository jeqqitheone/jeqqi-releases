import { useId } from "react";

export function WalletResetHelp() {
  const id = useId();
  return <span className="wallet-reset-help">
    <button type="button" aria-label="About manual Break Wallet reset" aria-describedby={id}>ⓘ</button>
    <span role="tooltip" id={id}>Manual Break Wallet reset is available on Saturday and Sunday.</span>
  </span>;
}
