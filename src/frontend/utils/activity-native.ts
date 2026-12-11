import {isTauri,invoke} from '@tauri-apps/api/core';
import type {ScheduledPause} from './activity-pause.ts';
import {ACTIVITY_LOCK_AUTHORIZED} from './activity-pause.ts';
export async function nativeActivitySurface(action:'begin'|'release'|'recover',pause:ScheduledPause,reason=''):Promise<void>{if(!ACTIVITY_LOCK_AUTHORIZED||!isTauri())return;await invoke('scheduled_activity_surface',{action,occurrence:pause.id,deadline:pause.deadline,reason});}
