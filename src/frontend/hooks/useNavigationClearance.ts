import {useLayoutEffect,type RefObject} from "react";

// The grid aligns the tabs; this reserves only the space needed below the existing utility cards.
export function useNavigationClearance(reference:RefObject<HTMLElement>) {
 useLayoutEffect(()=>{
  const nav=reference.current;
  if(nav===null)return;
  let frame=0;
  const measure=()=>{
   if(nav.closest('[data-layout-canvas-popover]'))return;
   const top=nav.getBoundingClientRect().top;
   const bottom=Math.max(top,...Array.from(document.querySelectorAll<HTMLElement>('.main-header .check-in-control,.main-header .calendar-widget')).filter(e=>e.checkVisibility()).map(e=>e.getBoundingClientRect().bottom));
   nav.style.setProperty('--navigation-clearance',`${Math.max(0,bottom-top)}px`);
  };
  const queue=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(measure);};
  const observer=new ResizeObserver(queue);
  [nav,...document.querySelectorAll<HTMLElement>('.main-header,.main-layout')].forEach(e=>observer.observe(e));
  window.addEventListener('resize',queue);queue();
  return()=>{cancelAnimationFrame(frame);observer.disconnect();window.removeEventListener('resize',queue);nav.style.removeProperty('--navigation-clearance');};
 },[reference]);
}
