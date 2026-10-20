import { layoutEditingBuild } from "../utils/layout-tags.ts";
/** @jsxImportSource react */

import React, { useCallback, useEffect, useState } from "react";
import { SpotlightTutorial } from "./SpotlightTutorial.tsx";
import { saveTutorialPreference, TUTORIAL_STEPS, type TutorialRequest } from "../utils/tutorial.ts";

export const HelpText = React.memo(function HelpText({ onActiveChange, request }: { onActiveChange?: (active: boolean) => void; request?: TutorialRequest | null }) {
  const [index, setIndex] = useState<number | null>(null);
  const [previewTarget, setPreviewTarget] = useState<string | undefined>();
  useEffect(() => {
    if (request == null) return;
    setPreviewTarget(request.target); setIndex(request.index); onActiveChange?.(true);
  }, [request, onActiveChange]);
  const close = useCallback((status: "completed" | "skipped") => { saveTutorialPreference(status); setIndex(null); onActiveChange?.(false); }, [onActiveChange]);
  const exit = useCallback(() => close("skipped"), [close]);
  const next = () => index === TUTORIAL_STEPS.length - 1 ? close("completed") : setIndex((index ?? 0) + 1);
  // TODO: human review of the English help copy.
  return <div className="getting-started" data-layout-parent-id={layoutEditingBuild ? "app-header-extras-edd702" : undefined} data-layout-id={layoutEditingBuild ? "help-text-getting-started-64408c" : undefined}>
    <button type="button" className="header-action tutorial-launch" onClick={() => { onActiveChange?.(true); setPreviewTarget(undefined); setIndex(0); }} data-layout-id={layoutEditingBuild ? "help-text-header-action-838019" : undefined}>Getting Started</button>
    {index !== null && <SpotlightTutorial targetOverride={index === 5 ? previewTarget : undefined} index={index} onBack={() => setIndex(Math.max(0, index - 1))} onNext={next} onExit={exit} />}
  </div>;
});
