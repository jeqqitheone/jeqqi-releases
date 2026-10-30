import { layoutEditingBuild } from "../utils/layout-tags.ts";
import type {BrowserPreferences} from "../utils/task-browser.ts";

export function TaskOrderHistory({preferences,onRestore}:{preferences:BrowserPreferences;onRestore?:(index:number)=>void}) {
 const orders=preferences.manualOrders??[];
 return <details data-layout-id={layoutEditingBuild ? "taskorderhistory-details-6939752b" : undefined} className="task-order-history"><summary data-layout-id={layoutEditingBuild ? "taskorderhistory-summary-78e9ef25" : undefined}>Saved manual orders ({orders.length})</summary><p data-layout-id={layoutEditingBuild ? "taskorderhistory-p-a79ebf77" : undefined}>Switching from automatic sorting preserves the previous manual order here. Restoring changes order only; task dates and accounting stay unchanged.</p><ul data-layout-id={layoutEditingBuild ? "taskorderhistory-ul-78feac6b" : undefined}>{orders.map((order,index)=><li data-layout-id={layoutEditingBuild ? "taskorderhistory-li-98ccbe02" : undefined} key={index}><button data-layout-id={layoutEditingBuild ? "taskorderhistory-button-7c3627a2" : undefined} type="button" disabled={!onRestore} onClick={()=>onRestore?.(index)}>Restore order saved {new Date(order.at).toLocaleString()} ({order.ids.length} tasks)</button></li>)}</ul></details>;
}
