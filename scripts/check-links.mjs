#!/usr/bin/env node
// Checks every Canon link (and chapter link), every outage write-up (lessons.yaml) and every Roadmap "Start here" link still resolves. Run: npm run check:links
// (CI runs it after deploy, non-blocking). A 429 means the site is rate-limiting the checker,
// not that the link is broken, and a 403 usually means it turns automated visitors away (d2l.ai does on CI, not in a
// browser). Both are listed but don't fail the run; open the 403s by hand now and then.
import { readFile } from 'node:fs/promises';
import { parse } from 'yaml';

const canon = parse(await readFile('src/content/canon.yaml', 'utf8'));
const roadmap = parse(await readFile('src/content/roadmap.yaml', 'utf8'));
const lessons = parse(await readFile('src/content/lessons.yaml', 'utf8'));
const links = [...lessons.map(l => ({ id: `lesson/${l.provider} ${l.year}`, url: l.url })), ...roadmap.flatMap(a => a.topics.filter(t => t.start).map(t => ({ id: `roadmap/${t.id}`, url: t.start.url }))), ...canon.flatMap(c => [
    { id: c.id, url: c.url },
    ...(c.parts ?? []).filter(p => p.url).map((p, j) => ({ id: `${c.id}/${j + 1}`, url: p.url })),
])];
// Chapter links often share a page with an anchor or time offset; check each page once.
const pages = [...new Map(links.map(l => [l.url.replace(/#.*$/, '').replace(/[?&]t=\d+s$/, ''), l])).entries()];
const UA = 'Mozilla/5.0 (compatible; reading-room link check)';
const bad = [], limited = [], refused = [];
await Promise.all(pages.map(async ([url, l]) => {
    try {
        const get = () => fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(20_000) });
        // A dropped connection (ECONNRESET, timeout) is usually a blip: try once more before calling it broken.
        const res = await get().catch(async () => { await new Promise(r => setTimeout(r, 3000)); return get(); });
        if (res.status === 429) limited.push(`429  ${l.id}  ${url}`);
        else if (res.status === 403) refused.push(`403  ${l.id}  ${url}`);
        else if (res.status >= 400) bad.push(`${res.status}  ${l.id}  ${url}`);
    } catch (err) {
        bad.push(`ERR  ${l.id}  ${url}  (${err.cause?.code ?? err.name})`);
    }
}));
console.log(`checked ${pages.length} links (${canon.length} canon reads + chapters, roadmap starts, outage write-ups): ${bad.length ? `${bad.length} broken` : 'all ok'}`);
bad.sort().forEach(b => console.log('  ' + b));
if (limited.length) {
    console.log(`rate-limited, not checked (${limited.length}):`);
    limited.sort().forEach(b => console.log('  ' + b));
}
if (refused.length) {
    console.log(`refused the checker, open by hand (${refused.length}):`);
    refused.sort().forEach(b => console.log('  ' + b));
}
if (bad.length) process.exitCode = 1;
