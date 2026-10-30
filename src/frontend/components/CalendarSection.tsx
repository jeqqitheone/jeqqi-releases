import { layoutEditingBuild } from "../utils/layout-tags.ts";
import type {ReactNode} from "react";

export function CalendarSection({title,children,className=""}:{title:string;children:ReactNode;className?:string}) {
 return <details data-layout-instance={layoutEditingBuild ? title : undefined} data-layout-id={layoutEditingBuild ? "calendarsection-details-0dcbbbc7" : undefined} className={`calendar-section ${className}`}>
  <summary data-layout-id={layoutEditingBuild ? "calendarsection-summary-4e98b0d5" : undefined}><svg data-layout-id={layoutEditingBuild ? "calendarsection-svg-af3d74b5" : undefined} viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.8"/></svg><span data-layout-id={layoutEditingBuild ? "calendarsection-span-142db06c" : undefined}>{title}</span></summary>
  <div data-layout-id={layoutEditingBuild ? "calendarsection-div-c0e022a7" : undefined} className="calendar-section-body">{children}</div>
 </details>;
}
