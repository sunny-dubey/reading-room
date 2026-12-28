// The reading plan on /digest/: a few pieces in an order that builds, from readable to deep, then one from a big
// team, one to try and one on AI. No imports here, so tests/ can load it directly.
export interface PlanItem { link: string; hype?: boolean; brief?: { minutes?: number; level?: string } }

export function buildPlan<T extends PlanItem>(from: { lead: T[]; learn: T[]; bigtech: T[]; experimental: T[]; ai: T[] }): T[] {
    const plan: T[] = [];
    // Add the first usable piece that isn't in the plan yet; only what's picked counts as used.
    const add = (list: T[]) => {
        const i = list.find(x => !x.hype && (x.brief?.minutes ?? 0) > 0 && !plan.some(p => p.link === x.link));
        if (i) plan.push(i);
    };
    // Start with something you can follow: the lead, unless it's Advanced and any other part has an easier piece.
    const easy = (list: T[]) => list.filter(i => i.brief?.level !== 'Advanced');
    for (const list of [from.lead, from.learn, from.bigtech, from.experimental, from.ai]) if (!plan.length) add(easy(list));
    const hardLead = !plan.length || !plan.some(p => from.lead.some(l => l.link === p.link));
    if (!plan.length) add(from.lead);
    add(easy(from.learn));
    // Then deeper: an Advanced lead that gave up the first place comes here, before the rest of Learn.
    add(hardLead ? [...from.lead, ...from.learn] : from.learn);
    add(from.bigtech);
    add(from.experimental);
    add(from.ai);
    // A quiet day: top up to three from Learn, so the plan isn't one or two pieces while more good ones exist.
    for (let n = -1; plan.length < 3 && n !== plan.length;) { n = plan.length; add(from.learn); }
    return plan;
}

/** The first piece's label. "Start here" is a promise that you can follow it, so an Advanced one doesn't get it. */
export const firstStep = (i: PlanItem) => (i.brief?.level === 'Advanced' ? 'First up' : 'Start here');
