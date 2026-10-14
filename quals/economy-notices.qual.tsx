/** @jsxImportSource react */
import { describe, expect, it, vi } from "vitest";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach } from "vitest";
const mounted: ReactTestRenderer[] = [];
const render = (element: React.ReactElement) => { let renderer!: ReactTestRenderer; act(() => { renderer = create(element); }); mounted.push(renderer); return renderer; };
const text = (renderer: ReactTestRenderer) => JSON.stringify(renderer.toJSON());
afterEach(() => act(() => mounted.splice(0).forEach(renderer => renderer.unmount())));
import { DebtForecast, OffDutyAdvisory, dueAdvisory } from "../src/frontend/components/EconomyNotices.tsx";
import { productivity, T0 } from "./fixtures.ts";
import { behaviorDate } from "../src/frontend/utils/behavior-days.ts";
describe("earned-credit notices", () => {
  it("forecast follows debt and current ratio without changing wallet or history", () => {
    const view=render(<DebtForecast balance={-18} fraction={1/3}/>);
    expect(text(view)).toContain("54m");
    act(()=>view.update(<DebtForecast balance={-18} fraction={1/4}/>));
    expect(text(view)).toContain("1h 12m");
    expect(text(view)).toContain("Bonuses may reduce this");
    act(()=>view.update(<DebtForecast balance={0} fraction={1/4}/>));
    expect(view.toJSON()).toBeNull();
  });
  it.each([
    [-5.475, 1/4, "21m 54s", "4"],
    [-.25, 1/3, "45s", "3"],
    [-180.125, 1/4, "12h", "4"],
    [-100.3, 1/4, "6h 41m", "4"],
    [-45.25, 1/4, "3h 1m", "4"],
    [-5, 1/6, "30m", "6"],
  ])("compact forecast preserves recovery arithmetic for %s at %s", (balance, fraction, duration, ratio) => {
    const view = render(<DebtForecast balance={balance as number} fraction={fraction as number}/>);
    expect(view.root.findByProps({className:"debt-forecast-label"}).props.children).toBe("Debt-free estimate");
    expect(view.root.findByProps({className:"debt-forecast-duration"}).children.join("")).toBe(duration + " focused Work");
    expect(view.root.findByProps({className:"debt-forecast-ratio"}).children.join("")).toBe("Ratio: 1/" + ratio);
    expect(text(view)).not.toContain(" min");
    expect(text(view)).not.toContain(" sec");
  });
  it("advisory checks all open due/overdue tasks, never future/undated/completed", () => {
    const store=productivity();const base=store.tasks[0];
    store.tasks=[{...base,dueDate:behaviorDate(T0)},{...base,id:"old",dueDate:"2026-09-01"},
      {...base,id:"future",dueDate:"2027-01-01"},{...base,id:"none",dueDate:null},{...base,id:"done",status:"completed",dueDate:behaviorDate(T0)}];
    expect(dueAdvisory(store,T0).map(task=>task.id)).toEqual([base.id,"old"]);
  });
  it("shows at most five titles and the remainder in a red advisory without an Off Duty gate", () => {
    const tasks=Array.from({length:8},(_,i)=>({...productivity().tasks[0],id:String(i),title:"Task "+i}));
    const view=render(<OffDutyAdvisory tasks={tasks} onClose={vi.fn()}/>);
    expect(view.root.findAllByType("li")).toHaveLength(5);
    expect(text(view)).toContain("more");
    expect(view.root.findByProps({role:"alert"}).props.className).toContain("off-duty-advisory");
  });
});
