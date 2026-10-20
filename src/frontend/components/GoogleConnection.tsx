import { layoutEditingBuild } from "../utils/layout-tags.ts";
import { useEffect, useState } from "react";
import { googleIdentity, type GoogleIdentity, type GoogleProvider } from "../utils/integrations.ts";
import { getLocalProfile, saveLocalProfile } from "../utils/local-profile.ts";
import { assertLocal } from "../utils/local-records.ts";

const bind = (google: GoogleIdentity | null) => saveLocalProfile({ ...getLocalProfile(), google });
export function GoogleConnection({ provider, onBind = bind }: { provider: GoogleProvider | null; onBind?: (identity: GoogleIdentity | null) => void }) {
  const [identity, setIdentity] = useState<GoogleIdentity | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    void provider?.identity().then(value => { active && setIdentity(value === null ? null : googleIdentity(value)); }).catch(() => { active && setError(true); });
    return () => { active = false; };
  }, [provider]);
  const run = async () => {
    assertLocal(provider !== null); setBusy(true); setError(false);
    try {
      const next = identity === null ? googleIdentity(await provider.connect()) : (await provider.disconnect(), null);
      onBind(next); setIdentity(next);
    } catch { setError(true); }
    finally { setBusy(false); }
  };
  // TODO: human review of specification labels and Latin account/privacy/error copy.
  return <section className="google-connection" data-layout-id={layoutEditingBuild ? "google-connecti-google-connectio-0f282e" : undefined}><h3 data-layout-id={layoutEditingBuild ? "google-connecti-google-433d8c" : undefined}>Google</h3><p data-layout-id={layoutEditingBuild ? "google-connecti-p-ee6935" : undefined}>{identity?.email ?? "Not connected"}</p>
    <p data-layout-id={layoutEditingBuild ? "google-connecti-this-optional-co-f9d83b" : undefined}>This optional connection reads your Google account ID, name, and email address. Your task history is not sent.</p>
    <button type="button" disabled={provider === null || busy} onClick={() => void run()} data-layout-id={layoutEditingBuild ? "google-connecti-button-05a108" : undefined}>{identity === null ? "Connect Google" : "Disconnect"}</button>
    {provider === null && <p data-layout-id={layoutEditingBuild ? "google-connecti-google-oauth-is-15d8ed" : undefined}>Google OAuth is not configured. A desktop client ID and native OAuth provider are required.</p>}
    {error && <p role="alert" data-layout-id={layoutEditingBuild ? "google-connecti-could-not-comple-46456e" : undefined}>Could not complete the connection. Try again.</p>}
  </section>;
}
