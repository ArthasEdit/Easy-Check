import { SLOTS, MAX_DELAY, allDays, defaults, normalize, formatTime, nextReminder, nextForSlot, dueReminders, calendarFile, validDate } from './model.mjs';
const $ = id => document.getElementById(id);
const KEY = 'daymark.settings.v1';
let settings=defaults();
try { settings=normalize(JSON.parse(localStorage.getItem(KEY))); } catch {}
let lastCheck=new Date(), registration=null, toastTimer;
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
  const dayInputs=[];
  for (const day of [1,2,3,4,5,6,0]) {
    const lab=document.createElement('label'); const check=document.createElement('input');
    check.type='checkbox'; check.setAttribute('aria-label',formatTime(slot)+' '+dayNames[day]);
    const name=document.createElement('span'); name.textContent=dayNames[day];
    lab.append(check,name); group.append(lab); dayInputs.push({day,check});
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
    settings.enabled?'No upcoming reminders in this schedule.':'Schedule paused.';
  $('export').disabled=!settings.selected.some(s=>nextForSlot(settings,s));
}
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
    settings[key]=field.value; save();
  });
}
$('all').addEventListener('click',()=>{settings.selected=[...SLOTS]; for(const s of SLOTS) settings.weekdays[s] ??= allDays();save();});
$('none').addEventListener('click',()=>{settings.selected=[];settings.weekdays={};save();});
function updatePermission() {
  const supported='Notification' in window && window.isSecureContext;
  $('permission').disabled=!supported || Notification.permission==='denied' || Notification.permission==='granted';
  $('permission').textContent=supported && Notification.permission==='granted'?'Notifications enabled':'Enable notifications';
  $('delivery-status').textContent=!supported?'System notifications unavailable here.':Notification.permission==='granted'?
    'Permission granted. Background delivery still requires a push server.':Notification.permission==='denied'?
    'Notifications are blocked in device settings.':'On iPhone, open the installed Home Screen app first.';
}
$('permission').addEventListener('click',async()=>{try {await Notification.requestPermission();} catch {toast('Permission unavailable.');}updatePermission();});
async function alertUser(title,body) {
  toast(body);
  if ('Notification' in window && Notification.permission==='granted') {
    try {
      if (registration) await registration.showNotification(title,{body,icon:'./icons/icon-192.png',tag:'easy-check-reminder'});
      else new Notification(title,{body});
      return true;
    } catch {return false;}
  }
  return false;
}
$('test').addEventListener('click',async()=>{
  if (!await alertUser('Easy Check test','Your test reminder is here.')) $('delivery-status').textContent='In-app test shown. System alerts require permission and device support.';
});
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
  for (const item of dueReminders(settings,now,lastCheck)) void alertUser('Easy Check reminder','Time for your '+formatTime(item.slot)+' block reminder.');
  lastCheck=now;render();
},1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden) updatePermission();});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').then(r=>{registration=r;}).catch(()=>{});
render();updatePermission();
