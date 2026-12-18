import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rules = fs.readFileSync('firestore.rules', 'utf8');

test('firestore.rules enforces default deny catch-all', () => {
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('firestore.rules restricts access to exact 2-UID allowlist placeholders', () => {
  assert.ok(rules.includes("'SEU_UID_AQUI'"));
  assert.ok(rules.includes("'UID_DA_SUA_FILHA_AQUI'"));
  assert.match(rules, /request\.auth != null\s*&&\s*request\.auth\.uid in \[/);
});

test('firestore.rules blocks schedules list and enforces single main document', () => {
  assert.match(rules, /match \/schedules\/\{scheduleId\}[\s\S]*allow list: if false;/);
  assert.match(rules, /scheduleId == 'main'/);
});

test('firestore.rules enforces strict schema validation and server timestamps on writes', () => {
  assert.ok(rules.includes('isValidSchedule(incoming())'));
  assert.ok(rules.includes('isValidOverride(incoming(), dateKey)'));
  assert.ok(rules.includes('data.updatedBy == request.auth.uid'));
  assert.ok(rules.includes('data.updatedAt == request.time'));
  assert.ok(rules.includes('incoming().dateKey == existing().dateKey'));
});

test('firestore.rules enforces bounded list queries and array size caps', () => {
  assert.ok(rules.includes('request.query.limit != null'));
  assert.ok(rules.includes('request.query.limit <= 400'));
  assert.ok(rules.includes('data.segments.size() <= 6'));
  assert.ok(rules.includes('data.handovers.size() <= 4'));
  assert.ok(rules.includes('data.note.size() <= 240'));
});
