/**
 * Weltmärkte und DAX-Nachrichtenlage für die vorläufige Markttag-Ampel (seit 22.12.2026) — reine Logik, kein Netz.
 *
 * Nur für den Stand vor der US-Eröffnung im Browser (`market-day-live.js`, Phase „pre“); die gemessene Ampel von 14:45 Uhr
 * rechnet unverändert ohne diese Bausteine. Sie kommen zu den 100 Punkten hinzu, der Score wird auf 0–100 normiert:
 *   asia    8  Mittel der Tagesveränderung Nikkei 225 / KOSPI (−1,5 % → 0, +1 % → voll)
 *   europe 12  Mittel DAX / Euro Stoxx 50 (−1 % → 0, +0,7 % → voll)
 *   news    5  DAX-Schlagzeilen von heute (`newsMood`: −0,6 → 0, +0,6 → voll), ab 2 gewerteten Meldungen
 * Ein Index zählt nur, wenn sein Kurs vom heutigen Kalendertag stammt (`day` aus `time_business_day`): An Feiertagen und
 * vor der Eröffnung fehlt er, statt mit dem Vortag gerechnet zu werden. Gewichte sind Ausgangshypothesen, ungemessen.
 */

export const WORLD = {
  NI225: { label: 'Nikkei',        region: 'asia',   ticker: 'TVC:NI225' },
  KOSPI: { label: 'KOSPI',         region: 'asia',   ticker: 'TVC:KOSPI' },
  DAX:   { label: 'DAX',           region: 'europe', ticker: 'XETR:DAX' },
  SX5E:  { label: 'Stoxx 50',      region: 'europe', ticker: 'TVC:SX5E' },
};
export const WORLD_COLS = ['close', 'change', 'time_business_day', 'current_session'];
export const WORLD_RAMP = { asia: [-1.5, 1], europe: [-1, 0.7], news: [-0.6, 0.6] };
export const NEWS_MIN = 2, NEWS_MAX = 6;

/** Scanner-Zeile (`WORLD_COLS`) → { close, change, day, open, fresh }. `today` = JJJJ-MM-TT (Berlin). */
export function worldRow(d, today) {
  if (d?.[0] == null) return null;
  const day = Number.isFinite(d[2]) ? new Date(d[2] * 1000).toISOString().slice(0, 10) : null;
  return { close: d[0], change: d[1] ?? null, day, open: d[3] === 'market', fresh: day != null && day === today };
}

/** Mittel der frischen Indizes einer Region → { mean, codes } oder null. */
export function regionMean(world, region) {
  const codes = Object.keys(WORLD).filter((k) => WORLD[k].region === region && world?.[k]?.fresh && Number.isFinite(world[k].change));
  if (!codes.length) return null;
  return { codes, mean: codes.reduce((s, k) => s + world[k].change, 0) / codes.length };
}

/* ── DAX-Schlagzeilen (dpa-AFX, Reuters) ─────────────────────────────────────
   Gewertet wird nur der Hauptsatz vor „ - “ und ohne Rückblick („nach gutem Vortag“), damit „Dax-Future rückt vor -
   Goldpreis unter Druck“ nicht ins Minus rutscht. Treffer in beide Richtungen oder keiner = neutral. */
const TOPIC = /\bdax\b|aktien frankfurt|börsentag auf einen blick/i;
const NOT_MOOD = /aufsichtsr|deutsche börse-news|top.aktien|wochenausblick/i;
const PREFIX = /^(?:(?:roundup|wdh|korrektur|märkte|dax-flash|aktien frankfurt(?: (?:eröffnung|ausblick|schluss))?|dpa-afx börsentag auf einen blick)\s*[:/-]\s*)+/i;
const NEUTRAL = /wenig (?:verändert|bewegt|bewegung)|kaum (?:verändert|bewegt)|unverändert|stockt|stocken|stagniert|pendelt|richtungslos|behauptet|stabil/i;
const LOOKBACK = /\bnach (?:\p{L}+ )?(?:\p{L}*verlust\p{L}*|\p{L}*gewinn\p{L}*|vortag|vorgaben|kursrutsch|rally|\p{L}*erholung\p{L}*|rekord\p{L}*)/giu;
const FLIP_UP = /dämmt|bremst die talfahrt|boden gut|trotzt|verluste? wett/i;
const FLIP_DOWN = /gibt\b.*gewinne?\b.*\bab\b|misslingt|bremst\b.*(?:erholung|rally)/i;
const UP = /gewinn|rally|erhol|steig|höher|fester|(?:rückt|wieder|weiter)\b.*\bvor\b|\bvor(?:rücken|an)\b|legt\b.*\bzu\b|zieht an|\bim plus\b|aufwind|aufwärts|freundlich|rekord|solide|zuversicht|wagen sich vor|boden gut|schwingt|knüpft an|dämmt|bremst die talfahrt|\b(?:wieder )?über [\d.]+ punkte/iu;
const DOWN = /verlust|fällt|fallen|schw[aä]ch|niedriger|tiefer|talfahrt|rutsch|gibt\b.*\bnach\b|unter druck|\bim minus\b|abwärts|belast|sorge|angst|einbruch|bricht\b.*\bein\b|auf der hut|kasse|wackel|\bunter [\d.]+ punkte/iu;

/** Richtung einer Schlagzeile: 1, −1, 0 oder null (kein Thema: keine Aussage zum Gesamtmarkt). */
export function headlineMood(title) {
  const t = String(title ?? '').replace(/[‑–]/g, '-');
  if (!TOPIC.test(t) || NOT_MOOD.test(t)) return null;
  const main = t.replace(PREFIX, '').split(/\s-\s/)[0].replace(LOOKBACK, ' ');
  if (NEUTRAL.test(main)) return 0;
  if (FLIP_UP.test(main)) return 1;
  if (FLIP_DOWN.test(main)) return -1;
  const up = UP.test(main), down = DOWN.test(main);
  return up === down ? 0 : up ? 1 : -1;
}

/** Nachrichtenlage aus den neuesten DAX-Schlagzeilen von heute → { score −1…+1, n, up, down, flat, latest } oder null. */
export function newsMood(items, today, dayOf) {
  const seen = new Set(), used = [];
  for (const it of [...(items ?? [])].sort((a, b) => String(b.date).localeCompare(String(a.date)))) {
    if (!it?.date || dayOf(it.date) !== today) continue;
    const mood = headlineMood(it.title);
    if (mood == null) continue;
    const key = it.title.replace(/^(?:(?:roundup|wdh|korrektur)\/)+/i, '').toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    used.push({ mood, title: it.title });
    if (used.length >= NEWS_MAX) break;
  }
  if (used.length < NEWS_MIN) return null;
  const up = used.filter((x) => x.mood > 0).length, down = used.filter((x) => x.mood < 0).length;
  return { score: (up - down) / used.length, n: used.length, up, down, flat: used.length - up - down, latest: used[0].title };
}
