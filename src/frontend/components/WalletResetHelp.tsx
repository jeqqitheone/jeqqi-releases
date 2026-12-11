import { LayoutGraphic } from "./LayoutGraphic.tsx";
import { layoutEditingBuild } from "../utils/layout-tags.ts";
import { useId,useLayoutEffect,useRef,useState, type CSSProperties } from "react";
import {placeTooltip,type Box} from "../utils/tooltip-placement.ts";
import type { ProductivityStore } from "../utils/productivity.ts";
import { CARRYOVER_PRESETS, RESET_PRESETS } from "../utils/wallet-reset.ts";

export function WalletResetHelp({ store }: { store?: ProductivityStore }) {
  // TODO: human review of Latin reset details; retained labels come from the specification.
  const reset = store?.walletReset;
  const details = `Reset schedule: ${RESET_PRESETS[reset?.schedule.type ?? "never"]}. Next reset: ${reset?.nextReset ?? "—"}. Carryover: ${CARRYOVER_PRESETS[reset?.carryover?.preset ?? "off"]}.`;
  return <InfoHelp label="About manual Break Wallet reset" text={`Manual Break Wallet reset is available on Saturday and Sunday. ${details}`}  layoutId={layoutEditingBuild ? "wallet-reset-he-info-help-56809f" : undefined}/>;
}

export function InfoHelp({ label, text, className = "wallet-reset-help", layoutId,avoid }: { label: string; text: string; className?: string; layoutId?: string;avoid?:string }) {
  const id = useId();
  const button=useRef<HTMLButtonElement>(null),tooltip=useRef<HTMLSpanElement>(null);
  const [hovered,setHovered]=useState(false),[focused,setFocused]=useState(false),[position,setPosition]=useState<(Box&{side:string})|null>(null);
  const [dismissed,setDismissed]=useState(false);
  const leave=useRef<ReturnType<typeof setTimeout>>();
  useLayoutEffect(()=>()=>clearTimeout(leave.current),[]);
  const active=(hovered||focused)&&!dismissed;
  useLayoutEffect(()=>{
    if(!active)return;
    const icon=button.current!,tip=tooltip.current!;
    tip.setAttribute("popover","manual");tip.showPopover();
    const update=()=>{
      const viewport=window.visualViewport,view={x:viewport?.offsetLeft??0,y:viewport?.offsetTop??0,width:viewport?.width??innerWidth,height:viewport?.height??innerHeight};
      const rect=(element:Element):Box=>{const r=element.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};};
      setPosition(placeTooltip(rect(icon),rect(tip),view,Array.from((icon.closest('[role=dialog]')??document).querySelectorAll([avoid,'.schedule-editor footer,[data-tooltip-avoid]'].filter(Boolean).join(','))).map(rect).filter(b=>b.width>0&&b.height>0&&b.x<view.x+view.width&&b.y<view.y+view.height&&b.x+b.width>view.x&&b.y+b.height>view.y)));
    };
    update();const observer=new ResizeObserver(update);observer.observe(icon);observer.observe(tip);
    window.addEventListener("resize",update);window.addEventListener("scroll",update,true);window.visualViewport?.addEventListener("resize",update);window.visualViewport?.addEventListener("scroll",update);
    return()=>{observer.disconnect();tip.hidePopover();window.removeEventListener("resize",update);window.removeEventListener("scroll",update,true);window.visualViewport?.removeEventListener("resize",update);window.visualViewport?.removeEventListener("scroll",update);};
  },[active,avoid]);
  return <span className={className} data-info-help style={{ "--help-anchor": `--jeqqi-help-${id.replaceAll(":", "")}` } as CSSProperties} onPointerEnter={()=>{clearTimeout(leave.current);setHovered(true);setDismissed(false);}} onPointerLeave={()=>{leave.current=setTimeout(()=>setHovered(false),180);}} onFocusCapture={()=>{setFocused(true);setDismissed(false);}} onBlurCapture={event=>{!event.currentTarget.contains(event.relatedTarget as Node)&&setFocused(false);}} onKeyDown={event=>{event.key==='Escape'&&active&&(event.preventDefault(),event.stopPropagation(),setDismissed(true));}} data-layout-id={layoutEditingBuild ? layoutId ?? "info-help-span-c75fad" : undefined}>
    <button ref={button} type="button" aria-label={label} aria-describedby={id} onClick={()=>setDismissed(false)} data-layout-id={layoutEditingBuild ? "info-help-button-538b85" : undefined}><LayoutGraphic layoutId="info-help-svg-32a283"><svg viewBox="0 0 16 16" aria-hidden={true} focusable="false" data-layout-id={layoutEditingBuild ? "info-help-svg-32a283" : undefined}><circle cx="8" cy="3" r="1" /><path d="M7 6h2v8H7z" /></svg></LayoutGraphic></button>
    <span ref={tooltip} role="tooltip" id={id} data-help-adaptive={true} {...{popover:"manual"}} data-help-placed={position!==null} data-help-side={position?.side} style={{left:position?.x??0,top:position?.y??0}} data-layout-id={layoutEditingBuild ? "info-help-span-67862c" : undefined}>{text}</span>
  </span>;
}
