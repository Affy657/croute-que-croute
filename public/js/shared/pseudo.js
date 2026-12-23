const LIGATURES = /** @type {Record<string, string>} */ ({ "œ": "oe", "Œ": "OE", "æ": "ae", "Æ": "AE", "ß": "ss", "ø": "o", "Ø": "O" });

export const PSEUDO_MIN = 2, PSEUDO_MAX = 16;

/** @param {string} text */
export const stripAccents = (text) =>
  text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[œŒæÆßøØ]/g, (c) => LIGATURES[c]);

/** @param {string} pseudo */
export const pseudoKey = (pseudo) => stripAccents(pseudo).toLowerCase().replace(/[^a-z0-9]/g, "");

/** @param {string} raw */
export const tidyPseudo = (raw) => raw.normalize("NFC").replace(/[\u2018\u2019\u02BC]/g, "'").replace(/\s+/g, " ").trim();

/** @param {string} c */
const allowedChar = (c) => !/\p{M}/u.test(c) && /^[A-Za-z0-9 _.'-]+$/.test(stripAccents(c));

const LEET = /** @type {Record<string, string>} */ ({ "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b" });

/** @param {string} text */
const fold = (text) => text.replace(/[0134578]/g, (c) => LEET[c]).replace(/(.)\1+/g, "$1");

const INSIDE = ["encule", "salope", "connard", "connasse", "petasse", "pouffiasse", "enfoire", "putain", "couille", "merde", "niquetamer", "niksamer", "fdp", "hitler", "bougnoul", "youpin", "nigger", "nigga", "fuck", "bitch", "violeur", "pedoph"].map(fold);
const WHOLE = ["pute", "putes", "bite", "bites", "chatte", "zizi", "teub", "pd", "nique", "ntm", "tg", "nazi", "nazis", "negro", "negre", "bicot", "shit", "cunt", "dick", "pussy", "sex", "sexe", "viol", "pedo", "suce", "suceur", "cul", "con", "conne", "porn", "porno", "slut", "whore", "fag"].map(fold);

/** @param {string} pseudo */
export function rude(pseudo) {
  const plain = stripAccents(pseudo).toLowerCase();
  const words = plain.split(/[^a-z0-9]+/).filter(Boolean).map(fold), whole = fold(pseudoKey(pseudo));
  return INSIDE.some((w) => whole.includes(w)) || [...words, whole].some((w) => WHOLE.includes(w));
}

/** @param {unknown} raw @returns {string | null} */
export function pseudoProblem(raw) {
  if (typeof raw !== "string") return `Pseudo de ${PSEUDO_MIN} à ${PSEUDO_MAX} caractères.`;
  const pseudo = tidyPseudo(raw);
  const bad = [...pseudo].find((c) => !allowedChar(c));
  if (bad) return `« ${bad} » n'est pas accepté : lettres, chiffres, espaces, tirets et _ . ' seulement.`;
  if (pseudo.length < PSEUDO_MIN) return `${PSEUDO_MIN} caractères au moins.`;
  if (pseudo.length > PSEUDO_MAX) return `${PSEUDO_MAX} caractères au plus.`;
  if (pseudoKey(pseudo).length < PSEUDO_MIN) return `${PSEUDO_MIN} lettres ou chiffres au moins.`;
  if (rude(pseudo)) return "Ce pseudo n'est pas accepté, choisis-en un autre.";
  return null;
}
