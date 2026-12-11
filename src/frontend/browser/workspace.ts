export const workspacePrefix = (uid: string | null) => `jeqqi.web.v1.${uid === null ? 'guest' : `account-${encodeURIComponent(uid)}`}.`;
export function requireWeb(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}
export function workspaceStorage(storage: Storage, uid: string | null): Storage {
  const prefix = workspacePrefix(uid);
  const keys = () => Array.from({length:storage.length},(_,i)=>storage.key(i)!).filter(key=>key.startsWith(prefix));
  return {
    get length(){return keys().length;},
    key:index=>keys()[index]?.slice(prefix.length)??null,
    getItem:key=>storage.getItem(prefix+key),
    setItem:(key,value)=>storage.setItem(prefix+key,String(value)),
    removeItem:key=>storage.removeItem(prefix+key),
    clear:()=>keys().forEach(key=>storage.removeItem(key)),
  };
}
export function quietWorkspace(storage: Storage): boolean {
  const timer=JSON.parse(storage.getItem('jeqqi.timerState')??'null');
  const salah=JSON.parse(storage.getItem('jeqqi.salah')??'null');
  return !['working','breaking'].includes(timer?.mode)&&salah?.active==null&&storage.getItem('jeqqi.accountingTransaction')===null;
}
