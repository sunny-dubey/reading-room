// The browser side of review.ts: reading and writing the schedule.
import { answered, withOldMisses, type Reviews, type Results } from './review';

const KEY = 'review:due';
const load = <T>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? '') ?? d; } catch { return d; } };

export const getReviews = (): Reviews => withOldMisses(load<Reviews>(KEY, {}), load<Results>('puzzles:results', {}));
/** Record an answer; returns the item's new place in the schedule (none = nothing to retry). */
export function recordReview(key: string, ok: boolean) {
    const r = answered(getReviews(), key, ok);
    try { localStorage.setItem(KEY, JSON.stringify(r)); } catch {}
    return r[key];
}
