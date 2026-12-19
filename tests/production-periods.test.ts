import test from 'node:test';
import assert from 'node:assert/strict';
import { periodQuery, reportingReference } from '../lib/periods';
test('Production periods have exact calendar-day lengths and use a closed UTC day', () => {
  for (const [period, days] of [['last_30_days',30],['last_90_days',90]] as const) {
    const query=periodQuery(period,{start:'',end:''});
    assert.equal((Date.parse(query.p_end!)-Date.parse(query.p_start!))/86400000+1,days);
    assert.equal(query.p_end,reportingReference());
  }
});
