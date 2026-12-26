/**
 * Börsen-Wochenende (seit 01.12.2026).
 *
 * Samstag und Sonntag nach Berliner Kalender: Die Börsen haben zu, frische LS-Kurse
 * bringen nichts. Automatische LS-Abrufe (gefilterte Liste, Live-Ticker im Monitor)
 * fragen hier nach und setzen aus. Ein Abruf von Hand (Knopf) bleibt erlaubt.
 */
const BERLIN_WEEKDAY = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Berlin', weekday: 'short' });

/** true an Samstagen und Sonntagen (Europe/Berlin). */
export function isMarketWeekend(now = new Date()) {
  const d = BERLIN_WEEKDAY.format(now);
  return d === 'Sat' || d === 'Sun';
}
