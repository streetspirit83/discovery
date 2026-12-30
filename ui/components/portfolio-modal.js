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
import { icons } from '../lib/icons.js?v=20261220a';
import { portfolioRows, archiveEntries, archiveByTicker } from '../lib/portfolio-calc.js?v=20261226k';
import { setItemSafe } from '../lib/safe-storage.js?v=20261225b';
import { earningsEvents, portfolioSignals } from '../lib/portfolio-signals.js?v=20261230t';
import { ANALYST_ACTIONS } from '../lib/tv-news.js?v=20261226b';
import { headlineUrl, HEADLINE_TIP } from '../lib/headline-prompt.js?v=20261228g';

const CSS_URL = new URL('./portfolio-modal.css?v=20261226k', import.meta.url).href;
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
   Fairer Kurs · Nachkauf. Der schmale senkrechte Balken links trägt dieselbe Farbe wie die Kachel der Treemap
   darüber (`pfPerfFill`: grün im Plus, rot im Minus, kräftiger je grösser der Abstand).
   Nachkauf (nur im Minus): Betrag in EUR, der zum aktuellen Kurs den Abstand Entry → Kurs um 30 % verkleinert.
   Neuer Ø = E − 0,3·(E − K); Stück dafür = S·0,3/0,7, Betrag = das × K. Ein wörtliches „Entry −30 %“ wäre nur
   erreichbar, wenn der Kurs mehr als 30 % unter dem Entry liegt (ein Kauf zum Kurs K senkt den Ø nie unter K).
   Tippen auf die Karte öffnet direkt das Detail-Sheet des Titels, das Rechner-Icon den Nachkauf-Rechner.
   Seit 04.12.2026: Nachkauf als Eingabefeld (EUR-Betrag → neuer Ø sofort), Bias-Ring dezent oben rechts.
   Farben wie in der Merkliste, hell und dunkel (Tokens `--pc-*`, Theme über `data-theme` am Host). */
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

/* Analysten Ø und fairer Kurs gegen den aktuellen Kurs: darüber grün (Luft nach oben), darunter rot. */
function vsCls(v, price) { return v != null && price != null ? (v >= price ? "pos" : "neg") : ""; }
function vsTip(v, price) { return v != null && price ? `${signedNum((v / price - 1) * 100, 1, " %")} zum Kurs` : ""; }

/* Nachkauf editierbar (seit 04.12.2026): vorbelegt mit dem 30-%-Vorschlag (nur im Minus), jeder EUR-Betrag
   zeigt sofort den neuen Ø-Entry zum aktuellen Kurs. Eingaben bleiben je Symbol bis zum Schliessen stehen. */
const parseEur = (v) => {
  const t = String(v ?? '').replace(/[€\s]/g, '');
  if (!t) return null;
  const n = Number(/,/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t);
  return Number.isFinite(n) && n > 0 ? n : null;
};
function nkResult(d, amt) {
  if (amt == null || !(d.price > 0) || d.entry == null || !d.sh) return null;
  const add = amt / d.price;
  return { add, newE: (d.sh * d.entry + amt) / (d.sh + add) };
}
function nkResHtml(d, amt) {
  const r = nkResult(d, amt);
  if (!r) return d.price > 0 && d.entry != null && d.sh ? '<span class="pc-sub">Betrag in €</span>' : '';
  const chg = (r.newE / d.entry - 1) * 100;
  return `<span class="pc-sub" title="${numFmt(r.add, r.add < 10 ? 2 : 0)} Stück zu ${numFmt(d.price)} · Ø ${signedNum(chg, 1, ' %')}">→ Ø ${numFmt(r.newE)}</span>`;
}
function nkCell(t, d, typed) {
  if (!(d.price > 0) || d.entry == null || !d.sh) return "—";
  const val = typed !== undefined ? typed : d.nk != null ? String(Math.round(d.nk)) : '';
  return `<label class="pc-nkin"><input type="text" inputmode="decimal" data-nk="${esc(t.symbol)}" value="${esc(val)}" placeholder="—" aria-label="Nachkauf-Betrag in Euro für ${esc(t.symbol)}"><span>€</span></label>
    <span class="pc-nkres" data-nkres="${esc(t.symbol)}">${nkResHtml(d, parseEur(val))}</span>`;
}

function pfCards(positions, sort, nkIn = {}) {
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
        const w = d.wert ? Math.round(d.wert / maxW * 100) : 0;                       // Anteil an der grössten
        const plp = t.performance_pct, pl = t.position_pl_abs;
        return `<div class="pc-row" data-card="${esc(t.symbol)}" role="button" tabindex="0" aria-label="${esc(t.symbol)} im Detail-Sheet öffnen">
          <div class="pc-bar" style="background:${pfPerfFill(plp)}" title="${signedNum(plp, 1, " %")} · Wert ${w} % der grössten Position"></div>
          <div class="pc-body">
            <!-- Variante A (07.12.2026): links Symbol + Bias · Name · Kurswert + Wertsteigerung €,
                 rechts LS-Kurs und Einstand bündig untereinander mit Tages-% bzw. Performance %;
                 vier Kennzahlen in einer Zeile, Nachkauf mit Rechner darunter. -->
            <div class="pc-top">
              <div class="pc-id">
                <span class="pc-symrow"><span class="pc-sym">${esc(t.symbol)}</span>${t.biasSvg ? `<span class="pc-bias" title="${esc(t.biasTip || 'Bias')}">${t.biasSvg}</span>` : ''}</span>
                <span class="pc-name">${esc(t.name || "")}</span>
                <span class="pc-totrow"><span class="pc-tot" title="Kurswert: Stück × aktueller Kurs">${d.sh != null && d.price != null ? numFmt(d.sh * d.price, 0) + " €" : "—"}</span><span class="pc-pl ${signCls(pl)}" title="Wertsteigerung">${signedNum(pl, 0, " €")}</span></span>
              </div>
              <div class="pc-quote">
                <span class="pc-ql">LS</span>
                <span class="pc-px" title="${t.price_src === "LS" ? "LS-Kurs (EUR)" : "Kurs aus der Merkliste"}">${numFmt(d.price)}</span>
                <span class="pc-day ${signCls(t.dayChg)}" title="Veränderung heute (LS, Live)">${t.dayChg != null ? signedNum(t.dayChg, 1, " %") : "—"}</span>
                <span class="pc-ql">Ø</span>
                <span class="pc-entry" title="Einstand (Ø Entry)">${numFmt(d.entry)}</span>
                <span class="pc-pill ${signCls(plp)}">${signedNum(plp, 1, " %")}</span>
              </div>
            </div>
            <div class="pc-grid">
              <div><div class="pc-lbl">Stück</div><div class="pc-v">${d.sh != null ? numFmt(d.sh, d.sh % 1 ? 2 : 0) : "—"}</div></div>
              <div><div class="pc-lbl" title="Einsatz: Stück × Einstand">Einsatz</div><div class="pc-v">${d.wert != null ? numFmt(d.wert, 0) + " €" : "—"}</div></div>
              <div><div class="pc-lbl">Analyst Ø</div><div class="pc-v ${vsCls(t.an, d.price)}" title="${vsTip(t.an, d.price)}">${numFmt(t.an)}</div></div>
              <div><div class="pc-lbl">Fair</div><div class="pc-v ${vsCls(t.fair, d.price)}" title="${vsTip(t.fair, d.price)}">${numFmt(t.fair)}</div></div>
              <!-- Nachkauf als zweite Rasterzeile (07.12.2026): Feld bündig unter „Einsatz“, neuer Ø dahinter, Rechner rechts. -->
              <div class="pc-lbl pc-nklbl" title="EUR-Betrag eintragen: neuer Ø-Entry bei Kauf zum aktuellen Kurs · vorbelegt (im Minus) mit dem Betrag, der den Abstand Entry → Kurs um 30 % verkleinert">Nachkauf</div>
              <div class="pc-nkcell pc-nkv">${nkCell(t, d, nkIn[t.symbol])}</div>
              <div class="pc-nkcalc"><button class="pc-calc" type="button" data-calc="${esc(t.symbol)}" aria-label="Nachkauf-Rechner ${esc(t.symbol)}" title="Nachkauf-Rechner">${icons.calculator}</button></div>
            </div>
          </div>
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

/* Farbe nach P/L % wie in der Merkliste-Treemap: grün/rot, Deckkraft 0,2 + |P/L|/20 (höchstens 0,9).
   Gemeinsam für Treemap und den Farbbalken der Positionskarten. */
function pfPerfFill(perf) {
  if (perf == null) return "var(--border)";
  const a = Math.min(0.2 + Math.abs(perf) / 20, 0.9);
  return perf >= 0 ? `rgba(53,133,53,${a})` : `rgba(239,66,66,${a})`;
}

function _pfTreemapSVG(positions, filter, W = 340, H = 160) {
  const filtered = filter === "all" ? positions : positions.filter(t => (t.asset_type || "").toLowerCase() === filter.toLowerCase());
  if (!filtered.length) return `<div class="an-empty">Keine Positionen für „${filter}"</div>`;
  const treemap = buildTreemap(filtered, W, H);
  return `<svg class="pf-treemap" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
    ${treemap.map(r => {
      const perf = r.performance_pct;
      const val  = r.position_value;
      const fill = pfPerfFill(perf);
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
function perfHtml(allPortfolio, filter, cardSort, nkIn) {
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
  // Seit 20.12.2026: auf dem Desktop stehen Gesamt + Treemap (kleiner, mitlaufend) links neben den Karten (`.pf-duo`),
  // der Knopf rechts in der Titelzeile zeigt die Treemap im Vollbild (`fsHtml`).
  return `
    <div class="pf-duo">
    <div class="pf-section">
      <div class="pf-section__title">
        ${filter === "all" ? "Gesamt" : esc(filter)}
        <span class="pf-section__pills">${tmTabs}<button class="pc-dir pf-fsbtn" data-pf-fs type="button" aria-label="Treemap im Vollbild" title="Treemap im Vollbild">${icons.maximize}</button></span>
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
    ${positions.length ? pfCards(positions, cardSort, nkIn) : ""}
    </div>
    ${assetSplit}
    ${positions.length ? pfWaterfall(positions) : ""}
`;
}

/* Treemap im Vollbild (seit 20.12.2026): eigene Ebene ausserhalb von `.pm-main` (dort wirkt `zoom`), Kacheln in Pixeln. */
function fsHtml(allPortfolio, filter) {
  const positions = allPortfolio.filter(t => t.position_value != null);
  const types = ["all", ...new Set(positions.map(t => t.asset_type).filter(Boolean))];
  const pills = types.map(f => `<button class="fpill${filter === f ? " is-active" : ""}" data-pf-tm="${esc(f)}">${esc(f === "all" ? "Alle" : f)}</button>`).join("");
  const W = Math.max(320, window.innerWidth - 24), H = Math.max(240, window.innerHeight - 76);
  return `<div class="pf-fs__bar"><b>Portfolio · Treemap</b><span class="pf-section__pills">${pills}</span>
      <button class="pm-ico" data-pf-fs type="button" aria-label="Vollbild beenden" title="Vollbild beenden">${icons.minimize}</button></div>
    <div class="pf-fs__map">${_pfTreemapSVG(positions, filter, W, H)}</div>`;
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
/* Umschalter Verkäufe | Je Titel (seit 26.12.2026), gemerkt auf dem Gerät. */
const ARCH_VIEW_KEY = 'discovery_pf_archview';
const archPills = (view) => `<span class="arch-pills">${[["sales", "Verkäufe"], ["ticker", "Je Titel"]].map(([k, l]) =>
  `<button class="fpill${view === k ? " is-active" : ""}" data-archview="${k}" aria-pressed="${view === k}">${l}</button>`).join("")}</span>`;
const SALDO_COLS = [
  { key: "symbol",   label: "Titel",    val: r => r.t.stamm.symbol },
  { key: "pl",       label: "Saldo",    val: r => r.pl_abs },
  { key: "plp",      label: "P/L %",    val: r => r.pl_pct },
  { key: "cost",     label: "Einsatz",  val: r => r.cost },
  { key: "proceeds", label: "Erlös",    val: r => r.proceeds },
  { key: "sells",    label: "Verkäufe", val: r => r.sells },
  { key: "last",     label: "Zuletzt",  val: r => r.last || null },
];
function saldoSort(rows, sort) {
  const val = (SALDO_COLS.find(c => c.key === sort.col) ?? SALDO_COLS[1]).val;
  return [...rows].sort((a, b) => {
    const va = val(a), vb = val(b);
    if (va == null || vb == null) return (va == null) - (vb == null);      // ohne Wert immer ans Ende
    return (va < vb ? -1 : va > vb ? 1 : 0) * sort.dir;
  });
}
const sumPl = rows => rows.reduce((s, r) => s + (r.pl_abs || 0), 0);
/* Saldo je Titel: geschlossene Positionen, darunter getrennt die Teilverkäufe noch offener Positionen. */
function saldoHtml(tickers, sort) {
  const all = archiveByTicker(tickers);
  const closed = saldoSort(all.filter(r => r.closed), sort), open = saldoSort(all.filter(r => !r.closed), sort);
  const win = closed.filter(r => r.pl_abs > 0).length, lose = closed.filter(r => r.pl_abs < 0).length;
  const noCost = all.reduce((s, r) => s + r.noCost, 0);
  const arrow = key => key === sort.col ? (sort.dir === 1 ? " ↑" : " ↓") : "";
  const row = r => `<tr data-sym="${esc(r.t.stamm.symbol)}">
        <td><span class="sym-strong">${esc(r.t.stamm.symbol)}</span><span class="arch-name dim">${esc(r.t.stamm.name || "")}</span></td>
        <td class="${signCls(r.pl_abs)}"><b>${signedNum(r.pl_abs, 0, "€")}</b>${r.noCost ? '<span class="dim"> *</span>' : ""}</td>
        <td class="${signCls(r.pl_pct)}">${signedNum(r.pl_pct, 1, "%")}</td>
        <td>${r.cost != null ? numFmt(r.cost, 0) + "€" : "—"}</td>
        <td>${r.proceeds != null ? numFmt(r.proceeds, 0) + "€" : "—"}</td>
        <td class="dim">${r.sells}</td>
        <td class="dim">${esc(r.last || "—")}</td>
      </tr>`;
  const group = (label, rows) => rows.length ? `<tr class="arch-group"><td>${label} (${rows.length})</td><td class="${signCls(sumPl(rows))}">${signedNum(sumPl(rows), 0, "€")}</td><td colspan="5"></td></tr>${rows.map(row).join("")}` : "";
  return `
    <div class="arch-summary">
      <span>Saldo geschlossen: <span class="${signCls(sumPl(closed))}">${signedNum(sumPl(closed), 0, "€")}</span>
        <span class="arch-sub dim">${closed.length} Titel · ${win} im Plus · ${lose} im Minus</span>
      </span>
      <button class="btn-text" id="btn-arch-csv" style="margin-left:auto">${icons.download}<span class="btn-text__label">CSV</span></button>
    </div>
    <div class="arch-scroll"><table class="arch-table arch-table--saldo">
      <thead><tr>${SALDO_COLS.map(c => `<th data-archcol="${c.key}" style="cursor:pointer">${c.label}${arrow(c.key)}</th>`).join("")}</tr></thead>
      <tbody>${group("Geschlossen", closed)}${group("Teilverkauft", open)}</tbody>
    </table></div>${noCost ? `<div class="arch-note dim">* ${noCost} ${noCost === 1 ? "Verkauf" : "Verkäufe"} ohne Einstand oder Kurs, nicht im Saldo</div>` : ""}`;
}
function archiveView(tickers, S) {
  if (!archiveEntries(tickers).length) return archiveHtml(tickers, S.sort);
  return archPills(S.av) + (S.av === "ticker" ? saldoHtml(tickers, S.sortT) : archiveHtml(tickers, S.sort));
}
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
function exportSaldoCsv(tickers, sort) {
  const rows = saldoSort(archiveByTicker(tickers), sort);
  if (!rows.length) return false;
  const n = v => v != null ? String(v).replace(".", ",") : "";
  downloadCsv([["Symbol","Name","Status","Saldo","P/L %","Einsatz","Erlös","Verkäufe","Verkäufe ohne Einstand","Letzter Verkauf"], ...rows.map(r => [
    r.t.stamm.symbol, r.t.stamm.name || "", r.closed ? "geschlossen" : "offen", n(r.pl_abs), n(r.pl_pct), n(r.cost), n(r.proceeds), r.sells, r.noCost, r.last,
  ])], "saldo_je_titel");
  return true;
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
  downloadCsv([header, ...rows], "trades");
  return true;
}
function downloadCsv(lines, name) {
  const csv = lines.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\r\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `${name}_${new Date().toISOString().slice(0,10)}.csv`;
  a.click(); URL.revokeObjectURL(url);
}

/* ════ Reiter „Info“ (seit 07.12.2026): Termine · Chart-Signale · News der Portfolio-Titel ════
   Termine und Signale rechnet lib/portfolio-signals.js aus den Discovery-Kandidaten (dieselben Rechnungen wie
   Monitor und Tabelle), die News kommen aus denselben Quellen wie der News-Tab im Detail-Sheet (ROIC + TradingView,
   `loadNews` aus app.js, je Titel gecacht) und laufen hier als ein Stream, neueste zuerst. */
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const ddmm = (t) => new Date(t).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
function relDay(d) {
  if (d === 0) return 'heute';
  if (d === 1) return 'morgen';
  if (d === -1) return 'gestern';
  return d > 0 ? `in ${d} T` : `vor ${-d} T`;
}
const MONTH = (t) => new Date(t).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
/* Kalender: je Monat mit Terminen ein kleines Monatsraster (Mo–So, heute umrandet, Tage mit Zahlen gefüllt,
   vergangene blass), darunter die Termine des Monats als Liste mit Datum, Symbolen und Abstand. */
function monthGrid(y, m, byDay, today) {
  const first = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7;
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push('<span class="pi-mg__d is-blank"></span>');
  for (let d = 1; d <= days; d++) {
    const t = new Date(y, m, d).getTime(), ev = byDay.get(t);
    const cls = ['pi-mg__d', ev ? (ev[0].kind === 'past' ? 'has-past' : 'has-ev') : '', t === today ? 'is-today' : '', t < today ? 'is-before' : ''].filter(Boolean).join(' ');
    cells.push(`<span class="${cls}"${ev ? ` title="${esc(ev.map((e) => e.sym).join(', '))}"` : ''}>${d}${ev && ev.length > 1 ? `<i>${ev.length}</i>` : ''}</span>`);
  }
  return `<div class="pi-mg"><div class="pi-mg__wd">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((w) => `<span>${w}</span>`).join('')}</div>
    <div class="pi-mg__grid">${cells.join('')}</div></div>`;
}
function calendarHtml(events) {
  if (!events.length) return `<div class="pi-empty">Keine Quartalszahlen in den nächsten 90 Tagen bekannt.</div>`;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const byDay = new Map();
  for (const e of events) { if (!byDay.has(e.day)) byDay.set(e.day, []); byDay.get(e.day).push(e); }
  const months = new Map();
  for (const [day, list] of byDay) {
    const d = new Date(day), k = `${d.getFullYear()}-${d.getMonth()}`;
    if (!months.has(k)) months.set(k, { y: d.getFullYear(), m: d.getMonth(), days: [] });
    months.get(k).days.push([day, list]);
  }
  return `<div class="pi-cal">${[...months.values()].map(({ y, m, days }) => `<div class="pi-month">
      <div class="pi-month__head">${esc(MONTH(new Date(y, m, 1)))}<span>${((n) => `${n} Termin${n === 1 ? '' : 'e'}`)(days.reduce((n, [, l]) => n + l.length, 0))}</span></div>
      <div class="pi-month__body">
        ${monthGrid(y, m, byDay, today.getTime())}
        <div class="pi-agenda">${days.map(([day, list]) => {
          const d = new Date(day), past = list[0].kind === 'past', soon = !past && list[0].inDays <= 7;
          return `<div class="pi-ag${past ? ' is-past' : ''}${soon ? ' is-soon' : ''}">
            <div class="pi-ag__date"><b>${d.getDate()}.</b><span>${WD[d.getDay()]}</span></div>
            <div class="pi-ag__syms">${list.map((e) => `<button class="pi-sym" data-sym="${esc(e.sym)}" title="${esc(e.name ?? e.sym)}">${esc(e.sym)}</button>`).join('')}</div>
            <div class="pi-ag__rel">${past ? 'berichtet · ' : ''}${relDay(list[0].inDays)}</div>
          </div>`;
        }).join('')}</div>
      </div>
    </div>`).join('')}</div>`;
}
/* Signale: eine Karte je Titel, links ein Balken in der Tendenz (mehr bullisch = grün, mehr bärisch = rot),
   Kopf mit Symbol, Name und Zähler ▲/▼, darunter die Chips nach Gruppe (Setup · Bullisch · Bärisch · Extreme). */
const SIG_GROUPS = [['info', 'Setup'], ['pos', 'Bullisch'], ['neg', 'Bärisch'], ['warn', 'Extrem']];
function signalsHtml(sigs, nTitles) {
  if (!sigs.length) return `<div class="pi-empty">Aktuell keine Chart-Signale bei den ${nTitles} Titeln.</div>`;
  const rows = sigs.map((s) => {
    const up = s.chips.filter((c) => c.tone === 'pos').length, dn = s.chips.filter((c) => c.tone === 'neg').length;
    return { s, up, dn, net: up - dn };
  }).sort((a, b) => b.net - a.net || (b.up + b.dn) - (a.up + a.dn) || a.s.sym.localeCompare(b.s.sym));
  return `<div class="pi-sig">${rows.map(({ s, up, dn, net }) => `<div class="pi-sc pi-sc--${net > 0 ? 'pos' : net < 0 ? 'neg' : 'flat'}">
      <div class="pi-sc__head">
        <button class="pi-sym" data-sym="${esc(s.sym)}">${esc(s.sym)}</button>
        <span class="pi-sc__name">${esc(s.name ?? '')}</span>
        <span class="pi-sc__cnt">${up ? `<b class="pos">▲${up}</b>` : ''}${dn ? `<b class="neg">▼${dn}</b>` : ''}</span>
      </div>
      ${SIG_GROUPS.map(([tone, label]) => {
        const chips = s.chips.filter((c) => c.tone === tone);
        return chips.length ? `<div class="pi-sc__grp"><span class="pi-sc__lbl">${label}</span><div class="pi-chips">${chips.map((ch) =>
          `<span class="pi-chip pi-chip--${ch.tone}" title="${esc(ch.tip ?? '')}">${esc(ch.label)}</span>`).join('')}</div></div>` : '';
      }).join('')}
    </div>`).join('')}</div>`;
}
function newsDay(iso) {
  const t = new Date(iso ?? '');
  if (Number.isNaN(+t)) return '';
  const day = t.toDateString() === new Date().toDateString() ? 'heute' : t.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
  return (t.getHours() || t.getMinutes()) ? `${day} ${t.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}` : day;
}
const NEWS_STEP = 15;
function newsHtml(I) {
  const all = [];
  for (const [sym, items] of I.news) for (const it of items ?? []) all.push({ sym, it });
  all.sort((a, b) => String(b.it.date ?? '').localeCompare(String(a.it.date ?? '')));
  const counts = new Map();
  for (const x of all) counts.set(x.sym, (counts.get(x.sym) ?? 0) + 1);
  const pool = I.filter ? all.filter((x) => x.sym === I.filter) : all;
  const shown = pool.slice(0, I.limit);
  const pills = [`<button class="fpill${!I.filter ? ' is-active' : ''}" data-pi-filter="">Alle</button>`,
    ...[...counts].sort((a, b) => a[0].localeCompare(b[0])).map(([sym, n]) =>
      `<button class="fpill${I.filter === sym ? ' is-active' : ''}" data-pi-filter="${esc(sym)}">${esc(sym)} <span class="dim">${n}</span></button>`)].join('');
  const status = I.busy ? `<span class="pi-load"></span> News ${I.done}/${I.total}` : I.total ? `${all.length} Meldungen · ${I.total} Titel` : '';
  const rows = shown.map(({ sym, it }) => {
    const act = it.analyst ? ANALYST_ACTIONS[it.analyst.action] : null;
    const href = it.origin === 'tv' ? headlineUrl({ title: it.title, source: it.source, date: it.date, url: it.source_url, c: I.cands.get(sym) ?? null, symbol: sym }) : it.url;
    const quiet = it.analyst?.action === 'reiterate';
    return `<article class="pi-news${quiet ? ' is-quiet' : ''}">
      <div class="pi-news__meta"><button class="pi-sym pi-sym--sm" data-sym="${esc(sym)}">${esc(sym)}</button>
        <span>${newsDay(it.date)}${it.source ? ` · ${esc(it.source)}` : ''}</span>
        ${act ? `<span class="pi-tag${act.tone ? ` pi-tag--${act.tone}` : ''}">${esc(act.label)}</span>` : ''}
        ${it.source_url ? `<a class="pi-src" href="${esc(it.source_url)}" target="_blank" rel="noopener" title="Quelle öffnen" aria-label="Quelle öffnen">${icons.externalLink}</a>` : ''}
      </div>
      <div class="pi-news__title">${href ? `<a href="${esc(href)}" target="_blank" rel="noopener"${it.origin === 'tv' ? ` title="${HEADLINE_TIP}"` : ''}>${esc(it.title)}</a>` : esc(it.title)}</div>
    </article>`;
  }).join('');
  return `<div class="pi-filter">${pills}</div>
    <div class="pi-status">${status}${!I.busy && I.total ? ` <button class="btn-text pi-reload" data-pi-reload>${icons.refreshCw} Aktualisieren</button>` : ''}</div>
    ${rows || (I.busy ? '' : `<div class="pi-empty">${I.total ? 'Keine News gefunden.' : 'Keine Portfolio-Titel im Workspace.'}</div>`)}
    ${pool.length > shown.length ? `<button class="pi-more" data-pi-more>Weitere ${Math.min(NEWS_STEP, pool.length - shown.length)} von ${pool.length - shown.length} zeigen</button>` : ''}
    ${I.errors ? `<div class="pi-empty">${I.errors} Abrufe ohne Antwort</div>` : ''}`;
}
function infoHtml(items, I) {
  const ev = earningsEvents(items);
  const sigs = portfolioSignals(items);
  const missing = items.filter((x) => !x.c).length;
  return `<div class="pf-section"><div class="pf-section__title">News</div><div id="pi-news">${newsHtml(I)}</div></div>
    <div class="pf-section"><div class="pf-section__title">Quartalszahlen</div>${calendarHtml(ev)}</div>
    <div class="pf-section"><div class="pf-section__title">Chart-Signale</div>${signalsHtml(sigs, items.filter((x) => x.c).length)}
      ${missing ? `<div class="pi-empty">${missing} Position${missing > 1 ? 'en' : ''} ohne Discovery-Titel</div>` : ''}</div>`;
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
 * @param {(rows:object[]) => Array<{sym:string, name?:string, c:object|null}>} [opts.infoItems]  Discovery-Kandidaten der Positionen (Reiter Info)
 * @param {(c:object, force:boolean) => Promise<object[]>} [opts.loadNews]  News eines Titels (ROIC + TV, gemischt)
 * @param {(msg:string, kind?:string) => void} [opts.toast]
 */
export function openPortfolioModal({ loadTickers, live = null, getFx = null, onOpenSymbol = null, extra = null, onCalc = null, infoItems = null, loadNews = null, toast = null } = {}) {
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
      <button class="pf-tab" data-pftab="info">Info</button>
    </div>
  </header>
  <main class="pm-main">
    <div id="perf"><div class="tcard__empty">Merkliste wird geladen …</div></div>
    <div id="archive" hidden></div>
    <div id="info" hidden></div>
  </main>
  <div class="pf-fs" id="pf-fs" hidden></div>
</div>`;
  document.body.appendChild(host);
  /* Hell/Dunkel der App an den Host spiegeln (Shadow DOM sieht `html[data-theme]` nicht zuverlässig). */
  const syncTheme = () => { host.dataset.theme = document.documentElement.getAttribute('data-theme') || 'light'; };
  syncTheme();
  const themeObs = new MutationObserver(syncTheme);
  themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const prevOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  const $ = (id) => root.getElementById(id);

  const S = { tickers: [], savedAt: null, tab: 'perf', tm: 'all', sort: { col: 'date', dir: -1 }, sortT: { col: 'pl', dir: -1 }, av: 'sales', cs: { key: 'wert', dir: -1 }, nk: {}, busy: false, err: '' };
  try { if (localStorage.getItem(ARCH_VIEW_KEY) === 'ticker') S.av = 'ticker'; } catch { /* gesperrt */ }
  const renderArchive = () => { $('archive').innerHTML = archiveView(S.tickers, S); };
  let rows = [];
  /* Reiter Info: News je Symbol, geladen beim ersten Öffnen (Wellen von 4), danach aus dem Cache der Quellen. */
  const I = { news: new Map(), cands: new Map(), filter: '', limit: NEWS_STEP, busy: false, done: 0, total: 0, errors: 0, loaded: false };
  const items = () => (infoItems ? infoItems(rows) : []);
  function renderInfo() { if (S.tab === 'info') $('info').innerHTML = infoHtml(items(), I); }
  function renderNews() { const el = $('pi-news'); if (el) el.innerHTML = newsHtml(I); }
  async function loadAllNews(force = false) {
    if (!loadNews || I.busy) return;
    const list = items().filter((x) => x.c);
    I.cands = new Map(list.map((x) => [x.sym, x.c]));
    Object.assign(I, { busy: true, done: 0, total: list.length, errors: 0, loaded: true });
    if (force) I.news.clear();
    renderNews();
    for (let i = 0; i < list.length; i += 4) {
      await Promise.all(list.slice(i, i + 4).map(async ({ sym, c }) => {
        try { I.news.set(sym, await loadNews(c, force)); } catch { I.errors++; }
        I.done++;
      }));
      if (host.isConnected) renderNews();
    }
    I.busy = false;
    if (host.isConnected) renderNews();
  }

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
    for (const r of rows) Object.assign(r, { an: null, fair: null, biasSvg: null, biasTip: '' }, extra?.(r) ?? {});
    $('perf').innerHTML = perfHtml(rows, S.tm, S.cs, S.nk);
    renderFs();
    if (S.tab === 'archive') renderArchive();
    renderInfo();
    meta();
  }
  function renderFs() {
    const el = $('pf-fs');
    el.hidden = !S.fs;
    el.innerHTML = S.fs ? fsHtml(rows, S.tm) : '';
  }
  function setFs(on) { S.fs = on; renderFs(); }
  const onResize = () => { if (S.fs) renderFs(); };          // Handy drehen: Kacheln neu
  window.addEventListener('resize', onResize);
  async function load(force = false) {
    S.busy = true; S.err = ''; meta();
    try {
      const r = await loadTickers(force);
      if (!r) S.err = 'Merkliste nicht erreichbar (Backend in den Einstellungen?)';
      else { S.tickers = r.tickers ?? []; S.savedAt = r.savedAt ?? null; }
    } catch (err) { S.err = `Merkliste: ${err.message}`; }
    S.busy = false;
    render();
    if (S.tab === 'info' && !I.loaded && rows.length) loadAllNews(false);
  }

  function switchTab(tab) {
    S.tab = tab;
    root.querySelectorAll('.pf-tab').forEach((b) => b.classList.toggle('is-active', b.dataset.pftab === tab));
    $('perf').hidden = tab !== 'perf';
    $('archive').hidden = tab !== 'archive';
    $('info').hidden = tab !== 'info';
    if (tab === 'archive') renderArchive();
    if (tab === 'info') { renderInfo(); if (!I.loaded && rows.length) loadAllNews(false); }
  }

  function close() {
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', onResize);
    themeObs.disconnect();
    document.body.style.overflow = prevOverflow;
    host.remove();
  }
  const ctrl = {
    hide: () => { host.hidden = true; document.body.style.overflow = prevOverflow; },
    show: () => { host.hidden = false; document.body.style.overflow = 'hidden'; render(); },
    close,
  };
  function calc(sym) {
    const r = rows.find((x) => x.symbol === sym);
    if (!r || !onCalc) return;
    const d = cardData(r), amt = parseEur(S.nk[sym]);
    onCalc(r, { pct: amt != null && d.wert ? amt / d.wert * 100 : d.nkPct });
  }
  function onKey(e) {
    if (e.key !== 'Escape' || host.hidden) return;
    if (document.querySelector('.nk-modal')) return;            // der Rechner schliesst sich selbst
    if (S.fs) { setFs(false); return; }                         // erst das Vollbild der Treemap
    close();
  }
  document.addEventListener('keydown', onKey);

  /* Nachkauf-Feld: nur das Ergebnis neben dem Feld neu zeichnen (ein render() nähme den Fokus). */
  root.addEventListener('input', (e) => {
    const inp = e.target.closest?.('[data-nk]');
    if (!inp) return;
    const sym = inp.dataset.nk;
    S.nk[sym] = inp.value;
    const r = rows.find((x) => x.symbol === sym);
    const out = [...root.querySelectorAll('[data-nkres]')].find((el) => el.dataset.nkres === sym);
    if (r && out) out.innerHTML = nkResHtml(cardData(r), parseEur(inp.value));
  });
  root.addEventListener('focusin', (e) => { if (e.target.matches?.('[data-nk]')) e.target.select(); });
  root.addEventListener('click', (e) => {
    if (e.target.closest('.pc-nkin')) return;                   // Feld antippen öffnet nicht das Detail-Sheet
    const calcBtn = e.target.closest('[data-calc]');
    if (calcBtn) { calc(calcBtn.dataset.calc); return; }
    const srt = e.target.closest('[data-pc-sort]');
    if (srt) { S.cs = { key: srt.dataset.pcSort, dir: S.cs.key === srt.dataset.pcSort ? S.cs.dir : -1 }; render(); return; }
    if (e.target.closest('[data-pc-dir]')) { S.cs = { ...S.cs, dir: -S.cs.dir }; render(); return; }
    const card = e.target.closest('[data-card]');
    if (card) { openSym(card.dataset.card); return; }
    const tabBtn = e.target.closest('.pf-tab');
    if (tabBtn) { switchTab(tabBtn.dataset.pftab); return; }
    const pf = e.target.closest('[data-pi-filter]');
    if (pf) { I.filter = pf.dataset.piFilter; I.limit = NEWS_STEP; renderNews(); return; }
    if (e.target.closest('[data-pi-more]')) { I.limit += NEWS_STEP; renderNews(); return; }
    if (e.target.closest('[data-pi-reload]')) { loadAllNews(true); return; }
    if (e.target.closest('[data-pf-fs]')) { setFs(!S.fs); return; }
    const tm = e.target.closest('[data-pf-tm]');
    if (tm) { S.tm = tm.dataset.pfTm; render(); return; }
    const av = e.target.closest('[data-archview]');
    if (av) { S.av = av.dataset.archview; setItemSafe(ARCH_VIEW_KEY, S.av); renderArchive(); return; }
    const th = e.target.closest('th[data-archcol]');
    if (th) {
      const key = th.dataset.archcol, f = S.av === 'ticker' ? 'sortT' : 'sort';
      const first = f === 'sortT' && key !== 'symbol' ? -1 : 1;      // Saldo-Ansicht: Zahlen zuerst absteigend
      S[f] = { col: key, dir: S[f].col === key ? -S[f].dir : first };
      renderArchive(); return;
    }
    if (e.target.closest('#btn-arch-csv')) { if (!(S.av === 'ticker' ? exportSaldoCsv(S.tickers, S.sortT) : exportArchiveCsv(S.tickers))) toast?.('Keine realisierten Gewinne vorhanden', 'info'); return; }
    if (e.target.closest('#close')) { close(); return; }
    if (e.target.closest('#reload')) { if (!S.busy) load(true); return; }
    const symEl = e.target.closest('[data-sym]');
    if (symEl) { if (S.fs) setFs(false); openSym(symEl.getAttribute('data-sym')); }
  });
  root.addEventListener('keydown', (e) => {
    if (e.target.matches?.('[data-nk]')) { if (e.key === 'Enter') e.target.blur(); return; }
    const card = (e.key === 'Enter' || e.key === ' ') && e.target.closest?.('[data-card]');
    if (card && !e.target.closest('[data-calc]')) { e.preventDefault(); openSym(card.dataset.card); }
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
