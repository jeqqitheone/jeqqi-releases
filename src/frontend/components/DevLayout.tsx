import { useEffect,useLayoutEffect,useState } from "react";
import { devPresentation,useDevPresentation } from "../utils/dev-presentation.ts";
import { setLayoutPreview } from "../utils/layout-preview.ts";
import { getDevFeatureAccess } from "../utils/dev-features.ts";
import { FreeformEditor } from "./FreeformEditor.tsx";
export { catalog,layoutLevel,panelOwner,regionLevel } from "../utils/layout-catalog.ts";
export const LayoutEditor=FreeformEditor;
export function suspendLayoutControls(elements:HTMLElement[]) {
  const prior=elements.map(e=>({inert:e.inert,disabled:e.getAttribute("disabled"),draggable:e.getAttribute("draggable"),title:e.getAttribute("title")}));
  // TODO: human review of the English task reorder pause explanation.
  elements.forEach(e=>{e.inert = true;e.matches(".order-controls button")&&(e.setAttribute("disabled",""),e.setAttribute("draggable","false"),e.setAttribute("title","Task reordering is paused while Edit Layout is active."));});
  return ()=>elements.forEach((e,i)=>{e.inert=prior[i].inert;["disabled","draggable","title"].forEach(key=>{const value=prior[i][key as "disabled"|"draggable"|"title"];value===null?e.removeAttribute(key):e.setAttribute(key,value);});});
}

export function DevLayout() {
  const presentation=useDevPresentation();
  const [access, setAccess] = useState<(() => void) | null>(null);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    let mounted = true;
    void getDevFeatureAccess().then(value => { mounted && value && devPresentation.initialize(value,sessionStorage);mounted && setAccess(() => value); }, failure => { mounted && setError(failure); });
    return () => { mounted = false; };
  }, []);
  useLayoutEffect(()=>{access&&(document.documentElement.dataset.devFeatures=presentation.enabled?"on":"off");!presentation.enabled&&setLayoutPreview(null);return()=>{access&&delete document.documentElement.dataset.devFeatures;};},[access,presentation.enabled]);
  useEffect(()=>{
    const key=(event:KeyboardEvent)=>{
      if(!access||event.repeat||!event.ctrlKey||!event.shiftKey||event.code!=="KeyD")return;
      event.preventDefault();event.stopPropagation();devPresentation.toggle();
    };
    access&&window.addEventListener("keydown",key,true);return()=>{access&&window.removeEventListener("keydown",key,true);};
  },[access]);
  if (error) throw error;
  return access && <LayoutEditor requireAccess={access} />;
}


  // TODO: human review of specification-provided Dev editor labels and reused region names.
/* TODO: human review of the Dev toolbar icon accessibility labels. */
/* TODO: human review of specification-provided detail levels and Latin accessibility label. */
