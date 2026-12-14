import assert from 'node:assert/strict';
import { it } from 'node:test';
import { matchesAcademicScope } from '../../src/utils/academicScope';

it('U59 separates malformed, unverified and foreign bundles from valid empty or matching data', () => {
  const key = 'lnu|1007|ІНА-35с';
  const event = { universityId:'lnu', groupId:'lnu:ІНА-35с', facultyId:'1007',
    scopeType:'group', id:'test', subject:'A', eventType:'credit', date:'2026-12-15', confirmationStatus:'confirmed' };
  const data = { ...event, scopeStatus:'ok', facultySource:null, events:[event] };
  assert.ok(matchesAcademicScope(data,key));
  assert.ok(matchesAcademicScope(data,'lnu|1007|IHA-35c'));
  assert.ok(matchesAcademicScope({...data,events:[]},key));
  assert.equal(Boolean(matchesAcademicScope(data,'lnu|1005|ІНА-35с')),false);
  assert.equal(Boolean(matchesAcademicScope(data,'lnu|1007|ІНА-31с')),false);
  for (const patch of [{scopeStatus:undefined},{scopeStatus:'unavailable'},{scopeStatus:'invalid_scope'},
    {events:null},{events:[null]},{events:[{...event,facultyId:'1010'}]},
    {events:[{...event,groupId:'lnu:МВП-33с'}]},{facultySource:{facultyId:'1005'}}]) {
    assert.equal(matchesAcademicScope({...data,...patch},key),false);
  }
});
