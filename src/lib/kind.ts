// What kind of read a piece is, from its title, its source and signs in its text. No imports, so tests/ can load it.
export type ReadKind = 'howto' | 'deep' | 'case' | 'postmortem' | 'paper' | 'benchmark' | 'analysis' | 'opinion' | 'news' | 'roundup' | 'long' | 'article' | 'short';

export const ANNOUNCE = /\b(announc\w*|launch(es|ed|ing)?|introduc(ing|es)|now available|generally available|release notes|what'?s new|we'?re hiring|webinar|event|conference|meetup|join us|recap|roundup|weekly|newsletter|funding|raises|acquires?|pricing|partner(s|ship)|award|podcast|episode|livestream|keynote)\b/i;
export const OPINION = /\b(why (i|we|you)\b|my (take|thoughts|view)|thoughts on|in defen[cs]e of|the case (for|against)|unpopular opinion|hot take|rant\b|i think|i believe|reflections on|is (dead|overrated|over|broken)\b|stop (using|doing)|conversation with|in conversation|ask me anything|\bama\b|interview with|op-?ed|opinion|manifesto)\b/i;
export const ROUNDUP = /^\[ainews\]|^ep\d+[:\s]|\bthis week in\b|\bweekly\b|\broundup\b|\bdigest\b|\blinks? (for|of the)\b|\bissue #?\d+|\bnewsletter\b|\bthe pulse\b|\b(day \d+|days? \d+ and \d+)\)?$|\s#\d+\s*$/i;

/** Signs in the text that a piece is hands-on or measured. `read` is false when only the feed's summary was available. */
export interface Signs { read: boolean; code: number; you: number; measures: number }
export function signs(text: string, code: number): Signs {
    const words = text.split(/\s+/).filter(Boolean).length;
    const n = (re: RegExp) => (text.match(re) ?? []).length;
    return {
        read: words > 0, code,
        you: words ? n(/\b(you|your)\b/gi) / words * 1000 : 0, // how much it speaks to the reader, per 1,000 words
        measures: n(/\d\s?(ms|µs|μs|ns|seconds?|secs?|x|×|%|qps|tps|rps|[KMGT]i?B|(ops|reqs?|requests|tokens?|rows|queries|transactions)\s?(\/|per )\s?s(ec(ond)?)?)(?![\w])/gi),
    };
}

// "How to …" and "guide" promise instructions; "Building a …" may as well be a metaphor ("Building a Single European
// Labour Market") or a company's news ("We're building a new team"), so it must open the title and the text must bear it out. Code
// alone isn't enough there: a team's account of what it built shows code too, but doesn't speak to the reader.
const INSTRUCTS = /\b(how to|guide|tutorial|walkthrough|step[- ]by[- ]step|from scratch|cookbook|recipe)\b/i;
const MAKES = /(^|[:|–—]\s*)(build(ing)? (a|an|your)|implement(ing)?)\b/i;
const handsOn = (f: Signs) => f.code >= 3 || f.you >= 5;
export const isHowTo = (title: string, f: Signs) => (INSTRUCTS.test(title) && (!f.read || handsOn(f))) || (MAKES.test(title) && f.read && handsOn(f) && f.you >= 2);

// A comparison ("X vs Y") or the word "benchmark" isn't a measurement by itself: the text must have some numbers.
const MEASURES = /\b(benchmark\w*|measur(ing|ed|ement)s?|faster than|latency of|throughput of)\b/i;
const VERSUS = /\bvs\b|\bversus\b/i;
const measured = (f: Signs) => f.measures >= 5;
export const isBenchmark = (title: string, f: Signs) => (MEASURES.test(title) && (!f.read || measured(f))) || (VERSUS.test(title) && f.read && measured(f));

export function readKind(i: { title: string; link: string; category: string }, f: { depth: 'quick' | 'article' | 'deep'; firstPersonHeavy: boolean; minutes: number } & Signs): ReadKind {
    const t = i.title;
    if (ROUNDUP.test(t)) return 'roundup';
    if (/arxiv\.org\/(abs|pdf)\//.test(i.link) || /\[pdf\]/i.test(t)) return 'paper';
    if (i.category === 'postmortems' || /\b(post-?mortem|incident (report|review)|outage|root cause)\b/i.test(t)) return 'postmortem';
    if (ANNOUNCE.test(t)) return 'news';
    if (OPINION.test(t) || f.firstPersonHeavy) return 'opinion';
    if (isBenchmark(t, f)) return 'benchmark';
    if (isHowTo(t, f)) return 'howto';
    if (/\b(case study|lessons|how we|why we|migrat\w+|at scale|in production|our journey)\b/i.test(t)) return 'case';
    if (/\b(deep dive|internals|under the hood|how .{1,40} works|explained|anatomy of|inside)\b/i.test(t) || (f.depth === 'deep' && f.code >= 3)) return 'deep';
    if (/\b(trends?|report|analysis|state of|survey|tactics|findings|what the data|data (on|shows?))\b/i.test(t)) return 'analysis';
    return f.minutes >= 12 ? 'long' : f.minutes && f.minutes <= 4 ? 'short' : 'article';
}
