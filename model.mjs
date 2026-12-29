export const SLOTS = Array.from({length:8}, (_,i) => 540 + i*90);
export const MAX_DELAY = 1440;
export const DAYS = ['SU','MO','TU','WE','TH','FR','SA'];
export const allDays = () => [0,1,2,3,4,5,6];
export const defaults = () => ({selected:[], delay:15, enabled:false, soundEnabled:false, startDate:'', endDate:'', weekdays:{}});
export function validDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s+'T12:00:00Z');
  return !Number.isNaN(+d) && d.toISOString().slice(0,10) === s;
}
export function shiftDate(s, n) {
  const d = new Date(s+'T12:00:00Z');
  d.setUTCDate(d.getUTCDate()+n);
  return d.toISOString().slice(0,10);
}
export const weekday = s => new Date(s+'T12:00:00Z').getUTCDay();
export const localKey = d => d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
export function hasDateRange(v) {
  return validDate(v.startDate) && validDate(v.endDate) && v.endDate >= v.startDate;
}
export function normalize(v) {
  if (!v || typeof v !== 'object') return defaults();
  const selected = SLOTS.filter(s => Array.isArray(v.selected) && v.selected.includes(s));
  const startDate = validDate(v.startDate) ? v.startDate : '';
  const endDate = validDate(v.endDate) && (!startDate || v.endDate >= startDate) ? v.endDate : '';
  const weekdays = {};
  for (const s of selected) {
    const days = v.weekdays?.[s];
    weekdays[s] = Array.isArray(days) ? allDays().filter(d => days.includes(d)) : allDays();
  }
  return {selected, delay:Number.isInteger(v.delay) && v.delay >= 0 && v.delay <= MAX_DELAY ? v.delay : 15,
    enabled:v.enabled === true && hasDateRange({startDate,endDate}), soundEnabled:v.soundEnabled === true, startDate, endDate, weekdays};
}
export function formatTime(m) {
  return String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
}
export function sourceAllowed(settings, slot, date) {
  return hasDateRange(settings) && date >= settings.startDate &&
    date <= settings.endDate &&
    (settings.weekdays?.[slot] ?? allDays()).includes(weekday(date));
}
export function dateAtKey(key, minutes) {
  const [y,m,d] = key.split('-').map(Number);
  return new Date(y,m-1,d,Math.floor(minutes/60),minutes%60,0,0);
}
export function nextForSlot(settings, slot, now = new Date()) {
  if (!hasDateRange(settings)) return null;
  let key = shiftDate(localKey(now),-1);
  if (settings.startDate && key < settings.startDate) key = settings.startDate;
  for (let i=0;i<10;i++, key=shiftDate(key,1)) {
    if (settings.endDate && key > settings.endDate) return null;
    if (!sourceAllowed(settings,slot,key)) continue;
    const at = dateAtKey(key,slot+settings.delay);
    if (at > now) return {at,slot,sourceDate:key};
  }
  return null;
}
export function nextReminder(settings, now = new Date()) {
  if (!settings.enabled) return null;
  return settings.selected.map(s => nextForSlot(settings,s,now)).filter(Boolean)
    .sort((a,b) => a.at-b.at)[0] ?? null;
}
export function dueReminders(settings, now, lastCheck) {
  if (!settings.enabled || now <= lastCheck) return [];
  const lower = Math.max(+lastCheck,+now-60000);
  const today = localKey(now);
  return [-1,0].flatMap(offset => {
    const sourceDate=shiftDate(today,offset);
    return settings.selected.filter(s => sourceAllowed(settings,s,sourceDate))
      .map(slot => ({slot,sourceDate,at:dateAtKey(sourceDate,slot+settings.delay)}));
  }).filter(item => +item.at > lower && +item.at <= +now);
}
export function calendarFile(settings, now = new Date()) {
  const stamp = d => localKey(d).replaceAll('-','')+'T'+
    String(d.getHours()).padStart(2,'0')+String(d.getMinutes()).padStart(2,'0')+'00';
  const utc=now.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Easy Check//Weekly reminders//EN','CALSCALE:GREGORIAN'];
  for (const slot of settings.selected) {
    const next=nextForSlot(settings,slot,now);
    if (!next) continue;
    const shift=Math.floor((slot+settings.delay)/1440);
    const byday=(settings.weekdays?.[slot] ?? allDays()).map(d => DAYS[(d+shift)%7]);
    let rule='RRULE:FREQ=WEEKLY;BYDAY='+byday.join(',');
    if (settings.endDate) rule+=';UNTIL='+shiftDate(settings.endDate,shift).replaceAll('-','')+'T235959';
    lines.push('BEGIN:VEVENT','UID:'+globalThis.crypto.randomUUID()+'@easy-check.local','DTSTAMP:'+utc,
      'DTSTART:'+stamp(next.at),'DTEND:'+stamp(new Date(+next.at+60000)),rule,
      'SUMMARY:Easy Check reminder ('+formatTime(slot)+' slot)','BEGIN:VALARM','TRIGGER;RELATED=START:PT0S',
      'ACTION:DISPLAY','DESCRIPTION:Easy Check reminder','END:VALARM','END:VEVENT');
  }
  return [...lines,'END:VCALENDAR',''].join('\r\n');
}
