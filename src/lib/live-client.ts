// The live panel (Live.astro): what engineers are discussing and whether the services they use are up, read by the
// reader's browser straight from official public APIs (HN Search, Statuspage). No keys, no server. It refreshes every
// two minutes while the tab is visible, and stays hidden if nothing can be reached.
const EVERY = 120_000, DAY = 86_400;
type Hit = { objectID: string; title: string; url?: string; points: number; num_comments: number; created_at_i: number };
const get = async (url: string) => { const r = await fetch(url, { signal: AbortSignal.timeout(10_000), referrerPolicy: 'no-referrer', credentials: 'omit' }); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
const el = (tag: string, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; return e; };
const link = (href: string, cls: string, text: string) => { const a = el('a', cls, text) as HTMLAnchorElement; a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
const ago = (s: number) => s < 60 ? 'just now' : s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} h`;

export function mountLive() {
    const root = document.querySelector<HTMLElement>('[data-live]');
    if (!root) return;
    const list = root.querySelector<HTMLElement>('[data-live-hn]'), stamp = root.querySelector<HTMLElement>('[data-live-at]')!;
    const points = new Map<string, number>();
    let at = 0;

    const talk = async () => {
        if (!list) return;
        const now = Date.now() / 1000;
        const { hits } = await get('https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=50') as { hits: Hit[] };
        const heat = (h: Hit) => h.points / ((now - h.created_at_i) / 3600 + 2) ** 1.5;
        // The site's own rules hold here too: the last 24 hours only, and no research papers.
        const top = hits.filter(h => h.title && now - h.created_at_i < DAY && !/arxiv\.org|eprint\.iacr\.org/i.test(h.url ?? '') && !/\[pdf\]/i.test(h.title))
            .sort((a, b) => heat(b) - heat(a)).slice(0, 6);
        if (!top.length) return;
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
        list.hidden = false;
    };
    const status = () => Promise.all([...root.querySelectorAll<HTMLElement>('[data-live-status]')].map(async a => {
        const text = a.querySelector<HTMLElement>('[data-live-word]')!;
        try {
            const { status: s } = await get(`${a.dataset.liveStatus}/api/v2/status.json`);
            const level = ['none', 'minor', 'major', 'critical', 'maintenance'].includes(s?.indicator) ? s.indicator : 'unknown';
            a.dataset.level = level;
            text.textContent = ({ none: 'Up', minor: 'Minor issue', major: 'Major issue', critical: 'Down', maintenance: 'Maintenance' } as Record<string, string>)[level] ?? 'Unknown';
            a.title = String(s?.description ?? '');
            return true;
        } catch { a.dataset.level = 'unknown'; text.textContent = 'No answer'; return false; }
    })).then(ok => { if (!ok.some(Boolean)) throw new Error('no status page answered'); });

    const tick = () => { if (at) stamp.textContent = `updated ${ago((Date.now() - at) / 1000).replace(/(min|h)$/, '$1 ago')}`; };
    let busy = false;
    const refresh = async () => {
        if (busy || document.hidden) return;
        busy = true;
        const done = await Promise.allSettled([talk(), status()]);
        busy = false;
        if (done.some(d => d.status === 'fulfilled')) { at = Date.now(); root.hidden = false; }
        tick();
    };
    refresh();
    setInterval(() => { tick(); if (Date.now() - at >= EVERY) refresh(); }, 15_000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - at >= EVERY) refresh(); });
}
