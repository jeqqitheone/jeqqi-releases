import type { ReactNode } from "react";
import { layoutEditingBuild } from "../utils/layout-tags.ts";

// SVG has no native popover API. This real React-owned HTML frame gives each whole icon a canvas surface.
export function LayoutGraphic({layoutId,children}:{layoutId:string;children:ReactNode}) {
 return layoutEditingBuild?<span data-layout-id={layoutId} data-layout-graphic="" style={{display:"inline-flex",verticalAlign:"middle",lineHeight:0,flexShrink:0}}>{children}</span>:<>{children}</>;
}
