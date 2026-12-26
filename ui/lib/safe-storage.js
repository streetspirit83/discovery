/**
 * Einstellungen sicher in localStorage schreiben (seit 25.12.2026).
 *
 * Anlass: Die Zwischenspeicher je Titel (News, Kursziele, Sentiment, Profile …) wurden nie gelöscht. War der
 * Browser-Speicher voll (~5 MB je Adresse), gingen Einstellungen wie die Spaltenauswahl still verloren.
 * `tidyStorage` räumt beim Start Abgelaufenes weg, `setItemSafe` macht bei vollem Speicher Platz
 * (älteste Zwischenspeicher zuerst) und versucht es erneut. Nur wieder abrufbare Daten, nie Einstellungen.
 */

const DAY = 864e5;
/** Präfix → Höchstalter. Nicht kürzer als die Frist des jeweiligen Moduls. Alle Einträge tragen `at` (ms). */
const CACHES = [
  ['discovery_tvnews1_', DAY], ['discovery_idxnews1_', DAY], ['discovery_news2_', DAY], ['discovery_newsfeed_', DAY],
  ['discovery_yh_targets_', DAY], ['discovery_st_sentiment_', DAY], ['discovery_fmp_val_', DAY],
  ['discovery_transcript2_', 7 * DAY], ['discovery_profile3_', 30 * DAY],
];

function cacheEntries() {
  const out = [];
  for (const key of Object.keys(localStorage)) {
    const c = CACHES.find(([p]) => key.startsWith(p));
    if (!c) continue;
    let at = 0;
    try { at = Number(JSON.parse(localStorage.getItem(key))?.at) || 0; } catch { /* unlesbar = weg */ }
    out.push({ key, at, max: c[1] });
  }
  return out;
}

/** Abgelaufene Zwischenspeicher löschen. */
export function tidyStorage(now = Date.now()) {
  try {
    for (const e of cacheEntries()) if (now - e.at > e.max) localStorage.removeItem(e.key);
  } catch { /* Speicher gesperrt */ }
}

/** Schreiben; bei vollem Speicher Zwischenspeicher opfern, älteste zuerst. @returns {boolean} gespeichert? */
export function setItemSafe(key, value) {
  try { localStorage.setItem(key, value); return true; } catch { /* voll oder gesperrt */ }
  try {
    const old = cacheEntries().sort((a, b) => a.at - b.at);
    while (old.length) {
      for (const e of old.splice(0, 10)) localStorage.removeItem(e.key);
      try { localStorage.setItem(key, value); return true; } catch { /* weiter räumen */ }
    }
  } catch { /* Speicher gesperrt */ }
  return false;
}
