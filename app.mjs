import { SLOTS, MAX_DELAY, allDays, defaults, normalize, formatTime, nextReminder, nextForSlot, dueReminders, calendarFile, validDate, hasDateRange } from './model.mjs';
const $ = id => document.getElementById(id);
const KEY = 'daymark.settings.v1';
let settings=defaults();
try { settings=normalize(JSON.parse(localStorage.getItem(KEY))); } catch {}
let lastCheck=new Date(), registration=null, toastTimer, audioContext=null;
const dayNames=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
function toast(message) {
  $('toast').textContent=message; $('toast').hidden=false;
  clearTimeout(toastTimer); toastTimer=setTimeout(() => {$('toast').hidden=true;},6500);
}
function save() {
  try { localStorage.setItem(KEY,JSON.stringify(settings)); $('save-note').textContent='Settings saved on this device.'; }
  catch { $('save-note').textContent='Could not save settings on this device.'; }
  lastCheck=new Date(); render();
}
const cards = new Map();
for (const slot of SLOTS) {
  const card=document.createElement('div'); card.className='slot-card';
  const label=document.createElement('label'); label.className='slot';
  const input=document.createElement('input'); input.type='checkbox';
  const text=document.createElement('span');
  const title=document.createElement('strong'); title.textContent=formatTime(slot)+' – '+formatTime(slot+90);
  const sub=document.createElement('small'); text.append(title,sub); label.append(input,text); card.append(label);
  const group=document.createElement('fieldset'); group.className='weekdays';
  const legend=document.createElement('legend'); legend.textContent='Repeat on'; group.append(legend);
  const repeatLabel=document.createElement('div'); repeatLabel.className='repeat-label';
  repeatLabel.textContent='Repeat on'; repeatLabel.setAttribute('aria-hidden','true'); group.append(repeatLabel);
  const options=document.createElement('div'); options.className='weekday-options'; group.append(options);
  const dayInputs=[];
  for (const day of [1,2,3,4,5,6,0]) {
    const lab=document.createElement('label'); const check=document.createElement('input');
    check.type='checkbox'; check.setAttribute('aria-label',formatTime(slot)+' '+dayNames[day]);
    const name=document.createElement('span'); name.textContent=dayNames[day];
    lab.append(check,name); options.append(lab); dayInputs.push({day,check});
    check.addEventListener('change',() => {
      settings.weekdays[slot]=dayInputs.filter(d=>d.check.checked).map(d=>d.day); save();
    });
  }
  card.append(group); $('slots').append(card); cards.set(slot,{input,sub,group,dayInputs});
  input.addEventListener('change',() => {
    if (input.checked) { settings.selected.push(slot); settings.selected.sort((a,b)=>a-b); settings.weekdays[slot] ??= allDays(); }
    else { delete settings.weekdays[slot]; settings.selected=settings.selected.filter(s=>s!==slot); }
    save();
  });
}
function render() {
  $('enabled').checked=settings.enabled;
  $('enabled').disabled=!hasDateRange(settings);
  $('sound').checked=settings.soundEnabled;
  $('status').textContent=settings.enabled?'Enabled':'Paused';
  $('status').classList.toggle('active',settings.enabled);
  $('count').textContent=settings.selected.length+' selected';
  for (const [slot,card] of cards) {
    const selected=settings.selected.includes(slot);
    card.input.checked=selected; card.group.hidden=!selected;
    const minutes=slot+settings.delay;
    card.sub.textContent='Remind at '+formatTime(minutes)+(minutes>=1440?' (+1 day)':'');
    for (const d of card.dayInputs) d.check.checked=(settings.weekdays[slot] ?? allDays()).includes(d.day);
  }
  const next=nextReminder(settings);
  $('next-time').textContent=next ? new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit'}).format(next.at) : '—';
  $('next-detail').textContent=next ? new Intl.DateTimeFormat(undefined,{weekday:'short',month:'short',day:'numeric'}).format(next.at)+' · '+formatTime(next.slot)+' block' :
    !hasDateRange(settings)?'Choose a start and end date.':settings.enabled?'No upcoming reminders in this schedule.':'Schedule paused.';
  const datesReady=hasDateRange(settings);
  const missing=[!settings.startDate?'start date':null,!settings.endDate?'end date':null].filter(Boolean);
  $('date-status').textContent=datesReady?'Date range set.':missing.length?'* Required: '+missing.join(' and ')+'.':'End date must be on or after the start date.';
  $('date-status').classList.toggle('needs-date',!datesReady);
  $('start-date').setAttribute('aria-invalid',String(!settings.startDate));
  $('end-date').setAttribute('aria-invalid',String(!settings.endDate || (datesReady===false && !!settings.startDate)));
  const canExport=datesReady && settings.selected.some(s=>nextForSlot(settings,s));
  $('export').disabled=!canExport;
  $('go-dates').hidden=datesReady;
  $('export-help').textContent=!datesReady?'To export, set '+(missing.length?'your '+missing.join(' and '):'a valid date range')+' first.':
    canExport?'':'Select a time block and at least one repeat day within the date range with an upcoming reminder.';
  $('export-help').hidden=canExport;
}
$('go-dates').addEventListener('click',()=>{
  $('date-range').scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
  (!settings.startDate?$('start-date'):$('end-date')).focus({preventScroll:true});
});
$('enabled').addEventListener('change',e=>{settings.enabled=e.target.checked;save();});
$('delay').value=settings.delay;
$('delay').addEventListener('input',e=>{
  const n=e.target.valueAsNumber;
  if (Number.isInteger(n) && n>=0 && n<=MAX_DELAY) {settings.delay=n;save();}
});
$('delay').addEventListener('blur',e=>{e.target.value=settings.delay;});
for (const id of ['start-date','end-date']) {
  const field=$(id); field.value=id==='start-date'?settings.startDate:settings.endDate;
  field.addEventListener('change',() => {
    if (field.value && !validDate(field.value)) return;
    const key=id==='start-date'?'startDate':'endDate';
    const other=key==='startDate'?settings.endDate:settings.startDate;
    if (field.value && other && (key==='startDate'?field.value>other:field.value<other)) {
      field.value=settings[key]; toast('The end date must be on or after the start date.'); return;
    }
    settings[key]=field.value;
    if (!hasDateRange(settings)) settings.enabled=false;
    save();
  });
}
$('all').addEventListener('click',()=>{settings.selected=[...SLOTS]; for(const s of SLOTS) settings.weekdays[s] ??= allDays();save();});
$('none').addEventListener('click',()=>{settings.selected=[];settings.weekdays={};save();});
function soundStatus() {
  $('sound-status').hidden=!settings.soundEnabled || audioContext?.state==='running';
  $('sound-status').textContent='Tap the page to activate sound on this visit.';
}
function activateSound() {
  if (!settings.soundEnabled) return;
  try {
    const Context=window.AudioContext || window.webkitAudioContext;
    if (!Context) { $('sound-status').hidden=false; $('sound-status').textContent='Sound is unavailable in this browser.'; return; }
    audioContext ??= new Context();
    if (audioContext.state!=='running') void audioContext.resume().then(soundStatus).catch(soundStatus);
    soundStatus();
  } catch { soundStatus(); }
}
function playBeep() {
  if (!settings.soundEnabled || audioContext?.state!=='running') return false;
  try {
    if ('audioSession' in navigator) { try { navigator.audioSession.type='playback'; } catch {} }
    const t=audioContext.currentTime, oscillator=audioContext.createOscillator(), gain=audioContext.createGain();
    oscillator.type='sine'; oscillator.frequency.value=740;
    gain.gain.setValueAtTime(0,t); gain.gain.linearRampToValueAtTime(0.85,t+0.04);
    gain.gain.setValueAtTime(0.85,t+1.94); gain.gain.linearRampToValueAtTime(0,t+2);
    oscillator.connect(gain); gain.connect(audioContext.destination);
    oscillator.onended=()=>{
      oscillator.disconnect();gain.disconnect();
      if ('audioSession' in navigator) { try { navigator.audioSession.type='auto'; } catch {} }
    };
    oscillator.start(t); oscillator.stop(t+2); return true;
  } catch {return false;}
}
$('sound').addEventListener('change',e=>{
  settings.soundEnabled=e.target.checked; save();
  if (settings.soundEnabled) activateSound(); else {
    if ('audioSession' in navigator) { try { navigator.audioSession.type='auto'; } catch {} }
    soundStatus();
  }
});
document.addEventListener('pointerdown',activateSound);
document.addEventListener('keydown',activateSound);
function updatePermission() {
  const supported='Notification' in window && window.isSecureContext;
  $('permission').disabled=!supported || Notification.permission==='denied' || Notification.permission==='granted';
  $('permission').textContent=supported && Notification.permission==='granted'?'Notifications enabled':'Enable notifications';
  $('delivery-status').textContent=!supported?'System notifications unavailable here.':Notification.permission==='granted'?
    'Permission granted. Background delivery still requires a push server.':Notification.permission==='denied'?
    'Notifications are blocked in device settings.':'On iPhone, open the installed Home Screen app first.';
}
$('permission').addEventListener('click',async()=>{try {await Notification.requestPermission();} catch {toast('Permission unavailable.');}updatePermission();});
async function alertUser(title,body,beeped=false) {
  toast(body);
  if ('Notification' in window && Notification.permission==='granted') {
    try {
      if (registration) await registration.showNotification(title,{body,icon:'./icons/icon-192.png',tag:'easy-check-reminder',silent:beeped});
      else new Notification(title,{body});
      return true;
    } catch {return false;}
  }
  return false;
}
function download(content,type,name) {
  const url=URL.createObjectURL(new Blob([content],{type}));
  const a=document.createElement('a');a.href=url;a.download=name;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
$('export').addEventListener('click',()=>{
  download(calendarFile(settings),'text/calendar;charset=utf-8','easy-check-reminders.ics');
  toast('Calendar file prepared. Open it to import your reminders.');
});
$('email-plan').addEventListener('submit',e=>{
  e.preventDefault();
  if (!settings.enabled || !settings.selected.some(s=>(settings.weekdays[s] ?? allDays()).length)) {
    $('email-status').textContent='Enable reminders and select blocks and repeat days first.';return;
  }
  download(JSON.stringify({...settings,email:$('email-address').value.trim(),timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone},null,2),
    'application/json','email-schedule.json');
  $('email-status').textContent='Schedule downloaded. Email starts only when the separate worker is configured and running.';
});
setInterval(()=>{
  const now=new Date();
  for (const item of dueReminders(settings,now,lastCheck)) {
    const beeped=playBeep();
    void alertUser('Easy Check reminder','Time for your '+formatTime(item.slot)+' block reminder.',beeped);
  }
  lastCheck=now;render();
},1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden) updatePermission();});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').then(r=>{registration=r;}).catch(()=>{});
render();updatePermission();soundStatus();

