// Settings records are JSON values. Object property order is not a user change;
// array order and the presence of an own property remain meaningful.
export function sameSettings(a:unknown,b:unknown):boolean {
 if(Object.is(a,b))return true;
 if(a===null||b===null||typeof a!=='object'||typeof b!=='object')return false;
 const keys=Object.keys(a),other=Object.keys(b);
 return Array.isArray(a)===Array.isArray(b)&&keys.length===other.length&&keys.every(key=>Object.hasOwn(b,key)&&sameSettings((a as Record<string,unknown>)[key],(b as Record<string,unknown>)[key]));
}
