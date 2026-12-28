// The goal paths: every topic, read, puzzle and goal they name exists, and none of the reads is a research paper.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { GOALS } from '../src/components/goals.ts';

const load = (f: string) => parse(readFileSync(new URL(`../src/content/${f}.yaml`, import.meta.url), 'utf8')) as any[];
const paths = load('paths'), canon = new Map(load('canon').map(c => [c.id, c])), puzzles = new Set(load('puzzles').map(p => p.id));
const areas = load('roadmap'), all = areas.flatMap(a => a.topics), topics = new Set(all.map((t: any) => t.id));
const starts = new Set(all.filter((t: any) => t.start).map((t: any) => t.id));

test('no research papers as a start', () =>
    assert.deepEqual(all.filter((t: any) => /arxiv\.org/.test(t.start?.url ?? '')).map((t: any) => t.id), []));
test('every home goal has a path', () =>
    assert.deepEqual(paths.map(p => p.goal).sort(), GOALS.filter(g => g.home).map(g => g.id).sort()));
test('every path step resolves to a topic and a read; the puzzle and goal exist', () => {
    for (const p of paths) {
        assert.equal(GOALS.find(g => g.id === p.goal)?.name, p.title);
        assert.ok(puzzles.has(p.puzzle), `${p.id}: unknown puzzle ${p.puzzle}`);
        assert.equal(new Set(p.steps.map((s: any) => s.topic)).size, p.steps.length);
        for (const s of p.steps) {
            assert.ok(topics.has(s.topic), `${p.id}: unknown topic ${s.topic}`);
            assert.ok(s.read ? canon.has(s.read) && canon.get(s.read).kind !== 'paper' : starts.has(s.topic), `${p.id}: no read for ${s.topic}`);
        }
    }
});
