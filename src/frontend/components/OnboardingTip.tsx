import { layoutEditingBuild } from "../utils/layout-tags.ts";
/** @jsxImportSource react */
import type { ReactNode } from "react";

interface OnboardingTipProps {
  onDismiss: () => void;
  children: ReactNode;
}

export function OnboardingTip({ onDismiss, children }: OnboardingTipProps) {
  return (
    <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-800" data-layout-id={layoutEditingBuild ? "onboarding-tip-p-3-954c45" : undefined}>
      <div className="mb-2" data-layout-id={layoutEditingBuild ? "onboarding-tip-div-c9138b" : undefined}>{children}</div>
      <button
        type="button"
        onClick={onDismiss}
        className="text-xs text-blue-500 hover:text-blue-700"
       data-layout-id={layoutEditingBuild ? "onboarding-tip-hover-text-blue-8ceff7" : undefined}>
        Got it
      </button>
    </div>
  );
}


