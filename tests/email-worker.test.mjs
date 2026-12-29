import test from 'node:test';
import assert from 'node:assert/strict';
import { emailDue } from '../email-worker.mjs';
const plan = {enabled:true,selected:[540,630],delay:15,startDate:'2026-12-01',endDate:'2026-12-31',timeZone:'Asia/Seoul'};
test('matches the selected time in the plan timezone', () => {
  assert.equal(emailDue(plan,new Date('2026-12-29T00:15:00Z')).length,1);
  assert.equal(emailDue(plan,new Date('2026-12-29T00:16:00Z')).length,0);
});
test('paused plans do not send', () => {
  assert.equal(emailDue({...plan,enabled:false},new Date('2026-12-29T00:15:00Z')).length,0);
});
test('delays may cross midnight', () => {
  assert.equal(emailDue({...plan,selected:[1170],delay:360},new Date('2026-12-29T16:30:00Z')).length,1);
});
