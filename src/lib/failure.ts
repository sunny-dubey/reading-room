// Groups incidents by what broke, from the provider's own sentence about the cause. Rules only, no AI; the first match wins,
// so specific causes come before general ones. Import-free for the tests.
export interface Failure { id: string; name: string; lesson: string; topic: string; match: RegExp }
export const FAILURES: Failure[] = [
    { id: 'certificate', name: 'Expired certificates and keys', topic: 'tls-ssl', lesson: 'Anything with an expiry date needs an owner and an alarm weeks ahead.',
        match: /\b(certificates?|(expired|expiring|rotat\w+) (\w+ )?(keys?|credentials?|secrets?|tokens?)|(keys?|credentials?|secrets?|tokens?) (had |have |has )?expired)\b/i },
    { id: 'retry', name: 'Retry storms and stampedes', topic: 'retry-mechanisms', lesson: 'Retries multiply load exactly when there is least capacity. Limit them, spread them out, and shed load.',
        match: /\b(retry storm|retries|thundering herd|stampede|cold cache|reconnect(ion|ing|s)? (storm|spike)|cascad\w+)\b/i },
    { id: 'human', name: 'One wrong command', topic: 'backup-and-restore', lesson: 'People slip. Tools should ask, limit how much one command can touch, and make it possible to undo.',
        match: /\b(mistyped|typo|human error|operator error|manual(ly)? (error|change|action|step)|accident(al|ally)?|mistakenly|inadvertent(ly)?)\b/i },
    { id: 'dns', name: 'DNS and routing', topic: 'dns-domain-name-system', lesson: 'When names or routes are wrong, healthy servers look dead, and your own tools may vanish with them.',
        match: /\b(dns|bgp|route (leak|withdraw\w*)|routing|nameservers?)\b/i },
    { id: 'failover', name: 'Failover and replication', topic: 'failover-strategies', lesson: 'The switch to the backup is itself a risky change. Practise it before you need it.',
        match: /\b(fail(ed)?[- ]?over|replica(s|tion)?|primary (database|node)|leader election|split[- ]brain|backups?)\b/i },
    { id: 'config', name: 'Bad configuration', topic: 'canary-deployment', lesson: 'Configuration is code that skips the tests. Roll it out in stages, with a fast way back.',
        match: /\b(mis-?configur\w+|configurations?|config|feature flags?|settings?|permissions? change|incorrect(ly)? (set|applied))\b/i },
    { id: 'capacity', name: 'Overload and running out', topic: 'capacity-planning', lesson: 'Every limit is found eventually. Know which one is next, and what happens when you reach it.',
        match: /\b(overload\w*|capacity|exhaust\w*|saturat\w*|out of memory|oom|disk (space|full)|high (load|traffic|volume|demand)|(spike|surge|increase) in (\w+ )?(traffic|load|requests?|demand|usage)|unexpected(ly)? (high|large)|rate limit\w*|resource contention|connection (pool|limit)s?)\b/i },
    { id: 'hardware', name: 'Power, hardware and cables', topic: 'redundancy', lesson: 'Machines, buildings and cables fail. The question is how much goes with them.',
        match: /\b(power|cooling|hardware|fib(re|er)|cable|physical|thermal|faulty (host|node|server|disk|switch))\b/i },
    { id: 'deploy', name: 'A bad release', topic: 'rolling-deployment', lesson: 'Most outages start with a change. Release to a few first, watch, and make undoing it boring.',
        match: /\b(deploy\w*|release\w*|rollout|roll(ed)? out|bug|regression|code (change|defect|path)|software (update|defect|issue)|recent (change|update)|upgrade|migration|change (that|which|to|made|introduced)|update (that|which|to))\b/i },
    { id: 'dependency', name: "Someone else's outage", topic: 'graceful-degradation', lesson: 'Your uptime includes everyone you call. Decide in advance what still works without them.',
        match: /\b(upstream|third[- ]party|(cloud|hosting|network|service|infrastructure|external|model) (provider|vendor)|dependen(cy|cies)|subprocessor|partner|aws|gcp|google cloud|azure|cloudflare)\b/i },
    { id: 'network', name: 'Networks', topic: 'timeout-management', lesson: 'Slow and lossy is worse than down: half-broken networks fool health checks.',
        match: /\b(network\w*|packet loss|connectivity|load balancers?|prox(y|ies))\b/i },
    { id: 'database', name: 'Databases and queries', topic: 'query-optimization', lesson: 'One slow query or lock can stop everything that shares the database.',
        match: /\b(database|quer(y|ies)|locks?|deadlock\w*|index(es)?|schema)\b/i },
];
export const OTHER = 'other';
export const failureOf = (text: string) => FAILURES.find(f => f.match.test(text))?.id ?? OTHER;

/** A finished incident as the library keeps it: the facts and the provider's sentence, never the whole write-up. */
export interface Lesson { id: string; provider: string; title: string; url: string; start: number; duration?: number; severity: 'major' | 'minor'; cause?: string; rca?: { title: string; url: string; source: string } }

/** Old and new lessons as one list, newest first. Nothing is ever dropped; a later reading of the same incident
 *  adds to what is known (a postmortem published since) but never blanks it. */
export function mergeLessons(old: Lesson[], fresh: Lesson[]): Lesson[] {
    const out = new Map(old.map(l => [l.id, l]));
    for (const f of fresh) out.set(f.id, { ...out.get(f.id), ...Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined)) } as Lesson);
    return [...out.values()].sort((a, b) => b.start - a.start || a.id.localeCompare(b.id));
}
