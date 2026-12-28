import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan, firstStep, type PlanItem } from '../src/lib/plan.ts';
import { jsonScript } from '../src/lib/json-script.ts';

const p = (link: string, level = 'Intermediate', minutes = 10, hype = false): PlanItem => ({ link, hype, brief: { level, minutes } });
const none = { lead: [], learn: [], bigtech: [], experimental: [], ai: [] };
const links = (x: PlanItem[]) => x.map(i => i.link);

test('an unpicked lead candidate stays available for the next steps', () => {
    const [a, b, c] = [p('a'), p('b'), p('c')];
    assert.deepEqual(links(buildPlan({ ...none, lead: [a, b, c], learn: [a, b, c] })), ['a', 'b', 'c']);
});
test('readable before advanced', () =>
    assert.deepEqual(links(buildPlan({ ...none, lead: [p('a')], learn: [p('hard', 'Advanced'), p('easy', 'Intro')] })), ['a', 'easy', 'hard']));
test('one of each part, at most six, no repeats', () => {
    const all = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(x => p(x));
    const plan = links(buildPlan({ lead: all, learn: all, bigtech: all, experimental: all, ai: all }));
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

test('an Advanced lead gives up the first place to an easier piece and comes later as the deeper read', () => {
    const [hard, easy, mid] = [p('hard', 'Advanced', 14), p('easy', 'Intro', 4), p('mid')];
    assert.deepEqual(links(buildPlan({ ...none, lead: [hard], learn: [hard, easy, mid] })), ['easy', 'mid', 'hard']);
    assert.deepEqual(links(buildPlan({ ...none, lead: [hard], learn: [hard, easy] })), ['easy', 'hard']);
});
test('an easier lead candidate goes before the best Advanced one', () =>
    assert.deepEqual(links(buildPlan({ ...none, lead: [p('hard', 'Advanced'), p('easy')] }))[0], 'easy'));
test('the easy first piece may come from any part, and is not repeated', () => {
    const hard = p('hard', 'Advanced'), team = p('team'), tryIt = p('try', 'Intro'), ai = p('ai', 'Intro');
    assert.deepEqual(links(buildPlan({ lead: [hard], learn: [hard], bigtech: [team], experimental: [tryIt], ai: [ai] })), ['team', 'hard', 'try', 'ai']);
    assert.deepEqual(links(buildPlan({ ...none, lead: [hard], learn: [hard], experimental: [tryIt] })), ['try', 'hard']);
});
test('hype or a piece with no reading time never counts as the easy one', () =>
    assert.deepEqual(links(buildPlan({ ...none, lead: [p('hard', 'Advanced')], learn: [p('hype', 'Intro', 5, true), p('zero', 'Intro', 0)] })), ['hard']));
test('only an easier piece is labelled "Start here"', () => {
    assert.equal(firstStep(p('a', 'Intro')), 'Start here');
    assert.equal(firstStep(p('a')), 'Start here');
    assert.notEqual(firstStep(p('a', 'Advanced')), 'Start here');
});
