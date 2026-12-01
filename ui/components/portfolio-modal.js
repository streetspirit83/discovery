/**
 * Portfolio (seit 01.12.2026) – die Portfolio-Ansicht der Merkliste 1:1 in der Discovery.
 *
 * Nur lesen: Die Merkliste bleibt das Trading-Tagebuch (Käufe/Verkäufe, Archiv, Ziele). Dieses
 * Fenster liest ihren `main`-Blob über den bestehenden Merkliste-Import und zeichnet dieselben
 * Grafiken wie dort (Code der Abschnitte unverändert aus merkliste-app/app.js übernommen):
 * Reiter „Performance“ (Gesamt + Treemap, Performance vs. Ziel, ETF/Aktie-Split, P/L je
 * Position, RSI · Sentiment Matrix, Strategie-Mix) und „Archiv“ (realisierte Verkäufe, CSV).
 * Abweichungen: Kurs = LS-Kurs der Discovery, sonst der Merkliste-Kurs; die Ziel-Felder sind
 * Anzeige statt Eingabe (gepflegt wird in der Merkliste, Strategie-Ziele liegen dort lokal im
 * Browser, hier gelten 50/30/20); Tippen auf ein Symbol öffnet das Detail-Sheet, der Knopf
 * „Merkliste“ springt dorthin (`#t=SYMBOL` öffnet dort das Bearbeiten-Fenster mit Trades).
 * Läuft im Shadow DOM wie Watch Ranges, damit das CSS der Merkliste unverändert bleiben kann
 * (portfolio-modal.css).
 */
import { icons } from '../lib/icons.js?v=20261123a';
import { portfolioRows, archiveEntries, STRATEGY_TARGETS_DEFAULT } from '../lib/portfolio-calc.js?v=20261201a';

const CSS_URL = new URL('./portfolio-modal.css?v=20261201a', import.meta.url).href;
export const MERKLISTE_URL = 'https://merkliste-app.netlify.app/';

/* Formatierung wie in der Merkliste */
const numFmt = (v, d = 2) => (v == null || isNaN(v)) ? "—"
  : Number(v).toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });
const signCls = v => v == null ? "" : (v > 0 ? "pos" : v < 0 ? "neg" : "dim");
function signedNum(v, decimals = 0, unit = "") { return v == null ? "—" : `${v >= 0 ? "+" : ""}${numFmt(v, decimals)}${unit}`; }
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STRATEGY_TARGETS = STRATEGY_TARGETS_DEFAULT;

/* ════ Ab hier: Abschnitte aus merkliste-app/app.js ════ */
/* ── 21-day momentum vs. target ──
   Bar = performance since entry (entry → current price); vertical marker = per-position
   target (default 20 %, in der Merkliste gepflegt). Anchor for the holding window is the last buy date;
   the bar stays greyed until ≥ PF_MOM_HOLD_MIN trading days have elapsed. */
const PF_MOM_HOLD_MIN = 21;
const PF_MOM_TARGET_DEFAULT = 20;

function _lastBuyDate(trades) {
  const dates = (trades || []).filter(tr => tr.type === "buy" && tr.date).map(tr => tr.date);
  return dates.length ? dates.sort().pop() : null;
}

function _tradingDaysSince(dateStr) {
  if (!dateStr) return null;
  const start = new Date(dateStr + "T00:00:00");
  if (isNaN(start)) return null;
  const today = new Date();
  let count = 0;
  const d = new Date(start);
  while (d < today) {
    const wd = d.getDay();
    if (wd !== 0 && wd !== 6) count++;
    d.setDate(d.getDate() + 1);
  }
  return count;
}

function pfMomentumBars(positions) {
  const rows = [...positions]
    .filter(t => t.performance_pct != null)
    .sort((a, b) => (b.performance_pct || 0) - (a.performance_pct || 0));
  if (!rows.length) return "";

  const targetOf = t => (t.target_pct != null ? t.target_pct : PF_MOM_TARGET_DEFAULT);
  const perfs  = rows.map(t => t.performance_pct);
  const maxPos = Math.max(PF_MOM_TARGET_DEFAULT, ...rows.map(targetOf), ...perfs.filter(v => v > 0));
  const maxNeg = Math.max(0, ...perfs.filter(v => v < 0).map(v => -v));
  const span   = (maxNeg + maxPos) || 1;
  const zeroPct = maxNeg / span * 100;

  return `<div class="pf-section">
    <div class="pf-section__title">Performance vs. Ziel <span class="pf-mom-note">21T · ab letztem Kauf</span></div>
    <div class="pf-mom">
      ${rows.map(t => {
        const perf   = t.performance_pct;
        const target = targetOf(t);
        const held   = _tradingDaysSince(_lastBuyDate(t.trades));
        const active = held != null && held >= PF_MOM_HOLD_MIN;
        const barCls = !active ? "pf-mom-bar--muted" : (perf >= 0 ? "pos" : "neg");
        const barW   = Math.abs(perf) / span * 100;
        const barLeft = perf >= 0 ? zeroPct : zeroPct - barW;
        const markerLeft = zeroPct + target / span * 100;
        const valCls = active ? signCls(perf) : "dim";
        const heldTxt = held == null ? "kein Kaufdatum hinterlegt" : `${held}/${PF_MOM_HOLD_MIN} Handelstage gehalten`;
        return `<div class="pf-mom-row" data-sym="${esc(t.symbol)}" title="${heldTxt}">
          <span class="pf-mom-sym">${t.symbol}</span>
          <div class="pf-mom-track">
            <div class="pf-mom-zero" style="left:${zeroPct.toFixed(2)}%"></div>
            <div class="pf-mom-bar ${barCls}" style="left:${barLeft.toFixed(2)}%;width:${Math.max(barW, 0.4).toFixed(2)}%"></div>
            <div class="pf-mom-marker" style="left:${markerLeft.toFixed(2)}%"></div>
          </div>
          <span class="pf-mom-val ${valCls}">${signedNum(perf, 1, "%")}</span>
          <span class="pf-mom-target"><span class="pf-mom-target-lbl">Ziel</span><span class="pf-mom-tval">${target}</span>%</span>
        </div>`;
      }).join("")}
    </div>
  </div>`;
}

function pfWaterfall(positions) {
  const sorted = [...positions].sort((a, b) => (b.position_pl_abs || 0) - (a.position_pl_abs || 0));
  const maxAbs = Math.max(...sorted.map(t => Math.abs(t.position_pl_abs || 0)), 0.01);
  return `<div class="pf-section">
    <div class="pf-section__title">P/L je Position</div>
    <div class="pf-waterfall">
      ${sorted.map(t => {
        const pl = t.position_pl_abs;
        const w  = pl != null ? Math.max(2, Math.round(Math.abs(pl) / maxAbs * 100)) : 0;
        return `<div class="pf-wf-row" data-sym="${esc(t.symbol)}">
          <span class="pf-wf-sym">${t.symbol}</span>
          <div class="pf-wf-track">
            <div class="pf-wf-bar ${signCls(pl)}" style="width:${w}%"></div>
          </div>
          <span class="pf-wf-val ${signCls(pl)}">${signedNum(pl, 0, "€")}</span>
        </div>`;
      }).join("")}
    </div>
  </div>`;
}

function pfScatterMatrix(positions) {
  const pts = positions.filter(t => t.rsi != null && t.sentiment_score != null);
  if (!pts.length) return "";
  const W = 320, H = 190;
  const PL = 28, PR = 12, PT = 16, PB = 28;
  const iW = W - PL - PR, iH = H - PT - PB;
  const toX = s  => PL + ((Math.max(-1, Math.min(1, s)) + 1) / 2) * iW;
  const toY = r  => PT + (1 - Math.max(0, Math.min(100, r)) / 100) * iH;
  const qx  = toX(0), y70 = toY(70), y30 = toY(30);
  const quadLabels = [
    { x: PL + iW * 0.76, y: PT + 10, txt: "Stark & Heiß" },
    { x: PL + iW * 0.24, y: PT + 10, txt: "Überkauft" },
    { x: PL + iW * 0.76, y: H - PB - 6, txt: "Kaufzone" },
    { x: PL + iW * 0.24, y: H - PB - 6, txt: "Schwach" },
  ];
  const dots = pts.map(t => {
    const cx = toX(t.sentiment_score), cy = toY(t.rsi);
    const fill = t.performance_pct == null ? "var(--muted)" : t.performance_pct >= 0 ? "var(--pos)" : "var(--neg)";
    const labelX = cx + 7, labelY = cy + 3;
    return `<g>
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5" fill="${fill}" opacity=".85"/>
      <text x="${labelX.toFixed(1)}" y="${labelY.toFixed(1)}" font-size="9" font-family="DM Sans,sans-serif" fill="var(--text)">${t.symbol}</text>
    </g>`;
  }).join("");
  return `<div class="pf-section">
    <div class="pf-section__title">RSI · Sentiment Matrix</div>
    <div class="pf-scatter-wrap">
      <svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block">
        <rect x="${PL}" y="${PT}" width="${qx - PL}" height="${y70 - PT}" fill="var(--neg)" opacity=".04"/>
        <rect x="${qx}" y="${PT}" width="${PL + iW - qx}" height="${y70 - PT}" fill="var(--pos)" opacity=".06"/>
        <rect x="${PL}" y="${y30}" width="${qx - PL}" height="${PT + iH - y30}" fill="var(--muted)" opacity=".04"/>
        <rect x="${qx}" y="${y30}" width="${PL + iW - qx}" height="${PT + iH - y30}" fill="var(--accent)" opacity=".05"/>
        <line x1="${qx.toFixed(1)}" y1="${PT}" x2="${qx.toFixed(1)}" y2="${PT + iH}" stroke="var(--border)" stroke-width="1"/>
        <line x1="${PL}" y1="${y70.toFixed(1)}" x2="${PL + iW}" y2="${y70.toFixed(1)}" stroke="var(--border)" stroke-width="1" stroke-dasharray="3 3"/>
        <line x1="${PL}" y1="${y30.toFixed(1)}" x2="${PL + iW}" y2="${y30.toFixed(1)}" stroke="var(--border)" stroke-width="1" stroke-dasharray="3 3"/>
        <text x="${PL - 4}" y="${y70.toFixed(1)}" font-size="8" text-anchor="end" dominant-baseline="middle" fill="var(--muted)">70</text>
        <text x="${PL - 4}" y="${y30.toFixed(1)}" font-size="8" text-anchor="end" dominant-baseline="middle" fill="var(--muted)">30</text>
        <text x="${PL}" y="${H - 4}" font-size="8" fill="var(--muted)">Bearish</text>
        <text x="${PL + iW}" y="${H - 4}" font-size="8" text-anchor="end" fill="var(--muted)">Bullish</text>
        ${quadLabels.map(l => `<text x="${l.x.toFixed(1)}" y="${l.y.toFixed(1)}" font-size="8" text-anchor="middle" fill="var(--muted)" opacity=".5">${l.txt}</text>`).join("")}
        ${dots}
      </svg>
    </div>
  </div>`;
}

function pfStrategySplit(allPortfolio) {
  const STRATS  = ["long", "swing", "breakout"];
  const LABELS  = { long: "Long", swing: "Swing", breakout: "Contrarian" };
  const COLORS  = { long: "#3A82C4", swing: "#6EC6E6", breakout: "#9B6DFF" };
  const targets = { long: 50, swing: 30, breakout: 20, ...STRATEGY_TARGETS };
  const values  = { long: 0, swing: 0, breakout: 0 };
  allPortfolio.forEach(t => { if (t.priority in values) values[t.priority] += t.position_value || 0; });
  const totalVal = Object.values(values).reduce((s, v) => s + v, 0) || 1;

  // donut
  const CX = 56, CY = 56, RO = 46, RI = 26;
  let angle = -Math.PI / 2;
  const arc = (pct) => {
    const a = pct * 2 * Math.PI;
    const end = angle + a;
    const x1o = CX + RO * Math.cos(angle), y1o = CY + RO * Math.sin(angle);
    const x2o = CX + RO * Math.cos(end),   y2o = CY + RO * Math.sin(end);
    const x1i = CX + RI * Math.cos(angle), y1i = CY + RI * Math.sin(angle);
    const x2i = CX + RI * Math.cos(end),   y2i = CY + RI * Math.sin(end);
    const lg  = a > Math.PI ? 1 : 0;
    const d   = pct < 0.002 ? "" :
      `M${x1i.toFixed(1)},${y1i.toFixed(1)} L${x1o.toFixed(1)},${y1o.toFixed(1)} A${RO},${RO},0,${lg},1,${x2o.toFixed(1)},${y2o.toFixed(1)} L${x2i.toFixed(1)},${y2i.toFixed(1)} A${RI},${RI},0,${lg},0,${x1i.toFixed(1)},${y1i.toFixed(1)} Z`;
    angle = end;
    return d;
  };
  const paths = STRATS.map(s => ({ s, d: arc(values[s] / totalVal), color: COLORS[s] }));
  const donut = `<svg viewBox="0 0 112 112" width="112" height="112" style="flex-shrink:0">
    ${paths.map(p => p.d ? `<path d="${p.d}" fill="${p.color}" opacity=".85"/>` : "").join("")}
    <text x="${CX}" y="${CY - 5}" text-anchor="middle" font-size="11" font-weight="700" font-family="DM Mono,monospace" fill="var(--text)">${numFmt(totalVal, 0)}</text>
    <text x="${CX}" y="${CY + 10}" text-anchor="middle" font-size="8" font-family="DM Sans,sans-serif" fill="var(--muted)">€ investiert</text>
  </svg>`;

  const rows = STRATS.map(s => {
    const actual  = Math.round((values[s] / totalVal) * 100);
    const tgt     = targets[s] || 0;
    const diff    = actual - tgt;
    const diffCls = diff > 5 ? "pos" : diff < -5 ? "neg" : "dim";
    return `<div class="pf-split__row">
      <span class="pf-split__lbl" style="color:${COLORS[s]}">${LABELS[s]}</span>
      <div class="pf-split__bars">
        <div class="pf-split__bar-wrap">
          <div class="pf-split__bar" style="width:${actual}%;background:${COLORS[s]}"></div>
          <span class="pf-split__pct">${actual}%</span>
          <span class="pf-split__diff ${diffCls}" title="Abweichung vom Ziel">${diff >= 0 ? "+" : ""}${diff}%</span>
        </div>
        <div class="pf-split__bar-wrap pf-split__bar-wrap--target">
          <div class="pf-split__bar pf-split__bar--target" style="width:${tgt}%;background:${COLORS[s]}"></div>
          <span class="pf-split__pct--target">Ziel ${tgt}%</span>
        </div>
      </div>
    </div>`;
  }).join("");

  return `<div class="pf-section">
    <div class="pf-section__title">Strategie-Mix</div>
    <div class="pf-split">
      <div class="pf-split__donut">${donut}</div>
      <div class="pf-split__detail">${rows}</div>
    </div>
  </div>`;
}



function _pfTreemapSVG(positions, filter) {
  const filtered = filter === "all" ? positions : positions.filter(t => (t.asset_type || "").toLowerCase() === filter.toLowerCase());
  if (!filtered.length) return `<div class="an-empty">Keine Positionen für „${filter}"</div>`;
  const W = 340, H = 160;
  const treemap = buildTreemap(filtered, W, H);
  return `<svg class="pf-treemap" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
    ${treemap.map(r => {
      const perf = r.performance_pct;
      const val  = r.position_value;
      const fill = perf == null ? "var(--border)" : perf >= 0 ? `rgba(53,133,53,${Math.min(0.2 + Math.abs(perf)/20, 0.9)})` : `rgba(239,66,66,${Math.min(0.2 + Math.abs(perf)/20, 0.9)})`;
      const fw = r.x2 - r.x1, fh = r.y2 - r.y1;
      return `<g data-sym="${esc(r.symbol)}">
        <rect x="${r.x1+1}" y="${r.y1+1}" width="${fw-2}" height="${fh-2}" rx="4" fill="${fill}" stroke="var(--bg)" stroke-width="2"/>
        ${fw > 40 && fh > 22 ? `<text x="${r.x1+fw/2}" y="${r.y1+fh/2-5}" text-anchor="middle" dominant-baseline="middle" fill="var(--text)" font-size="${Math.min(fw/6,13)}" font-weight="700" font-family="DM Sans,sans-serif">${r.symbol}</text>` : ""}
        ${fw > 40 && fh > 36 ? `<text x="${r.x1+fw/2}" y="${r.y1+fh/2+10}" text-anchor="middle" dominant-baseline="middle" fill="var(--text)" font-size="${Math.min(fw/7,10)}" font-family="DM Mono,monospace">${val != null ? numFmt(val, 0) + "€" : "—"}</text>` : ""}
      </g>`;
    }).join("")}
  </svg>`;
}

function _pfAssetStackedBar(positions) {
  const total = positions.reduce((s, t) => s + (t.position_value || 0), 0);
  if (!total) return "";
  const groups = new Map();
  positions.forEach(t => {
    const key = t.asset_type || "Sonstige";
    groups.set(key, (groups.get(key) || 0) + (t.position_value || 0));
  });
  const COLORS = { "ETF": "#3A82C4", "Aktie": "#6EC6E6", "Sonstige": "#9B6DFF" };
  const DEFAULT_COLORS = ["#F59E0B","#10B981","#EC4899","#EF4444","#8B5CF6"];
  let ci = 0;
  const segments = [...groups.entries()].sort((a, b) => b[1] - a[1]).map(([label, val]) => {
    const pct = (val / total) * 100;
    const color = COLORS[label] || DEFAULT_COLORS[ci++ % DEFAULT_COLORS.length];
    return { label, val, pct, color };
  });

  const bar = segments.map(s =>
    `<div class="pf-sbar__seg" style="width:${s.pct.toFixed(2)}%;background:${s.color}" title="${s.label}: ${s.pct.toFixed(1)}% · ${numFmt(s.val, 0)}€"></div>`
  ).join("");

  const legend = segments.map(s =>
    `<div class="pf-sbar__leg">
      <span class="pf-sbar__dot" style="background:${s.color}"></span>
      <span class="pf-sbar__lbl">${s.label}</span>
      <span class="pf-sbar__pct">${s.pct.toFixed(1)}%</span>
      <span class="pf-sbar__val dim">${numFmt(s.val, 0)}€</span>
    </div>`
  ).join("");

  return `<div class="pf-section">
    <div class="pf-section__title">ETF / Aktie Split</div>
    <div class="pf-sbar">${bar}</div>
    <div class="pf-sbar__legends">${legend}</div>
  </div>`;
}

function buildTreemap(positions, W, H) {
  const total = positions.reduce((s, t) => s + Math.max(t.position_value || 0, 0.01), 0);
  const items = positions.map(t => ({ ...t, area: (Math.max(t.position_value||0,0.01)/total)*W*H }))
    .sort((a,b) => b.area - a.area);
  const rects = [];
  squarify(items, { x1:0, y1:0, x2:W, y2:H }, rects);
  return rects;
}
function squarify(items, box, out) {
  if (!items.length) return;
  const bw = box.x2 - box.x1, bh = box.y2 - box.y1;
  const totalArea = items.reduce((s,i) => s + i.area, 0);
  let row = [], rowArea = 0;
  const ratio = (row, w) => {
    const a = row.reduce((s,i) => s + i.area, 0);
    const maxA = Math.max(...row.map(i => i.area));
    const minA = Math.min(...row.map(i => i.area));
    return Math.max((w*w*maxA)/(a*a), (a*a)/(w*w*minA));
  };
  const horiz = bw >= bh;
  const w = horiz ? bh : bw;
  let i = 0;
  while (i < items.length) {
    const next = [...row, items[i]];
    if (row.length && ratio(next, w) > ratio(row, w)) break;
    row = next; rowArea += items[i].area; i++;
  }
  // lay out row
  const frac = rowArea / totalArea;
  let pos = horiz ? box.y1 : box.x1;
  const rowEnd = horiz ? box.x1 + bw * frac : box.y1 + bh * frac;
  for (const item of row) {
    const itemFrac = item.area / rowArea;
    const s = (horiz ? bh : bw) * itemFrac;
    const r = horiz
      ? { x1: pos, y1: box.y1, x2: pos + (rowEnd-box.x1), y2: box.y1 + bh * (item.area/rowArea) * (row.length) }
      : { x1: box.x1, y1: pos, x2: box.x1 + bw * (item.area/rowArea) * (row.length), y2: pos + (rowEnd-box.y1) };
    // simpler slice layout
    if (horiz) {
      const cellH = bh * (item.area / rowArea);
      out.push({ ...item, x1: box.x1, y1: pos, x2: rowEnd, y2: pos + cellH });
      pos += cellH;
    } else {
      const cellW = bw * (item.area / rowArea);
      out.push({ ...item, x1: pos, y1: box.y1, x2: pos + cellW, y2: rowEnd });
      pos += cellW;
    }
  }
  // recurse on remaining
  const rest = items.slice(i);
  if (rest.length) {
    const newBox = horiz
      ? { x1: rowEnd, y1: box.y1, x2: box.x2, y2: box.y2 }
      : { x1: box.x1, y1: rowEnd, x2: box.x2, y2: box.y2 };
    squarify(rest, newBox, out);
  }
}

/* ════ Ende der übernommenen Abschnitte ════ */

/* = renderPortfolioPerf der Merkliste, als HTML-Funktion */
function perfHtml(allPortfolio, filter) {
  const positions = allPortfolio.filter(t => t.position_value != null);
  if (!allPortfolio.length) return `<div class="tcard__empty">Keine Portfolio-Positionen vorhanden.</div>`;
  const assetTypes = [...new Set(positions.map(t => t.asset_type).filter(Boolean))].sort();
  const tmTabs = ["all", ...assetTypes].map(f => {
    const label = f === "all" ? "Alle" : f;
    const active = filter === f ? " is-active" : "";
    return `<button class="fpill${active}" data-pf-tm="${esc(f)}">${esc(label)}</button>`;
  }).join("");
  const filteredPos = filter === "all" ? positions : positions.filter(t => (t.asset_type || "").toLowerCase() === filter.toLowerCase());
  const totalValue = filteredPos.reduce((s, t) => s + (t.position_value  || 0), 0);
  const totalCost  = filteredPos.reduce((s, t) => s + ((t.entry_price_manual || 0) * (t.entry_shares || 0)), 0);
  const totalPlAbs = filteredPos.reduce((s, t) => s + (t.position_pl_abs || 0), 0);
  const totalPlPct = totalCost > 0 ? (totalPlAbs / totalCost) * 100 : null;
  const assetSplit = _pfAssetStackedBar(positions);
  return `
    <div class="pf-section">
      <div class="pf-section__title">
        ${filter === "all" ? "Gesamt" : esc(filter)}
        <span class="pf-section__pills">${tmTabs}</span>
      </div>
      <div class="pf-summary">
        <div class="pf-summary__kpi">
          <span class="pf-summary__label">Gesamtwert</span>
          <span class="pf-summary__val">${numFmt(totalValue)}</span>
        </div>
        <div class="pf-summary__kpi">
          <span class="pf-summary__label">P/L gesamt</span>
          <span class="pf-summary__val ${signCls(totalPlAbs)}">${signedNum(totalPlAbs, 0)} (${totalPlPct != null ? signedNum(totalPlPct, 2, "%") : "—"})</span>
        </div>
      </div>
      <div class="pf-treemap-wrap">${_pfTreemapSVG(positions, filter)}</div>
    </div>
    ${positions.length ? pfMomentumBars(positions) : ""}
    ${assetSplit}
    ${positions.length ? pfWaterfall(positions) : ""}
    ${positions.length ? pfScatterMatrix(positions) : ""}
    ${pfStrategySplit(allPortfolio)}`;
}

/* = renderArchiveView der Merkliste */
const ARCH_COLS = [
  { key: "symbol",  label: "Symbol",     val: e => e.t.stamm.symbol },
  { key: "name",    label: "Name",       val: e => e.t.stamm.name || "" },
  { key: "date",    label: "Datum",      val: e => e.tr.date || "" },
  { key: "price",   label: "Kurs",       val: e => e.tr.price },
  { key: "shares",  label: "Stück",      val: e => e.tr.shares },
  { key: "avgcost", label: "Ø Einstand", val: e => e.avgCost },
  { key: "pl",      label: "P/L abs",    val: e => e.pl_abs },
];
function archiveHtml(tickers, sort) {
  let entries = archiveEntries(tickers);
  if (!entries.length) return `<div class="tcard__empty">Noch keine Trades vorhanden.<br><span class="dim" style="font-size:12px">Trades werden in der Merkliste im Edit-Modal unter "Trade-Historie" erfasst.</span></div>`;
  const col = ARCH_COLS.find(c => c.key === sort.col);
  if (col) entries = [...entries].sort((a, b) => {
    const va = col.val(a) ?? "", vb = col.val(b) ?? "";
    return (va < vb ? -1 : va > vb ? 1 : 0) * sort.dir;
  });
  const totalPl = entries.reduce((s, e) => s + (e.pl_abs || 0), 0);
  const thArrow = key => key === sort.col ? (sort.dir === 1 ? " ↑" : " ↓") : "";
  return `
    <div class="arch-summary">
      <span>Realisiert gesamt: <span class="${signCls(totalPl)}">${signedNum(totalPl, 0, "€")}</span>
        <span class="dim" style="font-size:var(--fs-l);margin-left:6px">${entries.length} Verkäufe</span>
      </span>
      <button class="btn-text" id="btn-arch-csv" style="margin-left:auto">${icons.download}<span class="btn-text__label">CSV</span></button>
    </div>
    <div class="arch-scroll"><table class="arch-table">
      <thead><tr>${ARCH_COLS.map(c => `<th data-archcol="${c.key}" style="cursor:pointer">${c.label}${thArrow(c.key)}</th>`).join("")}</tr></thead>
      <tbody>${entries.map(({ t, tr, pl_abs, avgCost }) => `<tr data-sym="${esc(t.stamm.symbol)}">
        <td><span class="sym-strong">${esc(t.stamm.symbol)}</span></td>
        <td class="dim">${esc(t.stamm.name || "—")}</td>
        <td class="dim">${esc(tr.date || "—")}</td>
        <td>${numFmt(tr.price)}</td>
        <td>${tr.shares != null ? numFmt(tr.shares, 0) : "—"}</td>
        <td class="dim">${avgCost != null ? numFmt(avgCost) : "—"}</td>
        <td class="${signCls(pl_abs)}">${pl_abs != null ? signedNum(pl_abs, 0, "€") : "—"}</td>
      </tr>`).join("")}
      </tbody>
    </table></div>`;
}
function exportArchiveCsv(tickers) {
  const entries = archiveEntries(tickers);
  if (!entries.length) return false;
  const header = ["Symbol","Name","Datum","Kurs","Stück","Ø Einstand","P/L abs"];
  const rows = entries.map(({ t, tr, pl_abs, avgCost }) => [
    t.stamm.symbol, t.stamm.name || "", tr.date || "",
    tr.price   != null ? String(tr.price).replace(".", ",")   : "",
    tr.shares  != null ? String(tr.shares).replace(".", ",")  : "",
    avgCost    != null ? String(avgCost).replace(".", ",")    : "",
    pl_abs     != null ? String(pl_abs).replace(".", ",")     : ""
  ]);
  const csv = [header, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\r\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `trades_${new Date().toISOString().slice(0,10)}.csv`;
  a.click(); URL.revokeObjectURL(url);
  return true;
}

const stampTxt = (iso) => {
  if (!iso) return '';
  const d = new Date(iso); if (isNaN(d)) return '';
  const today = d.toDateString() === new Date().toDateString();
  return (today ? '' : d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) + ' ')
    + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
};

/**
 * @param {object} opts
 * @param {(force:boolean) => Promise<{tickers:object[], savedAt?:string}|null>} opts.loadTickers  Merkliste-Blob
 * @param {(t:object) => ({price:number, at?:string}|null)} [opts.live]  LS-Kurs (EUR) eines Merkliste-Titels
 * @param {() => number|null} [opts.getFx]  EUR/USD (USD je EUR)
 * @param {(row:{symbol:string, keys:string[]}, ctrl:object) => void} [opts.onOpenSymbol]  Detail-Sheet öffnen
 * @param {(msg:string, kind?:string) => void} [opts.toast]
 */
export function openPortfolioModal({ loadTickers, live = null, getFx = null, onOpenSymbol = null, toast = null } = {}) {
  const existing = document.getElementById('portfolio-modal-host');
  if (existing) { existing.hidden = false; return null; }
  const host = document.createElement('div');
  host.id = 'portfolio-modal-host';
  host.setAttribute('role', 'dialog');
  host.setAttribute('aria-modal', 'true');
  host.setAttribute('aria-label', 'Portfolio');
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<link rel="stylesheet" href="${CSS_URL}">
<div class="pm-root" id="scroller">
  <header class="pm-head">
    <div class="pm-bar">
      <span class="pm-title">Portfolio</span>
      <span class="pm-meta" id="meta" role="status">lädt …</span>
      <button class="pm-ico" id="reload" type="button" aria-label="Merkliste neu laden" title="Merkliste neu laden">${icons.refreshCw}</button>
      <a class="pm-ico" id="mk" href="${MERKLISTE_URL}" target="_blank" rel="noopener" aria-label="Merkliste öffnen" title="Merkliste öffnen (Trades eintragen)">${icons.externalLink}</a>
      <button class="pm-ico" id="close" type="button" aria-label="Schließen" title="Schließen">${icons.xMark}</button>
    </div>
    <div class="pfbar pm-tabs">
      <button class="pf-tab is-active" data-pftab="perf">Performance</button>
      <button class="pf-tab" data-pftab="archive">Archiv</button>
    </div>
  </header>
  <main class="pm-main">
    <div id="perf"><div class="tcard__empty">Merkliste wird geladen …</div></div>
    <div id="archive" hidden></div>
  </main>
</div>`;
  document.body.appendChild(host);
  const prevOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  const $ = (id) => root.getElementById(id);

  const S = { tickers: [], savedAt: null, tab: 'perf', tm: 'all', sort: { col: 'date', dir: -1 }, busy: false, err: '' };
  let rows = [];

  function meta() {
    const n = rows.length;
    const ls = rows.filter((r) => r.price_src === 'LS').length;
    const parts = [];
    if (S.busy) parts.push('lädt …');
    else if (S.err) parts.push(S.err);
    else {
      parts.push(`${n} Positionen`);
      if (n) parts.push(`${ls}/${n} LS-Kurs`);
      if (S.savedAt) parts.push(`Merkliste ${stampTxt(S.savedAt)}`);
    }
    $('meta').textContent = parts.join(' · ');
    $('reload').setAttribute('aria-busy', String(S.busy));
  }
  function render() {
    rows = portfolioRows(S.tickers, { live, fx: getFx?.() ?? null });
    $('perf').innerHTML = perfHtml(rows, S.tm);
    if (S.tab === 'archive') $('archive').innerHTML = archiveHtml(S.tickers, S.sort);
    meta();
  }
  async function load(force = false) {
    S.busy = true; S.err = ''; meta();
    try {
      const r = await loadTickers(force);
      if (!r) S.err = 'Merkliste nicht erreichbar (Backend in den Einstellungen?)';
      else { S.tickers = r.tickers ?? []; S.savedAt = r.savedAt ?? null; }
    } catch (err) { S.err = `Merkliste: ${err.message}`; }
    S.busy = false;
    render();
  }

  function switchTab(tab) {
    S.tab = tab;
    root.querySelectorAll('.pf-tab').forEach((b) => b.classList.toggle('is-active', b.dataset.pftab === tab));
    $('perf').hidden = tab !== 'perf';
    $('archive').hidden = tab !== 'archive';
    if (tab === 'archive') $('archive').innerHTML = archiveHtml(S.tickers, S.sort);
  }

  function close() {
    document.removeEventListener('keydown', onKey);
    document.body.style.overflow = prevOverflow;
    host.remove();
  }
  const ctrl = {
    hide: () => { host.hidden = true; document.body.style.overflow = prevOverflow; },
    show: () => { host.hidden = false; document.body.style.overflow = 'hidden'; render(); },
    close,
  };
  function onKey(e) { if (e.key === 'Escape' && !host.hidden) close(); }
  document.addEventListener('keydown', onKey);

  root.addEventListener('click', (e) => {
    const tabBtn = e.target.closest('.pf-tab');
    if (tabBtn) { switchTab(tabBtn.dataset.pftab); return; }
    const tm = e.target.closest('[data-pf-tm]');
    if (tm) { S.tm = tm.dataset.pfTm; render(); return; }
    const th = e.target.closest('th[data-archcol]');
    if (th) { const key = th.dataset.archcol; S.sort = { col: key, dir: S.sort.col === key ? -S.sort.dir : 1 }; $('archive').innerHTML = archiveHtml(S.tickers, S.sort); return; }
    if (e.target.closest('#btn-arch-csv')) { if (!exportArchiveCsv(S.tickers)) toast?.('Keine realisierten Gewinne vorhanden', 'info'); return; }
    if (e.target.closest('#close')) { close(); return; }
    if (e.target.closest('#reload')) { if (!S.busy) load(true); return; }
    const symEl = e.target.closest('[data-sym]');
    if (symEl && onOpenSymbol) {
      const sym = symEl.getAttribute('data-sym');
      const row = rows.find((r) => r.symbol === sym)
        ?? (() => { const t = S.tickers.find((x) => x.stamm?.symbol === sym); return t ? { symbol: sym, keys: [sym, t.stamm?.yahoo_symbol].filter(Boolean).map((v) => String(v).toUpperCase()) } : null; })();
      if (row) onOpenSymbol(row, ctrl);
    }
  });

  load(false);
  return ctrl;
}
