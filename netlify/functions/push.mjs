import { getStore } from '@netlify/blobs';
import { createHash } from 'node:crypto';
import webpush from 'web-push';
import { validPlan } from '../../push-model.mjs';

const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const plans=()=>getStore({name:'easy-check-plans',consistency:'strong'});
function planKey(token) {
  return 'plans/'+createHash('sha256').update(token).digest('hex');
}
function validSubscription(s) {
  try {
    const u=new URL(s.endpoint);
    const host=u.hostname;
    const provider=host==='fcm.googleapis.com' || host==='updates.push.services.mozilla.com' ||
      host.endsWith('.push.apple.com') || host.endsWith('.notify.windows.com');
    return u.protocol==='https:' && !u.port && !u.username && !u.password && provider &&
      typeof s.keys?.p256dh==='string' && /^[A-Za-z0-9_-]{80,100}$/.test(s.keys.p256dh) &&
      typeof s.keys?.auth==='string' && /^[A-Za-z0-9_-]{20,32}$/.test(s.keys.auth);
  } catch { return false; }
}
export default async function handler(req) {
  if (req.method==='GET') {
    if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY || !process.env.VAPID_SUBJECT)
      return reply({error:'Push is not configured on the server yet.'},503);
    return reply({publicKey:process.env.VAPID_PUBLIC_KEY});
  }
  if (!['POST','DELETE'].includes(req.method)) return reply({error:'Method not allowed.'},405);
  try {
    const bodyText=await req.text();
    if (bodyText.length>16000) return reply({error:'Request too large.'},413);
    const body=JSON.parse(bodyText);
    if (typeof body.token!=='string' || !/^[a-f0-9]{64}$/.test(body.token))
      return reply({error:'Invalid device identifier.'},400);
    const key=planKey(body.token);
    if (req.method==='DELETE') { await plans().delete(key); return reply({ok:true}); }
    const plan=validPlan(body.settings,body.timeZone);
    if (!plan || !validSubscription(body.subscription)) return reply({error:'Invalid schedule or subscription.'},400);
    await plans().setJSON(key,{plan,subscription:body.subscription,updatedAt:Date.now()});
    return reply({ok:true});
  } catch { return reply({error:'Could not save the push schedule.'},500); }
}
