// Ticks, counts and deep links for the Roadmap and its area pages (progress stays in this browser).
import { getSet, setProgress, learnedWith } from './progress-client';

export function mountRoadmap() {
    let learned = getSet('learned');
    const canonDone = getSet('canon');
    // Topics folded into another one: their old ticks and links (#old-id) still count.
    const merged = new Map([...document.querySelectorAll<HTMLElement>('[data-merged]')].map(li => [li.dataset.topic!, li.dataset.merged!.split(' ')]));
    const foldedInto = new Map([...merged].flatMap(([id, ms]) => ms.map(m => [m, id] as [string, string])));
    const isDone = (id: string) => learnedWith(learned, id, merged.get(id) ?? []);

    function paint() {
        // Topic state: learned (ticked) > in progress (notes, saved, or a finished Canon read) > not started.
        document.querySelectorAll<HTMLElement>('[data-topic]').forEach(li => {
            const id = li.dataset.topic!;
            const isLearned = isDone(id);
            const started = (li.dataset.canon ?? '').split(' ').some(c => c && canonDone.has(c)) || (merged.get(id) ?? []).some(m => learned.has(m));
            li.classList.toggle('is-learned', isLearned);
            li.classList.toggle('is-started', !isLearned && started);
            const cb = li.querySelector<HTMLInputElement>('[data-learn]');
            if (cb) cb.checked = isLearned;
        });
        const every = [...new Set([...document.querySelectorAll<HTMLElement>('[data-topic]')].map(x => x.dataset.topic!))];
        const total = every.length, done = every.filter(isDone).length;
        document.querySelectorAll<HTMLElement>('[data-rm-area]').forEach(area => {
            const ids = [...new Set([...area.querySelectorAll<HTMLElement>('[data-topic]')].map(x => x.dataset.topic!))];
            const n = ids.filter(isDone).length;
            area.querySelector('[data-rm-area-count]')!.textContent = n ? `${n} of ${ids.length} learned` : `${ids.length} topics`;
        });
        // Each goal's link says how far along it is, once something in it is ticked.
        document.querySelectorAll<HTMLElement>('[data-rm-goal]').forEach(g => {
            const ids = [...new Set([...g.querySelectorAll<HTMLElement>('[data-topic]')].map(x => x.dataset.topic!))];
            const n = ids.filter(isDone).length, areas = g.querySelectorAll('[data-rm-area]').length;
            document.querySelector(`[data-rm-goal-count="${g.id}"]`)!.textContent = n ? `${n} of ${ids.length} learned` : `${areas} areas`;
        });
        document.querySelector('[data-rm-count]')!.textContent = `${done} / ${total} learned`;
        document.querySelectorAll<SVGCircleElement>('[data-map-dot]').forEach(c => {
            const id = c.dataset.mapDot!;
            c.classList.toggle('is-learned', isDone(id));
            c.classList.toggle('is-started', !isDone(id) && !!document.querySelector(`[data-topic="${id}"].is-started`));
        });
        (document.querySelector('[data-rm-bar]') as HTMLElement).style.width = `${total ? (done / total) * 100 : 0}%`;
    }

    document.addEventListener('change', e => {
        const cb = (e.target as HTMLElement).closest<HTMLInputElement>('[data-learn]');
        if (!cb) return;
        cb.checked ? learned.add(cb.dataset.learn!) : learned.delete(cb.dataset.learn!);
        setProgress('learned', cb.dataset.learn!, cb.checked);
        // Unticking also clears the folded topics, or they would tick it again.
        if (!cb.checked) for (const m of merged.get(cb.dataset.learn!) ?? []) { learned.delete(m); setProgress('learned', m, false); }
        paint();
    });

    // Deep links: /roadmap/#topic-id or #area-id opens the right area and highlights the topic.
    function openFromHash() {
        const id = decodeURIComponent(location.hash.slice(1));
        if (!id) return;
        const el = document.getElementById(id) ?? document.getElementById(foldedInto.get(id) ?? '');
        if (!el) return;
        const area = el.closest('details') ?? (el.tagName === 'DETAILS' ? el : null);
        if (area) (area as HTMLDetailsElement).open = true;
        if (el.classList.contains('rm-topic')) {
            el.classList.add('is-target');
            setTimeout(() => el.classList.remove('is-target'), 2500);
        }
        // An open area is taller than the screen: start at its heading, not its middle.
        el.scrollIntoView({ block: el === area || el.matches('[data-rm-goal]') ? 'start' : 'center' });
    }
    window.addEventListener('hashchange', openFromHash);
    openFromHash();
    paint();
}
