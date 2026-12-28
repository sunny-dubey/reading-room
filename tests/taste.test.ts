import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isSkipped, scoreTaste, SKIP_BELOW, type Judged } from '../src/lib/taste-score.ts';

const j = (url: string, verdict: 'keep' | 'skip'): Judged => ({ url, verdict, title: url, text: '', subject: '' });
const judged = [j('k1', 'keep'), j('k2', 'keep'), j('s1', 'skip')], jv = [[1, 0], [0.8, 0.6], [0, 1]];

test('closer to the kept articles scores above zero, closer to the skipped ones below', () => {
    const [good, bad] = scoreTaste([{ url: 'a', v: [1, 0] }, { url: 'b', v: [0, 1] }], judged, jv);
    assert.ok(good!.score > 0 && bad!.score < SKIP_BELOW);
    assert.equal(good!.like.url, 'k1');
    assert.equal(isSkipped('a', good, judged), false);
    assert.equal(isSkipped('b', bad, judged), true);
});
test('an article is not evidence about itself, and its own verdict wins', () => {
    const [t] = scoreTaste([{ url: 'k1', v: [1, 0] }], judged, jv);
    assert.equal(t!.like.url, 'k2');
    assert.equal(isSkipped('k1', { ...t!, score: -1 }, judged), false);
    assert.equal(isSkipped('s1', { ...t!, score: 1 }, judged), true);
});
test('with only one kind of verdict nothing is scored or filtered', () => {
    const [t] = scoreTaste([{ url: 'a', v: [0, 1] }], [judged[0]], [jv[0]]);
    assert.equal(t, null);
    assert.equal(isSkipped('a', t, [judged[0]]), false);
});
test('taste.json: every entry has a verdict, a link and a title, once each', () => {
    const list = JSON.parse(readFileSync('src/content/taste.json', 'utf8')) as Judged[];
    for (const x of list) assert.ok(['keep', 'skip'].includes(x.verdict) && /^https?:/.test(x.url) && x.title, x.url);
    assert.equal(new Set(list.map(x => x.url)).size, list.length);
});
