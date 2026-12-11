import {ACHIEVEMENTS} from '../src/frontend/utils/achievement-catalog.ts';
import {DEFAULT_STORE,type ProductivityStore} from '../src/frontend/utils/productivity.ts';
import {initializeAchievements} from '../src/frontend/utils/achievements.ts';
export function cosmeticProfile(count:number,at=Date.now()):ProductivityStore {const store=initializeAchievements(structuredClone(DEFAULT_STORE),at);store.achievements!.unlocks=Object.fromEntries(ACHIEVEMENTS.slice(0,count).map(a=>[a.id,{id:a.id,unlockedAt:null,recognizedAt:at,historical:true,notified:true}]));return store;}
export function installCosmeticProfile(count:number){localStorage.setItem('thirdtimer_productivity_v1',JSON.stringify(cosmeticProfile(count)));}
