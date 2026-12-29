/**
 * Kurzer Firmentext auf Deutsch ohne KI — reine Logik (Abruf und Speichern: run.mjs).
 *   phraseOf   englische Beschreibung → knappe Wortgruppe „was die Firma macht“ (Name, Verben, Länder- und Tochterfloskeln weg)
 *   polishDe   Nachputz der maschinellen Übersetzung
 */
export const LINE = { max: 95, version: 1 };
const JUNK = /\bis a company listed on\b|\bis classified in the\b|^\W*$/i;
const ABBR = /(?:^|[\s(])(?:Inc|Corp|Co|Ltd|plc|PLC|LLC|L\.P|N\.V|S\.A|S\.p\.A|A\.G|U\.S|U\.K|St|No|vs|e\.g|i\.e|Mr|Dr|approx|[A-Z])\.$/;
export const usable = (d) => !!d && String(d).trim().length > 40 && !JUNK.test(String(d));

export function sentences(text) {
  const out = []; let from = 0;
  for (const m of text.matchAll(/[.!?](?=\s+["'“(]?[A-ZÄÖÜ0-9])/g)) {
    if (ABBR.test(text.slice(Math.max(0, m.index - 8), m.index + 1))) continue;
    out.push(text.slice(from, m.index + 1).trim()); from = m.index + 1;
  }
  out.push(text.slice(from).trim());
  return out.filter(Boolean);
}

const VERB = '(?:designs?|develops?|manufactures?|produces?|markets?|sells?|distributes?|provides?|offers?|supplies|supply|operates?|owns?|creates?|builds?|makes?|delivers?|engages?|invests?|acquires?|manages?|leases?|discovers?|commerciali[sz]es?|processes|refines?|explores?|mines?|assembles?|services|installs?|maintains?|publishes|imports?|exports?|retails?|sources?|constructs?|engineers?|integrates?|researches|underwrites?|transports?|licenses|rents?|finances?|generates?|transmits?|purchases?|stores?|trades?|franchises?|launch(?:es)?|formulates|advises|enables|charters?|supports?|recycles|fabricates|specializes in|focuses on|serves|cultivates|repairs?|refurbish(?:es)?|excavates|curates|connects|brokers)';
const CHAIN = new RegExp(`^(?:primarily |mainly |principally |also |globally |exclusively )?${VERB}(?:(?:,\\s*(?:and\\s+|or\\s+)?|\\s+and\\s+|\\s*&\\s*)${VERB})*\\s+`, 'i');
const LEAD = [
  /^(?:is|are|operates as|acts as|functions as|serves as|engages as) (?:an?|the|one of the)?\s*/i,
  /^(?:is|has been) (?:primarily |mainly |principally |actively )?(?:engaged|active|involved|specialized|specialised) (?:in|as) (?:an?|the)?\s*/i,
  /^(?:engages|participates|operates|specializes|specialises|focuses|works|invests|concentrates)(?: primarily| mainly| exclusively| principally)? (?:in|on)(?: the)?\s*/i,
  /^(?:provision|business|businesses|development|ownership|operation|management|process) of (?:the )?/i,
];
const LAND = '(?:the )?(?:United States|U\\.S\\.|US|USA|United Kingdom|UK|Canada|Europe|Asia|Africa|North America|South America|Latin America|Americas|Middle East|Pacific|Germany|France|Italy|Spain|Sweden|Norway|Denmark|Finland|Netherlands|Belgium|Switzerland|Austria|Ireland|Portugal|Poland|Turkey|India|China|Japan|Israel|Australia|Brazil|Mexico|Iberia|Nordic \\w+|Nordics|EMEA|Greater China|Puerto Rico|Singapore|Hong Kong|Iceland|Taiwan|Korea|South Korea|European Union|Luxembourg|Middle East and Africa)';
const PLACE = new RegExp(`,?\\s+(?:primarily |mainly |principally |both )?(?:in|across|throughout|within)\\s+${LAND}\\b.*$`, 'i');
const WORLD = /,?\s+(?:both\s+)?(?:worldwide|globally|internationally|around the world|throughout the world|across the (?:globe|world)|domestically and internationally|in \w+ and internationally)\b.*$/i;
const FLUFF = /\b(?:leading|global(?:ly)?|world(?:'s|-)?(?: ?leading| ?class|'s)?|premier|innovative|largest|fully integrated|integrated|diversified|independent|multinational|well-known|renowned|trusted|publicly (?:owned|traded|held)|publically owned|commercial-stage|various|wide range of|broad range of|range of|variety of|portfolio of|full suite of|suite of|array of|line of|comprehensive|unique|high-quality|cutting-edge|state-of-the-art|best-in-class|next-generation)\b,?\s*/gi;

function oneLine(sentence, name) {
  let s = sentence.replace(/\s*\([^)]*\)/g, '').replace(/[“”"]/g, '').replace(/[.!?]+$/, '').trim();
  s = s.replace(/,? (?:together with|along with) (?:its|their) (?:\w+ )?(?:subsidiaries|affiliates|subsidiary)[^,]*,?/i, '').replace(/,? through (?:its|their) (?:\w+[ -]){0,3}(?:subsidiaries|subsidiary|affiliates)[^,]*,?/i, '');
  // Relativ- und Apposition: „X, a hearing healthcare company, develops …“ → Hauptverb, wenn eins folgt.
  const main = new RegExp(`^(?:The company|The firm|The group|It|We|They|[A-ZÄÖÜÅ0-9&][^;]{0,90}?)[, ]+(?:currently |also |primarily |mainly |principally )*((?:${VERB}|is|are|has been|focuses|specializes|specialises|participates|works|concentrates|serves as|acts as|functions as)\\b.*)$`, 's').exec(s);
  if (!main) return null;
  s = main[1];
  let hit = false;
  for (const re of LEAD) { const t = s.replace(re, ''); if (t !== s) { s = t; hit = true; } }
  if (!hit) s = s.replace(CHAIN, '');
  s = s.replace(/^(?:an?|the|its|in|of)\s+/i, '');
  // „provider of X“, „company that develops X“
  s = s.replace(/^((?:[\w-]+ ){0,4}(?:company|provider|manufacturer|supplier|producer|developer|operator|business|firm|enterprise|corporation|holding company|group))(?:,)? (?:that|which|who|engaged in|focused on|focusing on|dedicated to|specializing in|specialising in|specialized in)(?: primarily)?\s+/i, (m, a) => (/holding|biotech|biopharma|pharma|insurance|bank|software|medical|real estate|energy/i.test(a) ? `${a}: ` : ''));
  // Reste davor abschälen, bis nichts mehr passt: „company, engages in …“, „engaged in …“, „providing …“.
  for (let i = 0; i < 6; i++) {
    let t = s.replace(/^(?:and\/or|and|or|also|actively|primarily|mainly|principally|exclusively|currently|sophisticated)\s+/i, '')
      .replace(/^(?:(?:[\w&-]+ ){0,3}(?:company|firm|entity|enterprise|organi[sz]ation|corporation)),?\s+(?=(?:engage[sd]|provid|deliver|offer|develop|operat|specialis|specializ|focus|dedicated|that |which |primarily |actively |involved|responsible|manufactur|produc|design))/i, '')
      .replace(/^(?:that|which|it)\s+/i, '')
      .replace(/^(?:primarily |actively |mainly )?(?:engaged|involved|specializing|specialising|specialized|specialised|focused|focusing|dedicated|committed|responsible|participating)\s+(?:in|on|to|for)\s+(?:the )?/i, '')
      .replace(/^(?:(?:the )?(?:provision|ownership|operation|acquisition|crafting|owning|operating|providing|delivering|offering|developing|commerciali[sz]ing|manufacturing|producing|supplying|designing|marketing|selling|distributing|building|creating|managing|acquiring|discovering)(?:,\s*(?:and\s+)?|\s+and\s+|\s+(?=(?:of\s+)?(?:the |an? )?\w)))+(?:of\s+)?(?:the |an? )?/i, (m) => (/^(?:manufacturing|marketing|building|operating|distributing) (?:equipment|materials|systems|and mon|services|management)/i.test(s) ? m : ''));
    for (const re of LEAD) t = t.replace(re, '');
    t = t.replace(CHAIN, '');
    if (t === s || t.length < 8) break;
    s = t;
  }
  s = s.replace(CHAIN, '').replace(/^(?:provider|supplier|producer|manufacturer|developer|operator|distributor) of\s+/i, '');
  s = s.replace(PLACE, '').replace(WORLD, '').replace(FLUFF, '').replace(/^(?:an?|the)\s+/i, '').replace(/\s+/g, ' ').replace(/\s+,/g, ',').replace(/[,;:\s]+$/, '').trim();
  return s;
}
function cut(s, max) {
  if (s.length <= max) return s;
  const c = s.slice(0, max + 1), at = Math.max(c.lastIndexOf(', '), c.lastIndexOf('; '), ...[' and ', ' for ', ' to ', ' that ', ' which ', ' through ', ' with ', ' including ', ' used '].map((w) => c.lastIndexOf(w)));
  return (at > 28 ? c.slice(0, at) : c.replace(/\s+\S*$/, '')).replace(/(?:,|;|:|\s+(?:and|or|for|to|of|the|a|an|in|with|by|as))+\s*$/i, '').trim();
}
/** Wortgruppe oder null. Schwache erste Sätze („technology company“) nehmen den nächsten brauchbaren dazu. */
export function phraseOf(description, name = '') {
  if (!usable(description)) return null;
  const list = sentences(String(description).replace(/\s+/g, ' ').trim()).slice(0, 4).filter((s) => !/\b(headquartered|was founded|was incorporated|formerly known|changed its name|segments?:|(?:two|three|four|five|six|seven) (?:reportable |operating |business )?segments)\b/i.test(s) || /\b(provides|offers|develops|manufactures|operates as)\b/i.test(s));
  const weak = (p) => !p || p.length < 14 || /^(?:[\w-]+ ){0,2}(?:company|corporation|firm|holding company|business|conglomerate|group)$/i.test(p) || /^(?:through|to|by|for|as|supported)\b/i.test(p);
  let best = null;
  for (const s of list) { const p = oneLine(s, name); if (!weak(p)) { best = p; break; } best ??= p; }
  return best ? cut(best, LINE.max) : null;
}
const FIX = [
  [/\b(?:Equity-)?(?:Immobilien-?[Ii]nvestment-?(?:[Tt]rust|fonds)|Immobilieninvestment-Trust|Real Estate Investment Trust)\b/g, 'Immobilienfonds (REIT)'], [/Humankapitalmanagement/g, 'Personalmanagement'],
  [/\s+und damit verbundene?n? (?:Produkte(?: und Dienstleistungen)?|Dienstleistungen|Zubehör)$/, ''], [/^Bankholding(?:gesellschaft)? (?:der|für(?: die)?) (.+?), die .*$/, 'Regionalbank ($1)'],
  [/Informationstechnologie/g, 'IT'], [/Biopharmazeutisches Unternehmen: /, ''], [/^Unternehmen (?:im|für|der) /, ''], [/,? hauptsächlich /g, ', vor allem '], [/Kommerzialisierung/g, 'Vermarktung'], [/^Postsekundäre/, 'Hochschul-'],
];
export function polishDe(s) {
  let t = String(s ?? '').replace(/\s+/g, ' ').replace(/[.;,:\s]+$/, '').trim();
  t = t.replace(/^(?:Der|Die|Das|Ein|Eine|Einen|Einem|Einer)\s+(?=\S)/, '').replace(/^(?:von|für|in|im|zu)\s+/i, '');
  for (const [re, to] of FIX) t = t.replace(re, to);
  t = t.replace(/[;.] .*$/, '').replace(/[,\s]+(?:und|oder|sowie|für|mit|von)?$/, '').trim();
  return t ? t[0].toUpperCase() + t.slice(1) : null;
}
/** Firmenname ohne Rechtsform, zum Abgleich. */
export const nameKey = (x) => String(x ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/)
  .filter((w) => w && !/^(inc|corp|corporation|ltd|limited|plc|ag|se|sa|nv|co|company|holdings?|group|the|ab|asa|oyj|spa|class|[abcnsv])$/.test(w)).join(' ');
let codes = null;
/** Englischer Ländername → ISO-Code. */
export function countryCode(name) {
  if (!name) return null;
  if (!codes) {
    codes = new Map(); const en = new Intl.DisplayNames(['en'], { type: 'region' }), A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    for (const a of A) for (const b of A) { const n = en.of(a + b); if (n && n !== a + b && !codes.has(n)) codes.set(n, a + b); }
    for (const [n, c] of [['United Kingdom', 'GB'], ['Hong Kong', 'HK'], ['Turkey', 'TR'], ['Czech Republic', 'CZ'], ['Macau', 'MO'], ['Netherlands', 'NL'], ['Germany', 'DE'], ['France', 'FR']]) codes.set(n, c);
  }
  return codes.get(String(name).trim()) ?? null;
}
