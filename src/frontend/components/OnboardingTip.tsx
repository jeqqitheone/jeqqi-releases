/** @jsxImportSource react */
import type { ReactNode } from "react";

interface OnboardingTipProps {
  onDismiss: () => void;
  children: ReactNode;
}

export function OnboardingTip({ onDismiss, children }: OnboardingTipProps) {
  return (
    <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-800">
      <div className="mb-2">{children}</div>
      <button
        type="button"
        onClick={onDismiss}
        className="text-xs text-blue-500 hover:text-blue-700"
      >
        Got it
      </button>
    </div>
  );
}


