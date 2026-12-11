import { layoutEditingBuild } from "../utils/layout-tags.ts";
import type {CSSProperties} from "react";
import {effectiveTheme,savePersonalization,loadPersonalization,setDailyPalette,themeVariables,type Personalization} from "../utils/personalization.ts";
import {cosmeticAccess,currentCosmeticUnlocks} from '../utils/cosmetics.ts';
export function PalettePreview({state}:{state:Personalization}) {
  const theme=effectiveTheme(state);
  return <div className="theme-preview" style={themeVariables(theme.colors) as CSSProperties} aria-label="Theme preview" data-layout-id={layoutEditingBuild ? "palette-preview-theme-preview-c9f914" : undefined}><div data-layout-id={layoutEditingBuild ? "palette-preview-div-f76c60" : undefined}><strong data-layout-id={layoutEditingBuild ? "palette-preview-j-e-q-q-i-f178e4" : undefined}>J.E.Q.Q.I.</strong><p data-layout-id={layoutEditingBuild ? "palette-preview-normal-text-46a09a" : undefined}>Normal text</p><button type="button" data-layout-id={layoutEditingBuild ? "palette-preview-accent-d9965e" : undefined}>Accent</button><span data-tone="success" data-layout-id={layoutEditingBuild ? "palette-preview-success-6fabec" : undefined}>Success</span><span data-tone="warning" data-layout-id={layoutEditingBuild ? "palette-preview-warning-6f9a0a" : undefined}>Warning</span><span data-tone="danger" data-layout-id={layoutEditingBuild ? "palette-preview-danger-73bbea" : undefined}>Danger</span></div></div>;
}
export function DailyPaletteSettings({state}:{state:Personalization}) {
  const daily=state.dailyPalette;
  // TODO: human review of specification-provided daily palette labels.
  return <section className="daily-palette-settings" data-layout-id={layoutEditingBuild ? "daily-palette-s-daily-palette-se-6ae5e6" : undefined}>
    <label data-layout-id={layoutEditingBuild ? "daily-palette-s-daily-random-pal-f1723a" : undefined}>Daily Random Palette<input type="checkbox" aria-label="Daily Random Palette" checked={daily?.enabled??false} disabled={!cosmeticAccess(state,currentCosmeticUnlocks(),'themes')} onChange={event=>savePersonalization(setDailyPalette(loadPersonalization(),event.currentTarget.checked,Date.now()))} data-layout-id={layoutEditingBuild ? "daily-palette-s-daily-random-pal-51c86f" : undefined}/></label>
    {daily?.enabled&&<><div data-layout-id={layoutEditingBuild ? "daily-palette-s-today-s-palette-2c3ed4" : undefined}>Today's palette: {daily.preset} · {daily.date}</div><PalettePreview state={state}/><div data-layout-id={layoutEditingBuild ? "daily-palette-s-next-palette-tom-f0855d" : undefined}>Next palette: Tomorrow</div></>}
  </section>;
}
