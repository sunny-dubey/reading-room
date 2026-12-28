import { getCollection } from 'astro:content';
import { getFeeds, CATEGORIES, SIDE, type FeedItem } from './feeds';
import { getRoadmap } from './roadmap';
import { bigStories } from './bigstory';
import { isRoundup } from './summarize';
import { getMeta, makeThumb, cleanDescription } from './meta';
import { mapLimit } from './summarize';
import * as skills from './skills';
import { applyTaste } from './taste';
import { buildPlan } from './plan';
import type { ReadKind } from './summarize';

const DAY = 864e5;
const SELLING = /\bbuild(ing)? (a|an|your) ([\w-]+ ){0,5}(business|practice|agency)\b|\bguide for ([\w-]+ )?(partners|resellers|agencies)\b/i;
import { EDITION_WINDOW } from './edition';
export { EDITION_WINDOW };

/** How much an item deserves attention right now. The reader wants the latest, so freshness is strong:
 *  +4 today, +2 at 2.5 days, +1 at 5 days, +0.25 at 10. Worth (×2, so 2–10) still keeps weak posts down. */
export const freshness = (i: FeedItem, now: number) => 4 * 0.5 ** (Math.max(0, now - +i.date) / DAY / 2.5);
export const rank = (i: FeedItem, now: number) => {
    const fresh = freshness(i, now);
    return (i.brief?.worth ?? 2) * 2 + fresh + (i.skill?.boost ?? 0) + (i.weight ?? 0);
};

export const isDeep = (i: FeedItem) => (i.brief?.worth ?? 0) >= 3.5;

/** The front page's bands, in Sunny's priority order (2026-11-25): discover, readable, learn, informative,
 *  experimental, thoughts. Each article goes to one band by its kind of read. */
export type Band = 'learn' | 'informative' | 'experimental' | 'thoughts';
const BAND: Record<ReadKind, Band> = {
    howto: 'experimental', benchmark: 'experimental', paper: 'learn', opinion: 'thoughts',
    news: 'informative', analysis: 'informative', roundup: 'informative',
    deep: 'learn', case: 'learn', postmortem: 'learn', long: 'learn', article: 'learn', short: 'learn',
};
export const bandOf = (i: FeedItem): Band => {
    const band: Band = i.brief?.kind ? BAND[i.brief.kind] : 'learn';
    // Essayists (feeds.yaml `essays: true`) go to Thoughts, unless the piece is plainly a how-to, paper or postmortem.
    return i.essay && !['howto', 'paper', 'postmortem', 'benchmark'].includes(i.brief?.kind ?? '') ? 'thoughts' : band;
};

/** The two AI desks, which make up the AI part. */
export const isAI = (i: FeedItem) => i.category === 'ai-eng' || i.category === 'ml';

export async function getCanon() {
    const all = await getCollection('canon');
    // keep file order within each track
    return CATEGORIES.map(c => ({ ...c, items: all.filter(x => x.data.track === c.id) }));
}

let readingCache: ReturnType<typeof buildReading> | undefined;
/** Everything the reading pages need, computed once per build. */
export const getReading = () => (readingCache ??= buildReading());

async function buildReading() {
    const { items, status, fetchedAt } = await getFeeds();
    const now = +fetchedAt;
    const fetched = items.filter(i => !SIDE.has(i.category));
    const roadmap = await getRoadmap(fetched); // attaches .skill to matched articles
    // The taste filter (taste.ts): articles unlike what Sunny keeps leave every reading page. Search and the Roadmap's
    // reading lists still have them, and /filtered/ lists the last 7 days' (as far back as /week/) with the reason.
    await applyTaste(fetched);
    const learning = fetched.filter(i => !i.skipped);
    const filtered = fetched.filter(i => i.skipped && +i.date <= now && now - +i.date < 7 * DAY).sort((a, b) => +b.date - +a.date);
    // The edition shows only what was published in the 24 hours before it was built (Sunny, 2026-11-21).
    // The week page, Pulse, Startups, search and the Roadmap's reading lists still use everything fetched.
    const edition = learning.filter(i => +i.date <= now && now - +i.date < EDITION_WINDOW);
    // The Roadmap leads: the local model checks whether each matched piece really teaches its topic. Confirmed ones
    // move up, the rest keep only a little of the boost (similar words, but not the lesson).
    const matched = edition.filter(i => i.skill).sort((a, b) => rank(b, now) - rank(a, now)).slice(0, 60);
    const taught = await skills.teaches(matched);
    for (const i of matched) { const t = taught.get(i.link); if (t === 'yes') i.skill!.boost += 1.5; else if (t) { i.skill!.boost *= 0.3; i.skill!.denied = true; } }
    const byRank = [...edition].sort((a, b) => rank(b, now) - rank(a, now) || +b.date - +a.date);
    // The big story: the same thing covered by several independent sources (headline feeds count too).
    const big = await bigStories(items.filter(i => i.category !== 'business'), now, 1); // business news has its own page
    if (process.env.BIG_DEBUG) for (const b of big) console.log('[big]', b.sources, b.items.map(i => `${i.feedTitle}: ${i.title}`).join(' | '));

    // Substance check (local model): front-page candidates that are hype stay off the front page (desk pages keep them).
    // Essays aren't judged: they're opinion by design, and have their own part.
    const hype = await skills.substance(byRank.filter(i => bandOf(i) !== 'thoughts').slice(0, 40));
    for (const i of edition) if (hype.has(i.link)) i.hype = true;
    // What may lead or headline the front: not an opinion, not news, not hype.
    // Nor a guide to selling a service ("build a migration practice", "a guide for partners"), however long and detailed.
    const frontable = (i: FeedItem) => !i.hype && !SELLING.test((i.embedText ?? i.title).slice(0, 500)) && ['learn', 'experimental'].includes(bandOf(i));

    const used = new Set<string>();
    const take = (pool: FeedItem[], n: number, distinctTrack = false) => {
        const out: FeedItem[] = [];
        const tracks = new Set<string>();
        for (const i of pool) {
            if (out.length >= n) break;
            if (used.has(i.link) || (distinctTrack && tracks.has(i.category))) continue;
            used.add(i.link); tracks.add(i.category); out.push(i);
        }
        return out;
    };

    // The lead: the most worthwhile thing in this edition (postmortems have their own slot).
    // Readable first: Intro and Intermediate pieces before Advanced ones of similar rank.
    const readable = (i: FeedItem) => (i.brief?.level === 'Advanced' ? 1 : 0);
    const recent = byRank.filter(i => i.category !== 'postmortems' && i.brief?.fetched && frontable(i)).sort((a, b) => readable(a) - readable(b));
    // Up to 5 candidates in rank order; the page shows the first one you haven't read or been shown on an
    // earlier day. A quiet day with nothing at worth 4 still gets a lead: the bar drops to 3.5, then 3.
    const leadAt = (w: number) => recent.filter(i => (i.brief?.worth ?? 0) >= w).slice(0, 5);
    const deepCands = [4, 3.5, 3].map(leadAt).find(l => l.length) ?? [];
    const deepRead = deepCands[0];
    if (deepRead) used.add(deepRead.link);
    // Fresh: the best of the edition, one per track first.
    const pool = byRank.filter(i => i.category !== 'postmortems' && (i.brief?.worth ?? 0) >= 3 && (i.skill || isDeep(i)));
    const fresh = take(pool, 4, true);
    fresh.push(...take(pool, 8 - fresh.length));
    // More worth your time: one per track first, then fill.
    const picks = take(byRank.filter(i => isDeep(i) && i.category !== 'postmortems'), 4, true);
    picks.push(...take(byRank.filter(i => isDeep(i) && i.category !== 'postmortems'), 6 - picks.length));
    // Learn from failure: the best recent postmortem.
    const [postmortem] = take(byRank.filter(i => i.category === 'postmortems' && (i.brief?.worth ?? 0) >= 3), 1);

    const tracks = CATEGORIES.map(c => {
        const all = edition.filter(i => i.category === c.id).sort((a, b) => rank(b, now) - rank(a, now) || +b.date - +a.date);
        return { ...c, all, deep: all.filter(isDeep), light: all.filter(i => !isDeep(i)), sources: status.filter(s => s.category === c.id) };
    });

    // Pulse: Hacker News by points, then Techmeme by recency; ten headlines.
    const inWindow = (i: FeedItem) => +i.date <= now && now - +i.date < EDITION_WINDOW;
    const pulse = items.filter(i => i.category === 'pulse' && inWindow(i))
        .sort((a, b) => (b.points ?? 0) - (a.points ?? 0) || +b.date - +a.date)
        .slice(0, 10);

    // Startups: grouped by where the signal comes from.
    const startup = (id: string) => items.filter(i => i.feedId === id && inWindow(i));
    const startups = {
        launches: startup('launch-hn').map(i => ({ i, ...parseLaunch(i.title) })),
        show: startup('show-hn').sort((a, b) => (b.points ?? 0) - (a.points ?? 0)),
        // Product Hunt descriptions end with "Discussion | Link" boilerplate.
        producthunt: startup('product-hunt').map(i => ({ ...i, summary: i.summary.replace(/\s*Discussion\s*\|\s*Link\s*$/i, '') })),
        funding: startup('tc-startups'),
    };

    // Latest from every desk: each discipline's freshest worth-reading pieces (quality floor).
    const newest = (a: FeedItem, b: FeedItem) => +b.date - +a.date;
    const desks = CATEGORIES.map(c => {
        const mine = edition.filter(i => i.category === c.id);
        // Recency-heavy rank (freshness dominates) so the latest leads, but a practical piece beats a same-day essay.
        // A desk with nothing in the last 24 hours is left out of the edition.
        let list = mine.filter(i => (i.brief?.worth ?? 0) >= 3).sort((a, b) => rank(b, now) - rank(a, now));
        if (list.length < 2) list = [...list, ...mine.filter(i => !list.includes(i) && (i.brief?.worth ?? 0) >= 2.5).sort(newest)];
        // Different sources first, so one prolific feed doesn't fill a desk.
        const seen = new Set<string>(), varied = list.filter(i => !seen.has(i.feedTitle) && seen.add(i.feedTitle));
        const rest = list.filter(i => !varied.includes(i));
        return { ...c, items: [...varied, ...rest].slice(0, 3) };
    }).filter(d => d.items.length);
    // The wire: the newest headlines from every desk, for scanning.
    // At most two per source, so a batch publisher can't flood it.
    const perFeed = new Map<string, number>();
    const wire = edition.filter(i => (i.brief?.worth ?? 0) >= 2.5 && i.link !== deepRead?.link && !i.hype).sort(newest)
        .filter(i => { const n = perFeed.get(i.feedId) ?? 0; perFeed.set(i.feedId, n + 1); return n < 2; }).slice(0, 11);
    // Top stories under the lead: the best recent pieces not already in the wire or the desks.
    const shownElsewhere = new Set([...wire, ...desks.flatMap(d => d.items)].map(i => i.link));
    const topStories = byRank.filter(i => isDeep(i) && frontable(i) && bandOf(i) === 'learn' && !shownElsewhere.has(i.link) && !deepCands.some(d => d.link === i.link) && i.category !== 'postmortems').slice(0, 6);
    // The other bands, each the best of its kind in the edition.
    const notLead = (i: FeedItem) => !deepCands.some(d => d.link === i.link) && !topStories.includes(i);
    const experimental = byRank.filter(i => bandOf(i) === 'experimental' && frontable(i) && notLead(i) && (i.brief?.worth ?? 0) >= 2.5).slice(0, 6);
    // Artificial intelligence: both AI desks, easiest first (Intro, Intermediate, then Advanced), best of each level first.
    const LEVELS = ['Intro', 'Intermediate', 'Advanced'];
    const level = (i: FeedItem) => LEVELS.indexOf(i.brief?.level ?? 'Intermediate');
    const ai = byRank.filter(i => isAI(i) && bandOf(i) !== 'thoughts' && !i.hype && (i.brief?.worth ?? 0) >= 2.5).sort((a, b) => level(a) - level(b)).slice(0, 14);
    const thoughts = byRank.filter(i => bandOf(i) === 'thoughts' && !i.hype && (i.brief?.worth ?? 0) >= 2).slice(0, 4);
    // Best reads: closeness to what Sunny keeps, weighed with the usual rank (30 × a score of 0.1 is about a Roadmap
    // match). One per source, not the lead, and at most one opinion piece, never first.
    const bestScore = (i: FeedItem) => rank(i, now) + 30 * (i.taste?.score ?? 0);
    const bestReads: FeedItem[] = [];
    for (const i of edition.filter(i => (i.taste?.score ?? 0) > 0 && !i.hype && i.link !== deepRead?.link && (i.brief?.worth ?? 0) >= 2.5 && !isRoundup(i.title) && !SELLING.test((i.embedText ?? i.title).slice(0, 500))).sort((a, b) => bestScore(b) - bestScore(a))) {
        if (bestReads.length === 5) break;
        if (bestReads.some(b => b.feedId === i.feedId)) continue;
        if (bandOf(i) === 'thoughts' && (!bestReads.length || bestReads.some(b => bandOf(b) === 'thoughts'))) continue;
        bestReads.push(i);
    }
    // The reading plan (/digest/) picks from the whole edition: topStories leaves out whatever the desks and the wire
    // already show, which on most days is nearly everything.
    const planPool = byRank.filter(i => frontable(i) && (i.brief?.worth ?? 0) >= 3);
    const learnPool = planPool.filter(i => bandOf(i) === 'learn');
    const plan = buildPlan({
        lead: deepCands, learn: learnPool, ai,
        bigtech: edition.filter(i => i.bigtech).sort((a, b) => +b.date - +a.date),
        experimental: [...planPool.filter(i => bandOf(i) === 'experimental'), ...experimental],
    });
    // The article's own description and preview image for everything shown with a picture or a dek.
    const showcase = [...new Set([...deepCands, ...bestReads, ...topStories, ...experimental, ...thoughts, ...ai, ...desks.flatMap(d => d.items), ...wire])];
    await mapLimit(showcase, 8, async i => {
        const m = await getMeta(i.link);
        i.meta = { description: cleanDescription(m.description, i.title), image: m.image };
    });
    // An image reused across a feed's posts is a site logo, not the article's picture.
    const uses = new Map<string, number>();
    for (const i of showcase) if (i.meta?.image) uses.set(`${i.feedId} ${i.meta.image}`, (uses.get(`${i.feedId} ${i.meta.image}`) ?? 0) + 1);
    for (const i of showcase) if (i.meta?.image && (uses.get(`${i.feedId} ${i.meta.image}`) ?? 0) > 1) delete i.meta.image;
    // Big tech engineering blogs (feeds with bigtech: true): the last 24 hours, and the week for /big-tech/.
    const bigtechDay = edition.filter(i => i.bigtech).sort((a, b) => +b.date - +a.date);
    const bigtechWeek = learning.filter(i => i.bigtech && +i.date <= now && now - +i.date < 7 * DAY && !bigtechDay.includes(i)).sort((a, b) => +b.date - +a.date);
    // "You'll learn" sentences for everything shown with a card: the front page first, then the desk pages.
    // The local model's skills, in the order the edition needs them (they share one time budget; see skills.ts).
    const deskTop = CATEGORIES.flatMap(c => edition.filter(i => i.category === c.id).sort((a, b) => rank(b, now) - rank(a, now)).slice(0, 12));
    const { getStartups } = await import('./startups');
    await getStartups(now, roadmap); // the approach skill, for the Discover band
    // Within the time budget, pieces on the Roadmap are written up first.
    const roadmapFirst = (l: FeedItem[]) => [...l].sort((a, b) => (b.skill?.boost ?? 0) - (a.skill?.boost ?? 0));
    await skills.learn([...bestReads, ...plan, ...deepCands, ...topStories, ...roadmapFirst([...ai, ...bigtechDay, ...experimental, ...thoughts, ...showcase, ...deskTop])]);
    await skills.check([...plan, ...deepCands.slice(0, 3), ...topStories]);
    await skills.saveSkills();
    const thumbFor = async (i: FeedItem, w: number) => { if (i.meta?.image) i.meta.thumb = await makeThumb(i.meta.image, w); };
    await mapLimit(deepCands, 4, i => thumbFor(i, 760));
    await mapLimit([...topStories, ...desks.map(d => d.items[0])].filter(Boolean), 6, i => thumbFor(i, 360));
    // The week: each desk's best of the last 7 days by worth (not freshness), for days you didn't read.
    const weekBig = await bigStories(items.filter(i => i.category !== 'business'), now, 7, 6);
    const weekDesks = CATEGORIES.map(c => {
        const mine = learning.filter(i => i.category === c.id && +i.date <= now && now - +i.date < 7 * DAY && (i.brief?.worth ?? 0) >= 3 && !isRoundup(i.title));
        const score = (i: FeedItem) => (i.brief?.worth ?? 2) * 2 + (i.skill?.boost ?? 0) + (i.weight ?? 0);
        const list = [...mine].sort((a, b) => score(b) - score(a));
        const seen = new Set<string>(), varied = list.filter(i => !seen.has(i.feedId) && seen.add(i.feedId));
        return { ...c, total: mine.length, items: [...varied, ...list.filter(i => !varied.includes(i))].slice(0, 5) };
    }).filter(d => d.items.length);

    return { edition, filtered, bestReads, plan, learnPool, big, experimental, ai, thoughts, bigtech: { day: bigtechDay, week: bigtechWeek }, week: { big: weekBig, desks: weekDesks }, items, learning, status, fetchedAt, now, deepRead, deepCands, fresh, picks, desks, wire, topStories, postmortem, tracks, pulse, startups, roadmap };
}

/** "Launch HN: Acme (YC W26) – Agents that file your taxes" → name, batch, tagline. */
export function parseLaunch(title: string) {
    const m = title.match(/^Launch HN:\s*(.+?)\s*\((YC\s*[A-Z]\d{2,4})\)\s*[–—-]\s*(.+)$/i)
        ?? title.match(/^Launch HN:\s*(.+?)\s*[–—-]\s*(.+)$/i);
    if (!m) return { name: title.replace(/^Launch HN:\s*/i, ''), batch: '', tagline: '' };
    return m.length === 4 ? { name: m[1], batch: m[2].replace(/\s+/, ' '), tagline: m[3] } : { name: m[1], batch: '', tagline: m[2] };
}
