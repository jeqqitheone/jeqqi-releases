import { useEffect,useState } from "react";
import type { Override } from "../utils/dev-layout.ts";
import { ANCHORS } from "../utils/dev-layout.ts";
import type { CanvasPose } from "../utils/freeform-model.ts";
// TODO: human review of the layout controls; level/reset labels come from the specification.
// TODO: human review of specification labels; numeric dimensions are world pixels without viewport caps.
export function LayoutNumber({label,value,change,clear,disabled,unit}:{label:string;value:number|undefined;change:(value:number)=>void;clear?:()=>void;disabled?:boolean;unit?:string}) {
 const [draft,setDraft]=useState(value===undefined?"":String(value));
 useEffect(()=>setDraft(value===undefined?"":String(value)),[value]);
 return <label>{label}{unit&&` (${unit})`}<input type="number" aria-label={label} step="any" disabled={disabled} value={draft} onChange={e=>{const raw=e.currentTarget.value;setDraft(raw);raw===""?clear?.():Number.isFinite(Number(raw))&&change(Number(raw));}}/></label>;
}
export function LayoutInspector({value,change,canvasChange,resetPanel,typography,graphic}:{value:Override;change:(patch:Partial<Override>)=>void;canvasChange:(patch:Partial<CanvasPose>)=>void;resetPanel:()=>void;typography:boolean;graphic:boolean}) {
 const c=value.canvas!;
 const canvasNumber=(label:string,key:"x"|"y"|"width"|"height")=><LayoutNumber label={label} value={c[key]} disabled={value.locked} change={number=>canvasChange({[key]:number})}/>;
 const styleNumber=(label:string,key:"fontSize"|"iconSize"|"padding"|"margin"|"gap"|"rotation")=><LayoutNumber label={label} value={value[key]} disabled={value.locked} change={number=>change({[key]:number})} clear={()=>change({[key]:undefined})}/>;
 // TODO: human review of English inspector sections and option labels.
 const section=(title:string,children:React.ReactNode)=><details open className="layout-section"><summary>{title}</summary><div className="layout-section-grid">{children}</div></details>;
 return <fieldset className="layout-inspector"><legend>Selected item</legend>
  {section("Position",<><label><input type="checkbox" aria-label="Lock item position" checked={value.locked??false} onChange={e=>change({locked:e.currentTarget.checked})}/>Lock item position</label><label><input type="checkbox" aria-label="Visibility" checked={value.visible!==false} onChange={e=>change({visible:e.currentTarget.checked})}/>Visibility</label>{canvasNumber("X","x")}{canvasNumber("Y","y")}</>)}
  {section("Dimensions",<>{canvasNumber("Width","width")}{canvasNumber("Height","height")}<label><input type="checkbox" aria-label="Aspect-ratio lock" checked={value.aspectLock??graphic} onChange={e=>change({aspectLock:e.currentTarget.checked})}/>Aspect-ratio lock</label></>)}
  {section("Scale",<><LayoutNumber label="Scale" unit="%" value={c.scaleX*100} disabled={value.locked} change={number=>canvasChange({scaleX:number/100,scaleY:number/100})}/><LayoutNumber label="Scale Y" unit="%" value={c.scaleY*100} disabled={value.locked} change={number=>canvasChange({scaleY:number/100})}/>{graphic&&styleNumber("Icon size","iconSize")}{graphic&&styleNumber("Rotation","rotation")}</>)}
  {typography&&section("Typography",<>{styleNumber("Font size","fontSize")}<label>Font weight<select aria-label="Font weight" value={value.fontWeight??400} onChange={e=>change({fontWeight:Number(e.currentTarget.value)})}>{[[400,"Normal"],[500,"Medium"],[600,"Semibold"],[700,"Bold"]].map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label><label>Text alignment<select aria-label="Text alignment" value={value.textAlign??"left"} onChange={e=>change({textAlign:e.currentTarget.value as Override["textAlign"]})}>{["left","center","right"].map(v=><option key={v}>{v}</option>)}</select></label><label>Wrapping behavior<select aria-label="Wrapping behavior" value={value.wrap??"nowrap"} onChange={e=>change({wrap:e.currentTarget.value as Override["wrap"]})}>{[["wrap","Wrap"],["nowrap","No wrap"],["pre-wrap","Preserve line breaks"]].map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label></>)}
  {section("Spacing",<>{styleNumber("Padding","padding")}{styleNumber("Gap","gap")}{styleNumber("Margins","margin")}</>)}
  {section("Alignment",<><label>Horizontal alignment<select aria-label="Horizontal alignment" value={value.alignX??"start"} onChange={e=>change({alignX:e.currentTarget.value as Override["alignX"]})}>{["start","center","end","stretch"].map(v=><option key={v}>{v}</option>)}</select></label><label>Vertical alignment<select aria-label="Vertical alignment" value={value.alignY??"start"} onChange={e=>change({alignY:e.currentTarget.value as Override["alignY"]})}>{["start","center","end","stretch"].map(v=><option key={v}>{v}</option>)}</select></label></>)}
  {section("Layers",<LayoutNumber label="Layer order" value={c.layer} change={number=>canvasChange({layer:number})}/>)}
  {section("Responsive behavior",<label>Anchor<select aria-label="Anchor" value={value.anchor??"flow"} onChange={e=>change({anchor:e.currentTarget.value as Override["anchor"]})}>{ANCHORS.map(v=><option key={v} value={v}>{v==="flow"?"Original flow":v.replaceAll("-"," ")}</option>)}</select></label>)}
  <button type="button" onClick={resetPanel}>Reset current panel</button>
 </fieldset>;
}
