import { u } from '../lib/url';
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { getFeeds, categoryLabel } from '../lib/feeds';
import { getPaths } from '../lib/paths';
import { areaPath, topicPath } from '../lib/topic-links';
import { getLessons } from '../lib/lessons';

// Everything searchable: roadmap topics, Canon reads, and recent articles.
export const GET: APIRoute = async () => {
    const [feeds, canon, roadmap] = await Promise.all([getFeeds(), getCollection('canon'), getCollection('roadmap')]);
    const paths = await getPaths();
    const seen = new Set<string>();
    const topics = roadmap.sort((a, b) => a.data.n - b.data.n).flatMap(a => a.data.topics
        .filter(t => !seen.has(t.id) && !!seen.add(t.id))
        .map(t => ({ kind: 'topic', title: t.name, href: u(topicPath(a.id, t.id)), tags: [a.data.title.toLowerCase()], text: `${a.data.title}${t.group ? ` · ${t.group}` : ''}. ${t.why ?? a.data.why} ${t.about ?? ''} ${t.merged.map(m => m.name).join(', ')}` })));
    const index = [
        ...paths.map(p => ({ kind: 'path', title: p.title, href: u(`/paths/${p.id}/`), tags: p.steps.map(s => s.name.toLowerCase()), text: `${p.promise} ${p.steps.map(s => s.name).join(', ')}.` })),
        ...roadmap.map(a => ({ kind: 'area', title: a.data.title, href: u(areaPath(a.id)), tags: [], text: `${a.data.why} ${a.data.topics.map(t => t.name).join(', ')}` })),
        ...topics,
        ...(await getLessons()).all.map(l => ({ kind: 'incident', title: `${l.provider}: ${l.title}`, href: l.rca?.url ?? l.url, tags: ['incident', 'outage', 'postmortem'], text: l.cause ?? '' })),
        ...canon.map(c => ({ kind: 'canon', title: c.data.title, href: c.data.url, tags: [categoryLabel(c.data.track).toLowerCase(), c.data.kind], text: `${c.data.author}. ${c.data.why}` })),
        ...feeds.items.map(i => ({ kind: 'article', title: i.title.slice(0, 200), href: i.link, tags: [categoryLabel(i.category).toLowerCase(), ...(i.brief?.concepts ?? [])], text: `${i.feedTitle} ${i.summary}` })),
    ];
    return new Response(JSON.stringify(index), { headers: { 'Content-Type': 'application/json' } });
};
