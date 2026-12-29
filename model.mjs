export const SLOTS = Array.from({length: 8}, (_, i) => 540 + i * 90);
export const MAX_DELAY = 1440;
export const defaults = () => ({ selected: [], delay: 15, enabled: false });
export function normalize(value) {
  if (!value || typeof value !== 'object') return defaults();
  return {
    selected: SLOTS.filter(s => Array.isArray(value.selected) && value.selected.includes(s)),
    delay: Number.isInteger(value.delay) && value.delay >= 0 && value.delay <= MAX_DELAY ? value.delay : 15,
    enabled: value.enabled === true
  };
}
export function formatTime(minutes) {
  return `${String(Math.floor(minutes / 60) % 24).padStart(2,'0')}:${String(minutes % 60).padStart(2,'0')}`;
}
export function dateAt(day, minutes) {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(minutes / 60), minutes % 60, 0, 0);
}
export function nextReminder(settings, now = new Date()) {
  if (!settings.enabled || !settings.selected.length) return null;
  const candidates = [];
  for (let offset = -1; offset <= 1; offset++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    for (const slot of settings.selected) {
      const at = dateAt(day, slot + settings.delay);
      if (at > now) candidates.push({at, slot});
    }
  }
  return candidates.sort((a,b) => a.at - b.at)[0] ?? null;
}
export function dueReminders(settings, now, lastCheck) {
  if (!settings.enabled || !settings.selected.length || now <= lastCheck) return [];
  // Never replay a long backlog after a suspended app resumes.
  const lower = Math.max(+lastCheck, +now - 60000);
  const days = [-1,0].map(offset => new Date(now.getFullYear(),now.getMonth(),now.getDate()+offset));
  return days.flatMap(day => settings.selected.map(slot => ({slot, at: dateAt(day, slot + settings.delay)})))
    .filter(item => +item.at > lower && +item.at <= +now);
}
export function calendarFile(settings, now = new Date()) {
  const stamp = d => `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}T${String(d.getHours()).padStart(2,'0')}${String(d.getMinutes()).padStart(2,'0')}00`;
  const utc = now.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
  const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Easy Check//Daily reminders//EN','CALSCALE:GREGORIAN'];
  for (const slot of settings.selected) {
    const at = nextReminder({selected:[slot],delay:settings.delay,enabled:true},now).at;
    const end = new Date(+at + 60000);
    lines.push('BEGIN:VEVENT',`UID:${globalThis.crypto.randomUUID()}@daymark.local`,`DTSTAMP:${utc}`,`DTSTART:${stamp(at)}`,`DTEND:${stamp(end)}`,'RRULE:FREQ=DAILY',`SUMMARY:Easy Check reminder (${formatTime(slot)} slot)`,'BEGIN:VALARM','TRIGGER:PT0S','ACTION:DISPLAY','DESCRIPTION:Easy Check reminder','END:VALARM','END:VEVENT');
  }
  return [...lines,'END:VCALENDAR',''].join('\r\n');
}
