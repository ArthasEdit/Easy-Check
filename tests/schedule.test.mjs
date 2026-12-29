import test from 'node:test';
import assert from 'node:assert/strict';
import { normalize, nextReminder, dueReminders, calendarFile, validDate } from '../model.mjs';
import { duePushes, validPlan } from '../push-model.mjs';
const plan=normalize({selected:[540,630],delay:15,enabled:true,startDate:'2027-03-01',endDate:'2027-07-31',
  weekdays:{540:[1,3],630:[2,4]}});
const local=(month,day,h=0,m=0,s=0)=>new Date(2027,month-1,day,h,m,s);
test('per-block weekdays and inclusive date range',()=>{
  assert.equal(+nextReminder(plan,local(2,20)).at,+local(3,1,9,15));
  assert.equal(+nextReminder(plan,local(3,1,10)).at,+local(3,2,10,45));
  assert.equal(+nextReminder(plan,local(3,2,11)).at,+local(3,3,9,15));
  assert.equal(nextReminder(plan,local(8,1)),null);
  assert.equal(dueReminders(plan,local(3,2,9,15,1),local(3,2,9,14,59)).length,0);
  assert.equal(dueReminders(plan,local(3,2,10,45,1),local(3,2,10,44,59)).length,1);
});
test('weekly calendar rules respect range',()=>{
  const ics=calendarFile(plan,local(2,20));
  assert.match(ics,/DTSTART:20270301T091500/);
  assert.match(ics,/BYDAY=MO,WE;UNTIL=20270731T235959/);
  assert.match(ics,/BYDAY=TU,TH;UNTIL=20270731T235959/);
});
test('overnight delay uses source weekday and shifts calendar rule',()=>{
  const p=normalize({selected:[1170],delay:360,enabled:true,startDate:'2027-03-01',endDate:'2027-03-01',weekdays:{1170:[1]}});
  assert.equal(+nextReminder(p,local(3,1,12)).at,+local(3,2,1,30));
  assert.match(calendarFile(p,local(3,1,12)),/BYDAY=TU;UNTIL=20270302T235959/);
  assert.equal(dueReminders(p,local(3,2,1,30,1),local(3,2,1,29,59)).length,1);
});
test('push follows weekday, range and timezone',()=>{
  const p=validPlan(plan,'Asia/Seoul');
  assert.equal(duePushes(p,new Date('2027-03-01T00:15:00Z'),0).length,1);
  assert.equal(duePushes(p,new Date('2027-03-02T00:15:00Z'),0).length,0);
  assert.equal(duePushes(p,new Date('2027-08-02T00:15:00Z'),0).length,0);
});
test('legacy settings and invalid dates',()=>{
  assert.equal(normalize({selected:[540],delay:15,enabled:true}).weekdays[540].length,7);
  assert.equal(validDate('2027-02-30'),false);
  assert.equal(normalize({startDate:'2027-03-10',endDate:'2027-03-01'}).endDate,'');
});

test('both dates are required for any reminder',()=>{
  const missing=normalize({...plan,startDate:'',endDate:''});
  assert.equal(missing.enabled,false);
  assert.equal(nextReminder(missing,local(3,1)),null);
  assert.equal(dueReminders(missing,local(3,1,9,15,1),local(3,1,9,14,59)).length,0);
});
test('calendar alert is at the delayed event start',()=>{
  const ics=calendarFile(plan,local(2,20));
  assert.match(ics,/DTSTART:20270301T091500/);
  assert.match(ics,/TRIGGER;RELATED=START:PT0S/);
  assert.doesNotMatch(ics,/TRIGGER:-/);
});

