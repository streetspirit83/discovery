/**
 * Rückhol-Scan – reine Logik (seit 02.01.2027, Vorgabe David): Welche Titel dürfen aus Papierkorb und Friedhof zurück?
 *
 * Bewusst strenger als das Aussortieren (dort geht nur der schwächste Titel), sonst pendeln Titel hin und her:
 *   - nicht gesperrt (`blocked`: von Hand gelöscht, Sperrliste, Fokus, nicht bei Lang & Schwarz)
 *   - frische TV-Daten, keine Ersatzwerte wegen kurzer Historie
 *   - Sperrliste und Fokus wie in der Rotation
 *   - kein fallendes Messer, kein fast stehender Kurs (Übernahme)
 *   - Score UND Substanz ≥ 67 (wie Marktlauf und Gruppe „Beides“ der Rotation) ODER ein Wert ≥ 80 und der andere über 20 bzw. nicht rechenbar
 *     (Banken haben keine Substanz; 20 = Untergrenze der Rotation). Aussortiert wurden zuletzt Titel, deren besserer Wert unter etwa 67 lag.
 * Unabhängig davon (Vorgabe David, 02.01.2027) genügt ein Kurssprung: Papierkorb ≥ +15 % in der Woche, Friedhof ≥ +30 % im Monat (`surge`). Dann zählen Score,
 * Substanz, Messer und Kursschwankung nicht, wohl aber Sperre, Sperrliste, Fokus und Lang & Schwarz. Eigenes Kontingent, damit sich beide Wege nicht verdrängen.
 * Danach prüft run.mjs Lang & Schwarz. Höchstens `max` je Lauf und Quelle, die besten nach dem schwächeren Wert zuerst.
 */
import { excludedBy, inFocus } from '../auto-rotation/hard-filter.mjs';

export const RESTORE = { min: 67, single: 80, floor: 20, max: 20, minAtrp: 0.8, knife: 30, surge: { trash: { field: 'perf_w', min: 15, label: 'Woche' }, grave: { field: 'perf_1m', min: 30, label: 'Monat' } } };
export const keyOf = (c) => `${String(c.symbol ?? '').toUpperCase()}:${String(c.exchange ?? '').toUpperCase()}`;
const weaker = (r) => Math.min(r.score ?? 0, r.sub ?? 0), best = (r) => Math.max(r.score ?? 0, r.sub ?? 0);
const both = (r, R = RESTORE) => weaker(r) >= R.min;
const single = (r, R) => best(r) >= R.single && (r.sub == null || r.sub > R.floor) && r.score > R.floor;

/** Kurssprung → { pct, label } oder null. `source` = trash | grave; Sperrliste, Fokus und frische Daten gelten trotzdem. */
export function surge(c, source, { excl, focus, rules: R = RESTORE }) {
  const g = R.surge[source], pct = c.tv_data?.[g.field];
  if (c._stale || !Number.isFinite(pct) || pct < g.min || excludedBy(c, excl) || !inFocus(c, focus)) return null;
  return { pct: Math.round(pct * 10) / 10, label: g.label };
}
/** Grund, warum ein Titel nicht zurückkommt, oder null. `r` = rowOf(c). */
export function reject(c, r, { excl, focus, rules: R = RESTORE }) {
  const t = c.tv_data ?? {};
  if (c._stale) return 'keine Daten';
  if (excludedBy(c, excl)) return 'Sperrliste';
  if (!inFocus(c, focus)) return 'nicht im Fokus';
  if (r.score == null || r.proxy) return 'ohne echte Werte';
  if (!(t.atrp >= R.minAtrp)) return 'Kurs steht fast';
  const high = t.price_52w_high ?? t.price_52_week_high ?? t.high_52w;
  if (high > 0 && t.sma200 > 0 && t.close < t.sma200 && t.close <= high * (1 - R.knife / 100)) return 'fallendes Messer';
  if (!both(r, R) && !single(r, R)) return 'Werte zu schwach';
  return null;
}
export const rank = (list) => [...list].sort((a, b) => both(b.r) - both(a.r) || (both(a.r) ? weaker(b.r) - weaker(a.r) : best(b.r) - best(a.r)) || b.r.score + b.r.sub - a.r.score - a.r.sub || String(a.c.symbol).localeCompare(String(b.c.symbol)));

/** Friedhof einmal je Kalendermonat (Berlin), unabhängig davon, wie spät GitHub startet. */
export const monthOf = (d) => new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' }).slice(0, 7);
export const graveDue = (runs, now) => !(runs ?? []).some((x) => x.grave && monthOf(x.at) === monthOf(now));

const SUFFIX_EURONEXT = { FR: '.PA', NL: '.AS', BE: '.BR', PT: '.LS' };
/** Friedhof-Eintrag ("SYM:BÖRSE" → minimale Daten) → vollständiger Kandidat für die Inbox. */
export function revive(key, g, { suffixes, buildLinks, id, now }) {
  const i = key.lastIndexOf(':'), symbol = key.slice(0, i), exchange = key.slice(i + 1);
  const suffix = exchange === 'EURONEXT' ? SUFFIX_EURONEXT[String(g.isin ?? '').slice(0, 2)] ?? '.PA' : suffixes[exchange] ?? '';
  const yahoo_symbol = symbol.replace(/[._]/g, '-') + suffix;
  return { id, symbol, exchange, yahoo_symbol, isin: g.isin ?? null, name: g.name ?? symbol, sources: [], links: buildLinks({ exchange, symbol, yahooSymbol: yahoo_symbol }),
    workspace_state: 'new', notes: '', enrichment: null, first_discovered_at: now, last_updated_at: now };
}
