import {expect,test} from "vitest";
import {languageFindings} from "../scripts/language-quality.ts";
import cases from "./fixtures-language-cases.json";

test.each(cases)("English language gate: $name",({source,flagged,file="example.ts"})=>{
 expect(languageFindings(file,source).length>0).toBe(flagged);
});
test("Arabic and intentional Islamic source text are retained",()=>{
 expect(languageFindings("example.md","الحمد لله\nSalah, Adhan, Qur'an 20:14 and Sahih International.")).toEqual([]);
});
