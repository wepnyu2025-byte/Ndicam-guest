import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');
const BLUEPRINT_PATH = path.resolve(process.cwd(), 'firebase-blueprint.json');

const rules = fs.readFileSync(RULES_PATH, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(BLUEPRINT_PATH, 'utf8')) as {
  entities: Record<string, {properties: Record<string, unknown>; required?: string[]}>;
  firestore: Record<string, unknown>;
};

test('Blueprint covers guests and phoneIndex collections', () => {
  assert.ok(blueprint.firestore['/guests/{code}']);
  assert.ok(blueprint.firestore['/phoneIndex/{phoneKey}']);
  assert.ok(blueprint.entities.Guest);
  assert.ok(blueprint.entities.PhoneIndex);
});

test('Rules enforce default-deny catch-all and rules_version 2', () => {
  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('Rules restrict reads, lists, updates, and deletes strictly to verified owner email', () => {
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /request\.auth\.token\.email == 'wepnyu2025@gmail\.com'/);
  assert.match(rules, /allow get: if isAdmin\(\)/);
  assert.match(rules, /allow list: if isAdmin\(\)/);
  assert.match(rules, /allow update: if isAdmin\(\)/);
  assert.match(rules, /allow delete: if isAdmin\(\)/);
});

test('Rules enforce atomic phone uniqueness lock and strict create/update validation', () => {
  assert.match(rules, /!exists\(\/databases\/\$\(database\)\/documents\/phoneIndex\/\$\(incoming\(\)\.phoneKey\)\)/);
  assert.match(rules, /existsAfter\(\/databases\/\$\(database\)\/documents\/phoneIndex\/\$\(incoming\(\)\.phoneKey\)\)/);
  assert.match(rules, /getAfter\(\/databases\/\$\(database\)\/documents\/phoneIndex\/\$\(incoming\(\)\.phoneKey\)\)\.data\.code == code/);
  assert.match(rules, /hasAll\(/);
  assert.match(rules, /hasOnly\(/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(\['status', 'enteredAt'\]\)/);
  assert.match(rules, /data\.createdAt == request\.time/);
  assert.match(rules, /data\.enteredAt == request\.time/);
  assert.match(rules, /existing\(\)\.status == 'registered'/);
});
