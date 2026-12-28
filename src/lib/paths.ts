// The goal paths (src/content/paths.yaml): each step is a Roadmap topic with its "Start here" read (roadmap.yaml), or a
// Canon read when the step names one. References are checked by tests/paths.test.ts, which runs before every deploy.
import { getCollection } from 'astro:content';

export interface Read { title: string; by: string; url: string; minutes?: number; kind: string }

let cached: ReturnType<typeof build> | undefined;
/** The paths in home-page order, with each step's topic name and read filled in. */
export const getPaths = () => (cached ??= build());

async function build() {
    const canon = new Map((await getCollection('canon')).map(c => [c.id, c.data]));
    const topics = (await getCollection('roadmap')).flatMap(a => a.data.topics);
    const names = new Map(topics.map(t => [t.id, t.name])), merged = new Map(topics.map(t => [t.id, t.merged.map(m => m.id)]));
    const starts = new Map(topics.flatMap(t => t.start ? [[t.id, t.start] as const] : []));
    const readFor = (topic: string, id?: string): Read | undefined => {
        const c = id && canon.get(id), s = starts.get(topic);
        if (id) return c ? { title: c.title, by: c.author, url: c.url, minutes: c.minutes, kind: c.kind } : undefined;
        return s && { title: s.title, by: s.source, url: s.url, minutes: s.minutes, kind: s.kind ?? 'article' };
    };
    return (await getCollection('paths')).map(({ id, data: d }) => {
        const steps = d.steps.map(s => {
            const read = readFor(s.topic, s.read), name = names.get(s.topic);
            if (!read || !name) throw new Error(`[paths] ${id}: no topic or read for "${s.topic}"`);
            return { ...s, name, merged: merged.get(s.topic) ?? [], read };
        });
        return { id, ...d, steps, minutes: steps.reduce((n, s) => n + (s.read.minutes ?? 0), 0) };
    });
}

/** "45 min", "3 hours", "3.5 hours": rounded, for totals. */
export const duration = (min: number) => min < 60 ? `${min} min` : `${Math.round(min / 30) / 2} ${min < 75 ? 'hour' : 'hours'}`;
