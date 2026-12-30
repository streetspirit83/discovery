/**
 * Zeitplan der Regionen im Briefing › Ampel (seit 30.12.2026, Vorgabe David) — reine Logik, ohne Netz.
 *
 *   order  Reihenfolge der Texte: USA offen → USA, Europa, Asien · sonst Europa offen → Europa, USA, Asien · sonst Asien offen → Asien, Europa, USA.
 *          Ist alles zu, steht vorn die Region, die als Nächstes öffnet, danach die zuletzt geschlossene.
 *   strip  Indexzeile unter der Ampel: die Indizes der offenen Region; handeln USA und Europa zugleich, beide. Vor der US-Eröffnung dazu die US-Futures.
 *          Ist alles zu, die Indizes der zuletzt geschlossenen Region und die US-Futures.
 * Zeiten und Feiertage kommen aus market-open.js (Ortszeit der Börsen), Sommerzeit und verkürzte Tage stimmen damit von selbst.
 */
import { REGIONS, zoneClock } from './market-open.js?v=20261230a';

export const STRIP = { us: ['SPX', 'NDX'], eu: ['DAX', 'SX5E'], asia: ['NI225', 'KOSPI', 'HSI'], fut: ['ES', 'NQ'] };
export const STRIP_LABEL = { SPX: 'S&P 500', NDX: 'Nasdaq', DAX: 'DAX', SX5E: 'Stoxx 50', NI225: 'Nikkei', KOSPI: 'KOSPI', HSI: 'Hang Seng', ES: 'S&P Fut', NQ: 'NQ Fut' };
const TOKYO_CLOSE = 930;   // Tokio und Seoul 15:30; Hongkong bis 16:00 Ortszeit = 17:00 Tokio (`close` der Region)
const STEP = 15 * 60e3, LOOK = 12 * 96;   // höchstens zwölf Tage in Schritten von 15 Minuten

const isOpen = (r, t) => { const c = zoneClock(t, r.tz); return r.trading(c.day) && c.minutes >= r.open && c.minutes < r.close(c.day); };
/* Schritte bis zur nächsten Öffnung (dir 1) bzw. zurück bis zum letzten Handel (dir −1). */
function distance(r, now, dir) {
  for (let i = 1; i <= LOOK; i++) if (isOpen(r, new Date(+now + dir * i * STEP))) return i;
  return LOOK + 1;
}

/** → { key, open: ['eu', …], order: ['eu', 'us', 'asia'], strip: ['DAX', …] }. `key` ändert sich genau dann, wenn sich die Anzeige ändert. */
export function regionPlan(now = new Date()) {
  const open = REGIONS.filter((r) => isOpen(r, now)).map((r) => r.key), has = (k) => open.includes(k);
  let order, strip;
  if (has('us')) { order = ['us', 'eu', 'asia']; strip = has('eu') ? [...STRIP.us, ...STRIP.eu] : STRIP.us; }
  else if (has('eu')) { order = ['eu', 'us', 'asia']; strip = [...STRIP.eu, ...STRIP.fut]; }
  else if (has('asia')) { order = ['asia', 'eu', 'us']; strip = STRIP.asia; }
  else {
    const near = (list, dir) => list.map((r) => [r.key, distance(r, now, dir)]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
    const first = near(REGIONS, 1)[0], last = near(REGIONS, -1);
    order = [first, ...last.filter((k) => k !== first)];
    strip = [...STRIP[last[0]], ...STRIP.fut];
  }
  return { key: `${order.join()}|${strip.join()}`, open, order, strip };
}

/** Handelt der Index gerade? Nach der Uhr und dem Handelstag des Kurses: An einem Feiertag ohne Kalendereintrag trägt der Kurs noch den alten Tag. */
export function indexOpen(code, row, now = new Date()) {
  if (STRIP.fut.includes(code)) return !!row?.open;
  const r = REGIONS.find((x) => STRIP[x.key].includes(code));
  if (!r || !row || !isOpen(r, now)) return false;
  const c = zoneClock(now, r.tz);
  return row.day === c.day && (r.key !== 'asia' || code === 'HSI' || c.minutes < TOKYO_CLOSE);
}
