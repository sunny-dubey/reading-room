// The local model starts every sentence with "You'll learn that …" (skills.ts checks for it). On the page that opener is
// dropped, so a column of cards doesn't read like a template. No imports, for tests/.
export const learnLine = (s?: string) => {
    const t = (s ?? '').replace(/^You[’']ll learn (that |about )?/i, '');
    // Capitalise a plain word, but leave names like vLLM and pg_cancel_backend alone.
    return /^[a-z]+(?=[ ,'’]|$)/.test(t) ? t[0].toUpperCase() + t.slice(1) : t;
};
