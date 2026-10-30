import {layoutHash} from "./layout-elements.ts";
import {assertLocal} from "./local-records.ts";
const ownerKey="jeqqi.dev.layout.owner.v1";
const keys=["jeqqi.dev.layout.v1","jeqqi.dev.layout.saved.v1","jeqqi.dev.layout.good.v1","jeqqi.dev.layout.template.v1","jeqqi.dev.layout.revision","jeqqi.dev.layout.checkpoints.v1","jeqqi.dev.layout.checkpoints.v1.visible","jeqqi.dev.layout.checkpoints.v1.hidden"];
const namespace=(owner:string|undefined,identity:string)=>owner===undefined||owner===identity?"":`jeqqi.dev.layout.profile-${layoutHash(identity)}.`;
export function exportCloudLayouts(layouts:Record<string,string>,identity:string):Record<string,string>{
 const prefix=namespace(layouts[ownerKey],identity);
 return {[ownerKey]:identity,...Object.fromEntries(keys.filter(key=>Object.hasOwn(layouts,prefix+key)).map(key=>[key,layouts[prefix+key]]))};
}
export function importCloudLayouts(layouts:Record<string,string>,owner:string|null,identity:string):Record<string,string>{
 assertLocal(Object.keys(layouts).every(key=>key===ownerKey||keys.includes(key)));
 const prefix=namespace(owner??undefined,identity);
 return {...(owner===null?{[ownerKey]:identity}:{}),...Object.fromEntries(keys.filter(key=>Object.hasOwn(layouts,key)).map(key=>[prefix+key,layouts[key]]))};
}
