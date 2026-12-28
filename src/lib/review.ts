// Puzzles and number cards that come back. A missed one returns after 1 day, then 3, 7 and 21 days each time it goes
// right; a new miss starts it over. Kept in this browser. Import-free for the tests; the dates are the reader's own days.
export const STEPS = [1, 3, 7, 21];
export interface Entry { step: number; due: string }          // due: the local day (YYYY-MM-DD) it comes back
export type Reviews = Record<string, Entry>;                  // key: "pz:<puzzle id>" or "num:<card id>"
export type Results = Record<string, { ok: boolean; at: number }>;

export const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const plusDays = (from: Date, n: number) => ymd(new Date(from.getFullYear(), from.getMonth(), from.getDate() + n));

/** The schedule after an answer. Something never missed isn't scheduled; four right answers in a row retire it. */
export function answered(r: Reviews, key: string, ok: boolean, now = new Date()): Reviews {
    const { [key]: old, ...rest } = r;
    if (!ok) return { ...rest, [key]: { step: 0, due: plusDays(now, STEPS[0]) } };
    if (!old) return r;
    const step = old.step + 1;
    return step < STEPS.length ? { ...rest, [key]: { step, due: plusDays(now, STEPS[step]) } } : rest;
}

/** Puzzles missed before this existed join the schedule, due a day after the miss. */
export function withOldMisses(r: Reviews, results: Results): Reviews {
    const out = { ...r };
    for (const [id, x] of Object.entries(results)) if (!x.ok && !out[`pz:${id}`]) out[`pz:${id}`] = { step: 0, due: plusDays(new Date(x.at), STEPS[0]) };
    return out;
}

/** What to retry today, longest overdue first; only keys that still exist on the site when `known` is given. */
export const dueNow = (r: Reviews, known?: Set<string>, now = new Date()) => Object.entries(r)
    .filter(([k, e]) => e.due <= ymd(now) && (!known || known.has(k))).sort((a, b) => a[1].due.localeCompare(b[1].due)).map(([k]) => k);

/** "tomorrow", "in 3 days". */
export const backIn = (e?: Entry) => !e ? '' : STEPS[e.step] === 1 ? 'tomorrow' : `in ${STEPS[e.step]} days`;
