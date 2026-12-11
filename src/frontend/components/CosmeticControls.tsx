import {ACHIEVEMENTS} from '../utils/achievement-catalog.ts';
import {CosmeticGallery} from './CosmeticGallery.tsx';
import { layoutEditingBuild } from "../utils/layout-tags.ts";
import {COSMETIC_FEATURES,cosmeticAccess,cosmeticCount,currentCosmeticUnlocks,type CosmeticFeature} from '../utils/cosmetics.ts';
import type {Personalization} from '../utils/personalization.ts';
export function CosmeticRequirement({state,feature}:{state:Personalization;feature:CosmeticFeature}){const f=COSMETIC_FEATURES.find(f=>f.id===feature)!,u=currentCosmeticUnlocks(),allowed=cosmeticAccess(state,u,feature);return <span data-layout-id={layoutEditingBuild ? "cosmeticcontrols-span-fbfeb799" : undefined} className="cosmetic-requirement" data-cosmetic-feature={feature} data-unlocked={allowed}>{!allowed&&<>{f.threshold===null?`Earn: ${ACHIEVEMENTS.find(a=>a.id===f.achievement)!.name}.`:`Unlock at ${f.threshold} achievements. ${cosmeticCount(u)} / ${f.threshold}`}</>}</span>;}
export function CosmeticControls({state,update}:{state:Personalization;update:(change:(s:Personalization)=>Personalization)=>void}){return <CosmeticGallery state={state} update={update}/>;}
