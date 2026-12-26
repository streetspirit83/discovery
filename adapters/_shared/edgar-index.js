/**
 * EDGAR-Tagesindex (seit 26.12.2026, Ersatz für die EFTS-Volltextsuche im Insider-Adapter).
 * Reine Logik, ohne Netz.
 *
 * Datei: https://www.sec.gov/Archives/edgar/daily-index/<Jahr>/QTR<n>/form.<JJJJMMTT>.idx
 * Feste Spalten (gemessen 26.12.2026): „Form Type   Company Name   CIK   Date Filed   File Name“, z. B.
 *   `4   325 CAPITAL LLC   1873893   20261223   edgar/data/1873893/0000921895-26-003389.txt`
 * Eine Meldung steht je beteiligter Partei (Emittent, meldende Person) einmal da.
 */

/** Zeilen eines Formtyps (Standard Form 4, ohne 4/A), je Accession-Nummer einmal. */
export function parseFormIndex(text, form = '4') {
  const out = new Map();
  const esc = form.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  const re = new RegExp(`^${esc}\\s{2,}.*?\\s(\\d{8})\\s+(edgar\\/data\\/\\d+\\/(\\d{10}-\\d{2}-\\d{6})\\.txt)\\s*$`);
  for (const line of String(text).split('\n')) {
    const m = line.match(re);
    if (m && !out.has(m[3])) {
      out.set(m[3], { accessionNo: m[3], path: m[2], fileDate: `${m[1].slice(0, 4)}-${m[1].slice(4, 6)}-${m[1].slice(6, 8)}` });
    }
  }
  return [...out.values()];
}

/** Werktage vor `now` (UTC), neueste zuerst, `n + 3` Stück als Reserve für Feiertage (deren Index fehlt, 404). */
export function indexDays(n = 4, now = new Date()) {
  const days = [];
  for (let d = new Date(now.getTime() - 864e5); days.length < n + 3; d = new Date(d.getTime() - 864e5)) {
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

/** URL der Tagesindex-Datei eines Tages (`JJJJ-MM-TT`). */
export function indexUrl(day) {
  const [y, mo] = day.split('-').map(Number);
  return `https://www.sec.gov/Archives/edgar/daily-index/${y}/QTR${Math.ceil(mo / 3)}/form.${day.replace(/-/g, '')}.idx`;
}
