import test from 'node:test';
import assert from 'node:assert/strict';
import { duePushes, validPlan } from '../push-model.mjs';
const base={selected:[540],delay:15,enabled:true,startDate:'2027-03-01',endDate:'2027-07-31',weekdays:{540:[1,3]}};
test('reject invalid zones and missing dates',()=>{
  assert.equal(validPlan(base,'Not/AZone'),null);
  assert.equal(validPlan({...base,endDate:''},'Asia/Seoul'),null);
});
test('catch up once within the delivery window, respecting updates and pause',()=>{
  const plan=validPlan(base,'Asia/Seoul'), now=new Date('2027-03-01T00:17:00Z');
  assert.equal(duePushes(plan,now,0).length,1);
  assert.equal(duePushes(plan,now,+new Date('2027-03-01T00:16:00Z')).length,0);
  assert.equal(duePushes({...plan,enabled:false},now,0).length,0);
  assert.equal(duePushes(plan,new Date('2027-03-01T00:18:00Z'),0).length,0);
});
test('overnight push uses the block start weekday and date',()=>{
  const plan=validPlan({...base,selected:[1170],delay:360,weekdays:{1170:[1]}},'Asia/Seoul');
  const due=duePushes(plan,new Date('2027-03-01T16:30:00Z'),0);
  assert.equal(due.length,1);
  assert.equal(due[0].sourceDate,'2027-03-01');
});
