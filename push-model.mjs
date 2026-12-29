import { normalize, hasDateRange, shiftDate, sourceAllowed } from './model.mjs';

export function validPlan(raw, timeZone) {
  try {
    if (typeof timeZone!=='string' || timeZone.length>100) return null;
    new Intl.DateTimeFormat('en',{timeZone}).format();
    const plan=normalize(raw);
    if (!hasDateRange(plan)) return null;
    return {...plan,timeZone};
  } catch { return null; }
}

export function duePushes(plan, now, updatedAt, graceMinutes=3) {
  if (!plan?.enabled || !hasDateRange(plan)) return [];
  const formatter=new Intl.DateTimeFormat('en-CA',{timeZone:plan.timeZone,
    year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const results=[];
  const minute=Math.floor(+now/60000);
  for (let ago=graceMinutes-1;ago>=0;ago--) {
    const tick=minute-ago;
    if (tick<Math.floor(updatedAt/60000)) continue;
    const parts=Object.fromEntries(formatter.formatToParts(new Date(tick*60000)).map(p=>[p.type,p.value]));
    const date=parts.year+'-'+parts.month+'-'+parts.day;
    const clock=Number(parts.hour)*60+Number(parts.minute);
    for (const slot of plan.selected) {
      const total=slot+plan.delay;
      if (total%1440!==clock) continue;
      const sourceDate=shiftDate(date,-Math.floor(total/1440));
      if (sourceAllowed(plan,slot,sourceDate)) results.push({slot,sourceDate,at:tick*60000});
    }
  }
  return results;
}
