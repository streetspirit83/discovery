/**
 * Tonalität der Schlagzeilen im News-Tab (seit 26.12.2026, Vorgabe David) — reine Logik, regelbasiert, ohne KI und ohne Abruf.
 *
 * `headlineTone` wertet eine Schlagzeile als 1 (positiv), −1 (negativ), 0 (neutral) oder null (zählt nicht: nennt die Firma
 * nicht, Pflichtmitteilung, Kanzleiwerbung). `newsTone` fasst sie zu 0–100 zusammen, 50 = ausgeglichen:
 *   Gewicht = Alter (Halbwertszeit 7 Tage, höchstens 30 Tage) × Art (Analystenaktion, Pflichtmeldung, sonst 1; neutral 0,3)
 *   Score   = 50 + 50 × Σ(Gewicht × Ton) ÷ (Σ Gewicht + `prior`)   — wenige Meldungen bleiben so nahe 50.
 * Reine Anzeige: misst die Stimmung der Texte, nicht deren Richtigkeit, und zählt in keinem anderen Score.
 */
export const NT = {
  maxDays: 30, halfDays: 7, prior: 1.5, minToned: 2, minItems: 3, neutral: 0.3, same: 0.55,
  strong: 60, weak: 40,
  analyst: { upgrade: 1.5, downgrade: 1.5, list_add: 1.2, list_remove: 1.2, target_up: 0.8, target_down: 0.8 },
  filing: 1.5,
};
const TONE_OF = { upgrade: 1, list_add: 1, target_up: 1, downgrade: -1, list_remove: -1, target_down: -1 };

/* Keine Nachricht über die Lage der Firma: Pflichtmitteilungen, Insidergeschäfte, Sammelartikel, Werbung von Kanzleien. */
const SKIP = /gemäß §|§ 40|veröffentlichung einer kapitalmarkt|veräußerung von aktien|(?:erhalt|verkauf|erwerb|übertragung|kauf) von (?:[\d.]+ )?(?:\S+-)?aktien (?:im rahmen|durch|zur)|earnings release date|gnw-news|stimmrechts|eigengeschäfte|inducement grants|dpa-afx-überblick|guten morgen von reuters|tagesvorschau|investigation alert|shareholder alert|investor alert|class action (?:reminder|deadline|lawsuit (?:filed|alert))|law (?:firm|offices)|llp\b|rosen|stocks that explain today|to participate in|to present at|in focus\b|^options? /i;

const POS = [
  // Ergebnis und Geschäft
  /\b(?:beat(?:s|ing)?|tops?|topped|exceed(?:s|ed)?|surpass(?:es|ed)?)\b/, /\b(?:raise[sd]?|lifts?|lifted|boosts?|boosted|hikes?|increases?) (?:\w+ ){0,3}(?:outlook|guidance|forecasts?|dividend|targets?|stake|capacity)/,
  /\b(?:revenue|sales|profit|earnings|orders?|margin|deliveries|arr|income)\b[^;,]{0,24}\b(?:up|rises?|rose|grew|grows?|jump(?:s|ed)?|surge[sd]?|climb(?:s|ed)?|doubled?|soar(?:s|ed)?|gains?)\b/,
  /\b(?:record|strong(?:er|est)?|robust|blockbuster|upbeat|solid|impressive) (?:\w+ ){0,2}(?:order|revenue|sales|profit|quarter|growth|demand|results?|earnings|year|momentum|backlog|deliveries)/,
  /\b(?:win(?:s|ning)?|won|secure[sd]?|lands?|landed|clinch(?:es|ed)?|bags?|awarded|scores?)\b/, /\b(?:buyback|repurchase[sd]?)\b/, /\b(?:52-week|record|all-time|multi-year) high\b|\blead over\b/, /\bdividend (?:up|hike|increase)/,
  /\b(?:approv(?:al|es|ed)|cleared|clears|clearance|fast track|breakthrough|granted)\b/, /\bmeets? (?:primary )?endpoint/, /\bpositive\b/,
  /\b(?:gets?|receives?|awarded) [^;]*\b(?:contracts?|orders?|approval)\b/, /\bsigns? .*\b(?:deal|contract|order|agreement)/, /\border(?:s|ed)? \d+ /, /\bvote of confidence\b/, /\bon track\b/, /\bexpan(?:ds?|ded|sion)\b/, /\bprofit shield\b/, /\bpartnership\b/,
  // Kurs und Urteil
  /\b(?:shares?|stocks?)\b[^;]{0,30}\b(?:rise|rises|rose|jump(?:s|ed)?|climb(?:s|ed)?|soar(?:s|ed|ing)?|surg(?:es?|ed|ing)|gains?|gained|rall(?:y|ies|ied)|pops?|higher|advance[sd]?|rebound(?:s|ed)?)\b/,
  /\b(?:jumps|soars|surges|rallies|climbs|rebounds|skyrockets)\b/, /\b(?:upgrade[sd]?|outperform|bull(?:ish)?|top (?:\w+ )?picks?|names? .*\btop\b|starts? buy|buy rating|keeps buy|reign supreme|winners?|good news|opportunit(?:y|ies)|bright|best performing|poised|undervalued)\b/,
  /\btargets? (?:\w+ )?(?:raised?|lifted|hiked)/, /\b(?:shares?|stocks?)? ?(?:up|adds) \d[\d.]*%/, /\bjoins? s&p\b|\bto join s&p\b/,
  // Deutsch
  /rekord(?!zahl von sicherheit|tief|verlust)/, /(?:groß|milliarden|millionen|folge|neuer |weiterer )-?auftr(?:ag|äge)/, /erhält .*auftrag|bekommt .*auftrag|gewinnt|sichert sich|erhalten .*auftrag|bestellt .*bei|kauft .*\bvon\b/,
  /(?:umsatz|gewinn|ergebnis|auftragseingang|marge|absatz|prognose|dividende|kursziele?|ziele?)\p{L}*[^;]{0,30}(?:steig|gestiegen|erhöh|wächst|wachs|\bhoch\b|angehoben|über erwart|besser|klettert|springt|legt .*zu)/u,
  /(?:erhöht|hebt|steigert|verdoppelt) (?:\p{L}+ ){0,3}\p{L}*(?:umsatz|gewinn|prognose|dividende|ausblick|ziel|marge)/u,
  /milliarden-?deal|großbestellung|höheren? margen?|stärkt\b|kaufempfehlung|kurssprung/, /mehr gewinn|setzt mehr um|verdient (?:\p{L}+ ){0,4}mehr|rally|partnerschaft\b|baut .*partnerschaft|punktet|so viele .* wie (?:noch )?nie/u, /übertrifft|überrascht positiv|stärker als erwartet|besser als|zulassung|genehmigt|erfolg(?!los)|optimistisch|zuversichtlich|favorit|gefragt|aktienrückkauf|boomt|boom\b/,
  /zieh(?:t|en) (?:wieder |weiter )?an\b|leg(?:t|en) (?:\p{L}+ )?zu\b|springt|klettert|steigt|steigen|im plus|aufwind|erhol(?:t|ung|en|ungskurs)|(?:ist|sind)? ?\bstark\b|stützt|dax-spitze|an die spitze|profitiert|haussiert|fester/,
].map((r) => new RegExp(r.source, 'iu'));

const NEG = [
  /\b(?:miss(?:es|ed)?|disappoint(?:s|ed|ing)?|shortfall|weak(?:er|ness|ens?)?|sluggish|slump(?:s|ed)?|soft(?:er|ness))\b/, /\b(?:cuts?|lowers?|lowered|slash(?:es|ed)?|trims?|withdraws?|suspends?) (?:\S+ ){0,4}(?:outlook|guidance|forecasts?|dividend|targets?|jobs|workforce|rating|production|capacity|stake)/,
  /\b(?:revenue|sales|profit|earnings|orders?|margin|deliveries|income)\b[^;,]{0,24}\b(?:down|fall(?:s|ing)?|fell|declin(?:es?|ed)|drop(?:s|ped)?|shrinks?|slid(?:es?)?)\b/,
  /\b(?:delay(?:s|ed)?|recall(?:s|ed)?|halt(?:s|ed)?|setback|fail(?:s|ed|ure)?|retracted|cancel(?:s|led)?|scrap(?:s|ped)?|omits|drops \d|removes|disrupt\w*|behind schedule|clouds?|uncertainty)\b/,
  /\b(?:lawsuits?|sue[sd]?|suing|suit|probes?|investigat\w+|charged?s?|fined?|fraud|smuggling|scandal|antitrust|subpoena|alleg\w+|penalty|breach(?:es)?|hack(?:ed)?)\b/,
  /\b(?:layoffs?|job cuts|bankruptcy|default|dilution|offering|short seller|short report|crash|crisis|damage)\b/, /\b(?:risks?|threat(?:s|ens?|ened)?|warn(?:s|ed|ing)?|fears?|concerns?|headwinds?|pressures?|worr(?:y|ies)|struggl\w+|loses|loss(?:es)?|curbs?)\b/,
  /\b(?:shares?|stocks?)\b[^;]{0,30}\b(?:fall|falls|fell|drop(?:s|ped)?|slid(?:es?|ing)|sinks?|sank|tumbl(?:es?|ed|ing)|plung(?:es?|ed)|dips?|declin(?:es?|ed)|lower|loses?|down)\b/,
  /\b(?:tumbles|plunges|sinks|slides|slumps|plummets|falls \d)\b/, /\b(?:downgrade[sd]?|underperform|bear(?:ish)?|sell rating|overvalued|insiders? (?:sold|cash|sell)|worst)\b/, /\btargets? (?:\w+ )?(?:cut|lowered|trimmed)/, /\b(?:shares?|stocks?)? ?(?:down|off) \d[\d.]*%/, /\bfalls? (?:nearly |about |over )?\d/, /\b(?:retracts?|terminates?|to terminate|ends collaboration|steps down|resigns)\b/, /\brating cut\b|\bcuts? .*\brating\b/, /\bto exit s&p\b/,
  /\bstrikes?\b|\bworst (?:year|losing|day|week)|\blowest (?:level|close)|\b52-week low\b|\buphill\b|\bbubble\b|\b(?:burry|bets?) .*\b(?:short|against)\b|\bends? .*\b(?:deal|contract|agreement)\b|\bslip(?:s|ping)?\b/, /streik|illegal\w*|geldstrafe|halbiert|\p{L}*-?tief\b|keine dividende|turbulenz|\blücken?\b|auf negativ/u,
  /verfehlt|enttäusch|schwäch|schwach|einbruch|bricht .*ein\b|gewinnwarnung|verlust|\bminus\b|rückgang|geringer|schlechter/,
  /(?:umsatz|gewinn|ergebnis|auftragseingang|marge|absatz|prognose|dividende|kursziele?|ziele?|produktion)\p{L}*[^;]{0,30}(?:sink|gesunken|fällt|gefallen|gesenkt|gekürzt|kapp|rückläufig|unter erwart)/u,
  /(?:senkt|senken|kürzt|kappt|kappen|streicht|verfehlt) (?:\p{L}+ ){0,3}\p{L}*(?:umsatz|gewinn|prognose|dividende|ausblick|ziele?|stellen)/u,
  /stellenabbau|abbau von|abbau wegen|kurzarbeit|rückruf|verzöger|storniert|gescheitert|misserfolg|scheitert|ausfall|insolvenz|pleite/, /\bklag(?:e|t|en)\b|\p{L}klage\b|kläger|ermittl|razzia|strafe|bußgeld|betrug|kartell|vorwurf|vorwürfe|streit\b|skandal|zahlt im|cyberangriff|hackerangriff|sicherheitslücke|datenleck/u,
  /warn(?:t|en|ung)\b|sorge|belaste|unter druck|risik|fällt|fallen\b|rutsch|sackt|gibt (?:\p{L}+ )?nach\b|geben (?:\p{L}+ )?nach\b|verlier|tiefer|talfahrt|abwärts|hinterher|kritisiert|schock|fechten/u,
].map((r) => new RegExp(r.source, 'iu'));

/* Wendungen, die sonst in die falsche Richtung zählen, vorab glätten. */
const FLIP = [
  [/\b(?:beats?|tops?) (?:\w+ )?(?:risks?|fears?)\b/gi, 'wins'], [/\b(?:despite|trotz|shrugs? off|ungeachtet)\b[^;,]*/gi, ' '], [/\bloss(?:es)? (?:narrows?|shrinks?)|verlust (?:verringert|sinkt|schrumpft)\p{L}*/giu, 'record growth'],
  [/\b(?:gegen|against) ki-umfeld/gi, ' '], [/\brisk[- ]free\b|\bstop[- ]loss\b/gi, ' '], [/weight[- ]loss|fat[- ]loss|gewichtsverlust/gi, ' '], [/\bnot doing much damage\b/gi, ' '], [/top gainers?|top stories|laptops?/gi, ' '],
  [/\bretract\w* .*approval.*/gi, 'fails'], [/\bcyber ?(?:security|sicherheit)?(?:[- ]?(?:attacks?|breaches|threats?|risks?|fears?|incidents?))/gi, ' '],
];

const GENERIC = new Set(['the', 'group', 'holding', 'holdings', 'corporation', 'corp', 'company', 'inc', 'plc', 'ltd', 'limited', 'technologies', 'technology', 'systems', 'energy', 'international', 'global', 'american', 'united', 'first', 'general', 'national', 'therapeutics', 'pharmaceuticals', 'biosciences', 'solutions', 'services', 'industries', 'financial', 'bank', 'deutsche', 'class', 'platforms', 'materials', 'resources', 'health', 'medical', 'digital', 'software', 'motors', 'airlines', 'electric', 'water', 'and', 'new', 'aktiengesellschaft', 'software', 'networks', 'semiconductor', 'micro', 'advanced', 'applied', 'royal', 'north', 'south', 'western', 'eastern', 'super']);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Suchmuster für „nennt die Firma“: Kürzel (Grossschreibung) und die ersten eigenen Namenswörter; nur Allerweltswörter → die ersten zwei zusammen. */
export function nameMatcher({ symbol, name } = {}) {
  const words = String(name ?? '').replace(/[(),]/g, ' ').split(/[\s/]+/).filter(Boolean);
  const own = words.slice(0, 2).filter((w) => !GENERIC.has(w.toLowerCase().replace(/\.$/, '')) && w.replace(/[^\p{L}\p{N}]/gu, '').length >= 3 && !/^(?:ag|se|sa|nv|ab|asa|spa|kgaa|co|n\.v\.|s\.a\.|s\.p\.a\.)$/i.test(w));
  const loose = own.length ? own : words.length >= 2 ? [words.slice(0, 2).join(' ')] : [];
  const src = loose.map((w) => esc(w.replace(/[.,]$/, '')));
  const byName = src.length ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${src.join('|')})(?![\\p{Ll}]{3})`, 'iu') : null;
  const sym = String(symbol ?? '').replace(/\..*$/, '');
  const bySym = sym.length >= 2 ? new RegExp(`(?<![\\p{L}\\p{N}])${esc(sym)}(?![\\p{L}\\p{N}])`, 'u') : null;
  return (t) => !!(byName?.test(t) || bySym?.test(t));
}

const idOf = (it) => `${it.date}|${it.title}`;
const hits = (list, t) => list.reduce((n, r) => n + (r.test(t) ? 1 : 0), 0);
const signOf = (t) => { let s = t; for (const [r, x] of FLIP) s = s.replace(r, x); return Math.sign(hits(POS, s) - hits(NEG, s)); };
/* „… as/after/nach …“: Der Nebensatz handelt oft von anderen und zählt nur, wenn der Hauptsatz nichts hergibt. */
const SUB = /\s(?:as|after|amid|while|following|nach|nachdem|wegen|weil)\s/i;

/** Ton einer Schlagzeile: 1 · −1 · 0 · null (zählt nicht). `mentions` aus `nameMatcher`. */
export function headlineTone(title, mentions = () => true) {
  const t = String(title ?? '').replace(/[‑–—]/g, '-').replace(/[’‘]/g, "'").trim();
  if (!t || SKIP.test(t) || !mentions(t)) return null;
  // „Key facts: a; b; c“ und „Weekly Recap: a and b“ handeln ganz von der Firma: jeder Teil zählt für sich.
  const facts = /^(?:key facts|weekly recap):\s*(.+)$/i.exec(t);
  if (facts) return Math.sign(facts[1].split(/;|\band\b/).reduce((s, p) => s + signOf(p), 0));
  // Eine Frage behauptet nichts; steht davor ein ganzer Satz, zählt der.
  const stated = /\?\s*$/.test(t) ? /^(.{12,}?[^\d.][.!])\s+[^.!]*\?\s*$/.exec(t)?.[1] : t;
  if (!stated) return 0;
  const body = stated.replace(/^(?:(?:roundup|wdh|korrektur|kreise|blatt|medien|insider|update|aktien? im fokus)(?: \d)?\s*[:/]\s*)+/i, '').replace(/\s-\s(?:barrons\.com|wsj|reuters|cnbc|the information|update)\b.*$/i, '');
  const parts = body.split(/\s-\s|:\s|;\s/).filter(Boolean);
  const own = parts.filter(mentions);
  for (const p of own.length ? own : [body]) {
    const [head, ...rest] = p.split(SUB);
    const main = mentions(head) || !rest.length ? head : rest.find(mentions) ?? p;
    const s = signOf(main) || signOf(p);
    if (s) return s;
  }
  return signOf(body);
}

/**
 * Nachrichtenlage eines Titels: `items` aus `mergeNews`, `filings` = [{date, tone}] (SEC).
 * → { score, level strong|mid|weak, up, down, flat, n, toneOf(item) }; ohne genug gewertete Meldungen score null mit `why`.
 */
export function newsTone(items, { symbol, name, filings = [], now = Date.now() } = {}) {
  const mentions = nameMatcher({ symbol, name });
  const tones = new Map(), seen = [];
  let sum = 0, wsum = 0, up = 0, down = 0, flat = 0;
  const add = (tone, date, kind) => {
    const days = (now - Date.parse(date)) / 864e5;
    if (!(days <= NT.maxDays)) return false;
    const w = 0.5 ** (Math.max(0, days) / NT.halfDays) * (tone ? kind : NT.neutral);
    sum += w * tone; wsum += w;
    if (tone > 0) up++; else if (tone < 0) down++; else flat++;
    return true;
  };
  for (const it of items ?? []) {
    const act = it.analyst?.action;
    const tone = act ? TONE_OF[act] ?? 0 : headlineTone(it.title, mentions);
    if (tone == null) continue;
    // Dieselbe Meldung in mehreren Fassungen (WDH, ROUNDUP 2, zweite Agentur) zählt einmal.
    const words = new Set(String(it.title).toLowerCase().replace(/^(?:(?:roundup|wdh|korrektur|kreise|bericht)(?: \d)?\s*[:/]\s*)+/, '').match(/[\p{L}\p{N}]{2,}/gu) ?? []);
    if (!act && seen.some((w) => { const both = [...words].filter((x) => w.has(x)).length; return both / (words.size + w.size - both) >= NT.same; })) continue;
    if (!act) seen.push(words);
    if (add(tone, it.date, NT.analyst[act] ?? 1)) tones.set(idOf(it), tone);
  }
  for (const f of filings) if (f.tone === 'neg') add(-1, f.date, NT.filing);
  const n = up + down + flat, base = { up, down, flat, n, toneOf: (it) => tones.get(idOf(it)) ?? null };
  if (n < NT.minItems || up + down < NT.minToned) return { ...base, score: null, level: null, why: 'zu wenige gewertete Schlagzeilen in 30 Tagen' };
  const score = Math.round(50 + 50 * sum / (wsum + NT.prior));
  return { ...base, score, level: score >= NT.strong ? 'strong' : score < NT.weak ? 'weak' : 'mid' };
}
