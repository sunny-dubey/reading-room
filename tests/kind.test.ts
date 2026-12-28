import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readKind, signs, type Signs } from '../src/lib/kind.ts';

const unread: Signs = { read: false, code: 0, you: 0, measures: 0 };
const kind = (title: string, s: Partial<Signs> = {}, category = 'swe') =>
    readKind({ title, link: 'https://example.com/x', category }, { depth: 'article', firstPersonHeavy: false, minutes: 8, ...unread, read: true, ...s });

// Titles and measurements from the edition of 2026-12-28.
const hands: [string, string, Partial<Signs>][] = [
    ['howto', 'How to write a WebAssembly plugin for Prospero', { code: 24, you: 10.9 }],
    ['howto', 'Building a Graph-RAG Assistant with Debezium and Neo4j', { code: 15, you: 10.9 }],
    ['howto', 'Build a cryptographic inventory with Cryptogrep', { you: 17.2 }],
    ['howto', 'Implementing Request-Response Policies in node-redis', { you: 5.8 }],
    ['benchmark', 'Supabase RLS Performance: IN vs ANY(ARRAY) at 10M Rows', { code: 3, you: 5.1, measures: 8 }],
    ['benchmark', 'Fuzzers vs. AI: Comparing Fuzzilli and BigSleep on JavaScript Engines', { code: 11, measures: 16 }],
];
for (const [want, title, s] of hands) test(`${want}: ${title}`, () => assert.equal(kind(title, s), want));

const not: [string, Partial<Signs>][] = [
    ['Building a Single European Labour Market', { read: false }],
    ['Building a Single European Labour Market', {}],
    ['Building a Real-Time Ads Entity Graph', { code: 5, you: 0.4 }],
    ['Building an internal data science agent at Pinterest', { you: 2.5 }],
    ['We’re staying independent to build a full-stack AI cloud', { you: 6 }],
    ['How to speed up the Rust compiler in November 2026', { you: 0.8, measures: 19 }],
    ['A Visual Guide to Multimodal Generation', { you: 2.8 }],
    ['Tracing vs. Logging for AI Workloads: Why LLM Observability Uses Each', { you: 24.2 }],
    ['Shape vs Position', { read: false }],
    ['Cumulative Measurement Error', { you: 46.2 }],
];
for (const [title, s] of not) test(`not hands-on: ${title}${s.read === false ? ' (unread)' : ''}`, () => assert.ok(!['howto', 'benchmark'].includes(kind(title, s))));

test('real how-tos from macro, quant and maths stay, read or not', () => {
    for (const [category, title] of [['macro', 'How to read the yield curve'], ['quant', 'How to backtest a pairs trade in Python'], ['math', 'A step-by-step guide to the simplex method']]) {
        assert.equal(kind(title, { you: 9 }, category), 'howto');
        assert.equal(kind(title, { read: false }, category), 'howto');
    }
    assert.equal(kind('Building a yield curve model in Python', { code: 6, you: 8 }, 'macro'), 'howto');
});
test('signs counts code, talking to the reader, and measurements', () => {
    const s = signs('You can run your query in 12 ms, 3x faster, at 40,000 rows/s and 95% hit rate.', 2);
    assert.deepEqual([s.read, s.code, s.measures], [true, 2, 4]);
    assert.ok(s.you > 100);
    assert.equal(signs('', 0).read, false);
});
