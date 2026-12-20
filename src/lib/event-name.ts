/**
 * Event names as shown on the site. Sources send some names in capitals ("ALBION CUP DEVELOPMENT SHOWCASE 2027")
 * and spell the league "SOCAL". Display only: names used to look events up are left as the source wrote them.
 *
 * A name with no lowercase letters gets capitalized words. Short tokens are kept in capitals unless they are
 * ordinary event words, because "ISA", "LBFC" and "PSSLU" are acronyms and "CUP" is not.
 */
const WORDS = new Set((
  "cup day the and for with new year years years' fall spring summer winter league soccer classic showcase elite invitational " +
  "boys girls tournament state camp copa torneo beach desert heat world wave labor open super youth club cal south north " +
  "west east coast bay area first second third fest festival series premier national regional challenge champions kick off " +
  "weekend college playoffs playoff final finals select future stars star road home blue gold red city sun mar del los las"
).split(" "));
const SMALL = new Set(["of", "de", "la", "del", "the", "and", "at", "for", "in", "y", "el", "a"]);

function cap(token: string, first: boolean): string {
  const lower = token.toLowerCase();
  if (!first && SMALL.has(lower)) return lower;
  if (/\d/.test(token)) return token; // U13, 25, ELI7E
  if (token.length >= 6 || WORDS.has(lower)) return lower.charAt(0).toUpperCase() + lower.slice(1);
  return token; // short and unknown: an acronym
}

export function prettyEventName(name: string): string {
  let n = name.replace(/\bSOCAL\b/g, "SoCal");
  if (/[a-z]/.test(n.replace(/SoCal/g, ""))) return n;
  let first = true;
  n = n.replace(/[A-Za-zÀ-ÿ0-9']+/g, (tok) => { const r = cap(tok, first); first = false; return r; });
  return n;
}
