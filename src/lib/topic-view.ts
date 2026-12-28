// What the Roadmap page and the area pages show for a topic: its first read, Canon reads and recent articles.
import { getReading, rank } from './reading';

let cached: ReturnType<typeof build> | undefined;
export const getTopicView = () => (cached ??= build());

// Topics with a hand-picked start don't need a weak match to fill the space: only close ones are shown.
const RECENT = 0.5;
async function build() {
    const { roadmap, now } = await getReading();
    const { areas, itemsByTopic, canonByTopic, topics } = roadmap;
    // A topic listed in several areas has its start written once; every listing shows it.
    const startOf = new Map(areas.flatMap(a => a.data.topics.flatMap(t => t.start ? [[t.id, t.start] as const] : [])));
    const fits = (id: string) => (itemsByTopic.get(id) ?? []).filter(i => !startOf.has(id) || (!i.skill?.denied && (i.skill?.sim ?? 0) >= RECENT));
    const reads = (id: string) => fits(id).sort((a, b) => rank(b, now) - rank(a, now)).slice(0, 3);
    const canon = (id: string) => canonByTopic.get(id) ?? [];
    const freshCount = (a: typeof areas[number]) => new Set(a.data.topics.flatMap(t => fits(t.id).map(i => i.link))).size;
    /** An area's topics under their sub-headings, keeping order. */
    const grouped = (list: typeof areas[number]['data']['topics']) => {
        const out: { group?: string; items: typeof list }[] = [];
        for (const t of list) {
            const last = out[out.length - 1];
            if (last && last.group === t.group) last.items.push(t);
            else out.push({ group: t.group, items: [t] });
        }
        return out;
    };
    return { roadmap, areas, topics, startOf, fits, reads, canon, freshCount, grouped };
}
