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

/** @param {unknown} raw @returns {string | null} */
export function pseudoProblem(raw) {
  if (typeof raw !== "string") return `Pseudo de ${PSEUDO_MIN} à ${PSEUDO_MAX} caractères.`;
  const pseudo = tidyPseudo(raw);
  const bad = [...pseudo].find((c) => !allowedChar(c));
  if (bad) return `« ${bad} » n'est pas accepté : lettres, chiffres, espaces, tirets et _ . ' seulement.`;
  if (pseudo.length < PSEUDO_MIN) return `${PSEUDO_MIN} caractères au moins.`;
  if (pseudo.length > PSEUDO_MAX) return `${PSEUDO_MAX} caractères au plus.`;
  if (pseudoKey(pseudo).length < PSEUDO_MIN) return `${PSEUDO_MIN} lettres ou chiffres au moins.`;
  return null;
}
