/**
 * Land aus der ISIN (seit 23.12.2026, David/Mira): Die ersten zwei Zeichen sind der ISO-Ländercode des Emittenten
 * (meist der rechtliche Sitz, z. B. KY = Kaimaninseln bei vielen chinesischen Titeln, IE = Irland bei Accenture).
 * Reine Logik, kein Netz.
 *
 * Anzeige als runde Flagge aus `ui/vendor/circle-flags/` (circle-flags 2.8.3, MIT; seit 26.12.2026 statt der
 * Emoji-Flaggen, die je System anders aussahen und unter Windows fehlten). Die Flagge ist ein Datenwert, kein Icon.
 */

const NOT_COUNTRY = new Set(['XS', 'EU', 'QS', 'QT', 'XA', 'XB', 'XC', 'XD', 'XF']);   // international, keine Länderangabe

/** 'US67066G1040' → 'US'; null ohne gültigen Ländercode. */
export function isinCountry(isin) {
  const cc = String(isin ?? '').trim().toUpperCase().slice(0, 2);
  return /^[A-Z]{2}$/.test(cc) && !NOT_COUNTRY.has(cc) ? cc : null;
}

let names = null;
/** 'DE' → 'Deutschland' (Intl, sonst der Code). */
export function countryName(cc) {
  if (!cc) return null;
  try { names ??= new Intl.DisplayNames(['de'], { type: 'region' }); return names.of(cc) ?? cc; } catch { return cc; }
}

const FLAG_DIR = new URL('../vendor/circle-flags/', import.meta.url).href;
/** 'DE' → runde Flagge als <img>; fehlt die Datei, steht dort der Ländercode. */
export const flagImg = (cc) => (cc ? `<img class="flag__img" src="${FLAG_DIR}${cc.toLowerCase()}.svg" alt="" width="16" height="16" decoding="async" onerror="this.outerHTML='<span class=flag__cc>${cc}</span>'">` : '');

/** Sortierschlüssel: deutscher Ländername ohne Akzente, klein (Österreich unter O). */
export const countrySortKey = (cc) => (cc ? String(countryName(cc)).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase() : null);

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));

/** Kleine Flagge als HTML, mit `code` samt Ländercode; '' ohne Land. */
export function flagHtml(isin, { code = false } = {}) {
  const cc = isinCountry(isin);
  if (!cc) return '';
  const name = countryName(cc);
  return `<span class="flag" role="img" title="${esc(`${name} (Sitz laut ISIN)`)}" aria-label="${esc(name)}">${flagImg(cc)}${code ? `<span class="flag__cc">${cc}</span>` : ''}</span>`;
}
