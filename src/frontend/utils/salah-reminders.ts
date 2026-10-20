import { assertLocal } from "./local-records.ts";

// TODO: human review of the additional reminder text supplied in the specification.
// The exact reminder pool supplied for the prayer-time lock.
export type SalahMessage = {id:string;text:string} & ({kind:"quran";reference:string}|{kind:"custom"});
export const SALAH_MESSAGES = [
  {"id":"salah-01","kind":"quran","text":"And establish prayer for My remembrance.","reference":"Qur'an 20:14"},
  {"id":"salah-02","kind":"quran","text":"Indeed, prayer has been decreed upon the believers a decree of specified times.","reference":"Qur'an 4:103"},
  {"id":"salah-03","kind":"quran","text":"[Are] men whom neither commerce nor sale distracts from the remembrance of Allah and performance of prayer...","reference":"Qur'an 24:37"},
  {"id":"salah-04","kind":"quran","text":"Maintain with care the [obligatory] prayers...","reference":"Qur'an 2:238"},
  {"id":"salah-05","kind":"quran","text":"And enjoin prayer upon your family [and people] and be steadfast therein.","reference":"Qur'an 20:132"},
  {"id":"salah-06","kind":"quran","text":"But there came after them successors who neglected prayer and pursued desires; so they are going to meet evil...","reference":"Qur'an 19:59"},
  {"id":"salah-07","kind":"quran","text":"And they who carefully maintain their prayers...","reference":"Qur'an 23:9"},
  {"id":"salah-08","kind":"quran","text":"Indeed, prayer prohibits immorality and wrongdoing, and the remembrance of Allah is greater.","reference":"Qur'an 29:45"},
  {"id":"salah-09","kind":"quran","text":"O you who have believed, let not your wealth and your children divert you from remembrance of Allah.","reference":"Qur'an 63:9"},
  {"id":"salah-10","kind":"quran","text":"So woe to those who pray ... [But] who are heedless of their prayer...","reference":"Qur'an 107:4–5"},
  {"id":"salah-11","kind":"quran","text":"O you who have believed, seek help through patience and prayer.","reference":"Qur'an 2:153"},
  {"id":"salah-12","kind":"quran","text":"And I did not create the jinn and mankind except to worship Me.","reference":"Qur'an 51:56"},
  {"id":"salah-13","kind":"quran","text":"And establish prayer and give zakah, and whatever good you put forward for yourselves - you will find it with Allah.","reference":"Qur'an 2:110"},
  {"id":"salah-14","kind":"quran","text":"What put you into Saqar? ... We were not of those who prayed...","reference":"Qur'an 74:42–43"},
  {"id":"salah-15","kind":"quran","text":"He has certainly succeeded who purifies himself ... And mentions the name of his Lord and prays.","reference":"Qur'an 87:14–15"},
  {"id":"salah-16","kind":"custom","text":"Your work can wait. Your Salah comes first."},
  {"id":"salah-17","kind":"custom","text":"Pause what you are doing. It is time to stand before your Lord."},
  {"id":"salah-18","kind":"custom","text":"Allah gave you this time. Do not forget His right over you."},
  {"id":"salah-19","kind":"custom","text":"What are you doing that is more important than your obligation to Allah?"},
  {"id":"salah-20","kind":"custom","text":"Do not let the dunya distract you from the One who created you."},
  {"id":"salah-21","kind":"custom","text":"You can return to your work. First, answer the call to prayer."},
  {"id":"salah-22","kind":"custom","text":"Do not make finishing this task an excuse to keep delaying Salah."},
  {"id":"salah-23","kind":"custom","text":"The One who gave you your time deserves to be worshipped within it."},
  {"id":"salah-24","kind":"custom","text":"Your timer can pause. Do not neglect your Salah."},
  {"id":"salah-25","kind":"custom","text":"Are you guarding your tasks more carefully than you guard your prayers?"},
  {"id":"salah-26","kind":"custom","text":"No productivity streak is worth missing an obligatory prayer."},
  {"id":"salah-27","kind":"custom","text":"Do not let 'just five more minutes' become the reason you miss Salah."},
  {"id":"salah-28","kind":"custom","text":"Allah sees what you choose to prioritize when prayer time arrives."},
  {"id":"salah-29","kind":"custom","text":"You do not know how many more prayers you will live to perform."},
  {"id":"salah-30","kind":"custom","text":"Your Salah is not an interruption to your day. It is one of its greatest priorities."},
  {"id":"salah-31","kind":"quran","text":"Has the time not come for those who have believed that their hearts should become humbly submissive at the remembrance of Allah...","reference":"Qur'an 57:16"},
  {"id":"salah-32","kind":"quran","text":"[The time of] their account has approached for the people, while they are in heedlessness turning away.","reference":"Qur'an 21:1"},
  {"id":"salah-33","kind":"quran","text":"Oh, I wish I had sent ahead [some good] for my life.","reference":"Qur'an 89:24"},
  {"id":"salah-34","kind":"quran","text":"But never will Allah delay a soul when its time has come.","reference":"Qur'an 63:11"},
  {"id":"salah-35","kind":"quran","text":"Every soul will taste death...","reference":"Qur'an 3:185"},
  {"id":"salah-36","kind":"quran","text":"And this worldly life is not but diversion and amusement.","reference":"Qur'an 29:64"},
  {"id":"salah-37","kind":"quran","text":"And let every soul look to what it has put forth for tomorrow...","reference":"Qur'an 59:18"},
  {"id":"salah-38","kind":"quran","text":"O mankind, indeed you are laboring toward your Lord with [great] exertion and will meet it.","reference":"Qur'an 84:6"},
  {"id":"salah-39","kind":"custom","text":"One day, the adhan will be called, and you will no longer be alive to answer it."},
  {"id":"salah-40","kind":"custom","text":"Your next breath is not guaranteed. Why are you acting as though your next prayer is?"},
  {"id":"salah-41","kind":"custom","text":"Your grave will not contain your unfinished assignments. It will contain you."},
  {"id":"salah-42","kind":"custom","text":"You are racing to meet a deadline while forgetting the appointed time Allah set for Salah."},
  {"id":"salah-43","kind":"custom","text":"You cannot ask death for five more minutes. Why keep gambling with the time you have?"},
  {"id":"salah-44","kind":"custom","text":"You have answered countless notifications today. Have you answered the call to prayer?"},
  {"id":"salah-45","kind":"custom","text":"Do not become more obedient to your timer than you are to Allah."},
  {"id":"salah-46","kind":"custom","text":"The One whose mercy you beg for has commanded you to pray. What are you waiting for?"},
  {"id":"salah-47","kind":"custom","text":"Are you delaying your prayer to finish something you might not live to finish?"},
  {"id":"salah-48","kind":"custom","text":"You would stop everything for an urgent message from someone important. What about your obligation to Allah?"},
  {"id":"salah-49","kind":"custom","text":"One day your screen will go dark for the last time, but your deeds will remain."},
  {"id":"salah-50","kind":"custom","text":"Finish your task after Salah. You might not get the chance to pray after your task."},
  {"id":"salah-51","kind":"custom","text":"When the record of your deeds is laid before you, what will matter more: this task or your Salah?"},
  {"id":"salah-52","kind":"custom","text":"What worldly task would be worth neglecting your Salah for when you stand before Allah?"},
  {"id":"salah-53","kind":"custom","text":"Your work may earn you a grade. Your Salah is something you will answer for before Allah."},
  {"id":"salah-54","kind":"custom","text":"Do not train your heart to hear the reminder of prayer and ignore it."},
  {"id":"salah-55","kind":"custom","text":"Pray before making excuses for delay becomes second nature."},
  {"id":"salah-56","kind":"custom","text":"One day, you will be unable to make another sujood. Make use of the opportunity Allah has given you now."},
  {"id":"salah-57","kind":"custom","text":"The minutes you waste were never yours to begin with. They were given to you by Allah."},
  {"id":"salah-58","kind":"custom","text":"Do not exchange the time of prayer for another scroll, another game, or another line of code."},
  {"id":"salah-59","kind":"custom","text":"Every passing minute brings you closer to meeting Allah. What are you prioritizing?"},
  {"id":"salah-60","kind":"custom","text":"Your soul could be taken while your cursor is still blinking. Stand before Allah in prayer while you can."}
] as const satisfies readonly SalahMessage[];
export const SALAH_REMINDERS:readonly string[]=SALAH_MESSAGES.map(message=>message.kind==="quran"?message.text+" — "+message.reference:message.text);

export const SALAH_RECENT_LIMIT=8;
export const unquoteSalahReminder=(value:string):string=>value.replace(/^“([\s\S]*)”(?=(?: — Qur'an \d+:\d+(?:[–-]\d+)?)?$)/u,"$1").replace(/^"([\s\S]*)"(?=(?: — Qur'an \d+:\d+(?:[–-]\d+)?)?$)/u,"$1");
const messages=new Map(SALAH_REMINDERS.map((text,index)=>[text,SALAH_MESSAGES[index]]));
export const approvedSalahReminder=(value:unknown):value is string=>typeof value==="string"&&messages.has(unquoteSalahReminder(value));
export const salahReminder=(reminder?:string):string=>unquoteSalahReminder(reminder??SALAH_REMINDERS[0]);
export function salahMessage(reminder?:string):SalahMessage {const message=messages.get(salahReminder(reminder));assertLocal(message!==undefined);return message;}
export function selectSalahReminder(random:()=>number=Math.random,recent:readonly string[]=[]):string {
  assertLocal(Array.isArray(recent)&&recent.every(approvedSalahReminder));
  const prior=recent.map(unquoteSalahReminder);
  const eligible=SALAH_REMINDERS.filter(reminder=>!prior.slice(0,SALAH_RECENT_LIMIT).includes(reminder));
  assertLocal(eligible.length>0);
  const value=random();
  assertLocal(Number.isFinite(value)&&value>=0&&value<1);
  return eligible[Math.floor(value*eligible.length)];
}
