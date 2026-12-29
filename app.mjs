import { SLOTS, MAX_DELAY, defaults, normalize, formatTime, nextReminder, dueReminders, calendarFile } from './model.mjs';
const $ = id => document.getElementById(id);
const KEY = 'daymark.settings.v1';
let settings = defaults();
try { settings = normalize(JSON.parse(localStorage.getItem(KEY))); } catch {}
let lastCheck = new Date(), registration = null, toastTimer;
const timeLabel = d => new Intl.DateTimeFormat(undefined, {hour:'numeric', minute:'2-digit'}).format(d);
const dayLabel = d => d.toDateString() === new Date().toDateString() ? 'Today' : 'Tomorrow';
function toast(message) {
  $('toast').textContent = message;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 6500);
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
    $('save-note').textContent = 'Settings saved on this device.';
  } catch {
    $('save-note').textContent = 'Could not save settings. Check your browser storage settings.';
  }
  lastCheck = new Date();
  render();
}
function render() {
  $('enabled').checked = settings.enabled;
  $('status').textContent = settings.enabled ? 'Enabled' : 'Paused';
  $('status').classList.toggle('active', settings.enabled);
  $('count').textContent = settings.selected.length + ' selected';
  document.querySelectorAll('[data-slot]').forEach(input => {
    input.checked = settings.selected.includes(Number(input.dataset.slot));
    const minutes = Number(input.dataset.slot) + settings.delay;
    input.closest('label').querySelector('small').textContent = 'Remind at ' + formatTime(minutes) + (minutes >= 1440 ? ' (+1 day)' : '');
  });
  $('export').disabled = !settings.selected.length;
  const next = nextReminder(settings);
  $('next-time').textContent = next ? timeLabel(next.at) : '—';
  $('next-detail').textContent = next
    ? dayLabel(next.at) + ' · ' + formatTime(next.slot) + ' block'
    : !settings.enabled ? 'Schedule paused.' : 'Select a time block to begin.';
}
for (const slot of SLOTS) {
  const label = document.createElement('label');
  label.className = 'slot';
  label.innerHTML = '<input type="checkbox" data-slot="' + slot + '"><span><strong>' +
    formatTime(slot) + ' – ' + formatTime(slot + 90) + '</strong><small></small></span>';
  label.querySelector('input').addEventListener('change', e => {
    settings.selected = SLOTS.filter(s => s === slot ? e.target.checked : settings.selected.includes(s));
    save();
  });
  $('slots').append(label);
}
$('enabled').addEventListener('change', e => { settings.enabled = e.target.checked; save(); });
$('delay').value = settings.delay;
$('delay').addEventListener('input', e => {
  const n = e.target.valueAsNumber;
  if (Number.isInteger(n) && n >= 0 && n <= MAX_DELAY) {
    if (n !== settings.delay) { settings.delay = n; save(); }
    e.target.setCustomValidity('');
  } else e.target.setCustomValidity('Enter a whole number from 0 to 1440.');
});
$('delay').addEventListener('blur', e => { e.target.value = settings.delay; e.target.setCustomValidity(''); });
$('all').addEventListener('click', () => { settings.selected = [...SLOTS]; save(); });
$('none').addEventListener('click', () => { settings.selected = []; save(); });
function updatePermission() {
  const supported = 'Notification' in window && window.isSecureContext;
  $('permission').disabled = !supported || Notification.permission === 'denied' || Notification.permission === 'granted';
  $('permission').textContent = supported && Notification.permission === 'granted' ? 'Notifications enabled' : 'Enable notifications';
  $('delivery-status').textContent = !supported ? 'System notifications are unavailable here. In-app alerts still work while open.' :
    Notification.permission === 'denied' ? 'Notifications are blocked. You can change permission in device or browser settings.' :
    Notification.permission === 'granted' ? 'Permission granted. Background delivery is still unavailable without a push server.' :
    'Notification permission is optional. On iPhone, open the installed Home Screen app first.';
}
$('permission').addEventListener('click', async () => {
  try { await Notification.requestPermission(); } catch { toast('Notification permission is unavailable on this device.'); }
  updatePermission();
});
async function alertUser(title, body) {
  toast(body);
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      if (registration) await registration.showNotification(title, {body, icon:'./icons/icon-192.png', tag:'easy-check-reminder'});
      else new Notification(title, {body});
      return true;
    } catch { return false; }
  }
  return false;
}
$('test').addEventListener('click', async () => {
  const sent = await alertUser('Easy Check test', 'Your test reminder is here.');
  if (!sent) $('delivery-status').textContent = 'In-app test shown. A system notification needs permission and device support.';
});
$('export').addEventListener('click', () => {
  if (!settings.selected.length) return;
  const blob = new Blob([calendarFile(settings)], {type:'text/calendar;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'easy-check-daily-reminders.ics';
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  toast('Calendar file prepared. Open it to import your reminders.');
});
function tick() {
  const now = new Date();
  for (const item of dueReminders(settings, now, lastCheck)) {
    void alertUser('Easy Check reminder', 'Time for your ' + formatTime(item.slot) + ' block reminder.');
  }
  lastCheck = now;
  render();
}
// A page timer is best effort. Mobile browsers may suspend or stop it.
setInterval(tick, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); updatePermission(); } });
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').then(r => { registration = r; }).catch(() => {
    $('delivery-status').textContent = 'Offline installation support could not be started.';
  });
}
render(); updatePermission();

$('email-plan').addEventListener('submit', e => {
  e.preventDefault();
  if (!settings.enabled || !settings.selected.length) {
    $('email-status').textContent = 'Enable Daily reminders and select at least one block first.';
    return;
  }
  const email = $('email-address').value.trim();
  const plan = {...settings, email, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone};
  const url = URL.createObjectURL(new Blob([JSON.stringify(plan,null,2)], {type:'application/json'}));
  const a = document.createElement('a');
  a.href = url; a.download = 'email-schedule.json';
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url),30000);
  $('email-status').textContent = 'Schedule downloaded. Email starts only after the worker is configured and running.';
});
