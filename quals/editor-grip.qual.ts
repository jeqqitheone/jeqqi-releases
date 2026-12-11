import {expect,test} from 'vitest';
import {moveGrip} from '../src/frontend/utils/editor-grip.ts';

test('the aligned top header keeps its move handle inside the viewport',()=>{
 expect(moveGrip({x:1084,y:8,width:142,height:112},{width:1382,height:726})).toEqual({left:14,top:-4});
});
test('compact top-row controls have a separate move grip away from their resize handles',()=>{
 const rect={x:135,y:8,width:54,height:32},grip=moveGrip(rect,{width:1382,height:726}),center=rect.x+grip.left+12;
 expect(Math.abs(center-(rect.x+rect.width/2))).toBeGreaterThan(18);
 expect(Math.abs(center-rect.x)).toBeGreaterThan(16);
});
test('normal handles keep their existing location and distant selections remain reachable',()=>{
 expect(moveGrip({x:100,y:200,width:200,height:100},{width:1382,height:726})).toEqual({left:14,top:-19});
 for(const x of [-500,0,1300,5000])for(const y of [-500,8,700,5000]){
  const p=moveGrip({x,y,width:200,height:100},{width:1382,height:726});
  expect(x+p.left).toBeGreaterThanOrEqual(4);expect(x+p.left+24).toBeLessThanOrEqual(1378);
  expect(y+p.top).toBeGreaterThanOrEqual(4);expect(y+p.top+16).toBeLessThanOrEqual(722);
 }
});
