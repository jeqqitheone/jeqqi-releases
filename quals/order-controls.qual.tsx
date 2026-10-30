import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, expect, test, vi } from "vitest";
import { ProductivityHub } from "../src/frontend/components/ProductivityHub.tsx";
import { OrderControls } from "../src/frontend/components/OrderControls.tsx";
import { SubtaskRow } from "../src/frontend/components/SubtaskRow.tsx";
import { TaskBrowserControls } from "../src/frontend/components/TaskBrowserControls.tsx";
import { browserDefaults, saveBrowser,loadBrowser } from "../src/frontend/utils/task-browser.ts";
import { loadProductivity,saveProductivity } from "../src/frontend/utils/productivity.ts";
import { productivity, timer } from "./fixtures.ts";
import { createFullBackup,restoreFullBackup } from "../src/frontend/utils/data-backup.ts";
import { readFileSync } from "node:fs";

let r: ReactTestRenderer;
afterEach(() => act(() => r?.unmount()));
function mount(manual = true, dated=false,date?:string|null) {
  saveBrowser({ ...browserDefaults(), sort: [manual ? "manual" : "newest"] });
  const store = productivity();
  store.tasks = ["a", "b", "c"].map(id => ({ ...store.tasks[0], id, title: id,dueDate:date===undefined?dated?(id==="b"?"2026-10-08":"2026-10-01"):null:date }));
  store.activeTaskId = "a";
  store.tasks[0].subtasks = ["x", "y", "z"].map((id, order) => ({ id, title: id, order, completed: id === "z" }));
  saveProductivity(store);
  function Harness() { const [s, setStore] = React.useState(store); return <ProductivityHub store={s} setStore={setStore} timerState={timer()} breakBalance={0} />; }
  act(() => { r = create(<Harness />); });
}
const taskRows = () => r.root.findAll(node => node.type === "div" && node.props.className?.split(" ").includes("task-row"));
const row = (id: string) => taskRows().find(node => node.findAllByType(OrderControls).some(control => control.props.id === id && control.props.list.startsWith("tasks:")))!;
const order = (id: string) => r.root.findAllByType(OrderControls).find(control => control.props.id === id)!;
const ids = () => taskRows().map(node => node.findAllByType(OrderControls)[0].props.id);
function drag(source: string, target: { props: Record<string, any> }) {
  const data = new Map<string, string>();
  const dataTransfer = { types: [] as string[], effectAllowed: "", setData: (key: string, value: string) => { data.set(key, value); dataTransfer.types.push(key); }, getData: (key: string) => data.get(key) ?? "" };
  act(() => order(source).findByProps({ className: "order-handle" }).props.onDragStart({ dataTransfer }));
  const event = { dataTransfer, preventDefault: vi.fn(), stopPropagation: vi.fn() };
  act(() => target.props.onDragOver(event));
  expect(event.preventDefault).toHaveBeenCalled();
  act(() => target.props.onDrop(event));
}

test("task drag and keyboard controls persist order and automatic sorting retains enabled reorder handles", () => {
  mount();
  drag("c", row("a")); expect(ids()).toEqual(["c", "a", "b"]);
  act(()=>r.unmount());
  function Reload(){const [store,setStore]=React.useState(loadProductivity);return <ProductivityHub store={store} setStore={setStore} timerState={timer()} breakBalance={0}/>;}
  act(()=>{r=create(<Reload/>);});expect(ids()).toEqual(["c","a","b"]);
  act(() => order("c").findByProps({ "aria-label": "Move down" }).props.onClick());
  expect(ids()).toEqual(["a", "c", "b"]);
  expect(loadProductivity().tasks.find(task => task.id === "c")!.manualOrder).toBe(1);
  const controls = () => r.root.findByType(TaskBrowserControls);
  act(() => controls().props.onChange({ ...browserDefaults(), sort: ["az"] }));
  expect(ids()).toEqual(["a", "b", "c"]);
  expect(order("a").findByProps({ className: "order-handle" }).props).toMatchObject({ disabled: false, draggable: true });
  act(() => controls().props.onChange({ ...browserDefaults(), sort: ["manual"] }));
  expect(ids()).toEqual(["a", "c", "b"]);
  act(()=>r.unmount());
  act(()=>{r=create(<Reload/>);});expect(ids()).toEqual(["a","c","b"]);
});

test("completed subtask drag persists explicit order and cannot bubble into task ordering", () => {
  mount();
  const target = r.root.findAllByType(SubtaskRow).find(item => item.props.subtask.id === "x")!.findByProps({ className: "subtask-row" });
  drag("z", target);
  expect(loadProductivity().tasks[0].subtasks).toEqual([
    { id: "z", title: "z", order: 0, completed: true },
    { id: "x", title: "x", order: 1, completed: false },
    { id: "y", title: "y", order: 2, completed: false },
  ]);
  expect(ids()).toEqual(["a", "b", "c"]);
  act(()=>order("z").findByProps({"aria-label":"Move down"}).props.onClick());
  expect(loadProductivity().tasks[0].subtasks.map(item=>item.id)).toEqual(["x","z","y"]);
});

test("another task/period namespace is not advertised as an available drop target",()=>{
  mount();const data=new Map<string,string>(),dataTransfer={types:[] as string[],setData:(key:string,value:string)=>{data.set(key,value);dataTransfer.types.push(key);},getData:(key:string)=>data.get(key)??""};
  act(()=>order("a").findByProps({className:"order-handle"}).props.onDragStart({dataTransfer}));
  const target=r.root.findAllByType(SubtaskRow)[0].findByProps({className:"subtask-row"});
  const event={dataTransfer,preventDefault:vi.fn(),stopPropagation:vi.fn()};
  act(()=>target.props.onDragOver(event));expect(event.preventDefault).not.toHaveBeenCalled();
});
test("native manual drag advertises move and a lower-half insertion places the task after the final row",()=>{
 mount();const values=new Map<string,string>(),dataTransfer={types:[] as string[],effectAllowed:"",dropEffect:"",setData:(key:string,value:string)=>{values.set(key,value);dataTransfer.types.push(key);},getData:(key:string)=>values.get(key)??""};
 act(()=>order("a").findByProps({className:"order-handle"}).props.onDragStart({dataTransfer}));
 const attributes=new Map<string,string>(),currentTarget={getBoundingClientRect:()=>({top:100,height:60}),setAttribute:(key:string,value:string)=>attributes.set(key,value),removeAttribute:(key:string)=>attributes.delete(key)};
 const event={dataTransfer,currentTarget,clientY:155,preventDefault:vi.fn(),stopPropagation:vi.fn()};
 act(()=>row("c").props.onDragOver(event));expect(event.preventDefault).toHaveBeenCalled();expect(dataTransfer.dropEffect).toBe("move");expect(attributes.get("data-order-drop")).toBe("after");
 act(()=>row("c").props.onDrop(event));expect(ids()).toEqual(["b","c","a"]);expect(attributes.has("data-order-drop")).toBe(false);
});

test("Manual handles are enabled dedicated drag sources with accepted row targets and a compact named preview",()=>{
 mount();const handle=order("c").findByProps({className:"order-handle"});
 expect(handle.props).toMatchObject({disabled:false,draggable:true});expect(handle.props.title).toBe("Drag to reorder");
 expect(readFileSync("src/frontend/components/order-controls.css","utf8")).toContain('.order-controls .order-handle:not(:disabled) { cursor: grab; }');
 expect(typeof handle.props.onDragStart).toBe("function");expect(typeof row("a").props.onDragOver).toBe("function");expect(typeof row("a").props.onDrop).toBe("function");
 expect(taskRows().every(node=>node.props.draggable!==true)).toBe(true);
 const preview={className:"",textContent:"",remove:vi.fn()},append=vi.fn(),setDragImage=vi.fn();
 vi.stubGlobal("document",{createElement:()=>preview,body:{append},querySelectorAll:()=>[]});
 act(()=>handle.props.onDragStart({dataTransfer:{setData:vi.fn(),setDragImage},currentTarget:{setAttribute:vi.fn()},stopPropagation:vi.fn()}));
 expect(preview.textContent).toBe("c");expect(preview.className).toBe("order-preview");expect(append).toHaveBeenCalledWith(preview);expect(setDragImage).toHaveBeenCalledWith(preview,12,12);
 act(()=>vi.advanceTimersByTime(0));expect(preview.remove).toHaveBeenCalledOnce();
});

test("drag order survives navigation, period/filter changes and backup restore without domain or history edits",()=>{
 mount();const before=loadProductivity();
 drag("c",row("a"));
 const saved=loadProductivity();expect(saved.timelineEvents).toEqual(before.timelineEvents);expect(saved.economy).toEqual(before.economy);
 expect(saved.tasks.map(({manualOrder,...task})=>task)).toEqual(before.tasks);
 const click=(text:string)=>act(()=>r.root.findAllByType("button").find(node=>node.props.children===text)!.props.onClick());
 click("Dashboard");click("Tasks");expect(ids()).toEqual(["c","a","b"]);
 click("Today");expect(ids()).toEqual([]);click("All");expect(ids()).toEqual(["c","a","b"]);
 const prefs=browserDefaults();act(()=>r.root.findByType(TaskBrowserControls).props.onChange({...prefs,sort:["manual"],filters:{...prefs.filters,active:"active"}}));expect(ids()).toEqual(["a"]);
 act(()=>r.root.findByType(TaskBrowserControls).props.onChange({...prefs,sort:["manual"]}));expect(ids()).toEqual(["c","a","b"]);
 const backup=createFullBackup();act(()=>r.unmount());localStorage.clear();restoreFullBackup(JSON.stringify(backup));
 function Reload(){const [s,setStore]=React.useState(loadProductivity);return <ProductivityHub store={s} setStore={setStore} timerState={timer()} breakBalance={0}/>;}
 act(()=>{r=create(<Reload/>);});expect(ids()).toEqual(["c","a","b"]);
});

test("All permits ordering inside each semantic group and rejects cross-period drops without due-date edits",()=>{
 mount(true,true);expect(ids()).toEqual(["a","c","b"]);drag("c",row("a"));expect(ids()).toEqual(["c","a","b"]);
 const data=new Map<string,string>(),dataTransfer={types:[] as string[],setData:(key:string,value:string)=>{data.set(key,value);dataTransfer.types.push(key);},getData:(key:string)=>data.get(key)??""};
 act(()=>order("a").findByProps({className:"order-handle"}).props.onDragStart({dataTransfer}));
 const event={dataTransfer,preventDefault:vi.fn(),stopPropagation:vi.fn()};
 act(()=>row("b").props.onDragOver(event));expect(event.preventDefault).not.toHaveBeenCalled();act(()=>row("b").props.onDrop(event));expect(ids()).toEqual(["c","a","b"]);
 expect(loadProductivity().tasks.map(task=>task.dueDate)).toEqual(["2026-10-01","2026-10-08","2026-10-01"]);
});
test.each([
 ["All","2026-10-01"],["Today","2026-10-01"],["This Week","2026-10-02"],["Next Week","2026-10-06"],["This Month","2026-10-17"],["Next Month","2026-11-08"],["This Year","2026-12-20"],["Later","2027-02-01"],["No Due Date",null],
] as const)("automatic-sort arrows switch to Manual and preserve tasks in %s",(period,date)=>{
 mount(false,false,date);const before=loadProductivity();
 act(()=>r.root.findAllByType("button").find(node=>node.props.children===period)!.props.onClick());
 expect(order("a").findByProps({"aria-label":"Move down"}).props.disabled).toBe(false);
 act(()=>order("a").findByProps({"aria-label":"Move down"}).props.onClick());
 expect(ids()).toEqual(["b","a","c"]);expect(loadBrowser().preferences.sort).toEqual(["manual"]);expect(loadBrowser().preferences.manualOrders).toHaveLength(1);
 const after=loadProductivity();expect(after.tasks.map(({manualOrder,...task})=>task)).toEqual(before.tasks);expect({...after,tasks:[]}).toEqual({...before,tasks:[]});
});
test("native-style automatic drag preserves the visible baseline and archives the prior manual order",()=>{
 mount(false);act(()=>r.root.findByType(TaskBrowserControls).props.onChange({...browserDefaults(),sort:["za"]}));expect(ids()).toEqual(["c","b","a"]);
 drag("a",row("c"));expect(ids()).toEqual(["a","c","b"]);expect(loadBrowser().preferences.sort).toEqual(["manual"]);expect(loadBrowser().preferences.manualOrders?.[0].ids).toEqual(["a","b","c"]);
});
test("Alt-arrow keyboard reordering works from automatic sort and has explained group boundaries",()=>{
 mount(false);const handle=order("a").findByProps({className:"order-handle"});
 act(()=>handle.props.onKeyDown({altKey:true,key:"ArrowDown",preventDefault:vi.fn(),stopPropagation:vi.fn()}));
 expect(ids()).toEqual(["b","a","c"]);expect(order("b").findByProps({"aria-label":"Move up"}).props).toMatchObject({disabled:true,title:"Already at the start of this group"});
});
