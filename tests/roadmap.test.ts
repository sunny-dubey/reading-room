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
const CURATED = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 32, 34, 39, 46];   // areas that are done; add more as they get their first reads
const PAPER_ONLY = ['sec-zero-trust', 'hft-market-making', 'hft-latency-arb', 'hft-batch-auctions'];   // the Canon has only a paper; no readable first read found yet
const HAS = new Set(all.filter(t => /^https?:/.test(t.start?.url ?? '')).map(t => t.id));

test('every topic in the curated areas has a first read', () => {
    const missing = areas.filter(a => CURATED.includes(a.n)).flatMap(a => a.topics).filter(t => !HAS.has(t.id)).map(t => t.id);
    assert.deepEqual(missing.filter(id => !PAPER_ONLY.includes(id)), []);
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

test('every area has at least one hand-picked first read', () =>
    assert.deepEqual(areas.filter(a => !a.topics.some(t => HAS.has(t.id))).map(a => a.n), []));
