/**
 * Land aus der ISIN (seit 23.12.2026, David/Mira): Die ersten zwei Zeichen sind der ISO-Ländercode des Emittenten
 * (meist der rechtliche Sitz, z. B. KY = Kaimaninseln bei vielen chinesischen Titeln, IE = Irland bei Accenture).
 * Reine Logik, kein Netz.
 *
 * Anzeige als Flagge (Unicode-Regionalzeichen). Benannte Ausnahme von „keine Emoji“ im Styleguide: die Flagge ist
 * ein Datenwert, kein Icon. Systeme ohne Flaggen-Glyphen (Windows) zeigen stattdessen den Ländercode als Pille
 * (`flagSupported`).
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

/** 'DE' → '🇩🇪' (zwei Regionalzeichen). */
export const flagEmoji = (cc) => (cc ? String.fromCodePoint(...[...cc].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65)) : '');

/** Sortierschlüssel: deutscher Ländername ohne Akzente, klein (Österreich unter O). */
export const countrySortKey = (cc) => (cc ? String(countryName(cc)).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase() : null);

let supported = null;
/** Zeichnet das System Flaggen als Bild? Windows zeigt nur zwei Buchstaben – dann Pille mit Code. */
export function flagSupported() {
  if (supported != null) return supported;
  try {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 16;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.textBaseline = 'top';
    g.font = '14px sans-serif';
    g.fillText(flagEmoji('DE'), 0, 0);
    const d = g.getImageData(0, 0, 16, 16).data;
    supported = false;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] && (Math.abs(d[i] - d[i + 1]) > 40 || Math.abs(d[i + 1] - d[i + 2]) > 40)) { supported = true; break; }
  } catch { supported = false; }
  return supported;
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));

/** Kleine Flagge als HTML (oder Code-Pille ohne Flaggen-Glyphen); '' ohne Land. */
export function flagHtml(isin, { code = false } = {}) {
  const cc = isinCountry(isin);
  if (!cc) return '';
  const name = countryName(cc);
  const glyph = flagSupported() ? `<span class="flag__img" aria-hidden="true">${flagEmoji(cc)}</span>` : '';
  const txt = code || !glyph ? `<span class="flag__cc">${cc}</span>` : '';
  return `<span class="flag${glyph ? '' : ' flag--text'}" title="${esc(`${name} (Sitz laut ISIN)`)}" aria-label="${esc(name)}">${glyph}${txt}</span>`;
}
