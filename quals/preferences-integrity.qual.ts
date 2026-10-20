import { expect,test } from "vitest";
import { getPreferences } from "../src/frontend/utils/settings-api.ts";
test("malformed preferences fail visibly rather than becoming an empty configuration",async()=>{
 localStorage.setItem("jeqqi.preferences","{broken");await expect(getPreferences()).rejects.toThrow();
});
