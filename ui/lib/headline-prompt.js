/**
 * Schlagzeile → ChatGPT (seit 22.12.2026, ersetzt die Google-News-Suche bei allen TV-Headlines).
 *
 * Seit 28.12.2026 (Vorgabe David) reine Inhaltsanalyse: kompakte Bullets, was im Artikel steht, ohne Einordnung, Kurswirkung oder App-Daten. Ist der Artikel
 * nicht zugänglich, leitet ChatGPT den Inhalt aus Sekundärquellen her und sagt das. Der Prompt reist in der URL, deshalb kurz.
 */
import { promptUrl } from './quick-take-prompt.js?v=20261204a';

const day = (d) => new Date(d).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });

/**
 * @param {{ title:string, source?:string, date?:string, url?:string, c?:object|null, name?:string, symbol?:string, exchange?:string, index?:string }} o
 *   `url` = Link zur Originalmeldung; `c` = Kandidat der App, ohne ihn beschreiben name/symbol/exchange den Titel oder `index` den Index.
 */
export function headlinePrompt({ title, source, date, url, c = null, name, symbol, exchange, index }) {
  const sym = c?.symbol ?? symbol, ex = c?.exchange ?? exchange, nm = c?.name ?? c?.tv_data?.description ?? name;
  const about = sym ? `${nm && nm !== sym ? `${nm} ` : ''}(${sym}${ex ? ` @ ${ex}` : ''})` : index || null;
  const when = date && !Number.isNaN(+new Date(date)) ? day(date) : null;
  return [
    `Fasse den Inhalt dieses Artikels zusammen: „${String(title ?? '').trim()}“${source || when ? ` (${[source, when].filter(Boolean).join(', ')})` : ''}`,
    /^https?:\/\//.test(url ?? '') ? `Link: ${url}` : null,
    about ? `Bezug: ${about}` : null,
    '',
    'Öffne den Originalartikel oder suche ihn im Web. Ist er nicht zugänglich (Bezahlschranke, gesperrt, nicht auffindbar), leite den Inhalt aus Sekundärquellen zum selben Ereignis her, etwa anderen Medien, Agenturmeldungen oder der Pressemitteilung.',
    '',
    'Antworte auf Deutsch, nur in kompakten Bullets:',
    '- Erste Zeile: „Quelle: Original“ oder „Quelle: Sekundärquellen“, mit Links und Datum',
    '- Danach 4 bis 7 Bullets, je höchstens zwei kurze Sätze, das Wichtigste zuerst: Kernaussage, konkrete Zahlen und Termine, Beteiligte, genannte Gründe',
    '- Nur, was im Artikel oder in den Quellen steht. Keine eigene Einordnung, keine Kursprognose, keine Empfehlung',
    '- Widersprechen sich Quellen oder ist etwas nicht belegt, kurz kennzeichnen. Findest du nichts Belastbares, sag das und rate nicht aus der Überschrift',
  ].filter((l) => l != null).join('\n');
}

export const headlineUrl = (o) => promptUrl('chatgpt', headlinePrompt(o));
export const HEADLINE_TIP = 'Inhalt in ChatGPT zusammenfassen';
