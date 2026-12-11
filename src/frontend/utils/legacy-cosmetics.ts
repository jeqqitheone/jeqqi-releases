import {inspectFullBackup,type FullBackup} from './data-backup.ts';
import {PERSONALIZATION_KEY,validatePersonalization} from './personalization.ts';
import {upgradeCosmetics} from './cosmetics.ts';
import {assertLocal} from './local-records.ts';

// An explicit owner-approved conversion preserves an older backup without treating arbitrary imported settings as new entitlements.
export function migrateLegacyCosmeticBackup(value:FullBackup):FullBackup {const original=inspectFullBackup(value),raw=original.localStorage[PERSONALIZATION_KEY];assertLocal(typeof raw==='string');const p=JSON.parse(raw);validatePersonalization(p);assertLocal(p.cosmetics===undefined||p.cosmetics.version===1);return inspectFullBackup({...original,localStorage:{...original.localStorage,[PERSONALIZATION_KEY]:JSON.stringify(upgradeCosmetics(p))}});}
