import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Tauri bundler 2.10.0 patch_binary replaces only the first fixed-width bundle marker.
export function verifyNsisPayload(original:Buffer,bundled:Buffer) {
 const expected=Buffer.from(original),marker=Buffer.from("__TAURI_BUNDLE_TYPE_VAR_UNK"),at=expected.indexOf(marker);
 assert(at>=0,"Tauri bundle marker missing");
 expected.set(Buffer.from("__TAURI_BUNDLE_TYPE_VAR_NSS"),at);
 assert(bundled.equals(expected),"Bundled executable differs beyond Tauri's NSIS marker");
 return {matched:true,bundleMarkerOnly:true,standaloneSha256:createHash("sha256").update(original).digest("hex"),bundledSha256:createHash("sha256").update(bundled).digest("hex")};
}
if(process.argv[1]!==undefined&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
 assert.equal(process.argv.length,4);
 console.log(JSON.stringify(verifyNsisPayload(readFileSync(process.argv[2]),readFileSync(process.argv[3]))));
}
