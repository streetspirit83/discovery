/** Kerzen an Titel hängen, die ein Lauf aus den Listen gelesen hat (seit 31.12.2026 liegen sie im Blob `bars`, ui/lib/bars-store.js). `read` = (blob_type) → Daten. Ohne lesbaren Blob rechnet der Lauf mit den TV-Werten weiter. */
import { attachBars } from '../../ui/lib/bars-store.js';
export async function withBars(read, ...docs) {
  const bars = await read('bars').catch((e) => { console.warn(`! Kerzen nicht lesbar (${e.message}), Rechnung ohne Tageskerzen`); return null; });
  let n = 0; for (const d of docs) n += attachBars(d?.candidates, bars, { plain: true });
  return n;
}
