// The live panel (Live.astro): what engineers are discussing, read by the reader's browser straight from the official
// HN Search API. No keys, no server. It refreshes every two minutes while the tab is visible, and stays hidden if
// nothing can be reached.
const EVERY = 120_000, DAY = 86_400;
type Hit = { objectID: string; title: string; url?: string; points: number; num_comments: number; created_at_i: number };
const get = async (url: string) => { const r = await fetch(url, { signal: AbortSignal.timeout(10_000), referrerPolicy: 'no-referrer', credentials: 'omit' }); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
const el = (tag: string, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; return e; };
const link = (href: string, cls: string, text: string) => { const a = el('a', cls, text) as HTMLAnchorElement; a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
const ago = (s: number) => s < 60 ? 'just now' : s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} h`;

export function mountLive() {
    const root = document.querySelector<HTMLElement>('[data-live]');
    if (!root) return;
    const list = root.querySelector<HTMLElement>('[data-live-hn]')!, stamp = root.querySelector<HTMLElement>('[data-live-at]')!;
    const points = new Map<string, number>();
    let at = 0, tried = 0;

    const talk = async () => {
        const now = Date.now() / 1000;
        const { hits } = await get('https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=50') as { hits: Hit[] };
        const heat = (h: Hit) => h.points / ((now - h.created_at_i) / 3600 + 2) ** 1.5;
        // The site's own rules hold here too: the last 24 hours only, and no research papers.
        const top = hits.filter(h => h.title && now - h.created_at_i < DAY && !/arxiv\.org|eprint\.iacr\.org/i.test(h.url ?? '') && !/\[pdf\]/i.test(h.title))
            .sort((a, b) => heat(b) - heat(a)).slice(0, 6);
        if (!top.length) throw new Error('nothing new');
        list.replaceChildren(...top.map(h => {
            const talkUrl = `https://news.ycombinator.com/item?id=${encodeURIComponent(h.objectID)}`;
            const li = el('li'), before = points.get(h.objectID), up = before !== undefined && h.points > before;
            const score = el('span', up ? 'live-pts up' : 'live-pts', String(h.points));
            score.title = 'Points on Hacker News';
            const body = el('div');
            const meta = el('p', 'live-meta', `${ago(now - h.created_at_i)}${up ? ` · +${h.points - before} since you've been here` : ''} · `);
            meta.append(link(talkUrl, '', `${h.num_comments} comments`));
            body.append(link(/^https?:\/\//i.test(h.url ?? '') ? h.url! : talkUrl, 'live-t', h.title), meta);
            li.append(score, body);
            return li;
        }));
        top.forEach(h => { if (!points.has(h.objectID)) points.set(h.objectID, h.points); });
    };

    const tick = () => { if (at) stamp.textContent = `updated ${ago((Date.now() - at) / 1000).replace(/(min|h)$/, '$1 ago')}`; };
    let busy = false;
    const refresh = async () => {
        if (busy || document.hidden) return;
        busy = true; tried = Date.now();
        try { await talk(); at = Date.now(); root.hidden = false; } catch { /* keep what is shown; try again in two minutes */ }
        busy = false;
        tick();
    };
    refresh();
    setInterval(() => { tick(); if (Date.now() - tried >= EVERY) refresh(); }, 15_000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - tried >= EVERY) refresh(); });
}
