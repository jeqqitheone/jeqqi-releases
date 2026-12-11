import yaml from 'js-yaml';
import {loadFocusYaml} from './focus-yaml.ts';
import {assertLocal} from './local-records.ts';

export const FOCUS_OPTIONS=[['task','Active task'],['category','Task category'],['checkpoint','Next focus checkpoint'],['wallet','Compact Break Wallet'],['header','Prayer times'],['stats','Compact session statistics'],['breakFraction','Work:Break controls'],['resetSession','Wallet reset controls']] as const;
export function updateFocusOptions(raw:string,patch:Record<string,boolean>):string {
 const value=loadFocusYaml(raw) as Record<string,unknown>;
 assertLocal(value!==null&&typeof value==='object'&&!Array.isArray(value)&&value.sections!==null&&typeof value.sections==='object'&&!Array.isArray(value.sections));
 return yaml.dump({...value,sections:{...value.sections,...patch}},{noRefs:false,lineWidth:100});
}
