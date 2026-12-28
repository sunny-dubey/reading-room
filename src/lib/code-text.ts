// Engineering headlines are full of identifiers (statement_timeout, pg_cancel_backend(), --no-cache). Set as code they
// can be told apart from the sentence around them. Returns escaped HTML. Deliberately strict: only shapes that are never
// ordinary words, so no camelCase (iPhone, PostgreSQL) and no bare capitals. No imports, for tests/.
const esc = (t: string) => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const CODE = new RegExp([
    '`[^`]+`',                                                              // `anything the author marked`
    '(?<![\\w./:@-])[A-Za-z_][\\w.]*\\(\\)',                                // foo(), os.path.join()
    '(?<![\\w./:@-])_{0,2}[A-Za-z][A-Za-z0-9]*(?:_[A-Za-z0-9]+)+_{0,2}(?![\\w/@-]|\\.\\w)', // snake_case, MAX_CONN
    '(?<!\\w)__[a-z]+__(?!\\w)',                                          // __init__
    '(?<![\\w-])--[a-z][a-z0-9]*(?:-[a-z0-9]+)*(?![\\w-])',                 // --long-flag
].join('|'), 'g');

export const codeText = (s = '') => {
    let out = '', at = 0;
    for (const m of s.matchAll(CODE)) {
        out += esc(s.slice(at, m.index)) + `<code>${esc(m[0].replace(/^`|`$/g, ''))}</code>`;
        at = m.index + m[0].length;
    }
    return out + esc(s.slice(at));
};
