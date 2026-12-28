import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { GOALS } from '../src/components/goals.ts';

const areas: { id: string; topics: { id: string }[] }[] = parse(readFileSync(new URL('../src/content/roadmap.yaml', import.meta.url), 'utf8'));

test('every Roadmap area is in exactly one goal', () => {
    assert.deepEqual(GOALS.flatMap(g => g.areas).sort(), areas.map(a => a.id).sort());
});

test('goal links are unique and never hide an area or topic link', () => {
    const taken = new Set(areas.flatMap(a => [a.id, ...a.topics.map(t => t.id)]));
    assert.equal(new Set(GOALS.map(g => g.id)).size, GOALS.length);
    assert.deepEqual(GOALS.filter(g => taken.has(g.id)).map(g => g.id), []);
});
