/**
 * Schlagzeile → ChatGPT (seit 22.12.2026, ersetzt die Google-News-Suche bei allen TV-Headlines).
 *
 * Ein Link öffnet einen neuen ChatGPT-Chat, in dem die Schlagzeile im Mittelpunkt steht; dahinter kompakt, was die App
 * über den Titel (`c`), die Analystenmeldung (`facts`) oder den Markt weiss. Der Prompt reist in der URL, deshalb kurz und
 * nur Marktdaten: keine Stückzahlen, Einstände, Notizen oder Depot-Angaben.
 *
 * Marktlage: `setMarketContext()` füttert app.js aus der Markttag-Rechnung und den Markets-Kacheln; älter als 2 h zählt nicht.
 */
import { promptUrl } from './quick-take-prompt.js?v=20261204a';

const num = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const de = (v, d = 1) => Number(v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (v) => (num(v) == null ? null : `${v > 0 ? '+' : v < 0 ? '−' : ''}${de(Math.abs(v))} %`);
const day = (d) => new Date(d).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
const MARKET_MAX_MS = 2 * 3600e3;

const market = new Map();   // Quelle → { text, at }
export function setMarketContext(source, text) {
  if (text) market.set(source, { text, at: Date.now() });
}
function marketLine() {
  const live = [...market.values()].filter((m) => Date.now() - m.at < MARKET_MAX_MS).sort((a, b) => b.at - a.at)[0];
  return live ? `Marktlage: ${live.text}` : null;
}

/** Kennzahlen eines Titels aus den gespeicherten TV-Daten; Lücken fallen weg. */
export function candidateFacts(c) {
  const t = c?.tv_data;
  if (!t) return [];
  const px = num(t.close), cur = t.tv_currency ?? '';
  const to = (v) => (px > 0 && num(v) > 0 ? pct((px / v - 1) * 100) : null);
  const next = t.earnings_next_date ? new Date(typeof t.earnings_next_date === 'number' ? t.earnings_next_date * 1000 : t.earnings_next_date) : null;
  const f = (label, v) => (v == null ? null : `${label} ${v}`);
  return [
    px != null ? `Kurs ${de(px, 2)}${cur ? ` ${cur}` : ''}` : null,
    f('Tag', pct(t.change_1d)),
    f('1 Woche', pct(t.perf_w)), f('1 Monat', pct(t.perf_1m)), f('3 Monate', pct(t.perf_3m)),
    num(t.rsi) != null ? `RSI ${de(t.rsi, 0)}` : null,
    f('Abstand zur 200-Tage-Linie', to(t.sma200)),
    num(t.pe_ttm) > 0 ? `KGV ${de(t.pe_ttm)}` : null,
    px > 0 && num(t.pt_average) > 0 ? `Analystenziel Ø ${pct((t.pt_average / px - 1) * 100)} zum Kurs` : null,
    next && next.getTime() > Date.now() - 864e5 ? `nächste Zahlen ${day(next)}` : null,
  ].filter(Boolean);
}

/**
 * @param {{ title:string, source?:string, date?:string, c?:object|null, name?:string, symbol?:string, exchange?:string,
 *           sector?:string, index?:string, facts?:string[] }} o
 *   `c` = Kandidat der App; ohne ihn beschreiben name/symbol/exchange den Titel oder `index` den Index.
 */
export function headlinePrompt({ title, source, date, c = null, name, symbol, exchange, sector, index, facts = [] }) {
  const sym = c?.symbol ?? symbol, ex = c?.exchange ?? exchange;
  const nm = c?.name ?? c?.tv_data?.description ?? name;
  const sec = [c?.sector ?? sector, c?.sub_sector].filter(Boolean).join(' › ');
  const about = sym ? `${nm && nm !== sym ? `${nm} ` : ''}(${sym}${ex ? ` @ ${ex}` : ''})${sec ? `, ${sec}` : ''}` : index ?? null;
  const when = date && !Number.isNaN(+new Date(date)) ? day(date) : null;
  const data = [...facts, ...candidateFacts(c)];
  const mkt = marketLine();
  const target = sym ? 'den Titel' : index ? 'den Index und den Gesamtmarkt' : 'die betroffenen Aktien und Branchen';
  return [
    `Ordne diese Schlagzeile ein: „${String(title ?? '').trim()}“${source || when ? ` (${[source, when].filter(Boolean).join(', ')})` : ''}`,
    about ? `Betrifft: ${about}` : null,
    '',
    'Suche im Web die Originalmeldung und aktuelle Berichte dazu. Nenne je Aussage Quelle und Datum. Findest du die Meldung nicht, sag das offen. Antworte auf Deutsch, höchstens 200 Wörter:',
    '1. Was ist passiert?',
    `2. Was bedeutet das für ${target}, kurzfristig und auf Sicht von 2–3 Jahren?`,
    '3. Wie hat der Kurs reagiert, ist die Nachricht schon eingepreist?',
    '4. Was spricht dagegen, was ist noch offen, welcher Termin kommt als Nächstes?',
    data.length || mkt ? '' : null,
    data.length ? `Daten aus meiner App: ${data.join(' · ')}` : null,
    mkt,
  ].filter((l) => l != null).join('\n');
}

export const headlineUrl = (o) => promptUrl('chatgpt', headlinePrompt(o));
export const HEADLINE_TIP = 'In ChatGPT einordnen';
