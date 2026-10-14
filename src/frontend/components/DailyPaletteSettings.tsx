import type {CSSProperties} from "react";
import {effectiveTheme,savePersonalization,loadPersonalization,setDailyPalette,themeVariables,type Personalization} from "../utils/personalization.ts";
export function PalettePreview({state}:{state:Personalization}) {
  const theme=effectiveTheme(state);
  return <div className="theme-preview" style={themeVariables(theme.colors) as CSSProperties} aria-label="Theme preview"><div><strong>J.E.Q.Q.I.</strong><p>Normal text</p><button type="button">Accent</button><span data-tone="success">Success</span><span data-tone="warning">Warning</span><span data-tone="danger">Danger</span></div></div>;
}
export function DailyPaletteSettings({state}:{state:Personalization}) {
  const daily=state.dailyPalette;
  // TODO: human review of specification-provided daily palette labels.
  return <section className="daily-palette-settings">
    <label>Daily Random Palette<input type="checkbox" aria-label="Daily Random Palette" checked={daily?.enabled??false} onChange={event=>savePersonalization(setDailyPalette(loadPersonalization(),event.currentTarget.checked,Date.now()))}/></label>
    {daily?.enabled&&<><div>Today's palette: {daily.preset} · {daily.date}</div><PalettePreview state={state}/><div>Next palette: Tomorrow</div></>}
  </section>;
}
