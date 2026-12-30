/**
 * Welche Börsenregionen handeln gerade? (seit 27.12.2026, Vorgabe David) – rein, für Briefing › Heute und den Ampel-Takt.
 * USA = NYSE (Kalender aus market-calendar.js, 9:30 bis Schluss New York), Europa = Xetra (9:00–17:30 Berlin, am letzten Handelstag des Jahres bis 14:00),
 * Asien = Tokio, Seoul und Hongkong (9:00–17:00 Tokioter Zeit = Schluss in Hongkong; seit 30.12.2026, vorher nur Tokio bis 15:30). Für Asien gibt es keinen Feiertagskalender, nur die Jahreswechsel-Pause (31.12.–3.1.),
 * die Tokio und Seoul gemeinsam haben; einzelne japanische oder koreanische Feiertage fehlen.
 * Die Ampel pausiert am Wochenende (Berlin) und an Tagen, an denen keine der drei Regionen handelt.
 */
import { isWeekend, isNyseTradingDay, isXetraTradingDay, nyseCloseMinutes, xetraCloseMinutes } from './market-calendar.js?v=20261230a';

const ASIA_OFF = ['12-31', '01-01', '01-02', '01-03'];
export const asiaTradingDay = (day) => !isWeekend(day) && !ASIA_OFF.includes(day.slice(5));

/** Ortszeit einer Zone → { day: 'JJJJ-MM-TT', minutes } */
export function zoneClock(now, timeZone) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(now).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

export const REGIONS = [
  { key: 'us',   label: 'USA',    tz: 'America/New_York', trading: isNyseTradingDay,  open: 570, close: (d) => nyseCloseMinutes(d) },
  { key: 'eu',   label: 'Europa', tz: 'Europe/Berlin',    trading: isXetraTradingDay, open: 540, close: (d) => xetraCloseMinutes(d) },
  { key: 'asia', label: 'Asien',  tz: 'Asia/Tokyo',       trading: asiaTradingDay,    open: 540, close: () => 1020 },
];

/**
 * Stand je Region → { day (Berlin), weekend, paused, regions: [{ key, label, trading, state }] }.
 * state: offen · vor Eröffnung · Schluss · Feiertag · Wochenende (jeweils am Ortstag der Börse).
 * `trading` gilt für den Berliner Tag (an diesem Tag handelt die Region überhaupt); danach richtet sich die Pause.
 */
export function marketStatus(now = new Date()) {
  const day = zoneClock(now, 'Europe/Berlin').day;
  const weekend = isWeekend(day);
  const regions = REGIONS.map((r) => {
    const c = zoneClock(now, r.tz);
    // Liegt die Börse schon im nächsten Tag (Asien am Berliner Abend), gilt für heute „Schluss“.
    const state = c.day > day && r.trading(day) ? 'Schluss' : isWeekend(c.day) ? 'Wochenende' : !r.trading(c.day) ? 'Feiertag'
      : c.minutes < r.open ? 'vor Eröffnung' : c.minutes < r.close(c.day) ? 'offen' : 'Schluss';
    return { key: r.key, label: r.label, trading: r.trading(day), state };
  });
  return { day, weekend, paused: weekend || !regions.some((r) => r.trading), regions };
}

/** Kurzzeile „USA vor Eröffnung · Europa offen · Asien Schluss“; am Wochenende „Wochenende · alle Börsen geschlossen“. */
export function statusLine(st) {
  if (st.weekend) return 'Wochenende · alle Börsen geschlossen';
  if (st.paused) return 'Feiertag · alle Börsen geschlossen';
  return st.regions.map((r) => `${r.label} ${r.state === 'Feiertag' ? 'Feiertag' : r.state}`).join(' · ');
}
