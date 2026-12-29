import { hasDateRange } from './model.mjs';
const endpoint='/.netlify/functions/push';
const tokenKey='easy-check.push-device.v1';
const decodeKey=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));
function newToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
}
export function setupPush(getSettings) {
  const button=document.getElementById('permission'), stop=document.getElementById('stop-push'), test=document.getElementById('test-push');
  const status=document.getElementById('delivery-status');
  let registration=null, subscription=null, publicKey=null, token=null, queue=Promise.resolve(), busy=false;
  const message=s=>{status.textContent=s;};
  function controls() {
    button.disabled=busy || !publicKey || !!subscription;
    button.textContent=subscription?'Push connected':'Enable push notifications';
    stop.hidden=!subscription; stop.disabled=busy;
    test.hidden=false; test.disabled=busy || !subscription || !token;
  }
  async function request(method,body) {
    const r=await fetch(endpoint,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    if (!r.ok) throw new Error('Server could not save the schedule.');
  }
  function sync() {
    if (!subscription || !token) return queue;
    queue=queue.catch(()=>{}).then(async()=>{
      if (!subscription || !token) return;
      const settings=getSettings();
      try {
        if (!hasDateRange(settings)) {
          await request('DELETE',{token});
          message('Push connected. Set both dates to send reminders.');
        } else {
          await request('POST',{token,subscription:subscription.toJSON(),settings,
            timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone});
          message(settings.enabled?'Push schedule saved on the server.':'Push connected. Schedule is paused.');
        }
      } catch { message('Could not sync changes. The previous server schedule may still be active. Reopen online to retry.'); }
    });
    return queue;
  }
  button.addEventListener('click',async()=>{
    if (!registration || !publicKey) return;
    if (!hasDateRange(getSettings())) { message('Set both schedule dates before enabling push.'); return; }
    busy=true;controls();
    try {
      subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decodeKey(publicKey)});
      token=localStorage.getItem(tokenKey) || newToken();
      localStorage.setItem(tokenKey,token);
      await sync();
    } catch { message('Push could not be enabled. On iPhone, open the Home Screen app and allow notifications.'); }
    finally { busy=false;controls(); }
  });
  test.addEventListener('click',async()=>{
    if (!subscription || !token) return;
    busy=true;controls();message('Sending a test notification…');
    try {
      await queue;
      const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:'test',token})});
      const data=await r.json().catch(()=>({}));
      if (!r.ok) throw new Error(data.error || 'The test push could not be sent.');
      message('Test push sent. Check your notification bar. If Easy Check is open, close it completely and try again.');
    } catch (error) {
      message(error.message || 'Test push failed. Reconnect to the server and try again.');
    } finally { busy=false;controls(); }
  });
  stop.addEventListener('click',async()=>{
    busy=true;controls();
    try {
      await queue;
      if (token) await request('DELETE',{token});
      await subscription?.unsubscribe();
      subscription=null;token=null;localStorage.removeItem(tokenKey);
      message('Push disconnected from this device.');
    } catch { message('Could not disconnect. Check your connection and try again.'); }
    finally { busy=false;controls(); }
  });
  async function init() {
    controls();
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      message('Push is unavailable here. On iPhone, install Easy Check to the Home Screen first.');return;
    }
    try {
      await navigator.serviceWorker.register('./sw.js');
      registration=await navigator.serviceWorker.ready;
      const r=await fetch(endpoint,{cache:'no-store'});
      if (!r.ok) throw new Error('Not configured');
      publicKey=(await r.json()).publicKey;
      subscription=await registration.pushManager.getSubscription();
      token=localStorage.getItem(tokenKey);
      if (subscription && token) await sync();
      else if (subscription) {
        await subscription.unsubscribe();subscription=null;
        message('Reconnect push for this device.');
      } else message('Enable push to receive notifications when the app is closed.');
    } catch { message('Push server is unavailable or not configured yet.'); }
    controls();
  }
  void init();
  return {sync};
}
