import { assertLocal } from "./local-records.ts";
const PREFERENCES_KEY = "jeqqi.preferences";
function validate(value:unknown):asserts value is Record<string,string> {
  assertLocal(value!==null&&typeof value==="object"&&!Array.isArray(value)&&Object.values(value).every(item=>typeof item==="string"));
}
export async function getPreferences():Promise<Record<string,string>> {
  const value:unknown=JSON.parse(localStorage.getItem(PREFERENCES_KEY)??"{}");validate(value);return value;
}
export async function setPreferences(prefs:Record<string,string>):Promise<void> {
  validate(prefs);localStorage.setItem(PREFERENCES_KEY,JSON.stringify(prefs));
}
