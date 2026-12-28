import { test } from 'node:test';
import assert from 'node:assert/strict';
import { learnLine } from '../src/lib/learn-line.ts';

test('the opener goes, and the sentence still starts properly', () => {
    assert.equal(learnLine("You'll learn that logs carry context."), 'Logs carry context.');
    assert.equal(learnLine('You’ll learn how attackers hide.'), 'How attackers hide.');
    assert.equal(learnLine("You'll learn that vLLM uses plugins."), 'vLLM uses plugins.');
    assert.equal(learnLine("You'll learn that pg_cancel_backend fails."), 'pg_cancel_backend fails.');
    assert.equal(learnLine('A plain description.'), 'A plain description.');
    assert.equal(learnLine(undefined), '');
});
