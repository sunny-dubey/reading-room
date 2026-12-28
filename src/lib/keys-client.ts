// Keyboard reading: j and k walk the page's articles, Enter opens one (it's a focused link), / goes to search, ? lists the
// keys. Single keys can clash with assistive software, so they can be switched off, and the choice is kept in this browser.
const KEY = 'keys:off';
const isOff = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };

export function mountKeys() {
    const box = document.querySelector<HTMLDialogElement>('[data-keys]');
    if (!box) return;
    const toggle = box.querySelector<HTMLButtonElement>('[data-keys-toggle]')!, state = box.querySelector<HTMLElement>('[data-keys-state]')!;
    const paint = () => { const off = isOff(); toggle.textContent = off ? 'Turn shortcuts on' : 'Turn shortcuts off'; state.textContent = off ? 'Shortcuts are off in this browser.' : ''; };
    const open = () => { paint(); if (!box.open) box.showModal(); };
    document.querySelectorAll('[data-keys-open]').forEach(b => b.addEventListener('click', open));
    toggle.addEventListener('click', () => { try { isOff() ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, '1'); } catch {} paint(); });
    box.addEventListener('click', e => { if (e.target === box) box.close(); }); // a click on the backdrop

    const visible = (a: HTMLElement) => a.checkVisibility?.() ?? a.offsetParent !== null;
    const move = (step: 1 | -1) => {
        const list = [...document.querySelectorAll<HTMLAnchorElement>('main a[data-read]')].filter(visible);
        if (!list.length) return;
        const here = document.activeElement as HTMLElement | null, i = list.indexOf(here as HTMLAnchorElement);
        let next: HTMLAnchorElement | undefined;
        if (i >= 0) next = list[i + step];
        else {
            // Nothing chosen yet: start from what is on screen, not from the top of the page.
            const seen = list.filter(a => { const r = a.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; });
            next = step === 1 ? seen[0] ?? list[0] : seen.at(-1) ?? list.at(-1);
        }
        if (!next) return;
        next.focus({ preventScroll: true });
        next.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    };
    document.addEventListener('keydown', e => {
        const t = e.target as HTMLElement;
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.isComposing || box.open || isOff()) return;
        if (t.closest('input, textarea, select, [contenteditable]')) return;
        if (e.key === 'j' || e.key === 'k') move(e.key === 'j' ? 1 : -1);
        else if (e.key === '/') location.href = box.dataset.search!;
        else if (e.key === '?') open();
        else return;
        e.preventDefault();
    });
}
