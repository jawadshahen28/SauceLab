import { test } from 'node:test';
import assert from 'node:assert/strict';
import { consentDisclosureVersion, consentRecordMatches } from '../../client/src/features/assistant/useAssistantConsent.js';
test('only affirmative approval of the current provider disclosure is remembered', () => {
  const version=consentDisclosureVersion(['English disclosure','Arabic disclosure','Turkish disclosure']);
  for(const record of [null,'broken','{}',JSON.stringify({version,accepted:false}),JSON.stringify({version:'old',accepted:true})])assert.equal(consentRecordMatches(record,version),false);
  const record=JSON.stringify({version,accepted:true});assert.equal(consentRecordMatches(record,version),true);
  assert.equal(consentRecordMatches(record,consentDisclosureVersion(['Changed disclosure','Arabic disclosure','Turkish disclosure'])),false);
});
