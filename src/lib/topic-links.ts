// Where a Roadmap topic lives: its area's page, at the topic. A topic listed in several areas belongs to the first one.
type Area = { id: string; data: { n: number; topics: { id: string }[] } };
export const areaPath = (area: string) => `/roadmap/${area}/`;
export const topicPath = (area: string, topic: string) => `${areaPath(area)}#${topic}`;
export function topicAreas(areas: Area[]) {
    const out = new Map<string, string>();
    for (const a of [...areas].sort((x, y) => x.data.n - y.data.n)) for (const t of a.data.topics) if (!out.has(t.id)) out.set(t.id, a.id);
    return out;
}
