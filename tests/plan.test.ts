import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan, type PlanItem } from '../src/lib/plan.ts';
import { jsonScript } from '../src/lib/json-script.ts';

const p = (link: string, level = 'Intermediate', minutes = 10, hype = false): PlanItem => ({ link, hype, brief: { level, minutes } });
const none = { lead: [], learn: [], bigtech: [], experimental: [], research: [] };
const links = (x: PlanItem[]) => x.map(i => i.link);

test('an unpicked lead candidate stays available for the next steps', () => {
    const [a, b, c] = [p('a'), p('b'), p('c')];
    assert.deepEqual(links(buildPlan({ ...none, lead: [a, b, c], learn: [a, b, c] })), ['a', 'b', 'c']);
});
test('readable before advanced', () =>
    assert.deepEqual(links(buildPlan({ ...none, lead: [p('a')], learn: [p('hard', 'Advanced'), p('easy', 'Intro')] })), ['a', 'easy', 'hard']));
test('one of each part, at most six, no repeats', () => {
    const all = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(x => p(x));
    const plan = links(buildPlan({ lead: all, learn: all, bigtech: all, experimental: all, research: all }));
    assert.equal(plan.length, 6);
    assert.equal(new Set(plan).size, 6);
});
test('skips hype and pieces with no reading time', () =>
    assert.deepEqual(links(buildPlan({ ...none, lead: [p('hype', 'Intro', 5, true), p('zero', 'Intro', 0), p('ok')] })), ['ok']));
test('a quiet day is topped up to three from Learn, and no further', () => {
    const learn = ['a', 'b', 'c', 'd'].map(x => p(x, 'Advanced'));
    assert.deepEqual(links(buildPlan({ ...none, lead: [learn[0]], learn })), ['a', 'b', 'c']);
    assert.deepEqual(links(buildPlan({ ...none, lead: [learn[0]], learn: learn.slice(0, 2) })), ['a', 'b']);
});
test('an empty edition gives an empty plan', () => assert.deepEqual(buildPlan(none), []));

test('jsonScript cannot close its script tag, and round-trips', () => {
    const x = [{ u: 'https://x.test/</script><script>alert(1)</script>', t: 'Why </script> & "quotes"' }];
    assert.ok(!jsonScript(x).includes('<'));
    assert.deepEqual(JSON.parse(jsonScript(x)), x);
});
