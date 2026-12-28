import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { learnedWith } from '../src/lib/progress-client.ts';

type Topic = { id: string; name: string; start?: { title: string; source: string; url: string }; merged?: { id: string }[]; canon?: string[] };
const load = (f: string) => parse(readFileSync(new URL(`../src/content/${f}`, import.meta.url), 'utf8'));
const areas: { n: number; topics: Topic[] }[] = load('roadmap.yaml');
const all = areas.flatMap(a => a.topics);
const ids = new Set(all.map(t => t.id));
const CURATED = 10;   // areas 1..CURATED are done; raise it as more areas get their first reads

test('every topic in the curated areas has a first read', () => {
    const missing = areas.filter(a => a.n <= CURATED).flatMap(a => a.topics).filter(t => !/^https:/.test(t.start?.url ?? '')).map(t => t.id);
    assert.deepEqual(missing, []);
});

test('a folded topic belongs to one topic and is not listed itself', () => {
    const folded = all.flatMap(t => (t.merged ?? []).map(m => m.id));
    assert.equal(new Set(folded).size, folded.length);
    assert.deepEqual(folded.filter(id => ids.has(id)), []);
});

test('hand-picked Canon reads, questions and puzzles point at things that exist', () => {
    const canon = new Set(load('canon.yaml').map((c: { id: string }) => c.id));
    assert.deepEqual(all.flatMap(t => t.canon ?? []).filter(id => !canon.has(id)), []);
    assert.deepEqual(load('questions.yaml').map((q: { topic?: string }) => q.topic).filter((t?: string) => t && !ids.has(t)), []);
    assert.deepEqual(load('puzzles.yaml').map((p: { read?: string }) => p.read).filter((r?: string) => r?.startsWith('topic:') && !ids.has(r.slice(6))), []);
});

test('old ticks carry over when topics are folded', () => {
    assert.equal(learnedWith(new Set(['lru']), 'lru', ['lfu', 'fifo']), true);
    assert.equal(learnedWith(new Set(['lfu', 'fifo']), 'lru', ['lfu', 'fifo']), true);
    assert.equal(learnedWith(new Set(['lfu']), 'lru', ['lfu', 'fifo']), false);
    assert.equal(learnedWith(new Set(), 'raft', []), false);
});
