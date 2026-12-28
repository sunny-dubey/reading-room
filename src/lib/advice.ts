// Personal-advice columns in the business feeds ("My brother is evicting my sisters. What can I do?"): letters to a
// money columnist and saving tips, not business news. Told by their form, not by outlet. No imports, for tests/.
const FAMILY = /\b(my|our) ([\w’'-]+ ){0,2}(brothers?|sisters?|siblings?|mother|father|mom|mum|dad|parents?|husband|wife|spouse|partner|son|daughter|kids?|children|(step|grand)\w+|\w+-in-law|boyfriend|girlfriend|fianc[eé]e?|ex|aunt|uncle|cousin|friend|neighbou?rs?|roommate|landlord|boss)\b/i;
const ASKS = /\b(am|should|can|could|do|did|will|would|must|have) (I|we)\b|\b(is it|what (now|next))\b/i;
const COLUMN = /\bmoneyist\b|\bdear (penny|abby|quentin)\b/i;
// Household money, addressed to the reader. "Banks expected to battle for mortgage business" doesn't address anyone.
const HOUSEHOLD = /\b401\(k\)|\b(social security|medicare|retire(ment|d|e)?|(life |your )savings|(need|have|want|how much) to save|mortgage|insurance claim|(credit|student) (cards?|loans?)|inheritance|nest egg)\b/i;
const TO_YOU = /\b(you|your)\b/i;
const QUOTED = /[‘“"][^’”"]*[’”"]/g;

export function isPersonalAdvice(title: string): boolean {
    if (COLUMN.test(title)) return true;
    // A quoted "my son" is someone in a news story; an apostrophe (he’s) must not open or close a quote.
    const own = title.replace(/(\w)[’'](\w)/g, '$1$2').replace(QUOTED, ' ');
    if (FAMILY.test(own) && ASKS.test(own) && /\?/.test(own)) return true;
    return HOUSEHOLD.test(own) && TO_YOU.test(own);
}
