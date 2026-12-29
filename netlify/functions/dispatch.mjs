import { getStore } from '@netlify/blobs';
import webpush from 'web-push';
import { duePushes } from '../../push-model.mjs';
import { formatTime } from '../../model.mjs';

export const config={schedule:'* * * * *'};
export default async function dispatch() {
  if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY || !process.env.VAPID_SUBJECT)
    return new Response('Push not configured',{status:503});
  webpush.setVapidDetails(process.env.VAPID_SUBJECT,process.env.VAPID_PUBLIC_KEY,process.env.VAPID_PRIVATE_KEY);
  const plans=getStore({name:'easy-check-plans',consistency:'strong'});
  const claims=getStore({name:'easy-check-deliveries',consistency:'strong'});
  const now=new Date();
  for await (const page of plans.list({prefix:'plans/',paginate:true})) {
    for (const {key} of page.blobs) {
      const record=await plans.get(key,{type:'json'});
      if (!record) continue;
      for (const due of duePushes(record.plan,now,record.updatedAt)) {
        const claim=key+'/'+due.sourceDate+'/'+due.slot;
        const {modified}=await claims.set(claim,'claimed',{onlyIfNew:true});
        if (!modified) continue;
        const latest=await plans.get(key,{type:'json'});
        if (!latest?.plan.enabled || latest.updatedAt!==record.updatedAt) {
          await claims.delete(claim); continue;
        }
        try {
          await webpush.sendNotification(record.subscription,JSON.stringify({
            title:'Easy Check reminder',body:'Time for your '+formatTime(due.slot)+' block reminder.'
          }),{TTL:300,timeout:10000});
        } catch (error) {
          await claims.delete(claim);
          if (error.statusCode===404 || error.statusCode===410) {
            const current=await plans.get(key,{type:'json'});
            if (current?.updatedAt===record.updatedAt) await plans.delete(key);
          }
          console.error('Push delivery failed',error.statusCode || 'network error');
        }
      }
    }
  }
  return new Response('Done');
}
