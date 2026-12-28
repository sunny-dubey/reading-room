// Every page a search engine should know about. Submit it once in Search Console: a robots.txt under /reading-room/ isn't read.
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { CATEGORIES } from '../lib/feeds';
import { getPaths } from '../lib/paths';
import { areaPath } from '../lib/topic-links';
import { u } from '../lib/url';

// Not listed: the error page, search, and old addresses that only redirect.
const SKIP = ['404', 'search', 'backend', 'papers', 'reading', 'research'];
export const GET: APIRoute = async ({ site }) => {
    const pages = Object.keys(import.meta.glob('./*.astro')).map(f => f.slice(2, -6)).filter(p => !p.startsWith('[') && !SKIP.includes(p));
    const paths = [...new Set([
        ...pages.map(p => p === 'index' ? '/' : `/${p}/`),
        ...CATEGORIES.map(c => `/${c.slug}/`),
        ...(await getPaths()).map(p => `/paths/${p.id}/`),
        ...(await getCollection('roadmap')).map(a => areaPath(a.id)),
    ])];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map(p => `<url><loc>${new URL(u(p), site).href}</loc></url>`).join('\n')}\n</urlset>\n`;
    return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
