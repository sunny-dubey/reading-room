// "What broke, and why" (/what-broke/): every incident with a stated cause or a postmortem, kept for good and grouped by cause.
// Status pages only go back a month, so each build adds to .cache/incident-library.json; CI keeps that file on the
// `incident-library` branch (deploy.yml), because the build cache can be lost.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { parse } from 'yaml';
import { getOutages } from './outages';
import { FAILURES, OTHER, failureOf, mergeLessons, type Lesson } from './failure';

const FILE = '.cache/incident-library.json';
export interface Entry extends Lesson { failure: string; year: number; known: boolean }   // known = a well-known outage from lessons.yaml
interface Known { failure: string; provider: string; title: string; year: number; url: string; cause: string }

let cached: ReturnType<typeof build> | undefined;
export const getLessons = () => (cached ??= build());

async function build() {
    let old: Lesson[] = [], readable = true;
    try { old = JSON.parse(await readFile(FILE, 'utf8')); }
    catch (e) { readable = (e as NodeJS.ErrnoException).code === 'ENOENT'; if (!readable) console.warn(`[lessons] ${FILE} is unreadable, leaving it alone: ${(e as Error).message}`); }
    const fresh = (await getOutages()).lessons.map((i): Lesson => ({ id: i.id, provider: i.provider, title: i.title, url: i.url, start: i.start, duration: i.duration, severity: i.severity, cause: i.cause, rca: i.rca }));
    const kept = mergeLessons(old, fresh);
    if (readable) try { await mkdir('.cache', { recursive: true }); await writeFile(FILE, JSON.stringify(kept, null, 1)); } catch (e) { console.warn(`[lessons] not saved: ${(e as Error).message}`); }

    const known = parse(await readFile('src/content/lessons.yaml', 'utf8')) as Known[];
    const all: Entry[] = [
        ...kept.map(l => ({ ...l, failure: l.cause ? failureOf(l.cause) : OTHER, year: new Date(l.start).getUTCFullYear(), known: false })),
        ...known.map(k => ({ id: k.url, provider: k.provider, title: k.title, url: k.url, start: Date.UTC(k.year, 0, 1), severity: 'major' as const, cause: k.cause, failure: k.failure, year: k.year, known: true })),
    ];
    const groups = [...FAILURES.map(f => ({ id: f.id, name: f.name, lesson: f.lesson, topic: f.topic as string | undefined })), { id: OTHER, name: 'Everything else', lesson: 'The write-up says what happened, but not in a way that fits a group.', topic: undefined }]
        .map(f => ({ ...f, items: all.filter(l => l.failure === f.id).sort((a, b) => b.start - a.start) }))
        .filter(g => g.items.length)
        .sort((a, b) => Number(a.id === OTHER) - Number(b.id === OTHER) || b.items.length - a.items.length);
    return { all, groups, collected: kept.length };
}
