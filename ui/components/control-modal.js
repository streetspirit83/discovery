/**
 * Kontroll-Modal – kriterienbasierte Multi-Selektion für Bulk-Aktionen.
 *
 * Öffnet sich über den Button in der Subbar. Kriterien auf den AKTIVEN Bucket:
 * - Overall-Score als Dual-Range-Slider (min–max) + „auch ohne Score"
 * - Sektoren, Substanz (stark/mittel/schwach), Größenklassen (MCap),
 *   Dividendenhöhe, Wachstum 6M (perf_6m) je als Multi-Select-Dropdown
 *   (dieselbe filterMultiSelect-Komponente wie in der Filterbar)
 *
 * - „Neu seit“ (seit 09.12.2026): Schieberegler Alle · 1 · 2 · 3 · 7 · 14 · 30 · 60 · 90 Tage auf
 *   `first_discovered_at` (erstmals in der App gefunden)
 *
 * - Bias-Ebenen Regime · Trend · Momentum einzeln, Momentum-Einstieg (Stufen) und PerfW (seit 23.12.2026): Knöpfe mit
 *   Trefferzahl (ODER in der Zeile, UND zwischen den Zeilen; gezählt mit allen übrigen Kriterien) bzw. Regler von–bis.
 *   Titel ohne Wert fallen nur heraus, solange das jeweilige Kriterium gesetzt ist.
 *
 * Live-Trefferzähler; „Auswählen" setzt die Tabellen-Selektion auf die
 * Treffer → die Bulk-Bar mit allen Aktionen (Löschen/Export/…) erscheint.
 */

import { icons } from '../lib/icons.js?v=20261103f';
import { filterMultiSelect } from './filter-multiselect.js?v=20261206h';
import { newScores } from '../lib/new-scores.js?v=20261225d';
import { liveOverallScore, capSizeFromMC, volRatioPct } from './candidate-list.js?v=20261231zc';
import { monthlyGrowthRate } from '../lib/tv-upside.js';
import { computeBias, BIAS_LEVELS } from '../lib/tv-sentiment.js?v=20260807a';
import { trendRisk, TW_LEVEL } from '../lib/trend-risk.js?v=20261231w';
import { trend200, T200_STATE } from '../lib/trend200.js?v=20261225c';
import { momentumEntry, ME_LEVEL } from '../lib/momentum-entry.js?v=20261231w';
import { MEGA_CLUSTERS, megaClusterOf } from '../lib/sector-clusters.js?v=20260807a';

const DIV_BUCKETS = [
  { value: 'none',  label: 'Keine Dividende' },
  { value: 'lt2',   label: 'bis 2 %' },
  { value: '2to4',  label: '2–4 %' },
  { value: 'gt4',   label: 'über 4 %' },
];
const GROWTH_BUCKETS = [
  { value: 'neg',    label: 'negativ' },
  { value: '0to10',  label: '0–10 %' },
  { value: '10to30', label: '10–30 %' },
  { value: 'gt30',   label: 'über 30 %' },
];
// Δ1W / Δ1M – kurzfristige Kursveränderung (kann negativ sein).
const CHG_BUCKETS = [
  { value: 'neg',    label: 'negativ' },
  { value: '0to5',   label: '0–5 %' },
  { value: '5to15',  label: '5–15 %' },
  { value: 'gt15',   label: 'über 15 %' },
];
// ØGr/M – Ø monatliche Wachstumsrate (geometrisch aus Perf.6M).
const OGRM_BUCKETS = [
  { value: 'neg',   label: 'negativ' },
  { value: '0to3',  label: '0–3 %' },
  { value: '3to8',  label: '3–8 %' },
  { value: 'gt8',   label: 'über 8 %' },
];
// V/Ø10d / V/Ø30d – aktuelles Volumen ÷ Ø-Volumen in % (Volumen-Impuls).
const VOLR_BUCKETS = [
  { value: 'lt50',     label: '< 50 %' },
  { value: '50to100',  label: '50–100 %' },
  { value: '100to150', label: '100–150 %' },
  { value: 'gt150',    label: '≥ 150 % (Spike)' },
];
const HEALTH_OPTIONS = [   // seit 24.12.2026 Substanz statt Health
  { value: 'stark',   label: 'Stark (≥67)' },
  { value: 'mittel',  label: 'Mittel (33–66)' },
  { value: 'schwach', label: 'Schwach (<33)' },
];
const CAP_OPTIONS = [
  { value: 'micro', label: 'Micro (<300M)' },
  { value: 'small', label: 'Small (300M–2B)' },
  { value: 'mid',   label: 'Mid (2–50B)' },
  { value: 'large', label: 'Large (>50B)' },
];

/** Stufen des Reglers „Neu seit“ in Tagen; 0 = alle (kein Filter). */
const NEW_STEPS = [0, 1, 2, 3, 7, 14, 30, 60, 90];
const newLabel = (d) => (!d ? 'alle' : d === 1 ? 'seit 24 h' : `seit ${d} Tagen`);
const discoveredMs = (c) => { const t = c.first_discovered_at ? Date.parse(c.first_discovered_at) : NaN; return Number.isFinite(t) ? t : null; };

/* Knopfzeilen: je Bias-Ebene die Richtung des Ring-Segments (`dirs`), dazu die Stufe des Momentum-Einstiegs. */
const DIR_OPTIONS = [
  { value: 'up',   label: 'positiv', tone: 'pos' },
  { value: 'flat', label: 'neutral', tone: 'muted' },
  { value: 'dn',   label: 'negativ', tone: 'neg' },
];
const LEVEL_HINT = {
  regime: 'Großes Bild: Kurs und SMA50 zur SMA200, Wochentrend',
  trend: 'Tagestrend, ADX-Richtung, Aroon, 1 Monat',
  momentum: 'Kurzfristig: Woche, Tag, MACD, RSI',
};
const SEGS = [
  ...BIAS_LEVELS.map(([key, label]) => ({ key, label, title: LEVEL_HINT[key], options: DIR_OPTIONS,
    valueOf: (c) => computeBias(c.tv_data)?.dirs[key] ?? null })),
  { key: 'me', label: 'ME', title: 'Momentum-Einstieg: Stufe wie in der Spalte „ME“',
    options: Object.entries(ME_LEVEL).map(([value, l]) => ({ value, label: value === 'none' ? 'kein' : l.label, tone: l.tone })),
    valueOf: (c) => momentumEntry(c)?.level ?? 'none' },
  { key: 'tw', label: 'TW', title: 'Trendwendegefahr: Stufe wie in der Spalte „TW“, „kein“ = kein Aufwärtstrend, unter der SMA200',
    options: Object.entries(TW_LEVEL).map(([value, l]) => ({ value, label: value === 'off' ? 'kein' : l.short, tone: l.tone })),
    valueOf: (c) => trendRisk(c)?.level ?? null },
  { key: 't200', label: '200er', title: 'Trend an der SMA200 wie in der Spalte „200er“',
    options: Object.entries(T200_STATE).map(([value, l]) => ({ value, label: l.chip, tone: l.tone })),
    valueOf: (c) => { const t = trend200(c); return t?.known ? t.state : null; } },
];
const passesSeg = (c, seg, sel) => !sel.length || sel.includes(seg.valueOf(c));

/** PerfW-Regler in %; an den Enden offen (−15 = „und weniger“, +15 = „und mehr“). */
const PW = 15;
const signed = (v) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0');
const pwLabel = ({ pwMin: a, pwMax: b }) => (a <= -PW && b >= PW ? 'alle' : b >= PW ? `ab ${signed(a)} %`
  : a <= -PW ? `bis ${signed(b)} %` : `${signed(a)} bis ${signed(b)} %`);

/** Kurztext der gesetzten Tabellenfilter (Neu · Bias-Ebenen · ME · PerfW); leer = keiner davon gesetzt. */
export function criteriaNote(crit) {
  const out = [];
  if (crit.newDays) out.push(`neu ${newLabel(crit.newDays)}`);
  for (const s of SEGS) if (crit[s.key].length) out.push(`${s.label} ${s.options.filter((o) => crit[s.key].includes(o.value)).map((o) => o.label).join('/')}`);
  if (pwLabel(crit) !== 'alle') out.push(`PerfW ${pwLabel(crit)}`);
  return out.join(' · ');
}

const divBucket = (d) => (d == null || d <= 0 ? 'none' : d < 2 ? 'lt2' : d <= 4 ? '2to4' : 'gt4');
const growthBucket = (g) => (g < 0 ? 'neg' : g < 10 ? '0to10' : g < 30 ? '10to30' : 'gt30');
const chgBucket = (v) => (v < 0 ? 'neg' : v < 5 ? '0to5' : v < 15 ? '5to15' : 'gt15');
const ogrmBucket = (v) => (v < 0 ? 'neg' : v < 3 ? '0to3' : v < 8 ? '3to8' : 'gt8');
const volrBucket = (v) => (v < 50 ? 'lt50' : v < 100 ? '50to100' : v < 150 ? '100to150' : 'gt150');

/** Prüft einen Kandidaten gegen die eingestellten Kriterien (AND über alle). */
export function matchesCriteria(c, crit) {
  const tv = c.tv_data;
  if (crit.newDays) {
    const t = discoveredMs(c);
    if (t == null || t < Date.now() - crit.newDays * 86400000) return false;
  }
  const score = liveOverallScore(tv)?.total ?? null;
  if (score == null) {
    if (!crit.includeNoScore) return false;
  } else if (score < crit.scoreMin || score > crit.scoreMax) {
    return false;
  }
  if (crit.pwMin > -PW || crit.pwMax < PW) {
    const v = tv?.perf_w;
    if (v == null || (crit.pwMin > -PW && v < crit.pwMin) || (crit.pwMax < PW && v > crit.pwMax)) return false;
  }
  if (!SEGS.every((s) => passesSeg(c, s, crit[s.key]))) return false;
  if (crit.mega.length && !crit.mega.includes(megaClusterOf(c.sector))) return false;
  if (crit.sectors.length && !crit.sectors.includes(c.sector)) return false;
  if (crit.health.length) {
    const lc = newScores(c).sub.level ?? null;
    if (!lc || !crit.health.includes(lc)) return false;
  }
  if (crit.caps.length && !crit.caps.includes(capSizeFromMC(tv?.market_cap))) return false;
  if (crit.div.length && !crit.div.includes(divBucket(tv?.dividend_yield))) return false;
  if (crit.growth.length) {
    const g = tv?.perf_6m;
    if (g == null || !crit.growth.includes(growthBucket(g))) return false;
  }
  if (crit.chg1w.length) {
    const v = tv?.change_1w;
    if (v == null || !crit.chg1w.includes(chgBucket(v))) return false;
  }
  if (crit.chg1m.length) {
    const v = tv?.change_1m;
    if (v == null || !crit.chg1m.includes(chgBucket(v))) return false;
  }
  if (crit.ogrm.length) {
    const v = monthlyGrowthRate(tv?.perf_6m, 6);
    if (v == null || !crit.ogrm.includes(ogrmBucket(v))) return false;
  }
  if (crit.vol10d.length) {
    const v = volRatioPct(c, 10);
    if (v == null || !crit.vol10d.includes(volrBucket(v))) return false;
  }
  if (crit.vol30d.length) {
    const v = volRatioPct(c, 30);
    if (v == null || !crit.vol30d.includes(volrBucket(v))) return false;
  }
  return true;
}

const defaultCriteria = () => ({
  scoreMin: 0, scoreMax: 100, includeNoScore: true, newDays: 0,
  regime: [], trend: [], momentum: [], me: [], tw: [], t200: [], pwMin: -PW, pwMax: PW,
  sectors: [], mega: [], health: [], caps: [], div: [], growth: [],
  chg1w: [], chg1m: [], ogrm: [], vol10d: [], vol30d: [],
});

/**
 * @param {{ candidates: Array, bucket: string, onApply: (ids: string[]) => void }} opts
 */
export function renderControlModal({ candidates = [], bucket = '', onApply } = {}) {
  if (document.getElementById('control-modal-overlay')) return;
  const crit = defaultCriteria();
  const sectors = [...new Set(candidates.map((c) => c.sector).filter(Boolean))].sort();

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'control-modal-overlay';
  overlay.innerHTML = `
    <div class="modal control-modal" role="dialog" aria-modal="true" aria-label="Kontroll-Center">
      <div class="modal-header">
        <h2>${icons.sliders} Kontrolle <span class="ctl-bucket">${bucket}</span></h2>
        <button class="icon-btn" id="ctl-close" aria-label="Schließen">${icons.xMark}</button>
      </div>
      <div class="modal-body">
        <div class="ctl-row">
          <span class="ctl-label">Score alt</span>
          <div class="ctl-range" id="ctl-range">
            <div class="ctl-range__track"></div>
            <div class="ctl-range__fill" id="ctl-range-fill"></div>
            <input type="range" id="ctl-score-min" min="0" max="100" step="5" value="0" aria-label="Score Minimum">
            <input type="range" id="ctl-score-max" min="0" max="100" step="5" value="100" aria-label="Score Maximum">
          </div>
          <span class="ctl-range__val" id="ctl-score-val">0–100</span>
        </div>
        <div class="ctl-row">
          <span class="ctl-label">Neu</span>
          <input type="range" class="ctl-new" id="ctl-new" min="0" max="${NEW_STEPS.length - 1}" step="1" value="0"
            aria-label="Neu in der App seit" title="Nur Titel, die seit dem gewählten Zeitraum erstmals in der App aufgetaucht sind">
          <span class="ctl-range__val" id="ctl-new-val">alle</span>
        </div>
        <label class="ctl-noscore">
          <input type="checkbox" id="ctl-noscore" checked> Kandidaten ohne „Score alt“ einbeziehen
        </label>
        <div class="ctl-segs" id="ctl-segs">${SEGS.map((s, i) => `
          ${i === 0 ? '<div class="ctl-head">Bias je Ebene</div>' : s.key === 'me' ? '<div class="ctl-head">Einstieg und Woche</div>' : ''}
          <div class="ctl-row ctl-seg" role="group" aria-label="${s.key === 'me' ? 'Momentum-Einstieg' : `Bias ${s.label}`}" title="${s.title}">
            <span class="ctl-label">${s.label}</span>
            <div class="ctl-seg__opts">${s.options.map((o) => `<button type="button" class="ctl-opt ctl-opt--${o.tone}" data-seg="${s.key}" data-v="${o.value}" aria-pressed="false">
              <i aria-hidden="true"></i>${o.label}<span class="ctl-opt__n"></span></button>`).join('')}</div>
          </div>`).join('')}
          <div class="ctl-row" title="Performance der letzten rund 5 Handelstage; an den Enden offen">
            <span class="ctl-label">PerfW</span>
            <div class="ctl-range">
              <div class="ctl-range__track"></div>
              <div class="ctl-range__fill" id="ctl-pw-fill"></div>
              <input type="range" id="ctl-pw-min" min="${-PW}" max="${PW}" step="1" value="${-PW}" aria-label="PerfW Minimum in Prozent">
              <input type="range" id="ctl-pw-max" min="${-PW}" max="${PW}" step="1" value="${PW}" aria-label="PerfW Maximum in Prozent">
            </div>
            <span class="ctl-range__val ctl-pw-val" id="ctl-pw-val">alle</span>
          </div>
        </div>
        <div class="ctl-drops" id="ctl-drops"></div>
        <div class="ctl-hits" id="ctl-hits"></div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" id="ctl-reset">Zurücksetzen</button>
        <button class="btn btn-primary" id="ctl-apply"></button>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  const $ = (id) => overlay.querySelector(`#${id}`);
  const minEl = $('ctl-score-min');
  const maxEl = $('ctl-score-max');

  const matched = () => candidates.filter((c) => matchesCriteria(c, crit));

  const renderHits = () => {
    const n = matched().length;
    $('ctl-hits').innerHTML = `<b>${n}</b> von ${candidates.length} Kandidaten matchen die Kriterien`;
    const apply = $('ctl-apply');
    apply.textContent = n ? `${n} auswählen` : 'Auswählen';
    apply.disabled = !n;
    renderSegs();
  };

  // Knopfzeilen: Zahl = Treffer mit allen übrigen Kriterien (die eigene Zeile zählt nicht mit).
  const renderSegs = () => {
    const open = { ...crit, ...Object.fromEntries(SEGS.map((s) => [s.key, []])) };
    const count = {};
    for (const c of candidates) {
      if (!matchesCriteria(c, open)) continue;
      for (const s of SEGS) {
        if (!SEGS.every((o) => o === s || passesSeg(c, o, crit[o.key]))) continue;
        const k = `${s.key}:${s.valueOf(c)}`;
        count[k] = (count[k] ?? 0) + 1;
      }
    }
    overlay.querySelectorAll('.ctl-opt').forEach((b) => {
      const on = crit[b.dataset.seg].includes(b.dataset.v), n = count[`${b.dataset.seg}:${b.dataset.v}`] ?? 0;
      b.setAttribute('aria-pressed', on);
      b.classList.toggle('is-empty', !n && !on);
      b.querySelector('.ctl-opt__n').textContent = n;
    });
  };

  const renderRange = () => {
    $('ctl-score-val').textContent = `${crit.scoreMin}–${crit.scoreMax}`;
    const fill = $('ctl-range-fill');
    fill.style.left = `${crit.scoreMin}%`;
    fill.style.width = `${crit.scoreMax - crit.scoreMin}%`;
  };

  // Dual-Slider: Min darf Max nicht überholen (und umgekehrt).
  minEl.addEventListener('input', () => {
    crit.scoreMin = Math.min(+minEl.value, crit.scoreMax);
    minEl.value = crit.scoreMin;
    renderRange(); renderHits();
  });
  maxEl.addEventListener('input', () => {
    crit.scoreMax = Math.max(+maxEl.value, crit.scoreMin);
    maxEl.value = crit.scoreMax;
    renderRange(); renderHits();
  });
  const newEl = $('ctl-new');
  const renderNew = () => {
    const d = crit.newDays;
    const n = d ? candidates.filter((c) => { const t = discoveredMs(c); return t != null && t >= Date.now() - d * 86400000; }).length : null;
    $('ctl-new-val').textContent = d ? `${newLabel(d)} · ${n}` : 'alle';
    newEl.style.setProperty('--p', `${(+newEl.value / (NEW_STEPS.length - 1)) * 100}%`);
  };
  newEl.addEventListener('input', () => { crit.newDays = NEW_STEPS[+newEl.value] ?? 0; renderNew(); renderHits(); });
  $('ctl-segs').addEventListener('click', (e) => {
    const b = e.target.closest('.ctl-opt');
    if (!b) return;
    const { seg, v } = b.dataset;
    crit[seg] = crit[seg].includes(v) ? crit[seg].filter((x) => x !== v) : [...crit[seg], v];
    renderHits();
  });
  const pwMinEl = $('ctl-pw-min'), pwMaxEl = $('ctl-pw-max');
  const renderPw = () => {
    pwMinEl.value = crit.pwMin; pwMaxEl.value = crit.pwMax;
    pwMinEl.style.zIndex = crit.pwMin > 0 ? 1 : '';   // rechts aussen bleibt der Min-Daumen greifbar
    $('ctl-pw-val').textContent = pwLabel(crit);
    const fill = $('ctl-pw-fill'), pct = (x) => ((x + PW) / (2 * PW)) * 100;
    fill.style.left = `${pct(crit.pwMin)}%`;
    fill.style.width = `${pct(crit.pwMax) - pct(crit.pwMin)}%`;
  };
  pwMinEl.addEventListener('input', () => { crit.pwMin = Math.min(+pwMinEl.value, crit.pwMax); renderPw(); renderHits(); });
  pwMaxEl.addEventListener('input', () => { crit.pwMax = Math.max(+pwMaxEl.value, crit.pwMin); renderPw(); renderHits(); });

  $('ctl-noscore').addEventListener('change', (e) => { crit.includeNoScore = e.target.checked; renderHits(); });

  // Multi-Select-Dropdowns (Filterbar-Komponente wiederverwendet).
  const buildDrops = () => {
    const host = $('ctl-drops');
    host.innerHTML = '';
    const mk = (cfg) => host.appendChild(filterMultiSelect(cfg));
    mk({ id: 'ctl-mega', label: 'Mega', title: 'Nach Mega-Cluster filtern (5 Sektor-Gruppen, Mehrfachauswahl)',
      options: MEGA_CLUSTERS.map((m) => ({ value: m.key, label: m.label })), selected: crit.mega,
      onChange: (v) => { crit.mega = v; renderHits(); } });
    mk({ id: 'ctl-sectors', label: 'Sektoren', title: 'Nach Sektor filtern (Mehrfachauswahl)',
      options: sectors.map((s) => ({ value: s, label: s })), selected: crit.sectors,
      onChange: (v) => { crit.sectors = v; renderHits(); } });
    mk({ id: 'ctl-health', label: 'Substanz', title: 'Substanz: Firma und Preis für 2 bis 3 Jahre (Mehrfachauswahl)',
      options: HEALTH_OPTIONS, selected: crit.health,
      onChange: (v) => { crit.health = v; renderHits(); } });
    mk({ id: 'ctl-caps', label: 'Größe', title: 'Größenklasse nach Marktkapitalisierung (Mehrfachauswahl)',
      options: CAP_OPTIONS, selected: crit.caps,
      onChange: (v) => { crit.caps = v; renderHits(); } });
    mk({ id: 'ctl-div', label: 'Dividende', title: 'Dividendenrendite (Mehrfachauswahl)',
      options: DIV_BUCKETS, selected: crit.div,
      onChange: (v) => { crit.div = v; renderHits(); } });
    mk({ id: 'ctl-growth', label: 'Wachstum 6M', title: 'Kursentwicklung der letzten 6 Monate (perf_6m, Mehrfachauswahl)',
      options: GROWTH_BUCKETS, selected: crit.growth,
      onChange: (v) => { crit.growth = v; renderHits(); } });
    mk({ id: 'ctl-chg1w', label: 'Δ1W', title: 'Veränderung 1 Woche (Mehrfachauswahl)',
      options: CHG_BUCKETS, selected: crit.chg1w,
      onChange: (v) => { crit.chg1w = v; renderHits(); } });
    mk({ id: 'ctl-chg1m', label: 'Δ1M', title: 'Veränderung 1 Monat (Mehrfachauswahl)',
      options: CHG_BUCKETS, selected: crit.chg1m,
      onChange: (v) => { crit.chg1m = v; renderHits(); } });
    mk({ id: 'ctl-ogrm', label: 'ØGr/M', title: 'Ø monatliche Growth Rate der letzten 6 Monate (Mehrfachauswahl)',
      options: OGRM_BUCKETS, selected: crit.ogrm,
      onChange: (v) => { crit.ogrm = v; renderHits(); } });
    mk({ id: 'ctl-vol10d', label: 'V/Ø10d', title: 'Aktuelles Volumen ÷ Ø10d in % — Volumen-Impuls (Mehrfachauswahl)',
      options: VOLR_BUCKETS, selected: crit.vol10d,
      onChange: (v) => { crit.vol10d = v; renderHits(); } });
    mk({ id: 'ctl-vol30d', label: 'V/Ø30d', title: 'Aktuelles Volumen ÷ Ø30d in % — Volumen-Impuls (Mehrfachauswahl)',
      options: VOLR_BUCKETS, selected: crit.vol30d,
      onChange: (v) => { crit.vol30d = v; renderHits(); } });
  };
  buildDrops();

  $('ctl-reset').addEventListener('pointerup', () => {
    Object.assign(crit, defaultCriteria());
    minEl.value = 0; maxEl.value = 100; newEl.value = 0; renderNew(); renderPw();
    $('ctl-noscore').checked = true;
    buildDrops(); renderRange(); renderHits();
  });

  const close = () => {
    overlay.remove();
    document.removeEventListener('keydown', onKey);
  };
  // Escape: erst das offene Multi-Select-Popover schließen (macht dessen
  // eigener Listener), das Modal nur schließen, wenn keins offen ist.
  const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('.fms-pop')) close(); };
  document.addEventListener('keydown', onKey);
  $('ctl-close').addEventListener('pointerup', close);
  overlay.addEventListener('pointerup', (e) => { if (e.target === overlay) close(); });

  $('ctl-apply').addEventListener('pointerup', () => {
    const ids = matched().map((c) => c.id);
    if (!ids.length) return;
    close();
    onApply?.(ids, { ...crit });
  });

  renderRange();
  renderPw();
  renderHits();
}
