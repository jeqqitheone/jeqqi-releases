import { expect,test } from "vitest";
import { verifyNsisPayload } from "../scripts/verify-local-payload.mts";
const source=()=>Buffer.from("MZ/qualification/__TAURI_BUNDLE_TYPE_VAR_UNK/end");
const payload=()=>Buffer.from("MZ/qualification/__TAURI_BUNDLE_TYPE_VAR_NSS/end");
test("NSIS comparison accepts exactly Tauri's fixed-width marker patch",()=>{expect(verifyNsisPayload(source(),payload())).toMatchObject({matched:true,bundleMarkerOnly:true});});
test("any other payload byte change is rejected",()=>{const b=payload();b[0]^=1;expect(()=>verifyNsisPayload(source(),b)).toThrow();});
test("unchanged marker, missing marker and truncated payload fail",()=>{expect(()=>verifyNsisPayload(source(),source())).toThrow();expect(()=>verifyNsisPayload(Buffer.from("MZ"),payload())).toThrow();expect(()=>verifyNsisPayload(source(),payload().subarray(1))).toThrow();});
