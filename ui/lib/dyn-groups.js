/**
 * Gruppen der Dynamik im Briefing (seit 26.12.2026, Vorgabe David) — reine Logik. Zwei Sichten auf dieselben Titel:
 *   sector  zwölf Zeilen aus den TradingView-Sektoren, kleine zusammengelegt, Rüstung und Immobilien einzeln; darunter Sub-Sektoren
 *           (in den gemischten Zeilen `mix` die TV-Sektoren, weil ihre Sub-Sektoren zu klein sind). Jeder Titel genau einmal.
 *   theme   Themenfelder = Bündel aus Business Focus (`business-focus.js`, Schlüssel stabil); darunter die einzelnen Themen.
 *           Ein Titel zählt je Feld einmal, kann aber in mehreren Feldern stehen; Titel ohne Thema fehlen.
 * Wert einer Gruppe = einfacher Durchschnitt der Tagesveränderung. Unterzeilen ab `DG.kid` Titeln, der Rest heisst „Übrige“.
 * Ausreisser: mindestens `DG.outPct` Prozentpunkte und `DG.outAtr` ATR vom Durchschnitt der Zeile entfernt. Schwellen gesetzt, nicht im Rückblick geprüft.
 */
export const DG = { row: 3, kid: 5, themeKid: 4, themeKids: 6, outPct: 2, outAtr: 0.8 };

const SECTOR_ROWS = [
  { key: 'software', label: 'Software & Internet', sectors: ['Technology Services', 'Communications'] },
  { key: 'hardware', label: 'Halbleiter & Hardware', sectors: ['Electronic Technology'] },
  { key: 'defense', label: 'Rüstung & Luftfahrt', subs: ['Aerospace & Defense'] },
  { key: 'health', label: 'Gesundheit', sectors: ['Health Technology', 'Health Services'] },
  { key: 'finance', label: 'Banken & Versicherungen', sectors: ['Finance'] },
  { key: 'realestate', label: 'Immobilien', subs: ['Real Estate Investment Trusts', 'Real Estate Development'] },
  { key: 'industry', label: 'Industrie & Maschinen', sectors: ['Producer Manufacturing'] },
  { key: 'build', label: 'Bau & Dienstleister', sectors: ['Industrial Services', 'Commercial Services'], mix: true },
  { key: 'utility', label: 'Versorger', sectors: ['Utilities'] },
  { key: 'material', label: 'Rohstoffe & Chemie', sectors: ['Non-Energy Minerals', 'Process Industries', 'Energy Minerals'], mix: true },
  { key: 'transport', label: 'Transport & Großhandel', sectors: ['Transportation', 'Distribution Services'], mix: true },
  { key: 'consumer', label: 'Konsum & Handel', sectors: ['Consumer Non-Durables', 'Consumer Services', 'Retail Trade', 'Consumer Durables'], mix: true },
];
const BY_SUB = new Map(SECTOR_ROWS.flatMap((r) => (r.subs ?? []).map((s) => [s, r])));
const BY_SECTOR = new Map(SECTOR_ROWS.flatMap((r) => (r.sectors ?? []).map((s) => [s, r])));
export const sectorRowOf = (p) => BY_SUB.get(p.sub) ?? BY_SECTOR.get(p.sector) ?? null;

const NAME = {
  'Marine Shipping': 'Schifffahrt', 'Broadcasting': 'TV- & Radiosender', 'Cable/Satellite TV': 'Kabel- & Satelliten-TV', 'Movies/Entertainment': 'Film & Unterhaltung', 'Publishing: Newspapers': 'Zeitungen', 'Construction Materials': 'Baustoffe',
  'Steel': 'Stahl', 'Aluminum': 'Aluminium', 'Precious Metals': 'Edelmetalle', 'Other Metals/Minerals': 'Metalle & Mineralien', 'Chemicals: Specialty': 'Spezialchemie', 'Chemicals: Major Diversified': 'Chemie',
  'Chemicals: Agricultural': 'Agrarchemie', 'Containers/Packaging': 'Verpackungen', 'Industrial Specialties': 'Industriespezialitäten', 'Agricultural Commodities/Milling': 'Agrarrohstoffe', 'Engineering & Construction': 'Bau & Anlagenbau', 'Environmental Services': 'Entsorgung',
  'Oilfield Services/Equipment': 'Öldienstleister', 'Contract Drilling': 'Bohrdienstleister', 'Miscellaneous Commercial Services': 'Firmendienste', 'Personnel Services': 'Personaldienstleister', 'Advertising/Marketing Services': 'Werbung', 'Air Freight/Couriers': 'Luftfracht & Kuriere',
  'Airlines': 'Airlines', 'Railroads': 'Bahnen', 'Trucking': 'Speditionen', 'Other Transportation': 'Transport, übrige', 'Wholesale Distributors': 'Großhändler', 'Electronics Distributors': 'Elektronikgroßhandel',
  'Medical Distributors': 'Pharmagroßhandel', 'Food Distributors': 'Lebensmittelgroßhandel', 'Household/Personal Care': 'Haushalt & Körperpflege', 'Food: Specialty/Candy': 'Süßwaren & Spezialitäten', 'Food: Major Diversified': 'Lebensmittel', 'Beverages: Non-Alcoholic': 'Alkoholfreie Getränke',
  'Apparel/Footwear': 'Bekleidung & Schuhe', 'Apparel/Footwear Retail': 'Modehandel', 'Specialty Stores': 'Fachhandel', 'Discount Stores': 'Discounter', 'Internet Retail': 'Onlinehandel', 'Food Retail': 'Lebensmittelhandel',
  'Restaurants': 'Restaurants', 'Homebuilding': 'Hausbau', 'Motor Vehicles': 'Autohersteller', 'Recreational Products': 'Freizeitprodukte', 'Other Consumer Services': 'Verbraucherdienste', 'Major Telecommunications': 'Telekomkonzerne',
  'Specialty Telecommunications': 'Telekom, übrige', 'Wireless Telecommunications': 'Mobilfunk', 'Gas Distributors': 'Gasversorger', 'Metal Fabrication': 'Metallverarbeitung',
  'Packaged Software': 'Standardsoftware', 'Information Technology Services': 'IT-Dienste', 'Internet Software/Services': 'Internet-Dienste', 'Data Processing Services': 'Datenverarbeitung',
  Semiconductors: 'Halbleiter', 'Electronic Components': 'Elektronikbauteile', 'Electronic Equipment/Instruments': 'Messgeräte & Instrumente', 'Computer Processing Hardware': 'Computer & Server',
  'Computer Peripherals': 'Speicher & Zubehör', 'Telecommunications Equipment': 'Netzausrüster', 'Electronic Production Equipment': 'Chip-Ausrüster', 'Computer Communications': 'Netzwerktechnik',
  'Pharmaceuticals: Major': 'Pharma', 'Pharmaceuticals: Other': 'Pharma, übrige', 'Pharmaceuticals: Generic': 'Generika', 'Medical Specialties': 'Medizintechnik', Biotechnology: 'Biotech',
  'Medical/Nursing Services': 'Medizinische Dienste', 'Hospital/Nursing Management': 'Kliniken', 'Managed Health Care': 'Krankenversicherer',
  'Regional Banks': 'Regionalbanken', 'Major Banks': 'Großbanken', 'Finance/Rental/Leasing': 'Kredit & Leasing', 'Investment Managers': 'Vermögensverwalter', 'Property/Casualty Insurance': 'Sachversicherer',
  'Investment Banks/Brokers': 'Broker & Investmentbanken', 'Multi-Line Insurance': 'Mehrspartenversicherer', 'Life/Health Insurance': 'Lebensversicherer', 'Insurance Brokers/Services': 'Versicherungsmakler', 'Financial Conglomerates': 'Finanzkonzerne',
  'Real Estate Investment Trusts': 'REITs', 'Real Estate Development': 'Projektentwickler',
  'Industrial Machinery': 'Industriemaschinen', 'Electrical Products': 'Elektrotechnik', 'Trucks/Construction/Farm Machinery': 'Lkw, Bau- & Landmaschinen', 'Auto Parts: OEM': 'Autozulieferer', 'Building Products': 'Bauprodukte', 'Miscellaneous Manufacturing': 'Verschiedene Fertigung',
  'Electric Utilities': 'Stromversorger', 'Water Utilities': 'Wasserversorger', 'Alternative Power Generation': 'Erneuerbare Erzeuger',
  'Industrial Services': 'Bau & Entsorgung', 'Commercial Services': 'Firmendienste', 'Non-Energy Minerals': 'Metalle & Baustoffe', 'Process Industries': 'Chemie & Agrar', 'Energy Minerals': 'Energierohstoffe',
  Transportation: 'Transport', 'Distribution Services': 'Großhandel', 'Consumer Non-Durables': 'Verbrauchsgüter', 'Consumer Services': 'Medien & Freizeit', 'Retail Trade': 'Einzelhandel', 'Consumer Durables': 'Gebrauchsgüter',
  Airlines: 'Fluglinien', 'Aerospace & Defense': 'Rüstung & Raumfahrt', 'Food: Meat/Fish/Dairy': 'Fleisch, Fisch & Milch', 'Publishing: Books/Magazines': 'Bücher & Zeitschriften', 'Department Stores': 'Warenhäuser',
  'Home Improvement Chains': 'Baumärkte', 'Electronics/Appliances': 'Elektronik & Hausgeräte', 'Industrial Conglomerates': 'Mischkonzerne', 'Forest Products': 'Holzprodukte', 'Home Furnishings': 'Möbel & Einrichtung',
  'Tools & Hardware': 'Werkzeuge & Beschläge', 'Investment Trusts/Mutual Funds': 'Fonds & Beteiligungen', 'Casinos/Gaming': 'Glücksspiel', 'Office Equipment/Supplies': 'Bürobedarf', Tobacco: 'Tabak', Textiles: 'Textilien',
  'Automotive Aftermarket': 'Autoersatzteile', 'Other Consumer Specialties': 'Konsumgüter, übrige',
};
export const groupName = (s) => NAME[s] ?? s;

export const THEME_FIELDS = [
  { key: 'f-ai', label: 'KI & Rechenzentren', themes: ['ai', 'ai-infra', 'datacenter', 'servers', 'storage', 'memory', 'quantum'] },
  { key: 'f-chips', label: 'Chips & Photonik', themes: ['chips', 'chip-equipment', 'power-semi', 'analog-rf', 'memory', 'photonics', 'pcb', 'ems'] },
  { key: 'f-soft', label: 'Cloud & Software', themes: ['saas', 'cloud', 'crm', 'erp', 'hr-software', 'fintech-software', 'data-analytics', 'devtools', 'observability', 'design-software', 'collaboration', 'it-services'] },
  { key: 'f-cyber', label: 'Cybersecurity', themes: ['cybersecurity', 'identity'] },
  { key: 'f-net', label: 'Netze & Mobilfunk', themes: ['network-gear', 'fiber', 'telecom', 'mobile-telecom', 'towers', 'iot'] },
  { key: 'f-media', label: 'Internet & Medien', themes: ['adtech', 'social', 'ecommerce', 'gaming', 'streaming', 'broadcast', 'publishing', 'music-live'] },
  { key: 'f-def', label: 'Verteidigung & Raumfahrt', themes: ['defense', 'aerospace', 'drones', 'satellite', 'shipbuilding'] },
  { key: 'f-grid', label: 'Strom & Netzausbau', themes: ['grid', 'energy-networks', 'utility-power', 'gas-power', 'nuclear'] },
  { key: 'f-green', label: 'Erneuerbare & Speicher', themes: ['solar', 'wind', 'renewables', 'battery', 'hydrogen', 'ev-charging'] },
  { key: 'f-auto', label: 'Automatisierung & Sensorik', themes: ['robotics', 'sensors', '3d-print', 'machinery', 'pumps', 'testing'] },
  { key: 'f-build', label: 'Bau & Gebäudetechnik', themes: ['construction', 'building-mat', 'hvac', 'heavy-equip', 'homebuilding', 'security-services', 'facility'] },
  { key: 'f-mat', label: 'Metalle & Chemie', themes: ['gold-silver', 'copper', 'steel', 'aluminum', 'lithium', 'rare-earth', 'mining', 'spec-chem', 'coatings', 'industrial-gas', 'agri', 'plastics', 'packaging'] },
  { key: 'f-pharma', label: 'Wirkstoffe & Biotech', themes: ['oncology', 'immunology', 'rare-disease', 'neurology', 'obesity-diabetes', 'infectious', 'gene-therapy', 'antibodies', 'small-molecule', 'generics', 'cdmo', 'ophthalmology'] },
  { key: 'f-med', label: 'Medizintechnik & Diagnostik', themes: ['cardio', 'surgical', 'ortho', 'imaging', 'diagnostics', 'patient-monitoring', 'life-science-tools', 'dental', 'transplant', 'digital-health', 'hospitals'] },
  { key: 'f-bank', label: 'Banken & Vermögen', themes: ['retail-banking', 'commercial-lending', 'mortgage', 'wealth', 'private-equity', 'ib-trading', 'exchanges'] },
  { key: 'f-pay', label: 'Zahlungen, Kredit & Krypto', themes: ['payments', 'cards', 'consumer-lending', 'blockchain'] },
  { key: 'f-ins', label: 'Versicherungen', themes: ['pc-insurance', 'life-insurance', 'reinsurance', 'insurance-broker', 'health-insurance'] },
  { key: 'f-logi', label: 'Transport & Logistik', themes: ['parcel', 'shipping', 'trucking', 'rail', 'airline', 'aircraft-leasing', 'airports', 'mobility'] },
  { key: 'f-brand', label: 'Konsummarken', themes: ['beauty', 'household', 'apparel', 'footwear', 'sportswear', 'luxury', 'soft-drinks', 'packaged-food', 'snacks', 'nutrition', 'furniture', 'consumer-elec'] },
  { key: 'f-reit', label: 'Immobilienthemen', themes: ['reit-retail', 'reit-residential', 'reit-logistics', 'reit-office', 'reit-health', 'real-estate-services'] },
];

const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
/** Kennzahlen einer Gruppe. `prevOf(p)` = Tagesveränderung im Vergleichsstand oder null. */
function pack(key, label, list, prevOf) {
  const avg = mean(list.map((p) => p.chg)), ax = mean(list.map((p) => p.x));
  const was = prevOf ? list.map(prevOf) : [], both = list.map((p, i) => [p.chg, was[i]]).filter((v) => Number.isFinite(v[1]));
  const out = list.filter((p) => Math.abs(p.chg - avg) >= DG.outPct && Math.abs(p.x - ax) >= DG.outAtr && Math.sign(p.chg - avg) === Math.sign(p.x - ax)).sort((a, b) => a.chg - b.chg);
  return { key, label, list, n: list.length, avg, up: list.filter((p) => p.chg > 0).length,
    prev: both.length >= Math.max(DG.row, list.length / 2) ? avg - mean(both.map(([a, b]) => a - b)) : null,
    low: out.filter((p) => p.chg < avg), high: out.filter((p) => p.chg > avg).reverse() };
}
const collect = (list, keyOf) => { const m = new Map(); for (const p of list) for (const k of [keyOf(p)].flat()) if (k != null) (m.get(k) ?? m.set(k, []).get(k)).push(p); return m; };

function sectorRows(points, prevOf) {
  const out = [];
  for (const [r, list] of collect(points, sectorRowOf)) {
    if (list.length < DG.row) continue;
    const parts = [...collect(list, (p) => (r.mix ? p.sector : p.sub) ?? '')].sort((a, b) => b[1].length - a[1].length);
    const big = parts.filter(([k, l]) => k && l.length >= DG.kid), rest = parts.filter((x) => !big.includes(x)).flatMap(([, l]) => l);
    // Eine einzige Unterzeile, die alles enthält, sagt nichts Neues.
    const kids = big.length === 1 && !rest.length ? [] : big.map(([k, l]) => pack(k, groupName(k), l, prevOf));
    if (kids.length && rest.length) kids.push(pack('rest', 'Übrige', rest, prevOf));
    out.push({ ...pack(r.key, r.label, list, prevOf), kids });
  }
  return out;
}
function themeRows(points, prevOf) {
  const out = [];
  for (const f of THEME_FIELDS) {
    const list = points.filter((p) => (p.focus ?? []).some((t) => f.themes.includes(t.key)));
    if (list.length < DG.kid) continue;
    const by = collect(list, (p) => p.focus.filter((t) => f.themes.includes(t.key)).map((t) => t.key));
    const label = (k, l) => l[0].focus.find((t) => t.key === k).label;
    const kids = [...by].filter(([, l]) => l.length >= DG.themeKid && l.length < list.length).sort((a, b) => b[1].length - a[1].length).slice(0, DG.themeKids).map(([k, l]) => pack(k, label(k, l), l, prevOf));
    out.push({ ...pack(f.key, f.label, list, prevOf), kids });
  }
  return out;
}
/** Zeilen einer Sicht, stärkste zuerst. `points`: { key, sector, sub, focus, chg, x }. */
export function groupRows(points, mode = 'sector', prevOf = null) {
  const use = points.filter((p) => Number.isFinite(p.chg) && Number.isFinite(p.x));
  return (mode === 'theme' ? themeRows : sectorRows)(use, prevOf).sort((a, b) => b.avg - a.avg);
}
/** Gemeinsame Skala: 97. Perzentil der Beträge, zwischen 3 und 10 %, ganze Zahl. */
export function scaleOf(points) {
  const a = points.map((p) => Math.abs(p.chg)).filter(Number.isFinite).sort((x, y) => x - y);
  return a.length ? Math.max(3, Math.min(10, Math.ceil(a[Math.floor((a.length - 1) * 0.97)]))) : 5;
}
