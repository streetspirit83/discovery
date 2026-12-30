/**
 * Börsenkalender für New York (NYSE/Nasdaq) und Frankfurt (Xetra) — reine Logik, ohne Netz.
 *
 * Wozu: Der Monitor-Bericht soll nur echte Schlusskurse eines US-Handelstags tragen
 * (Datencheck 17.12.2026: Läufe während des US-Handels, Europa-Kurse vom Folgetag,
 * Thanksgiving 26.11. als Handelstag mit den Bewegungen des Vortags).
 *
 * Alle Tage als 'JJJJ-MM-TT'. Feiertage nach den veröffentlichten Regeln der Börsen,
 * nicht aus einer Liste: so stimmt der Kalender auch in kommenden Jahren.
 *   NYSE: Neujahr, MLK Day, Presidents Day, Karfreitag, Memorial Day, Juneteenth,
 *         Independence Day, Labor Day, Thanksgiving, Weihnachten. Fällt der Tag auf
 *         einen Samstag, ist der Freitag davor frei (ausser Neujahr), auf einen
 *         Sonntag der Montag danach. Früher Schluss 13:00: Tag nach Thanksgiving,
 *         24.12. und 3.7. (an Werktagen).
 *   Xetra: Neujahr, Karfreitag, Ostermontag, 1. Mai, 24.–26.12., 31.12.
 */

const iso = (d) => d.toISOString().slice(0, 10);
const utc = (y, m, d) => new Date(Date.UTC(y, m - 1, d));
const addDays = (s, n) => { const d = new Date(`${s}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const weekdayOf = (s) => new Date(`${s}T12:00:00Z`).getUTCDay();
export const isWeekend = (s) => { const w = weekdayOf(s); return w === 0 || w === 6; };

/* Ostersonntag (Gauß/Meeus, gregorianisch). */
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return utc(y, month, day);
}
/* n-ter Wochentag (0 = So) eines Monats; n = -1 → letzter. */
function nthWeekday(y, m, wd, n) {
  if (n > 0) {
    const first = utc(y, m, 1);
    return utc(y, m, 1 + ((wd - first.getUTCDay() + 7) % 7) + (n - 1) * 7);
  }
  const last = utc(y, m + 1, 0);
  return utc(y, m, last.getUTCDate() - ((last.getUTCDay() - wd + 7) % 7));
}
/* Gesetzlicher Tag → beobachteter Tag (Sa → Fr, So → Mo). */
function observed(d) {
  const w = d.getUTCDay();
  if (w === 6) return utc(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate() - 1);
  if (w === 0) return utc(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate() + 1);
  return d;
}

const cache = new Map();
function nyseYear(y) {
  const k = `nyse${y}`;
  if (cache.has(k)) return cache.get(k);
  const h = new Map();
  const add = (d, name) => h.set(iso(d), name);
  const ny = utc(y, 1, 1);
  if (ny.getUTCDay() !== 6) add(observed(ny), 'Neujahr');     // Sa: kein Ersatztag (NYSE-Regel)
  add(nthWeekday(y, 1, 1, 3), 'Martin Luther King Day');
  add(nthWeekday(y, 2, 1, 3), 'Presidents Day');
  const e = easter(y);
  add(utc(y, e.getUTCMonth() + 1, e.getUTCDate() - 2), 'Karfreitag');
  add(nthWeekday(y, 5, 1, -1), 'Memorial Day');
  if (y >= 2022) add(observed(utc(y, 6, 19)), 'Juneteenth');
  add(observed(utc(y, 7, 4)), 'Independence Day');
  add(nthWeekday(y, 9, 1, 1), 'Labor Day');
  add(nthWeekday(y, 11, 4, 4), 'Thanksgiving');
  add(observed(utc(y, 12, 25)), 'Weihnachten');
  cache.set(k, h);
  return h;
}

/** NYSE-Feiertag an diesem Tag? → Name oder null. */
export function nyseHoliday(day) {
  const y = +day.slice(0, 4);
  // Neujahr des Folgejahres kann nicht auf den 31.12. vorgezogen werden (s. o.), daher genügt das eigene Jahr.
  return nyseYear(y).get(day) ?? null;
}
/** Hat die NYSE an diesem Tag geöffnet? */
export const isNyseTradingDay = (day) => !isWeekend(day) && !nyseHoliday(day);

/** Schlusszeit New York in Minuten nach Mitternacht (Ortszeit): 16:00, an Brückentagen 13:00. */
export function nyseCloseMinutes(day) {
  const y = +day.slice(0, 4);
  const thx = iso(nthWeekday(y, 11, 4, 4));
  const early = [addDays(thx, 1), `${y}-12-24`, `${y}-07-03`];
  return early.includes(day) && isNyseTradingDay(day) ? 13 * 60 : 16 * 60;
}

/** Xetra-Feiertag? → Name oder null. */
export function xetraHoliday(day) {
  const y = +day.slice(0, 4);
  const e = easter(y);
  const fixed = { [`${y}-01-01`]: 'Neujahr', [`${y}-05-01`]: 'Tag der Arbeit', [`${y}-12-24`]: 'Heiligabend',
    [`${y}-12-25`]: 'Weihnachten', [`${y}-12-26`]: '2. Weihnachtstag', [`${y}-12-31`]: 'Silvester',
    [iso(utc(y, e.getUTCMonth() + 1, e.getUTCDate() - 2))]: 'Karfreitag',
    [iso(utc(y, e.getUTCMonth() + 1, e.getUTCDate() + 1))]: 'Ostermontag' };
  return fixed[day] ?? null;
}
export const isXetraTradingDay = (day) => !isWeekend(day) && !xetraHoliday(day);
/** Schlusszeit Xetra in Minuten nach Mitternacht (Berlin): 17:30, am letzten Handelstag des Jahres 14:00. */
export function xetraCloseMinutes(day) {
  if (day.slice(5) < '12-28' || !isXetraTradingDay(day)) return 1050;
  for (let d = addDays(day, 1); d.slice(0, 4) === day.slice(0, 4); d = addDays(d, 1)) if (isXetraTradingDay(d)) return 1050;
  return 840;
}

/** Letzter NYSE-Handelstag am oder vor `day`. */
export function prevNyseTradingDay(day) {
  let d = day;
  while (!isNyseTradingDay(d)) d = addDays(d, -1);
  return d;
}

/* Datum + Minuten in einer Zeitzone. */
function local(now, timeZone) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute };
}

/**
 * Handelstag der Schlusskurse – nach New Yorker Zeit. Vor 9:30 Uhr New York gelten
 * die Kurse des letzten Handelstags; Wochenenden und NYSE-Feiertage zählen nicht.
 */
export function usTradingDay(now = new Date()) {
  const ny = local(now, 'America/New_York');
  const d = ny.min < 9 * 60 + 30 ? addDays(ny.day, -1) : ny.day;
  return prevNyseTradingDay(d);
}

/* Puffer: TV setzt den Schlusskurs erst einige Minuten nach Börsenschluss;
   Xetra-Kurse können kurz vor 9:00 Uhr (Vorbörse) schon den neuen Tag zeigen. */
const US_SETTLE_MIN = 20;
const EU_OPEN_MIN = 8 * 60 + 50;

/** Letzter Xetra-Handelstag, der zu `now` schon begonnen hat (Berliner Zeit). */
export function lastEuSession(now = new Date()) {
  const b = local(now, 'Europe/Berlin');
  let d = b.min >= EU_OPEN_MIN ? b.day : addDays(b.day, -1);
  while (!isXetraTradingDay(d)) d = addDays(d, -1);
  return d;
}

/**
 * Stammen die Kurse zum Zeitpunkt `now` sauber vom Handelstag `tradingDay`?
 *   us: 'close' | 'intraday'  — intraday, solange New York an diesem Tag noch handelt
 *   eu: 'close' | 'next_day'  — next_day, sobald Europa schon den nächsten Tag handelt
 *   ok: beides sauber
 */
export function priceTiming(now = new Date(), tradingDay = usTradingDay(now)) {
  const ny = local(now, 'America/New_York');
  const usOpen = ny.day === tradingDay && isNyseTradingDay(ny.day)
    && ny.min >= 9 * 60 + 30 && ny.min < nyseCloseMinutes(ny.day) + US_SETTLE_MIN;
  const eu = lastEuSession(now) > tradingDay ? 'next_day' : 'close';
  const us = usOpen ? 'intraday' : 'close';
  return { trading_day: tradingDay, us, eu, ok: us === 'close' && eu === 'close', checked_at: now.toISOString() };
}

/** Handelstage (NYSE) nach `from` bis einschliesslich `to`. */
export function nyseTradingDaysBetween(from, to) {
  if (!from || !to || to <= from) return 0;
  let n = 0;
  for (let d = addDays(from, 1); d <= to; d = addDays(d, 1)) if (isNyseTradingDay(d)) n++;
  return n;
}
