/**
 * Themen aus den Markt-Schlagzeilen (seit 28.12.2026, Vorgabe David) — reine Logik, ohne KI, ohne Netz.
 *
 *   bekannt  `KNOWN`: feste Wortlisten (Deutsch und Englisch) mit fertiger Bezeichnung. `regionThemes` zählt sie je Region.
 *   neu      `newThemes`: Begriffe, die plötzlich gehäuft auftreten und von keiner Wortliste erklärt werden. Vergleichsmaßstab ist die ältere
 *            Strecke derselben Feeds (je bis 200 Meldungen, rund 1–8 Wochen), es muss also nichts gespeichert werden.
 *
 * Damit eine Meldung nicht mehrfach zählt, werden ähnliche Titel zu einer Geschichte zusammengefasst (`storiesOf`): Reuters und dpa
 * veröffentlichen denselben Text oft drei- bis fünfmal in leicht geänderter Fassung.
 * Ein neues Thema verschwindet von selbst, sobald es zum Normalzustand gehört (die Vergleichsstrecke füllt sich).
 * Schwellen `NTH` sind Ausgangswerte; Rückblick: `tools/market-bullets/screen.mjs`.
 */
export const NTH = { hours: 24, maxHours: 72, minDocs: 25, stories: 3, sources: 2, ratio: 4, minBase: 40, same: 0.5, join: 0.5, max: 3, theme: 2 };

const R = (s) => new RegExp(s, 'iu');
/* `broad` = Sammelthema: darf ein neues, genaueres Thema nicht verdecken. Reihenfolge = Vorrang bei gleicher Zahl. */
export const KNOWN = [
  { key: 'chips', label: 'US-Exportregeln für Chips', re: R('(?:chip|halbleiter|semiconductor)[^.;]*(?:export|restri[kc]|beschränk|curb|gesetz|\\bbill\\b)|(?:export|restri[kc]|curb)[^.;]*(?:chip|halbleiter|semiconductor)') },
  { key: 'trade', label: 'Handelspolitik', re: R('\\bzöll|\\bzoll|tariff|handels(?:streit|krieg|frieden|pause|ruhe|abkommen|politik|waffen|optimismus|konflikt|gespräch)|trade (?:truce|war|deal|talks|optimism|tension)') },
  { key: 'rates', label: 'Zinsen', re: R('\\bfed\\b|\\bfomc\\b|\\bezb\\b|\\becb\\b|\\bboj\\b|notenbank|zentralbank|central bank|zins(?!en? auf festgeld)|(?:interest|key) rate|rate[- ](?:hike|cut|decision)|rising rates') },
  { key: 'inflation', label: 'Inflation', re: R('inflation|verbraucherpreis|\\bvpi\\b|\\bcpi\\b|\\bpce\\b|teuerung') },
  { key: 'yields', label: 'Anleiherenditen', re: R('anleiherendite|staatsanleihe|\\brenditen\\b|treasur|bond yield|\\byields?\\b') },
  { key: 'oil', label: 'Ölpreis', re: R('(?<!\\p{L})öl(?:preis|e?s?(?!\\p{L})|markt)|\\boil\\b|\\bcrude\\b|\\bopec|\\bbrent\\b|hormu[sz]|tankerangriff') },
  { key: 'budget', label: 'Staatsschulden', re: R('shutdown|haushaltsstreit|schuldenobergrenze|debt ceiling|staatsschuld|fiscal') },
  { key: 'geo', label: 'Geopolitik', broad: true, re: R('geopoli|\\bkrieg|\\bwar\\b(?! chest)|nahost|nahen osten|middle east|\\biran|ukrain|taiwan|raketen|missile') },
  { key: 'jobs', label: 'Konjunktur', broad: true, re: R('konjunktur|arbeitsmarkt|rezession|recession|\\bgdp\\b|\\bbip\\b|jobs report|payroll|industrial data|einzelhandelsums|retail sales') },
  { key: 'earnings', label: 'Firmenzahlen', broad: true, re: R('quartalszahl|bilanzsaison|earnings|geschäftszahl|nachbörslich mit zahlen') },
  { key: 'ai', label: 'KI- und Chip-Aktien', broad: true, re: R('\\bki\\b|\\bai\\b|chip|halbleiter|semiconductor|nvidia') },
  { key: 'yearend', label: 'Jahresendrally', broad: true, re: R('weihnachtsral|jahresendral|jahresend-ral|santa|weihnachtsschub') },
];

/* Bezug zum Markt der Region: nur solche Schlagzeilen begründen deren Bewegung. */
export const REGION_RE = {
  us: R('wall[ -]street|s&p|nasdaq|\\bdow\\b|new york|us-(?:aktien|börsen|futures|techno|tech)|\\bu\\.?s\\.? (?:stocks?|equit|futures|markets?)|stock futures'),
  eu: R('\\bdax\\b|frankfurt|\\beuropa\\b|europäisch|european|eurostoxx|euro stoxx|stoxx|german (?:stocks|shares)|ftse|\\bcac\\b'),
  asia: R('\\basi(?:en|a|an|ati)|nikkei|japan|kospi|südkorea|south korea|hang seng|hongkong|hong kong|chinese (?:stocks|shares|equit)|china(?:s| and hong| (?:shares|stocks?|equit)|-(?:börs|aktien))|csi 300|shanghai'),
};

/* Meldung zum Aktienmarkt allgemein, ohne Region: stützt ein Thema, das die Region selbst schon nennt. */
const GLOBAL_RE = R('\\b(?:stocks|equities|shares|aktien|börsen|aktienmärkte|weltbörsen)\\b');

const PREFIX = /^(?:(?:roundup(?: ?\d)?|wdh|korrektur|märkte|update ?\d*|\d(?:st|nd|rd|th) update|dpa-afx [^:]{0,40}|(?:aktien )?(?:frankfurt|new york|europa|asien)(?: (?:eröffnung|ausblick|schluss))?|aktien [a-zäöü ]{4,30}|dax-flash|wochenausblick|ausblick \d{4}|vor börsenbeginn|before the bell)\s*[:/-]\s*)+/iu;
export const cleanTitle = (t) => String(t ?? '').replace(/[‑–—]/g, '-').replace(/[\u200b\u00ad]/g, '').replace(PREFIX, '').trim();
const words = (t) => cleanTitle(t).toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [];

/** Ähnliche Titel zu einer Geschichte zusammenfassen → [{ title, at, sources, items }], neueste zuerst. `at` = jüngste Fassung. */
export function storiesOf(items) {
  const out = [];
  for (const it of [...items].sort((a, b) => b.at - a.at)) {
    const w = new Set(words(it.title));
    if (!w.size) continue;
    const hit = out.find((s) => s.at - it.at < 30 * 36e5 && s.lang === it.lang && s.sets.some((o) => { let n = 0; for (const x of w) if (o.has(x)) n++; return n / (w.size + o.size - n) >= NTH.same; }));
    if (hit) { hit.items.push(it); hit.sets.push(w); hit.sources.add(it.source); } else out.push({ title: it.title, at: it.at, lang: it.lang, sources: new Set([it.source]), items: [it], sets: [w] });
  }
  return out;
}

/** Meldungen der letzten 24 h; sind es weniger als `minDocs` (Wochenende, Feiertage), reicht das Fenster bis 72 h zurück. */
export function windowOf(items, now = Date.now()) {
  for (let h = NTH.hours; ; h += 24) {
    const w = items.filter((x) => x.at <= now && now - x.at < h * 36e5);
    if (w.length >= NTH.minDocs || h >= NTH.maxHours) return { hours: h, items: w };
  }
}

/** Bekannte Themen je Region → { us: [{ key, label, n, titles }], … }, häufigste zuerst, ab `NTH.theme` Geschichten. */
export function regionThemes(items, now = Date.now(), known = KNOWN) {
  const st = storiesOf(windowOf(items, now).items), global = st.filter((s) => GLOBAL_RE.test(s.title) && !Object.values(REGION_RE).some((re) => re.test(s.title)));
  return Object.fromEntries(Object.entries(REGION_RE).map(([key, re]) => {
    const mine = st.filter((s) => re.test(s.title));
    const list = known.map((k, i) => { const own = mine.filter((s) => k.re.test(s.title)), hit = own.length ? [...own, ...global.filter((s) => k.re.test(s.title))] : [];
      // Reuters erscheint deutsch und englisch: je Sprache zählen, die stärkere gilt. Sammelthemen brauchen zwei Meldungen
      // aus der Region, die kein genaueres Thema erklärt (sonst stünde neben „US-Exportregeln für Chips“ immer auch „KI- und Chip-Aktien“).
      const most = (a) => Math.max(...['de', 'en'].map((l) => a.filter((s) => s.lang === l).length)); return { key: k.key, label: k.label, broad: !!k.broad, n: k.broad && most(own.filter((s) => !known.some((o) => !o.broad && o.re.test(s.title)))) < NTH.theme ? 0 : most(hit), i, titles: hit.slice(0, 3).map((s) => s.title) }; })
      .filter((x) => x.n >= NTH.theme).sort((a, b) => b.n - a.n || a.i - b.i);
    // Ein Sammelthema tritt zurück, wenn ein genaueres mindestens halb so oft vorkommt.
    const fine = list.find((x) => !x.broad);
    if (list[0]?.broad && fine && fine.n * 2 >= list[0].n) list.unshift(...list.splice(list.indexOf(fine), 1));
    return [key, list.map(({ i, broad, ...x }) => x)];
  }));
}

/* ── Neue Themen ───────────────────────────────────────────────────────────── */
/* Börsen-Alltag: Wörter, die eine Bewegung, einen Zeitpunkt oder ein Format beschreiben, nie deren Anlass. Wortanfänge. */
const STOP_DE = R(`^(?:aktie|aktien\\p{L}*|anleger|investor|händler|analyst|expert|börse|märkte?|markt|handel(?:s?$|s(?:start|tag|auftakt|beginn|schluss|woche|ende))?$|kurs|index|indizes|indi[kc]|future|dax|mdax|sdax|dow|jones|nasdaq|nikkei|kospi|hang|seng|stoxx|eurostoxx|euro$|euro-?stoxx|wall|street|new|york|frankfurt|tokio|hongkong|europa|asien|asiat|usa|japan|deutsch|korea|südkorea|
china|chines|gewinn|verlust|plus|minus|punkt|prozent|dollar|milliard|million|rally|rallye|rall|erholung|rückschlag|rücksetzer|schwäch|stärk|talfahrt|aufwind|auftrieb|aufschwung|druck|stimmung|sorge|angst|ängst|hoffnung|optimis|zuversicht|vorsicht|blick|fokus|mittelpunkt|auftakt|
start|beginn|eröffnung|schluss|ausblick|vorgabe|entwicklung|bewegung|richtung|rekord|hoch|tief|höchst|tiefst|stand|woche|tag|monat|jahr|quartal|heute|gestern|vortag|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember|
weihnacht|heiligabend|feiertag|silvester|neujahr|vorweihnacht|jahresend|santa|claus|werte|techwerte|technolog|tech|sektor|branche|titel|megacap|blue|chips$|unternehmen|firma|firmen|konzern|daten|ergebnis|zahlen|prognose|erwartung|aussicht|ziel|chance|risik|bedenken|befürcht|zweifel|wetten|spekulation|
kauflaune|kasse|boden|serie|folge|strecke|grund|gründe|dinge|warum|was$|wie$|die$|der$|das$|den$|dem$|des$|ein|eine|einen|und|von|vor|nach|bei|mit|für|aus|trotz|dank|sowie|während|angesichts|laut|wegen|unter|über|weiter|wieder|leichte|deutlich|etwas|kaum|wenig|kräftig|solide|zumeist|überwiegend|durchwachsen|verhalten|
roundup|börsentag|flash|news|bericht|tagesbericht|überblick|rückblick|wochen|morgen|abend|mittag|nacht|session|sitzung|bitcoin|gold|goldpreis|silber|kupfer|krypto|etf|spy|voo|dividende|anlage|portfolio|strateg|haus|bank$|banken$|citi$|goldman|sachs|morgan|stanley|jpmorgan|hsbc|ubs$|insgesamt|ende|anfang|mitte|reihe|teil|zug|lage|frage|thema|
schwung|dynamik|tempo|impuls|gegenwind|rückenwind|unsicher|nervos|ruhe$|handlungs|gering|umsatz|volumen|abschlag|aufschlag|zuwachs|zuwächse|einbruch|absturz|crash|korrektur|konsolidierung|stabil|verschnauf|pause$|sog$|spur|kampf|stelle|seite|fahrt|form|luft|kraft|mut$|schub|sprung|rutsch|ausverkauf|überhang|swing|level|marke|widerstand|unterstützung|chart|todeskreuz|trend)`.replace(/\n/g, ''));
const STOP_EN = R(`^(?:stock|share|equit|market|trad(?:e|es|er|ers|ing)$|invest|analyst|index|indices|indexes|future|emini|mini|dow$|jones|nasdaq|nikkei|kospi|hang|seng|stoxx|ftse|dax|sensex|nifty|bse$|nse$|wall|street|york|frankfurt|tokyo|hong|kong|europ|asia|german|japan|korea|china|chinese|america|global|world|
gain|loss|rise|rising|rose|fall|fell|drop|climb|jump|slip|slid|sink|surge|soar|tumble|plunge|rally|ralli|rebound|recover|retreat|extend|edge|mixed|flat|lower|higher|high|low|record|open|close|closing|ahead|end|ends|ending|start|begin|kick|day|week|month|year|quarter|today|session|overnight|morning|midday|afternoon|premarket|pre|
monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec|christmas|holiday|santa|claus|eve|new|
the|and|for|but|with|from|after|before|amid|over|under|into|onto|than|that|this|these|those|what|why|how|when|where|which|who|will|would|could|should|can|may|might|has|have|had|are|was|were|been|being|its|their|our|your|you|his|her|she|they|not|now|out|off|all|any|more|most|less|least|just|still|even|also|only|again|here|there|back|down|about|between|during|through|near|per|vs|says?|said|see|sees|seen|look|watch|eye|eyes|focus|set|gets?|make|makes|take|takes|keep|keeps|come|comes|goes?|going|need|know|one|two|three|four|five|six|seven|eight|nine|ten|first|second|third|fourth|fifth|last|next|best|worst|top|big|bigger|biggest|small|smaller|major|key|good|bad|strong|weak|soft|softer|modest|sharp|slight|broad|straight|early|late|long|short|term|
point|percent|dollar|euro|yen|won|billion|million|trillion|update|wrap|news|report|data|result|earning|outlook|forecast|expect|estimate|target|price|level|support|resistance|technical|chart|swing|trend|signal|pattern|analysis|preview|recap|summary|alert|live|video|exclusive|sentiment|mood|hope|fear|worr|concern|optimis|cautio|risk|uncertain|volatil|momentum|pressure|boost|lift|weigh|drag|hit|hold|steady|stead|lead|led|leads|move|mover|moving|test|break|breaks|breakout|buy|sell|selloff|seller|buyer|bull|bear|
death|golden|cross|sector|tech|technology|compan|firm|group|corp|inc|bank$|banks$|fund|etf|etfs|spy|qqq|bitcoin|crypto|btc|gold|silver|copper|goldman|sachs|morgan|stanley|jpmorgan|citi|ubs|hsbc|bofa|barclays|yardeni|time|chance|reason|thing|event|plan|part|full|half|total|average|return|perform|outperform|history|historical|percentage|review|rate$|rates$|talk)`.replace(/\n/g, ''));
const EN_TAIL = /'s$|’s$/;

/** Kandidaten eines Titels → Map Stamm → Schreibweise. Deutsch: nur großgeschriebene Wörter (Hauptwörter, Namen), Koppelwörter getrennt. */
export function termsOf(title, lang) {
  const out = new Map(), t = cleanTitle(title).replace(/\([^)]*\)/g, ' ');
  const seq = t.match(/[\p{L}][\p{L}\p{N}&’']*/gu) ?? [];
  // Englische Titel sind oft durchgehend groß geschrieben, das unterscheidet dort nichts.
  for (const raw of seq) {
    const w = raw.replace(EN_TAIL, '').replace(/['’]+$/, ''), lc = w.toLowerCase();
    if (lc.length < 4) continue;
    if (lang === 'de' ? !/^\p{Lu}/u.test(w) || STOP_DE.test(lc) || STOP_EN.test(lc) : STOP_EN.test(lc)) continue;
    const stem = lang === 'de' ? (lc.length > 6 ? lc.replace(/(?:ungen|ung|en|er|es|e|n|s)$/u, '') : lc.replace(/s$/u, '')) : lc.length > 4 ? lc.replace(/(?:ies|es|s|ing|ed)$/u, '') : lc;
    if (stem.length >= 4 && !out.has(stem)) out.set(stem, w);
  }
  return out;
}
/** Englische Wortpaare („trade truce“): Dort trägt oft erst das Paar das Thema. Mindestens eines der Wörter darf kein Börsen-Alltag sein, keines ein Füllwort. */
const FILL = /^(?:the|and|for|but|with|from|after|before|amid|over|under|into|than|that|this|what|why|how|when|will|would|could|should|have|been|their|says?|said|sees?|more|most|less|just|still|even|also|only|about|between|during|through|near|first|second|third|week|month|year|years|days?|today|stocks?|shares?|futures?|markets?|equities|indexes|indices)$/;
export function pairsOf(title) {
  const out = new Map();
  for (const part of cleanTitle(title).split(/[;:,.!?()|]|\s-\s/)) {
    const w = (part.match(/[\p{L}][\p{L}\p{N}&’']*/gu) ?? []).map((x) => x.replace(EN_TAIL, ''));
    for (let i = 0; i + 1 < w.length; i++) {
      const a = w[i].toLowerCase(), b = w[i + 1].toLowerCase();
      if (a.length < 4 || b.length < 4 || FILL.test(a) || FILL.test(b) || (STOP_EN.test(a) && STOP_EN.test(b)) || STOP_EN.test(b)) continue;
      out.set(`${a} ${b}`, `${a} ${b}`);
    }
  }
  return out;
}

/**
 * Neues Thema (seit 30.12.2026, Vorgabe David; die App fettet es): am heutigen oder vorigen Handelstag aufgetaucht (`from`), in den fünf Handelstagen davor (`base` bis `from`)
 * keine `NTH.theme` Meldungen. `test` prüft einen Titel. Reichen die Feeds nicht so weit zurück oder ist die Vergleichsstrecke dünn, gilt das Thema nicht als neu.
 */
export function isNewTheme(items, test, { base, from, now = Date.now() }) {
  const hit = items.filter((x) => x.at >= from && x.at <= now && test(x.title));
  if (!hit.length) return false;
  for (const lang of new Set(hit.map((x) => x.lang))) {
    const mine = items.filter((x) => x.lang === lang);
    if (Math.min(...mine.map((x) => x.at)) > base || mine.filter((x) => x.at >= base && x.at < from).length < NTH.minBase) return false;
  }
  return storiesOf(items.filter((x) => x.at >= base && x.at < from && test(x.title))).length < NTH.theme;
}
/** Prüfung für ein Ergebnis von `newThemes`: eines seiner Wörter steht im Titel (Länder in jeder Schreibweise). */
export const themeTest = (t) => { const w = t.words.map((x) => x.toLowerCase()), p = t.words.filter(placeOf); return (title) => { const x = String(title).toLowerCase();
  return w.some((v) => x.includes(v)) || (p.length > 0 && (title.match(/\p{L}{4,}/gu) ?? []).some((v) => p.includes(placeOf(v)))); }; };

function screen(items, lang, now, win, known) {
  const mine = items.filter((x) => x.lang === lang && x.at <= now);
  const recent = storiesOf(mine.filter((x) => now - x.at < win * 36e5)), base = storiesOf(mine.filter((x) => now - x.at >= win * 36e5));
  if (base.length < NTH.minBase || !recent.length) return [];
  const terms = (s) => { const m = new Map(); for (const it of s.items) for (const [k, v] of termsOf(it.title, lang)) if (!m.has(k)) m.set(k, v); return m; };
  const R1 = recent.map((s) => ({ s, t: terms(s) })), low = base.map((s) => s.items.map((x) => cleanTitle(x.title).toLowerCase()).join(' | '));
  const now1 = R1.map(({ s }) => s.items.map((x) => cleanTitle(x.title).toLowerCase()).join(' | '));
  // Hauptwörter und Namen: Was irgendwo auch klein geschrieben steht („schwache“, „struggle“), ist keines. Englisch zusätzlich: im Fließtext groß geschrieben.
  const small = new Set(), named = new Set();
  for (const it of mine) {
    const seq = cleanTitle(it.title).match(/[\p{L}][\p{L}\p{N}&]*/gu) ?? [], long = seq.filter((w) => w.length >= 4);
    const flow = lang === 'de' || long.filter((w) => /^\p{Lu}/u.test(w)).length < long.length * 0.6;
    seq.forEach((w, i) => { const lc = w.toLowerCase(); if (w === lc) small.add(lc); else if (i && flow) named.add(lc); });
  }
  const names = new Map();
  for (const { t } of R1) for (const [k, v] of t) { const lc = v.toLowerCase(); if (small.has(lc) || !named.has(lc)) continue; const c = names.get(k) ?? new Map(); c.set(v, (c.get(v) ?? 0) + 1); names.set(k, c); }
  if (lang === 'en') for (const s of recent) for (const k of new Set(s.items.flatMap((it) => [...pairsOf(it.title).keys()]))) { const c = names.get(k) ?? new Map([[k, 0]]); c.set(k, c.get(k) + 1); names.set(k, c); }
  const cand = [];
  for (const [stem, forms] of names) {
    // Deutsch zählt auch zusammengesetzte Wörter mit („Export“ in „Chipexporte“), Englisch nur ganze Wortanfänge.
    const has = lang === 'de' && stem.length >= 5 ? (x) => x.includes(stem) : ((re) => (x) => re.test(x))(new RegExp(`(?<![\\p{L}])${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'u'));
    const docs = R1.filter((_, i) => has(now1[i])).map((x) => x.s);
    if (docs.length < NTH.stories) continue;
    if (new Set(docs.flatMap((s) => [...s.sources])).size < NTH.sources) continue;
    const b = low.filter(has).length, ratio = (docs.length / recent.length) / ((b + 0.5) / (base.length + 1));
    if (ratio < NTH.ratio) continue;
    // Erklärt eine genaue Wortliste schon mindestens die Hälfte der Geschichten, ist es kein neues Thema.
    if (docs.filter((s) => known.some((k) => !k.broad && k.re.test(s.title))).length * 2 >= docs.length) continue;
    const label = [...forms].sort((x, y) => y[1] - x[1] || x[0].length - y[0].length)[0][0];
    if (known.some((k) => k.re.test(label))) continue;   // der Begriff selbst gehört schon zu einem bekannten Thema
    cand.push({ stem, label, docs, ratio, b });
  }
  cand.sort((x, y) => y.docs.length * Math.log(y.ratio) - x.docs.length * Math.log(x.ratio));
  // Begriffe, die in denselben Geschichten stehen, sind ein Thema.
  const out = [];
  for (const c of cand) {
    const hit = out.find((o) => { const n = c.docs.filter((d) => o.docs.includes(d)).length; return n / Math.min(c.docs.length, o.docs.length) >= NTH.join; });
    if (hit) { if (hit.words.length < 3 && !hit.words.some((w) => w.toLowerCase().includes(c.stem) || c.label.toLowerCase().includes(w.toLowerCase()))) hit.words.push(c.label); for (const d of c.docs) if (!hit.docs.includes(d)) hit.docs.push(d); } else out.push({ words: [c.label], docs: [...c.docs], ratio: c.ratio, stem: c.stem });
  }
  return out.map((o) => ({ label: o.words.join(' · '), words: o.words, stem: o.stem, lang, n: o.docs.length, ratio: Math.round(o.ratio * 10) / 10, sources: [...new Set(o.docs.flatMap((s) => [...s.sources]))],
    since: Math.min(...o.docs.flatMap((s) => s.items.map((x) => x.at))), titles: o.docs.sort((a, b) => b.at - a.at).slice(0, 5).map((s) => ({ title: s.title, at: s.at, source: s.items[0].source, url: s.items[0].url ?? null })) }));
}

/* Ländernamen Deutsch = Englisch („Cuba“ = „Kuba“, seit 28.12.2026, Vorgabe David), aus dem Browser statt aus einer Liste. Ohne Namen, die auch US-Bundesstaat oder Vorname sind. */
const PLACE = new Map([['turkey', 'Türkei']]);   // ICU kennt englisch nur noch „Türkiye“
{
  const en = new Intl.DisplayNames('en', { type: 'region', fallback: 'none' }), de = new Intl.DisplayNames('de', { type: 'region', fallback: 'none' });
  for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
    const code = String.fromCharCode(a, b), E = en.of(code), D = de.of(code);
    if (!E || !D || /[\s-]/.test(E + D) || E.length < 4 || ['GE', 'JO', 'TD'].includes(code)) continue;
    PLACE.set(E.toLowerCase(), D); PLACE.set(D.toLowerCase(), D);
  }
}
const placeOf = (w) => { const x = w.toLowerCase(); return PLACE.get(x) ?? PLACE.get(x.replace(/[ns]$/, '')) ?? null; };   // auch „Cuban“, „Kubas“
/** Begriff in deutscher Schreibweise: Enthält er ein Land, steht nur dieses da („cuba strikes“ → „Kuba“). */
const canon = (w) => w.split(' ').map(placeOf).find(Boolean) ?? w;

/** Gleiche Themen zusammenlegen: dasselbe Land in jeder Schreibweise, sonst gleicher Wortanfang in Deutsch und Englisch (deutsche Bezeichnung gewinnt). */
export function mergeThemes(list) {
  const out = [], sig = (w) => (placeOf(w) ? `=${placeOf(w)}` : w.toLowerCase().slice(0, 5));
  for (const t of [...list].sort((a, b) => (a.lang === 'de' ? 0 : 1) - (b.lang === 'de' ? 0 : 1))) {
    const words = [...new Set((t.words ?? [t.label]).map(canon))], sigs = words.map(sig);
    const o = out.find((x) => x.words.some((w) => sigs.includes(sig(w)) && (placeOf(w) || x.lang !== t.lang)));
    if (!o) { out.push({ ...t, words, label: words.join(' · ') }); continue; }
    const seen = new Set(o.titles.map((x) => x.title)), more = t.titles.filter((x) => !seen.has(x.title));
    Object.assign(o, { ...(o.isNew != null || t.isNew != null ? { isNew: !!(o.isNew && t.isNew) } : {}), n: o.n + t.n, ratio: Math.max(o.ratio, t.ratio), since: Math.min(o.since, t.since), sources: [...new Set([...o.sources, ...t.sources])], titles: [...o.titles, ...more].sort((a, b) => b.at - a.at).slice(0, 6) });
  }
  return out;
}

/** Neue Themen über beide Sprachen, stärkste zuerst, höchstens `NTH.max`. */
export function newThemes(items, now = Date.now(), known = KNOWN) {
  const win = windowOf(items, now).hours;
  return mergeThemes([...screen(items, 'de', now, win, known), ...screen(items, 'en', now, win, known)])
    .sort((a, b) => b.n * Math.log(b.ratio) - a.n * Math.log(a.ratio)).slice(0, NTH.max);
}

/** Rohantwort eines Feeds → knappe Einträge { title, at, source, lang, url }. */
export function feedItems(raw, lang) {
  return (Array.isArray(raw?.items) ? raw.items : []).filter((x) => x?.title && Number.isFinite(x.published) && !SKIP_SRC.has(x.provider))
    .map((x) => ({ title: String(x.title).replace(/\s+/g, ' ').trim(), at: x.published * 1000, source: x.source ?? x.provider ?? '?', lang, url: x.link || (x.storyPath ? `https://www.tradingview.com${x.storyPath}` : null) }));
}
/* Krypto- und Roboterdienste sowie Kurslisten ohne Anlass. */
const SKIP_SRC = new Set(['binance_news', 'cryptoprowl', 'cointelegraph', 'beincrypto', 'bloomingbit', 'newsbtc', 'u_today']);
/** Mehrere Feeds mischen: gleicher Titel einmal. */
export function mergeFeeds(lists) {
  const m = new Map();
  for (const it of lists.flat()) { const k = `${it.lang}|${it.title}`; if (!m.has(k) || m.get(k).at < it.at) m.set(k, it); }
  return [...m.values()].sort((a, b) => b.at - a.at);
}
export const THEME_FEEDS = [['SP:SPX', 'de'], ['SP:SPX', 'en'], ['NASDAQ:NDX', 'de'], ['NASDAQ:NDX', 'en'], ['XETR:DAX', 'de'], ['XETR:DAX', 'en'], ['TVC:SX5E', 'de'], ['TVC:NI225', 'de'], ['TVC:NI225', 'en'], ['TVC:KOSPI', 'de'], ['TVC:KOSPI', 'en'], ['TVC:HSI', 'en'], ['SSE:000001', 'en']];

/* ── Gepflegte Themen (Greta, sonntags) ────────────────────────────────────── */
/**
 * Seit 28.12.2026 (Vorgabe David): Greta ergänzt die Wortliste jede Woche im Eintrag `kind: hypo`, Feld `news_themes` = immer die GANZE gepflegte Liste
 * [{ key, label, words[], broad?, since, why, examples[] }]. Ein Wort gilt ab Wortanfang oder im Wort, „a + b“ verlangt beide Teile. `KNOWN` bleibt die feste Grundlage.
 */
export const CUSTOM = { max: 20, words: 10, minLen: 4, days: 7 };
const partsOf = (w) => String(w ?? '').split('+').map((x) => x.trim().toLowerCase()).filter(Boolean);
function customRe(words) {
  const groups = words.map(partsOf).filter((g) => g.length);
  return { test: (t) => { const x = String(t ?? '').toLowerCase(); return groups.some((g) => g.every((p) => x.includes(p))); } };
}

/** Prüft `news_themes` → Fehlerliste (leer = gut). Jedes Thema muss mindestens eine echte Beispiel-Schlagzeile treffen. */
export function validateThemes(list) {
  if (list == null) return [];
  if (!Array.isArray(list)) return ['news_themes ist keine Liste'];
  const errs = [], keys = new Set(KNOWN.map((k) => k.key));
  if (list.length > CUSTOM.max) errs.push(`news_themes: höchstens ${CUSTOM.max}`);
  list.forEach((t, i) => {
    const at = `news_themes[${i}]`;
    if (!/^[a-z][a-z0-9_]{2,29}$/.test(t?.key ?? '')) errs.push(`${at}: key fehlt oder ungültig (a–z, 0–9, _)`);
    else if (keys.has(t.key)) errs.push(`${at}: key „${t.key}“ gibt es schon`); else keys.add(t.key);
    if (typeof t?.label !== 'string' || t.label.length < 3 || t.label.length > 40) errs.push(`${at}: label braucht 3–40 Zeichen`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t?.since ?? '')) errs.push(`${at}: since ist kein JJJJ-MM-TT`);
    if (!t?.why) errs.push(`${at}: why fehlt`);
    const w = t?.words;
    if (!Array.isArray(w) || !w.length || w.length > CUSTOM.words) { errs.push(`${at}: 1–${CUSTOM.words} words`); return; }
    for (const x of w) if (!partsOf(x).length || partsOf(x).some((p) => p.length < CUSTOM.minLen)) errs.push(`${at}: Wort „${x}“ zu kurz (mindestens ${CUSTOM.minLen} Zeichen je Teil)`);
    if (!Array.isArray(t.examples) || !t.examples.some((e) => customRe(w).test(e))) errs.push(`${at}: keine Beispiel-Schlagzeile in examples wird von words getroffen`);
  });
  return errs;
}

/** Jüngste gepflegte Liste aus den Briefings (auch eine leere zählt), sonst []. */
export function customThemes(briefings) {
  const e = (briefings ?? []).filter((b) => b?.kind === 'hypo' && Array.isArray(b.news_themes)).sort((a, b) => (a.day < b.day ? 1 : -1))[0];
  return e && !validateThemes(e.news_themes).length ? e.news_themes : [];
}
/** Gepflegte Themen vor den festen; ohne Liste nur `KNOWN`. */
export const allThemes = (custom = []) => [...custom.map((t) => ({ key: t.key, label: t.label, broad: !!t.broad, re: customRe(t.words) })), ...KNOWN];

/**
 * Prüfliste für Greta: neue Themen je Tag der letzten 7 Tage zusammengefasst, dazu Treffer der gepflegten Themen und häufige Schlagzeilen ohne Thema.
 * → { day, n, candidates: [{ label, words, lang, days, n, sources, first, titles }], custom: [{ key, label, since, n7 }], known: [{ key, label, n7 }], open: [Titel] }
 */
export function weeklyThemeCheck(items, custom = [], now = Date.now()) {
  const known = allThemes(custom), by = new Map(), day = (t) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date(t));
  for (let i = CUSTOM.days - 1; i >= 0; i--) {
    const at = now - i * 864e5;
    for (const t of newThemes(items, at, known)) {
      const k = t.stem.slice(0, 6), c = by.get(k) ?? { label: t.label, words: t.words, lang: t.lang, days: 0, n: 0, sources: new Set(), first: day(t.since), titles: new Set() };
      c.days++; if (t.n > c.n) { c.n = t.n; c.label = t.label; c.words = t.words; }
      t.sources.forEach((x) => c.sources.add(x)); t.titles.forEach((x) => c.titles.add(x.title)); by.set(k, c);
    }
  }
  const week = storiesOf(items.filter((x) => x.at <= now && now - x.at < CUSTOM.days * 864e5)), hits = (k) => week.filter((s) => k.re.test(s.title)).length;
  return {
    day: day(now), n: week.length,
    candidates: [...by.values()].sort((a, b) => b.n - a.n).slice(0, 12).map((c) => ({ ...c, sources: [...c.sources], titles: [...c.titles].slice(0, 6) })),
    custom: custom.map((t) => ({ key: t.key, label: t.label, since: t.since, n7: hits(known.find((k) => k.key === t.key)) })),
    known: KNOWN.map((k) => ({ key: k.key, label: k.label, n7: hits(k) })),
    open: week.filter((s) => !known.some((k) => k.re.test(s.title)) && Object.values(REGION_RE).some((re) => re.test(s.title))).sort((a, b) => b.items.length - a.items.length).slice(0, 25).map((s) => s.title),
  };
}
