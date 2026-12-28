/**
 * Live-Zusammenfassung der Markttag-Ampel (seit 22.12.2026) — reine Logik, ohne KI, ohne Netz.
 * Baut aus dem Ergebnis von `computeLiveDay` zwei bis fünf kurze Sätze, damit Text und Kacheln nie auseinanderlaufen.
 * Fehlende Werte lassen nur den jeweiligen Satz weg. Nur für die Phasen „live“ und „post“.
 */
import { plainCap } from './market-bullets.js?v=20261228b';

const nf1 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const ok = (v) => typeof v === 'number' && Number.isFinite(v);
const pct = (v) => { const r = Math.round(v * 10) / 10; return `${r > 0 ? '+' : r < 0 ? '−' : ''}${nf1.format(Math.abs(r))} %`; };

/* TradingView-Sektoren auf Deutsch; ein unbekannter Name bleibt, wie er ist. */
const SECTOR_DE = {
  'Commercial Services': 'Gewerbliche Dienste', Communications: 'Telekommunikation', 'Consumer Durables': 'Langlebige Konsumgüter',
  'Consumer Non-Durables': 'Verbrauchsgüter', 'Consumer Services': 'Konsumdienste', 'Distribution Services': 'Großhandel',
  'Electronic Technology': 'Elektronik und Chips', 'Energy Minerals': 'Öl und Gas', Finance: 'Finanzen', 'Health Services': 'Gesundheitsdienste',
  'Health Technology': 'Pharma und Medizintechnik', 'Industrial Services': 'Industriedienste', 'Non-Energy Minerals': 'Metalle und Baustoffe',
  'Process Industries': 'Prozessindustrie', 'Producer Manufacturing': 'Maschinenbau', 'Retail Trade': 'Einzelhandel',
  'Technology Services': 'Software und IT-Dienste', Transportation: 'Transport', Utilities: 'Versorger',
};

function dayWord(a, b) {
  const both = [a, b].filter(ok);
  if (both.length === 2 && Math.max(a, b) >= 0.3 && Math.min(a, b) <= -0.3) return 'Gemischter US-Tag';
  const m = both.reduce((s, v) => s + v, 0) / both.length;
  return m >= 1.5 ? 'Starker US-Tag' : m >= 0.3 ? 'Freundlicher US-Tag' : m > -0.3 ? 'US-Börse wenig verändert' : m > -2 ? 'Schwacher US-Tag' : 'Sehr schwacher US-Tag';
}

/** → Text oder '' (keine Daten). */
export function liveSummary(res) {
  if (!res) return '';
  const past = res.phase === 'post', out = [];
  const ix = res.indices ?? {}, m = res.market ?? {}, b = res.breadth ?? {};
  const s = ix.SPX?.change, n = ix.NDX?.change;
  if (ok(s) || ok(n)) out.push(`${dayWord(s, n)}: ${[ok(s) && `S&P 500 ${pct(s)}`, ok(n) && `Nasdaq ${pct(n)}`].filter(Boolean).join(', ')}.`);

  const total = (m.advancers ?? 0) + (m.decliners ?? 0);
  const vol = !ok(m.vol_up_pct) ? '' : m.vol_up_pct >= 55 ? `das Volumen ${past ? 'stützte' : 'stützt'}`
    : m.vol_up_pct <= 45 ? `das Volumen ${past ? 'drückte' : 'drückt'} nach unten` : `das Volumen ${past ? 'war' : 'ist'} ausgeglichen`;
  if (total) {
    const p = Math.round((m.advancers / total) * 100);
    out.push(`${p < 45 ? 'Nur ' : ''}${p} % der Aktien ${past ? 'stiegen' : 'steigen'}${vol ? `, ${vol}` : ''}.`);
  } else if (vol) out.push(`${vol[0].toUpperCase()}${vol.slice(1)}.`);

  const hi = b.sector_best?.[0], lo = b.sector_worst?.[0];
  if (b.sector_src === 'market' && hi && lo && hi.sector !== lo.sector) {
    const f = (x) => `${SECTOR_DE[x.sector] ?? x.sector} (${pct(x.median_chg)})`;
    out.push(`Vorn ${past ? 'lag' : 'liegt'} ${f(hi)}, hinten ${f(lo)}.`);
  }

  const v = ix.VIX?.close;
  if (ok(v)) out.push(`VIX ${nf1.format(v)}${ok(ix.VIX.change) ? ` (${pct(ix.VIX.change)})` : ''}, ${v <= 15 ? 'ruhig' : v < 20 ? 'noch ruhig' : v < 25 ? 'erhöht' : v < 30 ? 'nervös' : 'sehr nervös'}.`);

  // Begrenzung erklären, warum die Farbe schlechter ist als die Punkte – das darf nie fehlen.
  if (res.caps?.length) out.push(...res.caps.map(plainCap));
  return out.join(' ');
}
