import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { normalize, sourceAllowed, shiftDate } from './model.mjs';
export function emailDue(input, now = new Date()) {
  const plan=normalize(input);
  if (!plan.enabled || !plan.selected.length || typeof input.timeZone !== 'string') return [];
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{
    timeZone:input.timeZone,year:'numeric',month:'2-digit',day:'2-digit',
    hour:'2-digit',minute:'2-digit',hourCycle:'h23'
  }).formatToParts(now).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));
  const minute=Number(parts.hour)*60+Number(parts.minute);
  const date=parts.year+'-'+parts.month+'-'+parts.day;
  return plan.selected.filter(slot => {
    const total=slot+plan.delay;
    const source=shiftDate(date,-Math.floor(total/1440));
    return total%1440===minute && sourceAllowed(plan,slot,source);
  }).map(slot=>({slot,date,key:date+'-'+slot+'-'+plan.delay}));
}
async function run() {
  const file=process.env.EASY_CHECK_PLAN || 'email-schedule.json';
  const preview=process.argv.includes('--preview');
  async function check() {
    try {
      const plan=JSON.parse(await readFile(file,'utf8'));
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(plan.email || '')) throw new Error('Invalid recipient in schedule');
      for (const item of emailDue(plan)) {
        if (preview) {console.log('Would send:',item.key);continue;}
        if (!process.env.RESEND_API_KEY || !process.env.FROM_EMAIL) throw new Error('Set RESEND_API_KEY and FROM_EMAIL');
        const response=await fetch('https://api.resend.com/emails',{
          method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json',
            'Idempotency-Key':'easy-check-'+item.key},
          body:JSON.stringify({from:process.env.FROM_EMAIL,to:[plan.email],subject:'Easy Check reminder',
            text:'It is time for your scheduled Easy Check reminder.'})
        });
        if (!response.ok) throw new Error('Email provider returned '+response.status);
        console.log('Email accepted:',item.key);
      }
    } catch(error) {console.error('Email worker:',error.message);}
  }
  await check();
  if (!preview) {
    const schedule=()=>setTimeout(async()=>{await check();schedule();},60000-Date.now()%60000);
    schedule();
  }
}
if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) await run();
