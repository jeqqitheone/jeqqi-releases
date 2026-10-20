import { assertLocal } from "./local-records.ts";

// TODO: human review of the additional reminder text supplied in the specification.
// The exact reminder pool supplied for the prayer-time lock.
export const SALAH_REMINDERS = [
  "\u201cAnd establish prayer for My remembrance.\u201d \u2014 Qur'an 20:14",
  "\u201cIndeed, prayer has been decreed upon the believers a decree of specified times.\u201d \u2014 Qur'an 4:103",
  "\u201c[Are] men whom neither commerce nor sale distracts from the remembrance of Allah and performance of prayer...\u201d \u2014 Qur'an 24:37",
  "\u201cMaintain with care the [obligatory] prayers...\u201d \u2014 Qur'an 2:238",
  "\u201cAnd enjoin prayer upon your family [and people] and be steadfast therein.\u201d \u2014 Qur'an 20:132",
  "\u201cBut there came after them successors who neglected prayer and pursued desires; so they are going to meet evil...\u201d \u2014 Qur'an 19:59",
  "\u201cAnd they who carefully maintain their prayers...\u201d \u2014 Qur'an 23:9",
  "\u201cIndeed, prayer prohibits immorality and wrongdoing, and the remembrance of Allah is greater.\u201d \u2014 Qur'an 29:45",
  "\u201cO you who have believed, let not your wealth and your children divert you from remembrance of Allah.\u201d \u2014 Qur'an 63:9",
  "\u201cSo woe to those who pray ... [But] who are heedless of their prayer...\u201d \u2014 Qur'an 107:4\u20135",
  "\u201cO you who have believed, seek help through patience and prayer.\u201d \u2014 Qur'an 2:153",
  "\u201cAnd I did not create the jinn and mankind except to worship Me.\u201d \u2014 Qur'an 51:56",
  "\u201cAnd establish prayer and give zakah, and whatever good you put forward for yourselves - you will find it with Allah.\u201d \u2014 Qur'an 2:110",
  "\u201cWhat put you into Saqar? ... We were not of those who prayed...\u201d \u2014 Qur'an 74:42\u201343",
  "\u201cHe has certainly succeeded who purifies himself ... And mentions the name of his Lord and prays.\u201d \u2014 Qur'an 87:14\u201315",
  "Your work can wait. Your Salah comes first.",
  "Pause what you are doing. It is time to stand before your Lord.",
  "Allah gave you this time. Do not forget His right over you.",
  "What are you doing that is more important than your obligation to Allah?",
  "Do not let the dunya distract you from the One who created you.",
  "You can return to your work. First, answer the call to prayer.",
  "Do not make finishing this task an excuse to keep delaying Salah.",
  "The One who gave you your time deserves to be worshipped within it.",
  "Your timer can pause. Do not neglect your Salah.",
  "Are you guarding your tasks more carefully than you guard your prayers?",
  "No productivity streak is worth missing an obligatory prayer.",
  "Do not let 'just five more minutes' become the reason you miss Salah.",
  "Allah sees what you choose to prioritize when prayer time arrives.",
  "You do not know how many more prayers you will live to perform.",
  "Your Salah is not an interruption to your day. It is one of its greatest priorities.",
  "\u201cHas the time not come for those who have believed that their hearts should become humbly submissive at the remembrance of Allah...\u201d \u2014 Qur'an 57:16",
  "\u201c[The time of] their account has approached for the people, while they are in heedlessness turning away.\u201d \u2014 Qur'an 21:1",
  "\u201cOh, I wish I had sent ahead [some good] for my life.\u201d \u2014 Qur'an 89:24",
  "\u201cBut never will Allah delay a soul when its time has come.\u201d \u2014 Qur'an 63:11",
  "\u201cEvery soul will taste death...\u201d \u2014 Qur'an 3:185",
  "\u201cAnd this worldly life is not but diversion and amusement.\u201d \u2014 Qur'an 29:64",
  "\u201cAnd let every soul look to what it has put forth for tomorrow...\u201d \u2014 Qur'an 59:18",
  "\u201cO mankind, indeed you are laboring toward your Lord with [great] exertion and will meet it.\u201d \u2014 Qur'an 84:6",
  "\u201cOne day, the adhan will be called, and you will no longer be alive to answer it.\u201d",
  "\u201cYour next breath is not guaranteed. Why are you acting as though your next prayer is?\u201d",
  "\u201cYour grave will not contain your unfinished assignments. It will contain you.\u201d",
  "\u201cYou are racing to meet a deadline while forgetting the appointed time Allah set for Salah.\u201d",
  "\u201cYou cannot ask death for five more minutes. Why keep gambling with the time you have?\u201d",
  "\u201cYou have answered countless notifications today. Have you answered the call to prayer?\u201d",
  "\u201cDo not become more obedient to your timer than you are to Allah.\u201d",
  "\u201cThe One whose mercy you beg for has commanded you to pray. What are you waiting for?\u201d",
  "\u201cAre you delaying your prayer to finish something you might not live to finish?\u201d",
  "\u201cYou would stop everything for an urgent message from someone important. What about your obligation to Allah?\u201d",
  "\u201cOne day your screen will go dark for the last time, but your deeds will remain.\u201d",
  "\u201cFinish your task after Salah. You might not get the chance to pray after your task.\u201d",
  "\u201cWhen the record of your deeds is laid before you, what will matter more: this task or your Salah?\u201d",
  "\u201cWhat worldly task would be worth neglecting your Salah for when you stand before Allah?\u201d",
  "\u201cYour work may earn you a grade. Your Salah is something you will answer for before Allah.\u201d",
  "\u201cDo not train your heart to hear the reminder of prayer and ignore it.\u201d",
  "\u201cPray before making excuses for delay becomes second nature.\u201d",
  "\u201cOne day, you will be unable to make another sujood. Make use of the opportunity Allah has given you now.\u201d",
  "\u201cThe minutes you waste were never yours to begin with. They were given to you by Allah.\u201d",
  "\u201cDo not exchange the time of prayer for another scroll, another game, or another line of code.\u201d",
  "\u201cEvery passing minute brings you closer to meeting Allah. What are you prioritizing?\u201d",
  "\u201cYour soul could be taken while your cursor is still blinking. Stand before Allah in prayer while you can.\u201d"
] as const;

export const SALAH_RECENT_LIMIT=8;
export const approvedSalahReminder=(value:unknown):value is string=>typeof value==="string"&&SALAH_REMINDERS.includes(value as typeof SALAH_REMINDERS[number]);
export const salahReminder=(reminder?:string):string=>reminder??SALAH_REMINDERS[0];
export function selectSalahReminder(random:()=>number=Math.random,recent:readonly string[]=[]):string {
  assertLocal(Array.isArray(recent)&&recent.every(approvedSalahReminder));
  const eligible=SALAH_REMINDERS.filter(reminder=>!recent.slice(0,SALAH_RECENT_LIMIT).includes(reminder));
  assertLocal(eligible.length>0);
  const value=random();
  assertLocal(Number.isFinite(value)&&value>=0&&value<1);
  return eligible[Math.floor(value*eligible.length)];
}
