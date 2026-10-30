import { useEffect, useRef } from "react";
import {assertLocal} from "../utils/local-records.ts";
import {LOCAL_PROFILE_KEY} from "../utils/local-profile.ts";
import type { NotionProvider } from "../utils/integrations.ts";
import { applyNotion, previewNotion } from "../utils/notion-sync.ts";
import { loadProductivity, saveProductivity } from "../utils/productivity.ts";

export function useNotionSync(provider: NotionProvider | null, settings: ReturnType<typeof loadProductivity>["notion"], onSync: (store: ReturnType<typeof loadProductivity>) => void, read=loadProductivity, persist=saveProductivity) {
  const commit = useRef(onSync); commit.current = onSync;
  useEffect(() => {
    let cancelled = false, busy = false;
    const sync = async () => {
      if (busy || cancelled || provider === null || settings?.mapping == null) return;
      busy = true;
      try {
        const starting=read(),binding=localStorage.getItem(LOCAL_PROFILE_KEY),currentSettings=starting.notion;
        assertLocal(currentSettings?.auto&&JSON.stringify(currentSettings.mapping)===JSON.stringify(settings.mapping));
        const schema = await provider.schema(), items = await provider.read(currentSettings.watermark), current = read();
        assertLocal(localStorage.getItem(LOCAL_PROFILE_KEY)===binding&&current.notion?.auto&&JSON.stringify(current.notion.mapping)===JSON.stringify(currentSettings.mapping));
        const next = applyNotion(current, previewNotion(current, items, currentSettings.mapping!, schema, Date.now()));
        !cancelled && (persist(next), commit.current(next));
      } catch {
        const current = read();
        // TODO: human review of Latin persisted sync-error copy.
        const next = { ...current, notion: { ...current.notion!, lastStatus: "Sync failed." } };
        !cancelled && current.notion!==undefined && (persist(next), commit.current(next));
      } finally { busy = false; }
    };
    const timer = provider !== null && settings?.auto && settings.mapping !== null ? setInterval(() => void sync(), settings.intervalMinutes * 60000) : undefined;
    return () => { cancelled = true; clearInterval(timer); };
  }, [provider, settings?.auto, settings?.intervalMinutes, settings?.mapping,read,persist]);
}
