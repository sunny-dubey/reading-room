// One sentence on why to open a piece. The author's description and the local model's sentence usually say the same thing,
// so a card shows one of them: the author's own words, unless the feed cut them off. No imports, for tests/.
const cut = (s: string) => /(…|\.\.\.)\s*$/.test(s);
export const gist = (description?: string, learn?: string) => {
    const d = description?.trim() ?? '', l = learn?.trim() ?? '';
    return d && !(cut(d) && l) ? d : l;
};
