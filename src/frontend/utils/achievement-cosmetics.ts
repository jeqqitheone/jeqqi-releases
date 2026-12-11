import type {AchievementData} from './achievements.ts';
import {cosmeticCount} from './cosmetics.ts';
export type AchievementSelection=AchievementData['selection'];
export function upgradeAchievementSelection(selection:AchievementSelection):AchievementSelection{return selection.cosmetics?.version===2?selection:{...selection,cosmetics:{version:2,grandfathered:[...new Set([...(selection.cosmetics?.grandfathered??[]),...(['accent','border'] as const).filter(k=>selection[k]!==null)])]}};}
export function achievementCosmeticAccess(data:AchievementData,key:'accent'|'border'):boolean{return upgradeAchievementSelection(data.selection).cosmetics!.grandfathered.includes(key)||cosmeticCount(data.unlocks)>={accent:10,border:80}[key];}
export function mergeAchievementSelection(incoming:AchievementSelection,persisted:AchievementSelection):AchievementSelection {const a=upgradeAchievementSelection(incoming),b=upgradeAchievementSelection(persisted);return {...a,cosmetics:{version:2,grandfathered:[...new Set([...a.cosmetics!.grandfathered,...b.cosmetics!.grandfathered])]}};}
