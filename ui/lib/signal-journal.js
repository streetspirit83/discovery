/**
 * AP6 · Erfolgsmessung (seit 21.12.2026, Jonas): Signal-Journal. Rein, ohne I/O.
 *
 * Der Monitor-Lauf legt je sauberem Handelstag einen Eintrag an und misst ältere nach:
 *  - Ampel des Morgens (`market_day.days`) gegen den S&P 500: Basis = Vortagesschluss, also genau ab der Ampel.
 *  - Momentum-Einstieg der Watchlist nach Stufe (stark · gut · nahe · lauert) gegen den Rest der Watchlist
 *    (gleichgewichtet) und gegen den S&P 500. Basis = Schluss des Tages.
 * Horizonte 5 / 21 / 63 Handelstage (NYSE-Kalender), Ampel zusätzlich 1 Tag. Gemessen wird beim ersten Lauf, an dem der
 * Horizont erreicht ist (`at`, `elapsed`); Titel, die Watchlist und Archiv verlassen haben, fehlen (`covered`).
 * Gespeichert im monitor-Blob (`journal`, 90 Einträge), die Auswertung (`journalSummary`) im market-Blob `signal_measure`.
 */
export const SJ = { horizons: [5, 21, 63], keep: 90, groups: ['strong', 'good', 'near', 'lurk'] };
export const SJ_LABEL = { strong: 'ME stark', good: 'ME gut', near: 'ME nahe', lurk: 'ME lauert', rest: 'übrige Watchlist' };

const num = (v) => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
const r2 = (v) => (v == null ? null : Math.round(v * 100) / 100);
const pct = (now, base) => (now > 0 && base > 0 ? (now / base - 1) * 100 : null);
const median = (v) => { const s = v.filter((x) => x != null).sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };
const mean = (v) => { const s = v.filter((x) => x != null); return s.length ? s.reduce((a, b) => a + b, 0) / s.length : null; };
export const sjKey = (c) => `${String(c.symbol ?? '').toUpperCase()}:${String(c.exchange ?? '').toUpperCase()}`;

/**
 * Eintrag eines Tages. `watch` = Watchlist-Titel {symbol, exchange, close}, `levelOf(c)` = ME-Stufe
 * ('strong'|'good'|'near'|'lurk'|…), `ampel` = Morgen-Ampel dieses Tages (oder null), `spx` = {close, change}.
 */
export function journalEntry({ day, watch = [], levelOf = () => null, ampel = null, spx = null, meVersion = 1 }) {
  const groups = { strong: [], good: [], near: [], lurk: [], rest: [] };
  for (const c of watch) {
    const close = num(c.close);
    if (!(close > 0)) continue;
    const lv = levelOf(c);
    (groups[SJ.groups.includes(lv) ? lv : 'rest']).push([sjKey(c), r2(close) ?? close]);
  }
  const sc = num(spx?.close), ch = num(spx?.change);
  return {
    day,
    spx: sc,
    spx_prev: sc > 0 && ch != null ? r2(sc / (1 + ch / 100)) : null,
    ampel: ampel?.light ? { light: ampel.light, score: ampel.score ?? null, quality: ampel.quality ?? null, version: ampel.version ?? 1 } : null,
    groups,
    me_v: meVersion,
    m: {},
  };
}

/** Upsert je Tag, neueste zuerst, höchstens `SJ.keep`. Ein schon gemessener Eintrag behält seine Messungen. */
export function journalAdd(journal = [], entry) {
  const old = journal.find((e) => e.day === entry.day);
  const next = [{ ...entry, m: old?.m ?? entry.m ?? {} }, ...journal.filter((e) => e.day !== entry.day)];
  return next.sort((a, b) => (a.day < b.day ? 1 : -1)).slice(0, SJ.keep);
}

/**
 * Misst alle fälligen Horizonte nach. `closes` = Map Schlüssel → aktueller Schluss, `spx` = aktueller S&P-500-Schluss,
 * `daysBetween(a, b)` = Handelstage zwischen zwei Tagen. Liefert ein neues Journal und die Zahl neuer Messungen.
 */
export function journalMeasure(journal = [], { day, closes, spx, daysBetween }) {
  let added = 0;
  const out = journal.map((e) => {
    if (e.day >= day) return e;
    const elapsed = daysBetween(e.day, day);
    const m = { ...(e.m ?? {}) };
    const hs = [...(e.ampel && !m.a1 && elapsed >= 1 ? [1] : []), ...SJ.horizons.filter((h) => !m[`h${h}`] && elapsed >= h)];
    for (const h of hs) {
      if (h === 1) {                                     // Ampel-Tag: Vortagesschluss → Schluss des Ampel-Tages
        const r = pct(e.spx, e.spx_prev);
        if (r != null) { m.a1 = { r: r2(r), at: day }; added++; }
        continue;
      }
      const res = { at: day, elapsed, spx: r2(pct(spx, e.spx)), spx_a: r2(pct(spx, e.spx_prev)) };
      for (const [g, list] of Object.entries(e.groups ?? {})) {
        const rs = list.map(([k, base]) => pct(closes.get(k), base));
        const got = rs.filter((x) => x != null);
        res[g] = { n: list.length, covered: got.length, mean: r2(mean(got)), median: r2(median(got)),
          hit: got.length ? r2((got.filter((x) => x > 0).length / got.length) * 100) : null };
      }
      m[`h${h}`] = res;
      added++;
    }
    return hs.length ? { ...e, m } : e;
  });
  return { journal: out, added };
}

/**
 * Auswertung für die App: je Horizont und Gruppe Ø der Tagesmittel, Überrendite gegen die übrige Watchlist und den
 * S&P 500, Anteil der Tage, an denen die Gruppe die übrige Watchlist schlug. Ampel: S&P 500 je Farbe nach 1/5/21/63 T.
 */
export function journalSummary(journal = [], { day = null } = {}) {
  const groups = {};
  // ME-Stufen nur aus der neuesten Rechenfassung, sonst mischt die Auswertung zwei Indikatoren.
  const meV = Math.max(1, ...journal.map((e) => e.me_v ?? 1)), current = journal.filter((e) => (e.me_v ?? 1) === meV);
  for (const h of SJ.horizons) {
    const rows = current.map((e) => e.m?.[`h${h}`]).filter(Boolean);
    groups[h] = {};
    for (const g of [...SJ.groups, 'rest']) {
      const pts = rows.filter((r) => r[g]?.covered > 0 && r[g].mean != null);
      const ex = pts.map((r) => (r.rest?.mean != null ? r[g].mean - r.rest.mean : null)).filter((x) => x != null);
      const exS = pts.map((r) => (r.spx != null ? r[g].mean - r.spx : null)).filter((x) => x != null);
      groups[h][g] = {
        days: pts.length, titles: pts.reduce((s, r) => s + r[g].covered, 0),
        mean: r2(mean(pts.map((r) => r[g].mean))),
        hit: r2(mean(pts.map((r) => r[g].hit))),
        vs_rest: g === 'rest' ? null : r2(mean(ex)),
        beat_rest: g === 'rest' || !ex.length ? null : r2((ex.filter((x) => x > 0).length / ex.length) * 100),
        vs_spx: r2(mean(exS)),
      };
    }
  }
  const ampel = {};
  for (const light of ['green', 'yellow', 'red']) {
    const es = journal.filter((e) => e.ampel?.light === light);
    ampel[light] = { days: es.length };
    for (const h of [1, ...SJ.horizons]) {
      const rs = es.map((e) => (h === 1 ? e.m?.a1?.r : e.m?.[`h${h}`]?.spx_a)).filter((x) => x != null);
      ampel[light][`r${h}`] = rs.length ? { n: rs.length, mean: r2(mean(rs)), hit: r2((rs.filter((x) => x > 0).length / rs.length) * 100) } : null;
    }
  }
  const measured = journal.filter((e) => Object.keys(e.m ?? {}).length).length;
  return { day, at: new Date().toISOString(), entries: journal.length, measured, first: journal.at(-1)?.day ?? null, me_version: meV, me_since: current.at(-1)?.day ?? null, horizons: SJ.horizons, groups, ampel };
}
