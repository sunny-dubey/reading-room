/** JSON for a <script type="application/json">. Feed text can contain "</script>", which would end the tag early
 *  and run whatever follows, so "<" is written as \u003c (JSON.parse gives the same value back). */
export const jsonScript = (x: unknown) => JSON.stringify(x).replace(/</g, '\\u003c');
