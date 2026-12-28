// Syntax colours for puzzle code, at build time (no script in the browser). One HTML string per line, because every line
// of a "spot the bug" puzzle is its own button. Both themes are written as variables; global.css picks one.
import { codeToTokens, type BundledLanguage } from 'shiki';
import { esc } from './inline-md';

export async function highlightLines(code: string, lang?: string): Promise<string[]> {
    const src = code.replace(/\n$/, '');
    if (!lang) return src.split('\n').map(esc);
    const { tokens } = await codeToTokens(src, { lang: lang as BundledLanguage, themes: { light: 'github-light', dark: 'github-dark' }, defaultColor: false, cssVariablePrefix: '--k-' });
    return tokens.map(line => line.map(t => {
        const style = Object.entries(t.htmlStyle ?? {}).map(([k, v]) => `${k}:${v}`).join(';');
        return t.content.trim() ? `<span style="${esc(style)}">${esc(t.content)}</span>` : t.content;
    }).join(''));
}
