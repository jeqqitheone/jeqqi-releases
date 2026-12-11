import { useCallback, useEffect, useState } from "react";
import { loadFocusYaml } from "../utils/focus-yaml.ts";
import {
  getFocusModeEnabled,
  setFocusModeEnabled,
  getFocusModeConfig,
  setFocusModeConfig,
} from "../utils/passphrase.ts";
import { getPreferences } from "../utils/settings-api.ts";
import { getAuthUser } from "../utils/auth.ts";

interface FocusModeConfig {
  sections: Record<string, boolean>;
}

export interface UseFocusModeReturn {
  enabled: boolean;
  toggle: () => void;
  isVisible: (section: string) => boolean;
  rawYaml: string;
}

const DEFAULT_CONFIG: FocusModeConfig = {
  sections: {
    header: false,
    stats: false,
    breakFraction: false,
    resetSession: false,
    history: false,
    helpText: false,
    footer: false,
  },
};

export const DEFAULT_YAML = `sections:
  header: false
  stats: false
  breakFraction: false
  resetSession: false
  history: false
  helpText: false
  footer: false
`;

function parseConfig(raw: string): FocusModeConfig | null {
  try {
    const parsed = loadFocusYaml(raw) as FocusModeConfig;
    if (parsed && typeof parsed === "object" && parsed.sections && typeof parsed.sections === "object") {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function useFocusMode(): UseFocusModeReturn {
  const [enabled, setEnabled] = useState(() => getFocusModeEnabled());
  const [rawYaml, setRawYaml] = useState(DEFAULT_YAML);
  const [config, setConfig] = useState<FocusModeConfig>(DEFAULT_CONFIG);

  // Load config from preferences (auth) or localStorage (anon)
  useEffect(() => {
    const authUser = getAuthUser();
    if (authUser) {
      getPreferences()
        .then((prefs) => {
          const yamlStr = prefs.focus_mode_config;
          if (yamlStr) {
            setRawYaml(yamlStr);
            const parsed = parseConfig(yamlStr);
            if (parsed) setConfig(parsed);
            // Sync to localStorage for immediate reads
            setFocusModeConfig(yamlStr);
          }
        })
        .catch(() => {
          // Fall back to localStorage
          const local = getFocusModeConfig();
          if (local) {
            setRawYaml(local);
            const parsed = parseConfig(local);
            if (parsed) setConfig(parsed);
          }
        });
    } else {
      const local = getFocusModeConfig();
      if (local) {
        setRawYaml(local);
        const parsed = parseConfig(local);
        if (parsed) setConfig(parsed);
      }
    }
  }, []);

  // Listen for localStorage changes (e.g., settings page saves)
  useEffect(() => {
    const handler = (e: StorageEvent) => {
      if (e.key === "focus_mode_config" && e.newValue) {
        setRawYaml(e.newValue);
        const parsed = parseConfig(e.newValue);
        if (parsed) setConfig(parsed);
      }
      if (e.key === "focus_mode_enabled") {
        setEnabled(e.newValue === "true");
      }
    };
    const refresh=()=>{const raw=getFocusModeConfig();if(raw){setRawYaml(raw);const parsed=parseConfig(raw);if(parsed)setConfig(parsed);}};
    globalThis.addEventListener("jeqqi-focus-config",refresh);
    globalThis.addEventListener("storage", handler);
    return () => {globalThis.removeEventListener("storage", handler);globalThis.removeEventListener("jeqqi-focus-config",refresh);};
  }, []);

  const toggle = useCallback(() => {
    setEnabled((prev) => {
      const next = !prev;
      setFocusModeEnabled(next);
      return next;
    });
  }, []);

  const isVisible = useCallback(
    (section: string): boolean => {
      if (!enabled) return true;
      return config.sections[section] !== false;
    },
    [enabled, config],
  );

  return { enabled, toggle, isVisible, rawYaml };
}


