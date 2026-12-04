/**
 * Harte Kriterien der Auto-Rotation – reine Logik ohne I/O (seit 03.12.2026).
 *
 * 1. Ausgeschlossene Sub-Sektoren (exclusions.json) – alle Buckets. Treffer werden gelöscht und gesperrt
 *    (Tombstone, die Adapter bringen sie nicht zurück; ebenso „nicht bei LS“). Geschützte Titel (Stern/Auge/Alarm) bleiben und
 *    stehen nur im Bericht.
 * 2. Nur Inbox, jeder Treffer = löschen (ATH, Finanzlage, Bias ohne Sperre – die Werte ändern sich):
 *    - ATH-Nähe: Das Monatshoch lag höchstens `ath.maxGapPct` % unter dem Allzeithoch UND der Kurs ist im
 *      Monat gestiegen (Annäherung). Sonst raus.
 *    - Finanzlage: ROIC negativ UND FCF-Marge negativ UND (Verschuldung/EBITDA > 4, EBITDA negativ oder
 *      Health < 30). Finanzwerte (sector Finance) ausgenommen – FCF und ROIC sagen dort wenig.
 *    - Bias: Bias ≤ −50 bei Score < 40.
 *    - Lang & Schwarz: per ISIN-Suche nicht gelistet (nicht über Trade Republic handelbar).
 *    Fehlt ein Wert, greift das jeweilige Kriterium nicht: fehlende Daten sind kein Löschgrund.
 * Wer die Inbox-Kriterien besteht und nicht in die Watchlist kommt, wandert ins Archiv (run.mjs).
 */
import { readFileSync } from 'node:fs';
import { metricsOf } from '../../ui/lib/rankings-filter.js';

export const HARD = {
  version: 1,
  ath: { maxGapPct: 25 },
  finance: { maxDebtEbitda: 4, minHealth: 30 },
  bias: { max: -50, maxOverall: 40 },
};

export function loadExclusions(url = new URL('./exclusions.json', import.meta.url)) {
  const j = JSON.parse(readFileSync(url, 'utf8'));
  const map = new Map();
  for (const [group, list] of Object.entries(j.groups ?? {})) for (const s of list) map.set(String(s).trim().toLowerCase(), group);
  return map;
}

/** → { group, sub_sector } | null */
export function excludedBy(c, excl) {
  const sub = String(c.sub_sector ?? c.tv_data?.industry ?? '').trim();
  const group = sub ? excl.get(sub.toLowerCase()) : null;
  return group ? { group, sub_sector: sub } : null;
}

const n = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const r1 = (v) => (v == null ? null : Math.round(v * 10) / 10);

/** ATH-Nähe im letzten Monat mit Annäherung. → { ok, gap_1m, perf_1m } | null (ohne Daten) */
export function athCheck(c, rules = HARD) {
  const tv = c.tv_data ?? {};
  const ath = n(tv.high_all), hi1 = n(tv.high_1m) ?? n(tv.close), perf = n(tv.perf_1m);
  if (!(ath > 0) || !(hi1 > 0) || perf == null) return null;
  const gap = Math.max(0, (1 - hi1 / ath) * 100);
  return { ok: gap <= rules.ath.maxGapPct && perf > 0, gap_1m: r1(gap), perf_1m: r1(perf) };
}

export function financeKnockout(c, m, rules = HARD) {
  if (!m || c.sector === 'Finance') return false;
  if (m.roic == null || m.fcf_margin == null) return false;
  const debtBad = m.debt_ebitda != null && (m.debt_ebitda > rules.finance.maxDebtEbitda || m.debt_ebitda < 0);
  const healthBad = m.health != null && m.health < rules.finance.minHealth;
  return m.roic < 0 && m.fcf_margin < 0 && (debtBad || healthBad);
}

/** Inbox-Prüfung ohne LS. → Liste der Gründe (leer = besteht). */
export function inboxReasons(c, rules = HARD) {
  const m = metricsOf(c);
  const why = [];
  const ath = athCheck(c, rules);
  if (ath && !ath.ok) {
    why.push(ath.gap_1m > rules.ath.maxGapPct
      ? `ATH: Monatshoch ${String(ath.gap_1m).replace('.', ',')} % unter Allzeithoch (erlaubt ${rules.ath.maxGapPct} %)`
      : `ATH: keine Annäherung (1M ${String(ath.perf_1m).replace('.', ',')} %)`);
  }
  if (financeKnockout(c, m, rules)) {
    why.push(`Finanzlage: ROIC ${Math.round(m.roic)} %, FCF-Marge ${Math.round(m.fcf_margin)} %, ${m.debt_ebitda != null ? `Schulden/EBITDA ${r1(m.debt_ebitda)}` : `Health ${Math.round(m.health)}`}`);
  }
  if (m?.bias != null && m?.overall != null && m.bias <= rules.bias.max && m.overall < rules.bias.maxOverall) {
    why.push(`Bias ${Math.round(m.bias)} bei Score ${Math.round(m.overall)}`);
  }
  return why;
}

const ISIN_RE = /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/;
/** LS-Handelbarkeit: true (gelistet) · false (ISIN bei LS nicht gefunden) · null (unklar: keine ISIN, Netzfehler). */
export async function lsTradable(c, fetchImpl = fetch) {
  if (c.tr_check?.ls_id || c.ls_quote?.instrument_id || c.tr_check?.tradable === true) return true;
  const isin = String(c.isin ?? c.tv_data?.isin ?? '').trim().toUpperCase();
  if (!ISIN_RE.test(isin)) return null;
  try {
    const res = await fetchImpl(`https://www.ls-tc.de/_rpc/json/.lstc/instrument/search/main?q=${encodeURIComponent(isin)}&localeId=2`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!res.ok) return null;
    const arr = JSON.parse(await res.text());
    if (!Array.isArray(arr)) return null;
    return arr.some((x) => String(x.isin ?? '').toUpperCase() === isin);
  } catch { return null; }
}
