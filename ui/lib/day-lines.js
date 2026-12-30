/**
 * Stichpunkt „Heute“ je Region im Marktüberblick (seit 30.12.2026, Vorgabe David) — reine Logik, ohne KI, ohne Netz.
 *
 * Statt nur Schlagworte (`regionThemes`) zeigt die App die Botschaft der Meldungen selbst, gekürzt, mit Uhrzeit, ohne Link.
 *   Tagesabschnitte  je Region feste Abschnitte nach Ortszeit der Börse (`SLOTS`), je Abschnitt eine deutsche Meldung von Reuters oder dpa-AFX: die mit Bewegung und
 *                    Grund, bei Gleichstand die neueste. Ist ein Abschnitt vorbei, ändert sich seine Zeile nicht mehr.
 *   Ereignisse       höchstens `DL.events` englische Meldungen je Region, wenn mindestens `DL.sources` Quellen dasselbe Thema oder Ereignis melden (`lang: 'en'`, die App
 *                    übersetzt). Steht das Thema schon in einer deutschen Zeile, entfällt es, sonst stünde dieselbe Nachricht zweimal da.
 *   Stehen bleiben   Es gilt der jüngste Handelstag der Region mit Meldungen. Hat er erst eine Zeile, bleibt die letzte des Vortags darüber stehen.
 * Alles wird aus den Feeds neu gerechnet (sie reichen Wochen zurück), deshalb zeigt jedes Gerät dasselbe und nichts muss gespeichert werden.
 */
import { REGIONS, zoneClock } from './market-open.js?v=20261230a';
import { KNOWN, REGION_RE, cleanTitle } from './news-themes.js?v=20261230n';

export const DL = { sources: 2, events: 2, len: 160, days: 7, same: 0.5 };
/* Grenzen in Minuten Ortszeit; `null` = Börsenschluss des Tages. USA: Futures bis 8 Uhr New York, vor Eröffnung, Handel, Schluss. */
const SLOTS = { us: [480, 570, null], eu: [540, null], asia: [900, 1005] };

const R = (s) => new RegExp(s, 'iu');
/* Ereignisse, die in keiner Themenliste stehen, Deutsch und Englisch. */
const EVENTS = [
  { key: 'dcross', re: R('death cross|todeskreuz') }, { key: 'gcross', re: R('golden cross|goldenes kreuz') },
  { key: 'record', re: R('(?:record|all-time) high|rekordhoch|allzeithoch|höchststand') }, { key: 'correction', re: R('correction territory|bear market|bärenmarkt|korrekturmodus') },
  { key: 'halt', re: R('circuit breaker|trading halt|handel ausgesetzt') }, { key: 'cyber', re: R('cyber|hacker') }, { key: 'buyback', re: R('buyback|aktienrückk') },
  { key: 'rating', re: R('(?:credit|sovereign) rating|bonität') }, { key: 'stimulus', re: R('stimulus|konjunkturpaket|konjunkturprogramm') }, { key: 'cuba', re: R('\\bcuba|\\bkuba') },
];
const CORE = R('^(?:reuters|dpa-afx)$');
const EN_RANK = [R('^reuters$'), R('^dow jones'), R('^marketwatch$'), R('^dpa-afx$'), R('^cnbc')];
/* Kein Bericht zum Tag: Jahresausblicke, Listen, Kolumnen, Fragen. */
const SKIP = R('wochenausblick|tops und flops|experten|strategen|analyst(?:en)? |umfrage|(?:dax|jahr|jahres|von|in|for|outlook) 20\\d\\d|market talk|\\betf|prop trading|analysis|predict|\\bsees? s&p|\\?|: mike dolan|things? to|börsentag auf einen blick');
const MOVE = R('(?:höher|schwächer|fester|niedriger|freundlich|verhalten|stabil|unverändert|uneins|uneinheitlich|gewinn|verlust|plus\\b|minus\\b|steig|fall|fällt|sink|leg(?:t|en) zu|geb(?:en|t) |gibt |nach\\b|rall|erhol|stock|druck|rekord|schließ|bewegt|bewegung|belast|stütz|schwäch|auftrieb|aufschwung)');
const WHY = R('\\bda (?:sich|die|der|das|un)|angesichts|wegen|trotz|dämpf|belast|stütz|beschert|verunsicher|[;–]| - |\\bvor (?!(?:de[mr] )?(?:jahres|börsen|weihnacht))|im blick|im fokus|sorge');
const PHASE = [['Eröffnung', R('eröffnung[^:]{0,3}:')], ['Schluss', R('schluss[^:]{0,3}:')], ['Ausblick', R('ausblick[^:]{0,3}:')]];

const tagsOf = (t, extra) => new Set([...KNOWN, ...EVENTS, ...extra].filter((k) => k.re.test(t)).map((k) => k.key));
/** Region einer Meldung = die zuerst genannte (sonst zählte „Dax im Plus, Wall Street …“ doppelt). */
export function regionOf(title) {
  const hit = Object.entries(REGION_RE).map(([k, re]) => [k, title.search(re)]).filter((x) => x[1] >= 0).sort((a, b) => a[1] - b[1])[0];
  return hit?.[0] ?? null;
}
const nextDay = (d) => new Date(Date.parse(`${d}T12:00:00Z`) + 864e5).toISOString().slice(0, 10);
/** Handelstag und Tagesabschnitt einer Meldung. In den USA beginnt ab 18 Uhr New York der nächste Handelstag (Futures). `null` = kein Handelstag. */
export function slotOf(key, at) {
  const r = REGIONS.find((x) => x.key === key), c = zoneClock(new Date(at), r.tz);
  if (key === 'us' && c.minutes >= 1080 && r.trading(nextDay(c.day))) return { day: nextDay(c.day), slot: 0 };
  if (!r.trading(c.day)) return null;
  const i = SLOTS[key].findIndex((m) => c.minutes < (m ?? r.close(c.day)));
  return { day: c.day, slot: i < 0 ? SLOTS[key].length : i };
}
/** Schlagzeile → kurze Botschaft: ohne Vorspann und Aktienlisten, zu lange am letzten Satzteil gekürzt; „Schluss“ und „Eröffnung“ aus dem Vorspann bleiben. */
export function lineText(title) {
  const phase = PHASE.find(([, re]) => re.test(title.slice(0, 60)))?.[0];
  let t = cleanTitle(title).replace(/^märkte-/i, '').replace(/\s*(?:—|\s-)\s*(?:[A-Z]{2,5}(?:, ?| and )){1,}.*$/, '').replace(/\s+[-—]\s+(?:WSJ|Update|Barrons\.com)$/i, '').replace(/\s+[-–—]\s+/g, ' – ').trim();
  if (t.length > DL.len) {
    const cut = Math.max(...['; ', ' – ', ', '].map((s) => t.lastIndexOf(s, DL.len)));
    t = cut > 45 ? t.slice(0, cut) : `${t.slice(0, t.lastIndexOf(' ', DL.len))} …`;
  }
  return phase ? `${phase}: ${t}` : t;
}
const scoreOf = (t) => (MOVE.test(t) ? 2 : 0) + (WHY.test(t) ? 2 : 0) + Math.min(2, tagsOf(t, []).size);

const wordSet = (t) => new Set(t.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []);
function alike(a, b) { const x = wordSet(a), y = wordSet(b), n = [...x].filter((w) => y.has(w)).length; return n / (x.size + y.size - n || 1); }

function linesOfDay(list, extra) {
  const out = [], de = list.filter((x) => x.lang === 'de' && CORE.test(x.source) && MOVE.test(x.title));
  for (const s of [...new Set(de.map((x) => x.slot))].sort()) {
    const best = de.filter((x) => x.slot === s).sort((a, b) => scoreOf(b.title) - scoreOf(a.title) || b.at - a.at)[0];
    // Fast gleicher Wortlaut wie im Abschnitt davor (Reuters schreibt fort): nur die neuere Fassung.
    const twin = out.findIndex((l) => alike(l.text, best.title) >= DL.same);
    if (twin >= 0) out.splice(twin, 1);
    out.push({ at: best.at, text: lineText(best.title), lang: 'de' });
    best.used = true;
  }
  const have = new Set(de.filter((x) => x.used).flatMap((x) => [...tagsOf(x.title, extra)])), en = list.filter((x) => x.lang === 'en');
  const groups = [...EVENTS, ...extra, ...KNOWN].filter((k) => !k.broad && !have.has(k.key)).map((k, i) => { const g = en.filter((x) => k.re.test(x.title)); return { g, i, n: new Set(g.map((x) => x.source)).size, ev: i < EVENTS.length + extra.length }; })
    .filter((x) => x.n >= DL.sources).sort((a, b) => b.ev - a.ev || b.n - a.n || a.i - b.i);
  const rank = (x) => { const i = EN_RANK.findIndex((re) => re.test(x.source)); return i < 0 ? 9 : i; };
  for (const { g, n } of groups.slice(0, DL.events)) {
    const best = [...g].sort((a, b) => rank(a) - rank(b) || a.at - b.at)[0];
    out.push({ at: best.at, text: lineText(best.title), lang: 'en', n });
  }
  return out.sort((a, b) => a.at - b.at);
}

/**
 * @param items  [{ title, at, source, lang }] aus `mergeFeeds`
 * @param extra  zusätzliche Themen [{ key, re, broad? }] (gepflegte Liste)
 * @returns {{ us: [{ day, at, text, lang, n? }], eu: […], asia: […] }}  älteste zuerst; `day` = Handelstag der Region
 */
export function dayLines(items, now = Date.now(), extra = []) {
  const by = { us: new Map(), eu: new Map(), asia: new Map() };
  for (const x of items) {
    if (x.at > now || now - x.at > DL.days * 864e5 || SKIP.test(x.title)) continue;
    const key = regionOf(x.title), s = key && slotOf(key, x.at);
    if (s) (by[key].get(s.day) ?? by[key].set(s.day, []).get(s.day)).push({ ...x, slot: s.slot });
  }
  return Object.fromEntries(Object.entries(by).map(([key, days]) => {
    const full = [...days.keys()].sort().reverse().map((day) => linesOfDay(days.get(day), extra).map((l) => ({ day, ...l }))).filter((l) => l.length);
    const [cur = [], prev = []] = full;
    return [key, cur.length === 1 && prev.length ? [prev.findLast((l) => l.lang === 'de') ?? prev.at(-1), ...cur] : cur];
  }));
}
