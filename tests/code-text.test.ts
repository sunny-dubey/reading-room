import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codeText } from '../src/lib/code-text.ts';
import { gist } from '../src/lib/gist.ts';

test('identifiers in a headline are set as code', () => {
    assert.equal(codeText("Why statement_timeout Can't Stop a Query"), "Why <code>statement_timeout</code> Can't Stop a Query");
    assert.equal(codeText('ignores pg_cancel_backend().'), 'ignores <code>pg_cancel_backend()</code>.');
    assert.equal(codeText('Pass --no-cache or `-v`, MAX_CONN'), 'Pass <code>--no-cache</code> or <code>-v</code>, <code>MAX_CONN</code>');
    assert.equal(codeText('os.path.join() and __init__'), '<code>os.path.join()</code> and <code>__init__</code>');
});
test('ordinary words, names and addresses are left alone', () => {
    for (const s of ['How PostgreSQL and iPhone differ', 'A trade-off -- explained', 'See example.com/a_b/c_d', 'mail me_too@example.com', 'ES|QL DEDUP (beta)', 'yetone/alma'])
        assert.equal(codeText(s), s);
});
test('text is escaped, inside and outside code', () => {
    assert.equal(codeText('<img src=x> `a<b` & "c"'), '&lt;img src=x&gt; <code>a&lt;b</code> &amp; &quot;c&quot;');
    assert.equal(codeText(), '');
});
test("the author's sentence wins unless the feed cut it off", () => {
    assert.equal(gist('By the author.', 'By the model.'), 'By the author.');
    assert.equal(gist('By the author, cut…', 'By the model.'), 'By the model.');
    assert.equal(gist('By the author, cut…', ''), 'By the author, cut…');
    assert.equal(gist(undefined, 'By the model.'), 'By the model.');
    assert.equal(gist(), '');
});
