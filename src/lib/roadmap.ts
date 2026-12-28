// Matches articles and Canon items to Roadmap topics by meaning.
import { getCollection, type CollectionEntry } from 'astro:content';
import type { FeedItem } from './feeds';
import { embed, cosine } from './embed';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { UMAP } from 'umap-js';
import { parse } from 'yaml';

export interface Topic {
    id: string;
    name: string;
    group?: string;
    why: string;
    areaId: string;
    areaTitle: string;
    areaN: number;
    track: string;
    level: 'Intro' | 'Intermediate' | 'Advanced';  // how hard the topic is to understand (topicLevel)
}

export interface Practice {
    id: string;
    name: string;              // e.g. "Design a Rate Limiter"
    topics: Topic[];           // closest topics in other areas: what the exercise exercises
    canon: CollectionEntry<'canon'>[];  // foundational reads that help
    twist?: string;            // the hard question
}

export interface SkillMatch {
    topic: Topic;
    sim: number;
    boost: number;      // added to the article's rank
    denied?: boolean;   // the local model says it doesn't teach the topic: don't claim it does
}

// Similarity thresholds for all-MiniLM-L6-v2 (normalised vectors).
const MATCH = 0.42;     // article ↔ topic: strong enough to claim "you'll get better at X"
const TOPIC_BOOST = 3;   // most a Roadmap match adds to an article's rank (doubled 2026-12-28: Sunny wants the Roadmap to lead)
const CLASSIC = 0.5;    // article ↔ Canon read: close enough to say "builds on"

// Which roadmap areas an article may match, by the track of its source. Keeps "voting" in a maths
// essay from matching Leader Election, while letting a queueing post match Queueing Theory.
const ALLOWED: Record<string, string[]> = {
    systems: ['systems', 'backend', 'math', 'swe', 'ai-eng'],
    backend: ['backend', 'systems', 'math', 'security', 'swe', 'ai-eng'],
    swe: ['swe', 'backend', 'systems', 'hft'],
    postmortems: ['backend', 'systems', 'security', 'swe'],
    'ai-eng': ['ai-eng', 'ml', 'backend', 'security', 'systems'],
    security: ['security', 'backend', 'systems'],
    quant: ['quant', 'math', 'ml', 'backend', 'hft'],
    hft: ['hft', 'quant', 'systems', 'backend', 'swe'],
    macro: ['macro', 'quant', 'math'],
    ml: ['ml', 'ai-eng', 'math'],
    math: ['math', 'ml'],
};

// How hard each Roadmap topic is to understand: a base level per area (fundamentals and craft are Intro; HFT, quant,
// advanced distributed systems, testing & correctness and LLM inference internals are Advanced; the rest Intermediate), nudged by the topic's
// own words ("internals", "consensus", "formal" up; "what is", "basics" down).
const AREA_LEVEL: Record<number, number> = { 1: 0, 2: 0, 3: 0, 23: 0, 25: 0, 31: 0, 36: 0, 56: 0, 59: 0, 19: 2, 30: 2, 33: 2, 34: 2, 42: 2 };
const HARDER = /\b(advanced|internals?|consensus|paxos|raft|byzantine|formal|tla\+|model checking|crdts?|lock-free|memory ordering|linearizab\w*|serializab\w*|mvcc|kernel bypass|fpga|stochastic|itô|ito|calculus|eigen\w*|measure theory|vector clocks?|quorum|deterministic simulation|compiler|jit|garbage collect\w*|market making|microstructure|interpretability|rlhf|kv[- ]cache)\b/i;
const EASIER = /\b(what is|introduction|intro to|basics?|fundamentals|overview|getting started|101|beginner)\b/i;
export function topicLevel(areaN: number, text: string): Topic['level'] {
    const p = (AREA_LEVEL[areaN] ?? 1) + (HARDER.test(text) ? 1 : 0) - (EASIER.test(text) ? 1 : 0);
    return p <= 0 ? 'Intro' : p >= 2 ? 'Advanced' : 'Intermediate';
}

let cached: ReturnType<typeof build> | undefined;
/** Build the topic index once per build. Pass the learning articles; they get `.skill` attached. */
export const getRoadmap = (articles: FeedItem[]) => (cached ??= build(articles));

async function build(articles: FeedItem[]) {
    const areas = (await getCollection('roadmap')).sort((a, b) => a.data.n - b.data.n);

    // Unique topics (a topic listed in several areas keeps its first area as home).
    const topics = new Map<string, Topic>();
    const text = new Map<string, string>();
    const picked = new Map<string, string[]>();   // topics with a hand-picked start: their Canon reads are picked by hand too
    for (const a of areas) for (const t of a.data.topics) {
        if (topics.has(t.id)) continue;
        topics.set(t.id, { id: t.id, name: t.name, group: t.group, why: t.why ?? a.data.why, areaId: a.id, areaTitle: a.data.title, areaN: a.data.n, track: a.data.track, level: topicLevel(a.data.n, `${t.name} ${t.about ?? ''}`) });
        text.set(t.id, `${a.data.title}${t.group ? ` > ${t.group}` : ''} > ${t.name}. ${t.about ?? ''} ${t.merged.map(m => m.name).join(', ')}`.trim());
        if (t.start) picked.set(t.id, t.canon);
    }
    const topicList = [...topics.values()];
    const canon = await getCollection('canon');

    const all = await embed([
        ...topicList.map(t => text.get(t.id)!),
        ...articles.map(i => i.embedText ?? i.title),
        ...canon.map(c => `${c.data.title}. ${c.data.why}`),
    ]);

    const practiceTopics = areas.filter(a => a.data.n === 24).flatMap(a => a.data.topics.filter(t => /^Design a /i.test(t.name)));
    const empty = { areas, topics, enabled: false, practice: practiceTopics.map(t => ({ id: t.id, name: t.name, topics: [] as Topic[], canon: [] as CollectionEntry<'canon'>[] })), itemsByTopic: new Map<string, FeedItem[]>(), canonByTopic: new Map<string, CollectionEntry<'canon'>[]>(), topicMap: [] as MapPoint[], topicVec: new Map<string, number[]>() };
    if (!all) return empty;

    let k = 0;
    const tv = topicList.map(() => all[k++]);
    const av = articles.map(() => all[k++]);
    const cv = canon.map(() => all[k++]);

    const best = (v: number[], n = 1, tracks?: string[]) =>
        topicList.map((t, idx) => ({ t, sim: cosine(v, tv[idx]) }))
            .filter(m => !tracks || tracks.includes(m.t.track))
            .sort((a, b) => b.sim - a.sim).slice(0, n);

    // Topic map: every topic placed in 2D by meaning (UMAP, seeded so the layout is stable between builds).
    const topicMap = await layoutTopics(topicList.map(t => t.id), tv);

    // Canon reads per topic.
    const canonByTopic = new Map<string, CollectionEntry<'canon'>[]>();
    canon.forEach((c, idx) => {
        const [first, second] = best(cv[idx], 2);
        for (const m of [first, second]) if (m && !picked.has(m.t.id) && m.sim >= (m === first ? MATCH - 0.04 : MATCH + 0.03)) {
            if (!canonByTopic.has(m.t.id)) canonByTopic.set(m.t.id, []);
            canonByTopic.get(m.t.id)!.push(c);
        }
    });

    for (const [id, ids] of picked) {
        const cs = ids.map(x => canon.find(c => c.id === x)).filter((c): c is CollectionEntry<'canon'> => !!c);
        if (cs.length) canonByTopic.set(id, cs);
    }

    // Manual overrides (src/content/overrides.yaml): pin a topic for a URL, or "none".
    let overrides = new Map<string, string>();
    try {
        const list = parse(await readFile('src/content/overrides.yaml', 'utf8')) ?? [];
        overrides = new Map(list.filter((o: any) => o?.url && o?.topic).map((o: any) => [o.url, String(o.topic)]));
    } catch {}

    // Articles: closest topic, with a rank boost that grows with how clearly the piece teaches it.
    const itemsByTopic = new Map<string, FeedItem[]>();
    articles.forEach((i, idx) => {
        const pinned = overrides.get(i.link);
        if (pinned === 'none') return;
        const [top] = pinned && topics.has(pinned)
            ? [{ t: topics.get(pinned)!, sim: 1 }]
            : best(av[idx], 1, ALLOWED[i.category]);
        // Maths and security posts use different vocabulary from topic names, so they get a slightly lower bar.
        const bar = ['math', 'security', 'hft', 'quant', 'macro'].includes(i.category) ? MATCH - 0.03 : MATCH;
        if (!top || top.sim < bar) return;
        const strength = Math.min(1, (top.sim - bar) / 0.2 + 0.3);
        i.skill = { topic: top.t, sim: top.sim, boost: Math.round(TOPIC_BOOST * strength * 100) / 100 };
        if (!itemsByTopic.has(top.t.id)) itemsByTopic.set(top.t.id, []);
        itemsByTopic.get(top.t.id)!.push(i);
    });

    // Old meets new: the Canon read closest in meaning to each article (the classic it builds on).
    articles.forEach((i, idx) => {
        let bestJ = -1, bestSim = 0;
        cv.forEach((v, j) => { const sim = cosine(av[idx], v); if (sim > bestSim) { bestSim = sim; bestJ = j; } });
        if (bestJ >= 0 && bestSim >= CLASSIC) {
            const c = canon[bestJ];
            i.classic = { id: c.id, title: c.data.title, url: c.data.url, author: c.data.author, sim: bestSim };
        }
    });

    // Weekly design practice: pair each "Design a …" prompt with the closest topics and Canon reads.
    // Match on the subject ("rate limiter", "news feed"), not the generic "design a", so the
    // pairings are specific: fan-out and caching for a feed, token buckets for a rate limiter.
    const subject = (name: string) => name.replace(/^Design an? /i, '').replace(/ (Platform|Service|System|Application)$/i, '');
    const practiceVecs = await embed(practiceTopics.map(t => `${subject(t.name)}: how it works at scale, its components, data and bottlenecks`));
    // Hand-curated pairings (src/content/practice.yaml) win; embeddings fill in anything not listed.
    let curated: { id: string; topics?: string[]; reads?: string[]; twist?: string }[] = [];
    try { curated = parse(await readFile('src/content/practice.yaml', 'utf8')) ?? []; } catch {}
    const byName = new Map(topicList.map(tp => [tp.name.toLowerCase(), tp]));
    // "Read first" means something you can finish before the exercise: no whole books or courses.
    const focused = (c: CollectionEntry<'canon'>) => !(['book', 'course'].includes(c.data.kind) && c.data.minutes > 120);
    // Folded topics answer to their old names too.
    for (const a of areas) for (const t of a.data.topics) for (const m of t.merged) if (!byName.has(m.name.toLowerCase())) byName.set(m.name.toLowerCase(), topics.get(t.id)!);
    const canonById = new Map(canon.map(c => [c.id, c]));
    const practice: Practice[] = practiceTopics.map((t, idx) => {
        const c = curated.find(x => x.id === t.id);
        if (c) {
            const tps = (c.topics ?? []).map(n => byName.get(n.toLowerCase()) ?? (console.warn(`[practice] unknown topic "${n}"`), undefined)).filter(Boolean) as Topic[];
            const reads = (c.reads ?? []).map(id => canonById.get(id) ?? (console.warn(`[practice] unknown canon id "${id}"`), undefined))
                .filter((x): x is CollectionEntry<'canon'> => !!x && (focused(x) || (console.warn(`[practice] "${x.id}" is a whole ${x.data.kind}; pick a focused read`), false)));
            return { id: t.id, name: t.name, topics: [...new Set(tps)], canon: reads, twist: c.twist };
        }
        const v = practiceVecs?.[idx];
        if (!v) return { id: t.id, name: t.name, topics: [], canon: [] };
        const near = topicList.map((tp, j) => ({ tp, sim: cosine(v, tv[j]) }))
            // Skip general/meta areas (fundamentals, requirements, HLD/LLD, case studies, tools, practice, career).
            .filter(m => ![2, 3, 20, 21, 22, 23, 24, 25, 31, 55, 56, 57, 58, 59].includes(m.tp.areaN) && !/^what is/i.test(m.tp.name) && m.tp.id !== t.id)
            .sort((a, b) => b.sim - a.sim).slice(0, 5).map(m => m.tp);
        const reads = canon.map((c, j) => ({ c, sim: cosine(v, cv[j]) })).filter(m => focused(m.c)).sort((a, b) => b.sim - a.sim).slice(0, 3).map(m => m.c);
        return { id: t.id, name: t.name, topics: near, canon: reads };
    });

    const topicVec = new Map(topicList.map((t, i) => [t.id, tv[i]] as [string, number[]]));
    return { areas, topics, enabled: true, itemsByTopic, canonByTopic, practice, topicMap, topicVec };
}

export interface MapPoint { id: string; x: number; y: number }

/** 2D layout of topic vectors, normalised to 0..1. Cached in .cache/topic-map.json by topic list. */
async function layoutTopics(ids: string[], vecs: number[][]): Promise<MapPoint[]> {
    const key = 'v2|' + ids.join('|');
    const file = '.cache/topic-map.json';
    try {
        const c = JSON.parse(await readFile(file, 'utf8'));
        if (c.key === key) return c.points;
    } catch {}
    let seed = 42;
    const random = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
    const umap = new UMAP({ nComponents: 2, nNeighbors: 25, minDist: 0.6, spread: 1.5, random });
    const xy = umap.fit(vecs);
    // Normalise by the 2nd–98th percentile so one far-off cluster doesn't squash the rest; clamp outliers to the edge.
    const pct = (a: number[], q: number) => [...a].sort((m, n) => m - n)[Math.floor(q * (a.length - 1))];
    const xs = xy.map(p => p[0]), ys = xy.map(p => p[1]);
    const [x0, x1, y0, y1] = [pct(xs, .02), pct(xs, .98), pct(ys, .02), pct(ys, .98)];
    const clamp = (v: number) => Math.max(0, Math.min(1, v));
    const points = ids.map((id, i) => ({ id, x: clamp((xy[i][0] - x0) / (x1 - x0 || 1)), y: clamp((xy[i][1] - y0) / (y1 - y0 || 1)) }));
    try { await mkdir('.cache', { recursive: true }); await writeFile(file, JSON.stringify({ key, points })); } catch {}
    return points;
}
