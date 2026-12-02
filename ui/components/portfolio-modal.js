/**
 * Portfolio (seit 01.12.2026) – die Portfolio-Ansicht der Merkliste 1:1 in der Discovery.
 *
 * Nur lesen: Die Merkliste bleibt das Trading-Tagebuch (Käufe/Verkäufe, Archiv, Ziele). Dieses
 * Fenster liest ihren `main`-Blob über den bestehenden Merkliste-Import und zeichnet dieselben
 * Grafiken wie dort (Code der Abschnitte unverändert aus merkliste-app/app.js übernommen):
 * Reiter „Performance“ (Gesamt + Treemap, Positionen als Karten, ETF/Aktie-Split, P/L je
 * Position) und „Archiv“ (realisierte Verkäufe, CSV). Seit 02.12.2026 ersetzen die Karten
 * „Performance vs. Ziel“; „RSI · Sentiment Matrix“ und „Strategie-Mix“ sind entfallen.
 * Abweichungen: Kurs = LS-Kurs der Discovery, sonst der Merkliste-Kurs; die Ziel-Felder sind
 * Anzeige statt Eingabe (gepflegt wird in der Merkliste, Strategie-Ziele liegen dort lokal im
 * Browser, hier gelten 50/30/20); Tippen auf ein Symbol öffnet das Detail-Sheet, der Knopf
 * „Merkliste“ springt dorthin (`#t=SYMBOL` öffnet dort das Bearbeiten-Fenster mit Trades).
 * Läuft im Shadow DOM wie Watch Ranges, damit das CSS der Merkliste unverändert bleiben kann
 * (portfolio-modal.css).
 */
import { icons } from '../lib/icons.js?v=20261123a';
import { portfolioRows, archiveEntries } from '../lib/portfolio-calc.js?v=20261201a';

const CSS_URL = new URL('./portfolio-modal.css?v=20261202a', import.meta.url).href;
export const MERKLISTE_URL = 'https://merkliste-app.netlify.app/';

/* Formatierung wie in der Merkliste */
const numFmt = (v, d = 2) => (v == null || isNaN(v)) ? "—"
  : Number(v).toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });
const signCls = v => v == null ? "" : (v > 0 ? "pos" : v < 0 ? "neg" : "dim");
function signedNum(v, decimals = 0, unit = "") { return v == null ? "—" : `${v >= 0 ? "+" : ""}${numFmt(v, decimals)}${unit}`; }
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ════ Ab hier: Abschnitte aus merkliste-app/app.js ════ */
/* ════ Positionen als Karten (seit 02.12.2026, ersetzt „Performance vs. Ziel“) ════
   Eine Zeile je Position im Stil „Tresor“: oben Kürzel + voller Name, aktueller Kurs (gross), P/L % als Pille,
   P/L abs und der Knopf zum Nachkauf-Rechner; darunter Stück · Entry · Wert (Stück × Entry) · Analysten Ø ·
   Fairer Kurs · Nachkauf. Der goldene Balken im Hintergrund = Wert relativ zur grössten Position.
   Nachkauf (nur im Minus): Betrag in EUR, der zum aktuellen Kurs den Abstand Entry → Kurs um 30 % verkleinert.
   Neuer Ø = E − 0,3·(E − K); Stück dafür = S·0,3/0,7, Betrag = das × K. Ein wörtliches „Entry −30 %“ wäre nur
   erreichbar, wenn der Kurs mehr als 30 % unter dem Entry liegt (ein Kauf zum Kurs K senkt den Ø nie unter K).
   Tippen öffnet das Detail-Fenster (`pcDetailHtml`). */
export const PC_GAP = 0.30;

function cardData(t) {
  const price = t.price, entry = t.entry_price_manual, sh = t.entry_shares;
  const wert = entry != null && sh != null ? entry * sh : null;
  let nk = null, newE = null, nkPct = null;
  if (price != null && entry != null && sh && price < entry) {
    nk = PC_GAP / (1 - PC_GAP) * sh * price;
    newE = entry - PC_GAP * (entry - price);
    nkPct = wert ? nk / wert * 100 : null;
  }
  return { price, entry, sh, wert, nk, newE, nkPct };
}

const CARD_SORTS = { wert: "Gesamtwert", plp: "Performance" };
function cardSortVal(t, key) {
  if (key === "plp") return t.performance_pct;
  return cardData(t).wert;
}

function nkCell(d) {
  return d.nk != null ? `<span class="pc-nw">${numFmt(d.nk, 0)} €</span> <span class="pc-sub">(${numFmt(d.newE)})</span>` : "—";
}

function pfCards(positions, sort) {
  if (!positions.length) return "";
  const rows = [...positions].sort((a, b) => {
    const va = cardSortVal(a, sort.key), vb = cardSortVal(b, sort.key);
    if (va == null && vb == null) return 0;
    if (va == null) return 1;
    if (vb == null) return -1;
    return (va - vb) * sort.dir;
  });
  const maxW = Math.max(...rows.map((t) => cardData(t).wert || 0), 0.01);
  const pills = Object.entries(CARD_SORTS).map(([k, l]) =>
    `<button class="fpill${sort.key === k ? " is-active" : ""}" data-pc-sort="${k}" aria-pressed="${sort.key === k}">${l}</button>`).join("");
  return `<div class="pf-section">
    <div class="pf-section__title">Positionen
      <span class="pf-section__pills">${pills}
        <button class="pc-dir" data-pc-dir type="button" aria-label="Sortierrichtung umkehren" title="${sort.dir < 0 ? "absteigend" : "aufsteigend"}">${sort.dir < 0 ? icons.arrowDown : icons.arrowUp}</button>
      </span>
    </div>
    <div class="pc-list">
      ${rows.map((t) => {
        const d = cardData(t);
        const w = d.wert ? (d.wert / maxW * 100).toFixed(1) : 0;
        const plp = t.performance_pct, pl = t.position_pl_abs;
        return `<div class="pc-row" data-card="${esc(t.symbol)}" role="button" tabindex="0" aria-label="${esc(t.symbol)} Details">
          <div class="pc-fill" style="width:${w}%"></div>
          <div class="pc-body">
            <div class="pc-top">
              <div class="pc-id"><span class="pc-sym">${esc(t.symbol)}</span><span class="pc-name">${esc(t.name || "")}</span></div>
              <span class="pc-px" title="${t.price_src === "LS" ? "LS-Kurs (EUR)" : "Kurs aus der Merkliste"}">${numFmt(d.price)}</span>
              <span class="pc-pill ${signCls(plp)}">${signedNum(plp, 1, " %")}</span>
              <span class="pc-pl ${signCls(pl)}">${signedNum(pl, 0, " €")}</span>
              <button class="pc-calc" type="button" data-calc="${esc(t.symbol)}" aria-label="Nachkauf-Rechner ${esc(t.symbol)}" title="Nachkauf-Rechner">${icons.calculator}</button>
            </div>
            <div class="pc-grid">
              <div><div class="pc-lbl">Stück</div><div class="pc-v">${d.sh != null ? numFmt(d.sh, d.sh % 1 ? 2 : 0) : "—"}</div></div>
              <div><div class="pc-lbl">Entry</div><div class="pc-v">${numFmt(d.entry)}</div></div>
              <div><div class="pc-lbl">Wert</div><div class="pc-v">${d.wert != null ? numFmt(d.wert, 0) + " €" : "—"}</div></div>
              <div><div class="pc-lbl">Analyst Ø</div><div class="pc-v pc-an">${numFmt(t.an)}</div></div>
              <div><div class="pc-lbl">Fair</div><div class="pc-v pc-gold">${numFmt(t.fair)}</div></div>
              <div><div class="pc-lbl" title="Betrag zum aktuellen Kurs, der den Abstand Entry → Kurs um 30 % verkleinert (neuer Ø-Entry)">Nachkauf</div><div class="pc-v pc-gold">${nkCell(d)}</div></div>
            </div>
          </div>
        </div>`;
      }).join("")}
    </div>
  </div>`;
}

function pcDetailHtml(t, canOpen) {
  const d = cardData(t);
  const row = (l, v, cls = "") => `<div class="pc-dr"><span class="pc-lbl">${l}</span><span class="pc-v ${cls}">${v}</span></div>`;
  const up = (v) => v != null && d.price ? ` <span class="pc-sub">${signedNum((v / d.price - 1) * 100, 1, " %")}</span>` : "";
  return `<div class="pc-ov" id="pc-ov">
    <div class="pc-dlg" role="dialog" aria-modal="true" aria-label="${esc(t.symbol)}">
      <div class="pc-dhead">
        <div style="min-width:0">
          <div class="pc-id"><span class="pc-sym">${esc(t.symbol)}</span><span class="pc-name">${esc(t.name || "")}</span></div>
          <div class="pc-px pc-px--big">${numFmt(d.price)}</div>
          <div class="pc-v ${signCls(t.performance_pct)}">${signedNum(t.performance_pct, 1, " %")} · ${signedNum(t.position_pl_abs, 0, " €")}</div>
        </div>
        <button class="pm-ico pc-x" id="pc-close" type="button" aria-label="Schließen">${icons.xMark}</button>
      </div>
      ${row("Entry", numFmt(d.entry))}
      ${row("Stück", d.sh != null ? numFmt(d.sh, d.sh % 1 ? 2 : 0) : "—")}
      ${row("Wert (Stück × Entry)", d.wert != null ? numFmt(d.wert, 0) + " €" : "—")}
      ${row("Marktwert aktuell", t.position_value != null ? numFmt(t.position_value, 0) + " €" : "—")}
      ${row("Analysten Ø", numFmt(t.an) + up(t.an), "pc-an")}
      ${row("Fairer Kurs", numFmt(t.fair) + up(t.fair), "pc-gold")}
      ${d.nk != null ? `<div class="pc-nk">
        <div class="pc-lbl pc-gold">Nachkauf für −30 % Abstand Entry → Kurs</div>
        <div class="pc-nk-v">${numFmt(d.nk, 0)} € <span class="pc-sub">(neu Ø ${numFmt(d.newE)})</span></div>
        <div class="pc-lbl">≈ ${numFmt(d.nk / d.price, 2)} Stk zu ${numFmt(d.price)} · vorher Ø ${numFmt(d.entry)}</div>
      </div>` : `<div class="pc-lbl" style="margin-top:var(--s-3)">Im Plus – kein Nachkauf nötig.</div>`}
      <div class="pc-acts">
        <button class="pc-btn" type="button" data-calc="${esc(t.symbol)}">${icons.calculator}<span>Rechner</span></button>
        ${canOpen ? `<button class="pc-btn" type="button" data-open="${esc(t.symbol)}">${icons.externalLink}<span>Detail-Sheet</span></button>` : ""}
      </div>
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
function perfHtml(allPortfolio, filter, cardSort) {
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
    ${positions.length ? pfCards(positions, cardSort) : ""}
    ${assetSplit}
    ${positions.length ? pfWaterfall(positions) : ""}
`;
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
 * @param {(row:object) => ({an?:number|null, fair?:number|null})} [opts.extra]  Analysten Ø und fairer Kurs (EUR)
 * @param {(row:object, opt:{pct:number|null}) => void} [opts.onCalc]  Nachkauf-Rechner öffnen
 * @param {(msg:string, kind?:string) => void} [opts.toast]
 */
export function openPortfolioModal({ loadTickers, live = null, getFx = null, onOpenSymbol = null, extra = null, onCalc = null, toast = null } = {}) {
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

  const S = { tickers: [], savedAt: null, tab: 'perf', tm: 'all', sort: { col: 'date', dir: -1 }, cs: { key: 'wert', dir: -1 }, busy: false, err: '' };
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
    for (const r of rows) Object.assign(r, { an: null, fair: null }, extra?.(r) ?? {});
    $('perf').innerHTML = perfHtml(rows, S.tm, S.cs);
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
  function closeDetail() { root.getElementById('pc-ov')?.remove(); }
  function openDetail(sym) {
    const r = rows.find((x) => x.symbol === sym);
    if (!r) return;
    closeDetail();
    $('scroller').insertAdjacentHTML('beforeend', pcDetailHtml(r, !!onOpenSymbol));
  }
  function calc(sym) {
    const r = rows.find((x) => x.symbol === sym);
    if (!r || !onCalc) return;
    onCalc(r, { pct: cardData(r).nkPct });
  }
  function onKey(e) {
    if (e.key !== 'Escape' || host.hidden) return;
    if (document.querySelector('.nk-modal')) return;            // der Rechner schliesst sich selbst
    if (root.getElementById('pc-ov')) { closeDetail(); return; }
    close();
  }
  document.addEventListener('keydown', onKey);

  root.addEventListener('click', (e) => {
    const calcBtn = e.target.closest('[data-calc]');
    if (calcBtn) { calc(calcBtn.dataset.calc); return; }
    const openBtn = e.target.closest('[data-open]');
    if (openBtn) { const sym = openBtn.dataset.open; closeDetail(); openSym(sym); return; }
    if (e.target.closest('#pc-close') || e.target.id === 'pc-ov') { closeDetail(); return; }
    if (e.target.closest('#pc-ov')) return;
    const srt = e.target.closest('[data-pc-sort]');
    if (srt) { S.cs = { key: srt.dataset.pcSort, dir: S.cs.key === srt.dataset.pcSort ? S.cs.dir : -1 }; render(); return; }
    if (e.target.closest('[data-pc-dir]')) { S.cs = { ...S.cs, dir: -S.cs.dir }; render(); return; }
    const card = e.target.closest('[data-card]');
    if (card) { openDetail(card.dataset.card); return; }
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
    if (symEl) openSym(symEl.getAttribute('data-sym'));
  });
  root.addEventListener('keydown', (e) => {
    const card = (e.key === 'Enter' || e.key === ' ') && e.target.closest?.('[data-card]');
    if (card && !e.target.closest('[data-calc]')) { e.preventDefault(); openDetail(card.dataset.card); }
  });
  function openSym(sym) {
    if (!onOpenSymbol) return;
    const row = rows.find((r) => r.symbol === sym)
      ?? (() => { const t = S.tickers.find((x) => x.stamm?.symbol === sym); return t ? { symbol: sym, keys: [sym, t.stamm?.yahoo_symbol].filter(Boolean).map((v) => String(v).toUpperCase()) } : null; })();
    if (row) onOpenSymbol(row, ctrl);
  }

  load(false);
  return ctrl;
}
