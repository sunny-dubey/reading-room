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

/** Company from a posting's header line: "Taskade (https://www.taskade.com) | …" → "Taskade". */
export const companyName = (line: string) => {
    const field = line.split('|')[0].trim();
    return (field.replace(/\s*[([]?\s*https?:\/\/[^\s)\]]+\s*[)\]]?/gi, '').replace(/[\s\-–—:,]+$/, '').trim() || field.replace(/^https?:\/\/(www\.)?/i, '')).slice(0, 60);
};

/** What the role is, from the header line, without the company, links or bare "Full-time" fields. */
export const roleLine = (line: string) => (line.length >= 160 ? line.replace(/\s+\S*$/, '…') : line).split('|').slice(1).map(f => f.replace(/\(?https?:\/\/\S+/gi, '').trim())
    .filter(f => f && !/^(full[- ]?time|part[- ]?time|contract|visa.*)$/i.test(f)).join(' · ');

/** Advice that would fit any company: "Mention your interest in joining their team and your enthusiasm…". */
export const isFiller = (s: string) => /\b(your|express|share|showing?) (strong |genuine )?(interest|enthusiasm|passion|excitement)\b|\balign(s|ed)? with their (mission|vision|values|goals)\b/i.test(s);
