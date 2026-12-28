// Puzzles that come back, the path to continue, and how outages are grouped and kept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { answered, withOldMisses, dueNow, type Reviews } from '../src/lib/review.ts';
import { resume, type PathInfo } from '../src/lib/resume.ts';
import { FAILURES, OTHER, failureOf, mergeLessons, type Lesson } from '../src/lib/failure.ts';

const day = (n: number) => new Date(2026, 11, 28 + n, 23, 30);   // late evening, across a month and a year
test('a miss comes back after 1, 3, 7 and 21 days, then is learned', () => {
    let r: Reviews = answered({}, 'pz:a', false, day(0)), at = 0;
    for (const gap of [1, 3, 7, 21]) {
        assert.deepEqual(dueNow(r, undefined, day(at + gap - 1)), []);
        assert.deepEqual(dueNow(r, undefined, day(at + gap)), ['pz:a']);
        at += gap; r = answered(r, 'pz:a', true, day(at));
    }
    assert.deepEqual(r, {});
});
test('missing it again starts over; getting something new right schedules nothing', () => {
    const r = answered({ a: { step: 2, due: '2026-12-28' } }, 'a', false, day(0));
    assert.deepEqual(r, { a: { step: 0, due: '2026-12-29' } });
    assert.deepEqual(answered({}, 'b', true, day(0)), {});
});
test('old misses join once, and removed puzzles are not counted', () => {
    const r = withOldMisses({ 'pz:b': { step: 2, due: '2027-01-09' } }, { a: { ok: false, at: +day(-9) }, b: { ok: false, at: 0 }, c: { ok: true, at: 0 } });
    assert.deepEqual(dueNow(r, undefined, day(0)), ['pz:a']);
    assert.deepEqual(dueNow(r, new Set(['pz:zzz']), day(0)), []);
});

const p = (id: string, ...topics: string[]): PathInfo => ({ id, title: id, steps: topics.map(t => ({ topic: t, merged: [], name: t, url: '' })) });
test('continue the path used last, else the one furthest along, else nothing', () => {
    const paths = [p('x', 'a', 'b', 'c'), p('y', 'd', 'e', 'f'), p('z', 'a')], done = (...d: string[]) => (t: string) => d.includes(t);
    assert.equal(resume(paths, done()), undefined);
    assert.equal(resume(paths, done('a', 'd', 'e'))?.path.id, 'y');
    assert.deepEqual([resume(paths, done('a', 'd', 'e'), 'x')].map(r => [r?.path.id, r?.next.topic, r?.done]), [['x', 'b', 1]]);
    assert.equal(resume(paths, done('a'), 'z')?.path.id, 'x');   // z is finished
});

test('causes fall in the right group', () => {
    for (const [text, want] of [
        ['The issue was caused by an expired TLS certificate on an internal load balancer.', 'certificate'],
        ['Clients retried at once and the retry storm overloaded the primary.', 'retry'],
        ['A misconfigured feature flag was applied to all regions.', 'config'],
        ['This was caused by a bug in a recent deployment.', 'deploy'],
        ['Errors were due to an outage at our upstream cloud provider.', 'dependency'],
        ['Due to a surge in traffic our workers were exhausted.', 'capacity'],
        ['The cause is not known.', OTHER],
    ]) assert.equal(failureOf(text), want, text);
});
test('the library never forgets an outage or blanks a cause', () => {
    const a: Lesson = { id: 'a', provider: 'P', title: 'T', url: 'u', start: 1, severity: 'minor', cause: 'why' }, b = { ...a, id: 'b', start: 2 };
    assert.deepEqual(mergeLessons([a], [b]).map(l => l.id), ['b', 'a']);
    const again = mergeLessons([a], [{ ...a, cause: undefined, rca: { title: 'r', url: 'r', source: 's' } }])[0];
    assert.equal(again.cause, 'why'); assert.equal(again.rca?.title, 'r');
});
test('every group links to a topic, every known outage to a group', () => {
    const load = (f: string) => parse(readFileSync(new URL(`../src/content/${f}.yaml`, import.meta.url), 'utf8')) as any[];
    const topics = new Set(load('roadmap').flatMap(a => a.topics.map((t: any) => t.id))), groups = new Set(FAILURES.map(f => f.id)), known = load('lessons');
    assert.deepEqual(FAILURES.filter(f => !topics.has(f.topic)).map(f => f.topic), []);
    assert.deepEqual(known.filter(k => !groups.has(k.failure)), []);
    assert.equal(new Set(known.map(k => k.url)).size, known.length);
});
