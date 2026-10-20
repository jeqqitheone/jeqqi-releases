import { LayoutGraphic } from "./LayoutGraphic.tsx";
import { layoutEditingBuild } from "../utils/layout-tags.ts";
import "./tutorial.css";

export function SettingsLink() {
  return <a href="/settings.html" className="header-action header-settings" aria-label="Settings" title="Settings" data-layout-id={layoutEditingBuild ? "settings-link-settings-7b665b" : undefined}>
    <LayoutGraphic layoutId="settings-link-svg-79d3a2"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" data-layout-id={layoutEditingBuild ? "settings-link-svg-79d3a2" : undefined}>
      <path d="m9.5 3-.6 2.2-1.5.9-2.2-.6-2.5 4.3 1.6 1.6v1.8l-1.6 1.6 2.5 4.3 2.2-.6 1.5.9.6 2.2h5l.6-2.2 1.5-.9 2.2.6 2.5-4.3-1.6-1.6v-1.8l1.6-1.6-2.5-4.3-2.2.6-1.5-.9L14.5 3z" />
      <circle cx="12" cy="12" r="3.1" />
    </svg></LayoutGraphic>
  </a>;
}
