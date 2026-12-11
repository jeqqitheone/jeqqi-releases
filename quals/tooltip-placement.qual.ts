import {expect,test} from "vitest";
import {placeTooltip,type Box} from "../src/frontend/utils/tooltip-placement.ts";
const view={x:0,y:0,width:1000,height:760},size={width:288,height:70};
const anchor={x:490,y:350,width:20,height:20};
const inside=(p:Box)=>{expect(p.x).toBeGreaterThanOrEqual(8);expect(p.y).toBeGreaterThanOrEqual(8);expect(p.x+p.width).toBeLessThanOrEqual(992);expect(p.y+p.height).toBeLessThanOrEqual(752);};
test("a free tooltip is centered above its own icon",()=>{const p=placeTooltip(anchor,size,view,[]);expect(p).toMatchObject({x:356,y:272,side:"above"});});
test("a measured tooltip rectangle supplies size without replacing the chosen anchor coordinates",()=>{const measured={...size,x:0,y:0};expect(placeTooltip(anchor,measured,view,[])).toMatchObject({x:356,y:272,side:"above"});});
test.each([{x:0,y:0},{x:980,y:0},{x:0,y:730},{x:980,y:730}])("viewport edge %j keeps the complete tooltip inside the visible area",position=>inside(placeTooltip({...anchor,...position},size,view,[])));
test("a top-header tooltip moves below prayer information instead of covering it",()=>{
 const p=placeTooltip({...anchor,y:80},size,view,[{x:0,y:8,width:1000,height:65}]);expect(p.side).toBe("below");expect(p.y).toBe(108);inside(p);
});
test("available space above the prayer row is preferred when the bar is lower in the viewport",()=>{
 const p=placeTooltip(anchor,size,view,[{x:200,y:290,width:600,height:45}]);expect(p.side).toBe("above");expect(p.y+p.height).toBe(282);inside(p);
});
test("a side placement is available when both vertical bands are occupied",()=>{
 const p=placeTooltip(anchor,size,view,[{x:450,y:0,width:100,height:760}]);expect(p.side).toBe("right");expect(p.x).toBe(558);inside(p);
});
test("visual viewport offsets are respected after zoom or viewport panning",()=>{
 const p=placeTooltip(anchor,size,{x:200,y:100,width:600,height:400},[]);expect(p.x).toBeGreaterThanOrEqual(208);expect(p.y).toBeGreaterThanOrEqual(108);expect(p.x+p.width).toBeLessThanOrEqual(792);
});
