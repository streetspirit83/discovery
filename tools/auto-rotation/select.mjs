/**
 * Auto-Rotation Version 6 – reine Logik ohne I/O (seit 25.12.2026, Vorgaben David).
 *
 * Massgeblich sind nur der neue Score (Trade, bis 3 Monate) und die Substanz (Anlage, 2–3 Jahre) aus
 * `ui/lib/new-scores.js`. Beide bleiben getrennt, es gibt keinen Mischwert.
 *
 * Obergrenzen (`RULES.caps`): 600 Titel in der App, 130 in der Watchlist, 40 mit Auge. Sie sind Höchstwerte, kein
 * Soll: Unter den Mindestwerten der Gruppen bleiben Plätze frei. ETFs und geschützte Titel zählen mit, werden aber
 * nie verschoben oder gelöscht.
 *
 * Freie Watchlist-Plätze gehen an drei Gruppen (40/30/30 %):
 *   both      Score und Substanz im oberen Drittel, geordnet nach dem schwächeren der beiden Werte
 *   momentum  Score, Substanz nicht im untersten Fünftel (fehlt sie, z. B. Finanzwerte, zählt das nicht dagegen)
 *   substance Substanz, Score nicht im untersten Fünftel
 * Leere Plätze einer Gruppe gehen an die anderen.
 *
 * Puffer: vorhandene Watch-Titel bleiben bis zum doppelten Platzrang ihrer Gruppe, sehr starke Neue (bestes Viertel
 * der Plätze) haben Vorrang. Im Rückblick rund ein Zehntel der Wechsel der alten Regel.
 */
import { metricsOf } from '../../ui/lib/rankings-filter.js';
import { rangeAlarmOn } from '../../ui/lib/range-alarm.js';
import { newScores } from '../../ui/lib/new-scores.js';

export const RULES = {
  version: 6,
  caps: { total: 600, watch: 130, eye: 40 },
  shares: { both: 0.4, momentum: 0.3, substance: 0.3 },
  strong: 67,        // oberes Drittel
  floor: 20,         // unterstes Fünftel: bis hier ausgeschlossen
  minEntry: 50,      // Mindestwert der eigenen Gruppe (momentum: Score, substance: Substanz)
  stay: 2,           // vorhandene bleiben bis Rang = Plätze × stay
  enterStrong: 0.25, // Neue bis Rang = Plätze × enterStrong haben Vorrang
  eyeOffDays: 30,    // Auge von Hand entfernt: so lange kein automatisches
  trashDays: 14,     // Papierkorb → Friedhof
  restoreDays: 30,   // aus dem Papierkorb geholt: so lange nicht wieder gelöscht
};
export const SLOTS = ['both', 'momentum', 'substance'];

const r1 = (v) => (v == null ? null : Math.round(v * 10) / 10);
const bySym = (a, b) => String(a.symbol).localeCompare(String(b.symbol));
const daysSince = (iso, now) => { const t = Date.parse(iso ?? ''); return Number.isFinite(t) ? (now - t) / 864e5 : Infinity; };

/** Auge von Hand gesetzt? Alles ohne Herkunft (vor Version 6) gilt als von Hand. */
export const eyeManual = (c) => !!c.watch_flag && c.watch_src !== 'auto';

/** Schutzgründe. Ein automatisches Auge schützt nicht. */
export function protectionOf(c) {
  const why = [];
  if (c.in_portfolio || c.mk_entry != null || Number(c.mk_shares) > 0) why.push('Stern');
  if (eyeManual(c)) why.push('Auge');
  const manual = +c.range_override?.sup > 0 || +c.range_override?.res > 0;
  if ((Array.isArray(c.alerts) && c.alerts.some((a) => a && a.enabled !== false)) || rangeAlarmOn(c) || manual) why.push('Alarm');
  return why;
}

export function rowOf(c) {
  const m = metricsOf(c);
  const s = newScores(c);
  return {
    id: c.id, symbol: c.symbol, exchange: c.exchange ?? '', name: m?.name ?? c.name ?? c.symbol, bucket: c._bucket,
    sector: c.sector ?? null, protect: protectionOf(c),
    score: s.score?.total ?? null, sub: s.sub?.total ?? null, proxy: !!(s.score?.proxy || s.sub?.proxy),
    bias: m?.bias ?? null, overall: m?.overall ?? null, health: m?.health ?? null, roic: r1(m?.roic),
    eye: !!c.watch_flag, eye_auto: !!c.watch_flag && c.watch_src === 'auto', eye_off_at: c.watch_off_at ?? null,
    restored_at: c.restored_at ?? null, ls_ok: c._ls_ok ?? null, stale: !!c._stale,
  };
}

const weaker = (r) => (r.score == null || r.sub == null ? null : Math.min(r.score, r.sub));
const best = (r) => (r.score == null && r.sub == null ? null : Math.max(r.score ?? -1, r.sub ?? -1));

export const GROUPS = {
  both: { ok: (r, R) => r.score >= R.strong && r.sub != null && r.sub >= R.strong, key: weaker },
  momentum: { ok: (r, R) => r.score >= R.minEntry && (r.sub == null || r.sub > R.floor), key: (r) => r.score },
  substance: { ok: (r, R) => r.sub != null && r.sub >= R.minEntry && r.score > R.floor, key: (r) => r.sub },
};

/** Plätze mit Puffer füllen: sehr starke Neue → Bestand bis `stay` → Rest nach Rang. */
function pick(ranked, places, isOld, R) {
  const out = new Set();
  const take = (ok) => ranked.forEach((r, i) => { if (out.size < places && !out.has(r) && ok(r, i + 1)) out.add(r); });
  take((r, k) => !isOld(r) && k <= Math.floor(places * R.enterStrong));
  take((r, k) => isOld(r) && k <= places * R.stay);
  take(() => true);
  return ranked.filter((r) => out.has(r));
}

function pickWatch(free, places, R) {
  const taken = new Set(), chosen = { both: [], momentum: [], substance: [] };
  const rankedOf = (g) => free.filter((r) => !taken.has(r) && GROUPS[g].ok(r, R)).sort((a, b) => GROUPS[g].key(b) - GROUPS[g].key(a) || best(b) - best(a) || bySym(a, b));
  let left = places;
  for (const g of SLOTS) {
    const n = Math.min(left, Math.round(places * R.shares[g]));
    const ranked = rankedOf(g);
    ranked.forEach((r, i) => { r.ranks = { ...(r.ranks ?? {}), [g]: i + 1 }; });
    chosen[g] = pick(ranked, n, (r) => r.bucket === 'watch', R);
    chosen[g].forEach((r) => taken.add(r));
    left -= chosen[g].length;
  }
  // Leere Plätze: Bestand zuerst, dann reihum aus den übrigen Titeln der Gruppen.
  for (const old of [true, false]) {
    const rest = Object.fromEntries(SLOTS.map((g) => [g, rankedOf(g).filter((r) => !old || r.bucket === 'watch')]));
    while (left > 0) {
      let any = false;
      for (const g of SLOTS) {
        if (left <= 0) break;
        const r = rest[g].find((x) => !taken.has(x));
        if (!r) continue;
        chosen[g].push(r); taken.add(r); left--; any = true;
      }
      if (!any) break;
    }
  }
  for (const g of SLOTS) chosen[g].forEach((r) => { r.slot = g; r.rank = r.ranks?.[g] ?? null; });
  return SLOTS.flatMap((g) => chosen[g]);
}

/** Augen bis `caps.eye`: von Hand gesetzte zuerst, der Rest automatisch aus der neuen Watchlist. Stern-Titel nicht. */
function pickEyes(watchRows, manualCount, R, now) {
  const places = Math.max(0, R.caps.eye - manualCount);
  const pool = watchRows.filter((r) => !(r.eye && !r.eye_auto) && !r.protect.includes('Stern') && !r.stale && r.ls_ok !== false
    && weaker(r) != null && daysSince(r.eye_off_at, now) >= R.eyeOffDays)
    .sort((a, b) => weaker(b) - weaker(a) || best(b) - best(a) || bySym(a, b));
  return pick(pool, places, (r) => r.eye_auto, R);
}

/**
 * rows (aus rowOf, ohne ETFs, ohne hart Gelöschte) → Auswahl, Bewegungen, Augen und Papierkorb.
 * `fixed` = Titel ausserhalb der Auswahl, die in die Obergrenzen zählen: { watch, total, eyes } (ETFs, Export).
 */
export function select(rows, { rules: R = RULES, fixed = {}, now = Date.now() } = {}) {
  const protectedRows = rows.filter((r) => r.protect.length);
  const free = rows.filter((r) => !r.protect.length);
  // Vorhandene Watch-Titel ohne Daten bleiben liegen: fehlende Daten sind kein Grund für einen Abstieg.
  const keptNoData = free.filter((r) => r.bucket === 'watch' && (r.stale || r.score == null) && r.ls_ok !== false);
  const kept = new Set(keptNoData);
  const places = Math.max(0, R.caps.watch - protectedRows.length - keptNoData.length - (fixed.watch ?? 0));
  const watch = pickWatch(free.filter((r) => !kept.has(r) && !r.stale && r.ls_ok !== false), places, R);
  const chosen = new Set(watch);
  const leave = free.filter((r) => r.bucket === 'watch' && !chosen.has(r) && !kept.has(r));
  const pulled = protectedRows.filter((r) => r.bucket !== 'watch');

  const manual = rows.filter((r) => r.eye && !r.eye_auto).length + (fixed.eyes ?? 0);
  const eyes = pickEyes([...watch, ...protectedRows], manual, R, now);
  const eyeSet = new Set(eyes);

  // Obergrenze: Der schwächste Titel ausserhalb der Watchlist geht zuerst, gemessen am besseren der beiden Werte. Heute aus
  // der Watchlist Abgestiegene und Zurückgeholte bleiben. Inbox-Titel ohne Daten warten dort und zählen mit.
  const outside = free.filter((r) => !chosen.has(r) && r.bucket !== 'watch');
  const total = rows.length + (fixed.total ?? 0);
  const removable = outside.filter((r) => daysSince(r.restored_at, now) >= R.restoreDays)
    .sort((a, b) => (best(a) ?? 999) - (best(b) ?? 999) || bySym(a, b));
  const overflow = removable.filter((r) => best(r) != null && !r.stale).slice(0, Math.max(0, total - R.caps.total));
  const over = new Set(overflow);
  return {
    places, watch, protectedRows, kept_no_data: keptNoData, leave, pulled, overflow,
    enter: watch.filter((r) => r.bucket !== 'watch'),
    toArchive: outside.filter((r) => r.bucket === 'inbox' && !over.has(r) && !r.stale),
    eyes, eyes_manual: manual, eyes_on: eyes.filter((r) => !r.eye), eyes_off: rows.filter((r) => r.eye_auto && !eyeSet.has(r)),
    total_after: total - overflow.length,
    cutoff: Object.fromEntries(SLOTS.map((g) => { const v = watch.filter((r) => r.slot === g).map(GROUPS[g].key); return [g, v.length ? Math.min(...v) : null]; })),
  };
}

const num = (v) => (v == null ? '–' : String(Math.round(v)));
const values = (r) => `Score ${num(r.score)}, Substanz ${num(r.sub)}`;
export const SLOT_NAME = { both: 'Beides', momentum: 'Momentum', substance: 'Substanz' };

export const whyEnter = (r) => `${SLOT_NAME[r.slot]}, Rang ${r.rank ?? '–'}: ${values(r)}`;
export function whyLeave(r) {
  if (r.ls_ok === false) return 'Kein Kurs bei Lang & Schwarz abrufbar';
  return `${values(r)}: kein Platz mehr unter den Besten`;
}
export const whyOverflow = (r) => `Obergrenze: ${values(r)}`;
