import { useEffect, useRef } from "react";
import type { NotionProvider } from "../utils/integrations.ts";
import { applyNotion, previewNotion } from "../utils/notion-sync.ts";
import { loadProductivity, saveProductivity } from "../utils/productivity.ts";

export function useNotionSync(provider: NotionProvider | null, settings: ReturnType<typeof loadProductivity>["notion"], onSync: (store: ReturnType<typeof loadProductivity>) => void) {
  const commit = useRef(onSync); commit.current = onSync;
  useEffect(() => {
    let cancelled = false, busy = false;
    const sync = async () => {
      if (busy || cancelled || provider === null || settings?.mapping == null) return;
      busy = true;
      try {
        const schema = await provider.schema(), items = await provider.read(), current = loadProductivity();
        const next = applyNotion(current, previewNotion(current, items, settings.mapping, schema, Date.now()));
        !cancelled && (saveProductivity(next), commit.current(next));
      } catch {
        const current = loadProductivity();
        // TODO: human review of Latin persisted sync-error copy.
        const next = { ...current, notion: { ...settings!, lastStatus: "Sync failed." } };
        !cancelled && (saveProductivity(next), commit.current(next));
      } finally { busy = false; }
    };
    const timer = provider !== null && settings?.auto && settings.mapping !== null ? setInterval(() => void sync(), settings.intervalMinutes * 60000) : undefined;
    return () => { cancelled = true; clearInterval(timer); };
  }, [provider, settings?.auto, settings?.intervalMinutes, settings?.mapping]);
}
