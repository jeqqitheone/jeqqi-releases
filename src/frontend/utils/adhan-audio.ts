const source=new URL("../assets/salah/aqsa-athan.wav",import.meta.url).href;
import { assertLocal } from "./local-records.ts";
export function adhanAudio(volume:number):HTMLAudioElement {
  assertLocal(Number.isFinite(volume)&&volume>=0&&volume<=100);
  const audio=new Audio(source);audio.volume=volume/100;audio.loop=false;return audio;
}
export async function playAdhan(volume:number):Promise<HTMLAudioElement> {
  const audio=adhanAudio(volume);await audio.play();return audio;
}
