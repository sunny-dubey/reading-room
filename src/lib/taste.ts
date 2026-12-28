// The taste filter: marks articles unlike what Sunny keeps (`skipped`) and scores the rest, for "Best reads" and
// /filtered/. Local embeddings only; without the model or the judged list, nothing is filtered.
import { embed } from './embed';
import type { FeedItem } from './feeds';
import { isSkipped, scoreTaste, type Judged } from './taste-score';
import judgedList from '../content/taste.json';

const judged = judgedList as Judged[];
// The same words the judged articles were stored with (scripts/label.mjs): title, source, start of the summary.
const words = (title: string, text: string) => `${title}. ${text.slice(0, 420)}`;

export async function applyTaste(items: FeedItem[]) {
    if (!judged.length || !items.length) return;
    const vecs = await embed([...judged.map(j => words(j.title, j.text)), ...items.map(i => words(i.title, `${i.feedTitle} ${i.summary}`))]);
    if (!vecs) return;
    const scores = scoreTaste(items.map((i, k) => ({ url: i.link, v: vecs[judged.length + k] })), judged, vecs.slice(0, judged.length));
    const own = new Set(judged.map(j => j.url));
    items.forEach((i, k) => { if (scores[k]) i.taste = scores[k]!; i.skipped = isSkipped(i.link, scores[k], judged) && (own.has(i.link) ? 'sunny' : 'ai'); });
    console.log(`[taste] ${items.filter(i => i.skipped).length} of ${items.length} articles filtered out (${judged.length} judged)`);
}
