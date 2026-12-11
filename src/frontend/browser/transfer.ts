import {createFullBackup,inspectFullBackup,restoreFullBackup,type FullBackup} from '../utils/data-backup.ts';
import {getLocalProfile,LOCAL_PROFILE_KEY} from '../utils/local-profile.ts';
import {quietWorkspace,requireWeb} from './workspace.ts';

export function browserSnapshot():string {
  requireWeb(quietWorkspace(localStorage),'Pause Work or Break and finish any Salah pause before transferring records.');
  const backup=createFullBackup(),profile=getLocalProfile();
  delete backup.devLayouts;
  backup.localStorage[LOCAL_PROFILE_KEY]=JSON.stringify({id:profile.id,displayName:profile.displayName,createdAt:profile.createdAt});
  return JSON.stringify(backup);
}
export function reviewBrowserRestore(content:string):FullBackup {
  const backup=inspectFullBackup(JSON.parse(content));
  requireWeb(!['working','breaking'].includes(String(backup.timerState?.mode)),'This backup contains active Work or Break. Close that session on the source device before transferring it.');
  requireWeb(JSON.parse(backup.localStorage['jeqqi.salah']??'{"active":null}').active===null,'This backup contains an active Salah pause.');
  return backup;
}
export function restoreBrowserSnapshot(content:string,expectedLocal:string):void {
  requireWeb(browserSnapshot()===expectedLocal,'Local records changed since review. Review this backup again.');
  const backup=reviewBrowserRestore(content),profile=getLocalProfile();
  requireWeb(backup.devLayouts===undefined,'Dev layout archives cannot be imported into J.E.Q.Q.I. Web.');
  localStorage.setItem(`jeqqi.web.rollback.${Date.now()}-${crypto.randomUUID()}`,JSON.stringify(createFullBackup()));
  backup.localStorage[LOCAL_PROFILE_KEY]=JSON.stringify(profile);
  restoreFullBackup(JSON.stringify(backup));
}
