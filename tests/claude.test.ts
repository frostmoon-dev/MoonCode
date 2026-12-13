import test from 'node:test';
import assert from 'node:assert/strict';
import { applySearchReplace, countLineDiff } from '../src/ai/claude.ts';

test('applySearchReplace applies unique exact replacement cleanly', () => {
  const src = 'const a = 1;\nconst b = 2;\nexport { a, b };\n';
  const res = applySearchReplace(src, 'const b = 2;', 'const b = 42;');
  assert.equal(res.ok, true);
  if (res.ok) assert.equal(res.next, 'const a = 1;\nconst b = 42;\nexport { a, b };\n');
});

test('applySearchReplace rejects missing or ambiguous search blocks', () => {
  const src = 'foo();\nbar();\nfoo();\n';
  const missing = applySearchReplace(src, 'baz();', 'qux();');
  assert.equal(missing.ok, false);
  const ambiguous = applySearchReplace(src, 'foo();', 'baz();');
  assert.equal(ambiguous.ok, false);
});

test('countLineDiff accurately counts changed lines', () => {
  assert.deepEqual(countLineDiff('a\nb\nc', 'a\nx\ny\nc'), { added: 2, removed: 1 });
  assert.deepEqual(countLineDiff('', 'line1\nline2'), { added: 2, removed: 0 });
  assert.deepEqual(countLineDiff('same\nfile', 'same\nfile'), { added: 0, removed: 0 });
});
