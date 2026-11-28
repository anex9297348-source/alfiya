import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Static verification of the Dirty Dozen security invariants against firestore.rules.
 */
const rulesPath = path.resolve(process.cwd(), 'firestore.rules');

test('firestore.rules exists and enforces all Eight Pillars', () => {
  const rules = fs.readFileSync(rulesPath, 'utf8');
  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /isValidId\(studentId\)/);
  assert.match(rules, /isValidId\(recitationId\)/);
  assert.match(rules, /isValidId\(revisionId\)/);
  assert.match(rules, /isValidStudent\(incoming\(\)/);
  assert.match(rules, /isValidRecitation\(incoming\(\)/);
  assert.match(rules, /isValidRevision\(incoming\(\)/);
  assert.match(rules, /isValidSettings\(incoming\(\)/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly/);
  assert.match(rules, /data\.syncedAt == request\.time/);
  assert.match(rules, /existsAfter\(/);
  assert.match(rules, /existing\(\)\.ownerId == request\.auth\.uid/);
  assert.match(rules, /data\.mistakeVerses\.size\(\) <= 200/);
  assert.match(rules, /existing\(\)\.status == 'archived'/);
});
