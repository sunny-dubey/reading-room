#!/usr/bin/env node
// Teach the filter your taste: 40 recent articles, Keep or Skip. Run: npm run label  (then open the address it prints)
// Local only: it listens on this machine, calls no outside service, and is not part of the published site.
// Choices are saved after every click to src/content/taste.json; running it again brings articles you haven't judged.
import { createServer } from 'node:http';
import { readFile, writeFile, rename } from 'node:fs/promises';

const OUT = 'src/content/taste.json', PORT = Number(process.env.PORT || 4350), WANT = 40;
const taste = await readFile(OUT, 'utf8').then(JSON.parse, e => { if (e.code === 'ENOENT') return []; throw e; });
const index = await readFile('dist/search-index.json', 'utf8').then(JSON.parse, () => { console.error('No local edition yet. Run `npm run build` first.'); process.exit(1); });

// A spread: take turns between subjects, and at most two per source, so one busy feed doesn't decide your taste.
const SKIP = new Set(['business & economy', 'startups', 'pulse']);
const judged = new Set(taste.map(t => t.url)), bySubject = new Map(), perSite = new Map();
const mix = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
for (const a of index.filter(a => a.kind === 'article' && /^https?:/.test(a.href) && !SKIP.has(a.tags[0]) && !judged.has(a.href)).sort((a, b) => mix(a.href) - mix(b.href)))
    bySubject.set(a.tags[0], [...(bySubject.get(a.tags[0]) ?? []), a]);
const picks = [];
while (picks.length < WANT && [...bySubject.values()].some(l => l.length)) for (const l of bySubject.values()) {
    let a;
    while ((a = l.shift())) { const h = new URL(a.href).hostname, n = perSite.get(h) ?? 0; if (n < 2) { perSite.set(h, n + 1); break; } }
    if (a && picks.length < WANT) picks.push({ url: a.href, title: a.title, subject: a.tags[0], text: a.text.slice(0, 420) });
}

const page = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Teach the filter</title><style>
:root{color-scheme:light dark}body{margin:0;font:16px/1.55 system-ui,sans-serif;background:light-dark(#fff,#0a2225);color:light-dark(#0f2a2d,#eef6f4)}
main{max-width:680px;margin:0 auto;padding:32px 20px}h1{font-size:28px;margin:0 0 4px}.m{color:light-dark(#3f585b,#b9cdcc);font-size:14px;margin:0}
article{margin:24px 0;padding:24px;border-radius:18px;background:light-dark(#f2f6f5,#113035);min-height:210px}h2{font-size:22px;line-height:1.3;margin:6px 0 10px}a{color:inherit}
button{font:600 16px system-ui;min-height:48px;padding:0 22px;border-radius:12px;border:1px solid #7a9a9a;background:none;color:inherit;cursor:pointer;margin:0 8px 8px 0}
#keep{background:#6fc6a4;color:#07301f;border-color:#6fc6a4}#skip{background:#ff8f75;color:#33100a;border-color:#ff8f75}button:focus-visible{outline:3px solid #60a5fa}
</style><main><h1>Would you want this on the site?</h1><p class="m" id="n" aria-live="polite"></p><article id="card"></article>
<div id="b"><button id="keep">Keep (K)</button><button id="skip">Skip (S)</button><button id="pass">Not sure (N)</button><button id="undo">Undo (U)</button></div></main><script>
const P=${JSON.stringify(picks).replace(/</g, '\\u003c')};let i=0,busy=false;const past=[],$=x=>document.getElementById(x);
function el(t,c,s){const e=document.createElement(t);e.textContent=s;if(c)e.className=c;return e}
function paint(){const k=past.filter(x=>x==='keep').length,s=past.filter(x=>x==='skip').length;$('n').textContent=Math.min(i+1,P.length)+' of '+P.length+' · '+k+' kept, '+s+' skipped';const c=$('card');c.replaceChildren();const p=P[i];
$('keep').hidden=$('skip').hidden=$('pass').hidden=!p;$('undo').disabled=!i;if(!p){c.append(el('h2','',P.length?'Done. Your choices are saved.':'Nothing new to judge.'),el('p','m','You can close this page.'));return}
const h=el('h2','',''),a=el('a','',p.title);a.href=p.url;a.target='_blank';a.rel='noopener noreferrer';h.append(a);c.append(el('p','m',p.subject),h,el('p','',p.text))}
async function save(p,v){const r=await fetch('/save',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:p.url,verdict:v})});if(!r.ok)throw 0}
async function go(v){if(busy||(v==='undo'?!i:!P[i]))return;busy=true;try{if(v==='undo'){await save(P[i-1],null);i--;past.pop()}else{await save(P[i],v==='pass'?null:v);past.push(v);i++}paint()}catch{$('n').textContent='Not saved. Is the tool still running in the terminal?'}busy=false}
for(const v of['keep','skip','pass','undo'])$(v).onclick=()=>go(v);addEventListener('keydown',e=>{const v={k:'keep',s:'skip',n:'pass',u:'undo'}[e.key.toLowerCase()];if(v&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.repeat)go(v)});paint()</script></html>`;

const HOSTS = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`]);
let queue = Promise.resolve();
createServer((req, res) => {
    // Only this page may write: other sites open in the browser can't send JSON here, or reach it under another name.
    if (!HOSTS.has(req.headers.host)) return res.writeHead(403).end();
    if (req.method === 'GET' && req.url === '/') return res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(page);
    if (req.method !== 'POST' || req.url !== '/save') return res.writeHead(404).end();
    if (req.headers.origin !== `http://${req.headers.host}` || req.headers['content-type'] !== 'application/json') return res.writeHead(403).end();
    let body = '';
    req.on('data', d => { body += d; if (body.length > 5000) req.destroy(); });
    req.on('end', () => { queue = queue.then(async () => {
        try {
            const { url, verdict } = JSON.parse(body), p = picks.find(x => x.url === url);
            if (!p || ![null, 'keep', 'skip'].includes(verdict)) return res.writeHead(400).end();
            const at = taste.findIndex(t => t.url === url);
            if (at >= 0) taste.splice(at, 1);
            if (verdict) taste.push({ ...p, verdict });
            await writeFile(`${OUT}.tmp`, JSON.stringify(taste, null, 2) + '\n'); await rename(`${OUT}.tmp`, OUT);
            res.writeHead(204).end();
        } catch (e) { console.error(e.message); if (!res.headersSent) res.writeHead(500).end(); }
    }); });
}).listen(PORT, '127.0.0.1', () => console.log(`${picks.length} articles to judge: http://localhost:${PORT}/  (Ctrl+C to stop)`));
