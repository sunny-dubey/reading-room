// The reading plan on /digest/: a few pieces in an order that builds, from readable to deep, then one from a big
// team, one to try and one paper. No imports here, so tests/ can load it directly.
export interface PlanItem { link: string; hype?: boolean; brief?: { minutes?: number; level?: string } }

export function buildPlan<T extends PlanItem>(from: { lead: T[]; learn: T[]; bigtech: T[]; experimental: T[]; research: T[] }): T[] {
    const plan: T[] = [];
    // Add the first usable piece that isn't in the plan yet; only what's picked counts as used.
    const add = (list: T[]) => {
        const i = list.find(x => !x.hype && (x.brief?.minutes ?? 0) > 0 && !plan.some(p => p.link === x.link));
        if (i) plan.push(i);
    };
    add(from.lead);
    add(from.learn.filter(i => i.brief?.level !== 'Advanced'));
    add(from.learn);
    add(from.bigtech);
    add(from.experimental);
    add(from.research);
    // A quiet day: top up to three from Learn, so the plan isn't one or two pieces while more good ones exist.
    for (let n = -1; plan.length < 3 && n !== plan.length;) { n = plan.length; add(from.learn); }
    return plan;
}
