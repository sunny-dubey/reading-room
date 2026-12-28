// Sunny's taste, from articles judged Keep or Skip (`npm run label` → src/content/taste.json). An article's score is
// how much closer its meaning is, on average, to the kept ones than to the skipped ones. No imports, for tests/.
export interface Judged { url: string; title: string; text: string; subject: string; verdict: 'keep' | 'skip' }
export interface Taste { score: number; like: Judged; unlike: Judged }

/** Below this an article is filtered out. Deliberately careful: a good piece lost costs more than a dull one shown.
 *  Scores run from about -0.13 to +0.16; on Sunny's 40 the filter alone would drop 8 of 15 skips and 1 of 25 keeps. */
export const SKIP_BELOW = -0.06;

const dot = (a: number[], b: number[]) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

/** Score each vector against the judged ones (all normalised). An article never counts as evidence about itself. */
export function scoreTaste(vecs: { url: string; v: number[] }[], judged: Judged[], jv: number[][]): (Taste | null)[] {
    return vecs.map(({ url, v }) => {
        const side = (verdict: Judged['verdict']) => {
            let sum = 0, n = 0, best = -Infinity, near: Judged | undefined;
            judged.forEach((j, k) => {
                if (j.verdict !== verdict || j.url === url) return;
                const s = dot(v, jv[k]); sum += s; n++;
                if (s > best) { best = s; near = j; }
            });
            return n ? { mean: sum / n, near: near! } : null;
        };
        const keep = side('keep'), skip = side('skip');
        return keep && skip ? { score: keep.mean - skip.mean, like: keep.near, unlike: skip.near } : null;
    });
}

/** Whether to leave an article out. Sunny's own verdict on that very article always wins. */
export const isSkipped = (url: string, t: Taste | null, judged: Judged[]) => {
    const own = judged.find(j => j.url === url)?.verdict;
    return own ? own === 'skip' : !!t && t.score < SKIP_BELOW;
};
