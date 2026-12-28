// Sunny's hiring rule (2026-11-25): India in any form (onsite, hybrid, remote), or remote open worldwide.
// "Remote" alone doesn't count: on HN it usually means one country ("US Remote", "Chicago / Remote"), so the
// posting has to say it's open worldwide (or to Asia). No imports here, so tests/ can load it directly.
export type Where = 'India' | 'Remote · worldwide';

const INDIA = /\b(india|bangalore|bengaluru|mumbai|pune|hyderabad|delhi|new delhi|ncr|gurgaon|gurugram|noida|chennai|kolkata|ahmedabad|kochi|jaipur|indore)\b/i;
const REMOTE = /\bremote\b/i;
const WORLDWIDE = /\b(world-?wide|global(ly)?|any ?where|any (country|time ?zone|location)|apac|(?<=\bremote\W{0,3})world|(?<!\bw(est(ern)?)?\.? )asia)\b/i;
// "Anywhere in the US", "globally within EMEA": the wide word is narrowed straight away.
const NARROWED = /\b(any ?where|global(ly)?|any (location|time ?zone))\s+(in|within|across)\s+(?!(the\s+)?world\b)/i;
// A header field that is nothing but the wide word: "Worldwide | Remote".
const ONLY_WIDE = /^\W*(world-?wide|global|any ?where)\W*$/i;

/** Where a posting's header line ("Company | Role | Location | Remote | …") is open to, or null if it doesn't fit. */
export function whereFits(line: string): Where | null {
    if (INDIA.test(line)) return 'India';
    if (!REMOTE.test(line)) return null;
    // Same field as "remote", so "Head of Global Sales | Remote (US)" isn't read as worldwide.
    const wide = line.split('|').some(f => ONLY_WIDE.test(f) || (REMOTE.test(f) && WORLDWIDE.test(f) && !NARROWED.test(f)));
    return wide ? 'Remote · worldwide' : null;
}
