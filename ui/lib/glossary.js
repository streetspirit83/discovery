/**
 * Glossar (seit 23.12.2026, David/Mira) — reine Inhalte und Suche, kein DOM. Anzeige: components/glossary-modal.js.
 *
 * Ein Eintrag: { id, keys[], term, name, group, short, read?, warn?, calc?, rel[] }.
 *   Chartformationen zusätzlich: fig (Schlüssel für components/formation-figure.js), book (Lehrbuch), seen (gemessen), mark (Marke), void (hinfällig).
 *   keys = Sortierschlüssel der Spaltenköpfe (`data-sort`), über die langes Drücken den Eintrag findet.
 * Gewichte und Schwellen kommen, wo exportiert, direkt aus dem rechnenden Modul (ME, SMA_TS, REV, DYN, MD). Von Hand gepflegt
 * sind Bias (tv-sentiment.js), Score, Health, Entry, PCHS, Stärke und Momentum: dort bei Änderungen hier mitziehen.
 * Spalten ohne eigenen Eintrag übernehmen ihren Kopf-Tooltip (`columnEntries`), eine neue Spalte fehlt also nie.
 */
import { CP, CP_NAME } from './chart-patterns.js?v=20261231zc';
import { CONE, CONE_NAME } from './forecast-cone.js?v=20261231zc';
import { FM } from './formation-scenarios.js?v=20261231zc';
import { PHASES, TB } from './trend-strength.js?v=20261230t';
import { BZ, BZ_KIND } from './buy-zone.js?v=20261231zc';
import { ME, ME_PARTS } from './momentum-entry.js?v=20261231w';
import { TW, TW_PARTS } from './trend-risk.js?v=20261231w';
import { TR } from './trade-rules.js?v=20261230k';
import { FIT } from './market-fit.js?v=20261229f';
import { REGIME } from './market-regime.js?v=20261226h';
import { UM } from './upheaval.js?v=20261231zc';
import { SPAN, S20 } from './trend-span.js?v=20261231w';
import { TL } from './trend-light.js?v=20261229c';
import { T200 } from './trend200.js?v=20261225c';
import { SMA_TS, REV } from './sma-trend-score.js?v=20261225o';
import { DYN } from './live-dynamics.js?v=20261230a';
import { FS } from './forecast-score.js?v=20261231x';
import { NT } from './news-tone.js?v=20261226k';
import { SCORE_NEU } from './score-neu.js?v=20261225d';
import { FC } from './fund-check.js?v=20261229d';
import { SCORE_REF } from './score-ref.js?v=20261225c';
import { MD, MD_PARTS } from './market-day.js?v=20261229c';

const de = (n) => String(n).replace('.', ',');
const mePts = Object.fromEntries(ME_PARTS.map((p) => [p.key, p.max]));
const mdPts = MD_PARTS.filter((p) => !p.extra && p.key !== 'session').map((p) => `${p.key === 'futures' ? 'Vorbörse bzw. Indextag' : p.label} ${p.max}`).join(' · ');

export const GLOSSARY_GROUPS = [
  { key: 'entry',  label: 'Einstieg' },
  { key: 'form',   label: 'Formationen' },
  { key: 'trend',  label: 'Trend' },
  { key: 'value',  label: 'Qualität' },
  { key: 'market', label: 'Markt' },
  { key: 'price',  label: 'Kurs' },
  { key: 'signs',  label: 'Zeichen' },
  { key: 'more',   label: 'Weitere' },
];

const e = (group, id, keys, term, name, short, o = {}) => ({ group, id, keys, term, name, short, rel: [], ...o });

/* Chartformationen: Beschreibung, Lehrbuch, Marke, Hinfälligkeit. Zahlen kommen aus FM. */
const FORM_TEXT = {
  channel_up: ['Trendkanal aufwärts', 'Der Kurs pendelt zwischen zwei steigenden, parallelen Linien.', 'Der Trend läuft, solange der Kanal hält. Ausbruch nach oben = Beschleunigung, Bruch der unteren Linie = mögliche Umkehr. Ziel = Kanalhöhe ab Ausbruch.'],
  channel_down: ['Trendkanal abwärts', 'Der Kurs pendelt zwischen zwei fallenden, parallelen Linien.', 'Der Abwärtstrend läuft, solange der Kanal hält. Ausbruch nach oben = mögliche Umkehr. Ziel = Kanalhöhe ab Ausbruch.'],
  channel_side: ['Trendkanal seitwärts', 'Der Kurs pendelt zwischen zwei waagerechten Linien.', 'Käufer und Verkäufer halten sich die Waage, die Richtung ist offen. Der Ausbruch entscheidet. Ziel = Kanalhöhe ab Ausbruch.'],
  triangle_sym: ['Dreieck', 'Die Hochs fallen, die Tiefs steigen, die Linien laufen zusammen.', 'Richtung offen, meist setzt sich der Trend davor fort. Ziel = Höhe am Anfang des Dreiecks.'],
  triangle_asc: ['Dreieck', 'Oben eine waagerechte Linie, die Tiefs steigen.', 'Käufer greifen immer höher zu, also eher Ausbruch nach oben. Ziel = Höhe am Anfang des Dreiecks.'],
  triangle_desc: ['Dreieck', 'Unten eine waagerechte Linie, die Hochs fallen.', 'Verkäufer geben immer tiefer ab, also eher Ausbruch nach unten. Ziel = Höhe am Anfang des Dreiecks.'],
  wedge_up: ['Keil', 'Beide Linien steigen und laufen zusammen.', 'Der Anstieg ermüdet, der Keil löst sich oft nach unten auf. Ziel = Anfang des Keils.'],
  wedge_down: ['Keil', 'Beide Linien fallen und laufen zusammen.', 'Der Abverkauf ermüdet, der Keil löst sich oft nach oben auf. Ziel = Anfang des Keils.'],
  flag_up: ['Flagge', 'Kleine Pause nach einem schnellen Anstieg (Mast), leicht gegen ihn geneigt.', 'Pause vor der Fortsetzung nach oben, nur mit dem Trend. Ziel = Mastlänge ab Ausbruch.'],
  flag_down: ['Flagge', 'Kleine Pause nach einem schnellen Abverkauf (Mast), leicht gegen ihn geneigt.', 'Pause vor der Fortsetzung nach unten, nur mit dem Trend. Ziel = Mastlänge ab Ausbruch.'],
  pennant_up: ['Wimpel', 'Pause nach einem schnellen Anstieg, die spitz zuläuft.', 'Wie die Bullenflagge: Fortsetzung nach oben. Ziel = Mastlänge ab Ausbruch.'],
  pennant_down: ['Wimpel', 'Pause nach einem schnellen Abverkauf, die spitz zuläuft.', 'Wie die Bärenflagge: Fortsetzung nach unten. Ziel = Mastlänge ab Ausbruch.'],
  vshape: ['Bodenform', 'Steiler Fall und sofortige steile Erholung, ohne Bodenbildung.', 'Schwer zu handeln, bestätigt erst über dem Ausgangshoch. Deshalb kein Kursziel.'],
  cup: ['Bodenform', 'Runder Boden, der Kurs steht wieder am alten Rand.', 'Kaufsignal über dem Rand. Ziel = Rand plus Tiefe der Tasse.'],
  cup_handle: ['Bodenform', 'Tasse mit einem kleinen Rücksetzer im oberen Drittel, dem Henkel.', 'Der Henkel schüttelt letzte Verkäufer ab, Kaufsignal über dem Rand. Ziel = Rand plus Tiefe der Tasse.'],
  rounding: ['Bodenform', 'Runder Boden, der Kurs liegt noch unter dem Rand.', 'Langsame Wende über Wochen bis Monate, bestätigt über dem Rand. Ziel = Rand plus Tiefe.'],
};
function formEntry(k) {
  const [name, short, book] = FORM_TEXT[k], m = FM[k], rim = ['vshape', 'cup', 'cup_handle', 'rounding'].includes(k), rest = 100 - m.up - m.down;
  const goal = [m.goalUp != null && `nach oben in ${m.goalUp} von 100 Ausbrüchen (Zufall ${m.rGoalUp})`, m.goalDown != null && `nach unten in ${m.goalDown} (Zufall ${m.rGoalDown})`].filter(Boolean).join(', ');
  return e('form', `form_${k}`, [], CP_NAME[k], name, short, { fig: k, book,
    seen: `Von 100 erkannten brachen ${m.up} nach oben aus (Zufall ${m.rUp}) und ${m.down} nach unten (Zufall ${m.rDown})${rest > 0 ? `, ${rest} gar nicht` : ''}. ${goal ? `Das Ziel kam vor der Gegenseite: ${goal}. ` : ''}Binnen 10 Handelstagen zurück: ${m.backUp} von 100 Ausbrüchen nach oben, ${m.backDown} nach unten.`,
    mark: rim ? `Schluss über dem ${k === 'vshape' ? 'Ausgangshoch' : `Rand, plus ${de(CP.brk)} ATR`}.` : `Schluss mehr als ${de(CP.brk)} ATR über der oberen oder unter der unteren Linie.`,
    void: rim ? 'Schluss unter dem Tief der Formation.' : 'Nach einem Ausbruch: Schluss wieder innerhalb der Linien.', rel: ['formation', 'form_break', 'form_fail'] });
}
const UM_ENTRY = (id, term, short, calc) => e('signs', `um_${id}`, [], term, 'Kachel in Monitor › Umbrüche', short, { warn: 'Übersicht, keine Prognose.', calc, rel: ['umbruch'] });

export const GLOSSARY = [
  /* ── Einstieg ── */
  e('entry', 'me', ['q_entry'], 'ME', 'Momentum-Einstieg',
'Zeigt, ob ein Titel im Aufwärtstrend nach einem Rücksetzer gerade dreht und noch Luft nach oben ist.', {
      read: `Ab ${ME.levels.strong} stark, ab ${ME.levels.good} gut, ab ${ME.levels.near} nahe. „Lauert“ heißt: ruhiger Rücksetzer, aber noch nicht gedreht.`,
      warn: 'Im Rückblick 2018 bis 2026 entwickelten sich „stark“ und „gut“ nicht besser als der Durchschnitt. Der Wert hilft beim Zeitpunkt, nicht bei der Auswahl.',
      calc: [`Punkte: Drehung ${mePts.turn} · Chance-Risiko ${mePts.crv} · Rücksetzer ${mePts.pullback} · Relative Stärke ${mePts.rs} · SMA200-Trend ${mePts.trend} · Momentum ${mePts.momentum} · Nicht heiß ${mePts.cool} · Bewertung ${mePts.value}`,
        `Pflicht: Kurs über SMA200 und EMA20, Chance-Risiko mindestens ${ME.crvZero}:1, Sektor-These nicht negativ, keine bärische Struktur (tieferes Hoch und Tief unter der SMA50)`,
        `Eine fallende SMA200 zieht bis zu ${ME.slopeNeg} Punkte ab`,
        `Liegen weniger als ${ME.breadthWeak} % des Bestands über der SMA50, erscheint eine Warnung`],
      rel: ['tw', 'crv', 'trend200', 'setup'] }),
  e('entry', 'tw', ['tw'], 'TW', 'Trendwendegefahr',
    'Zählt Warnzeichen dafür, dass ein Aufwärtstrend an Qualität verliert.', {
      read: `Von 0 bis 100, hoch = mehr Warnzeichen. Ab ${TW.tired} erste Ermüdung, ab ${TW.raised} erhöht, ab ${TW.strong} stark. Grau = kein Aufwärtstrend. Punkt = in 5 Tagen deutlich gestiegen.`,
      warn: 'Kein Verkaufssignal: Im Rückblick folgten auf hohe Werte nicht mehr Einbrüche, als die ATRP ohnehin erwarten lässt.',
      calc: [TW_PARTS.map((p) => `${p.label} ${p.max}`).join(' · '),
        `Struktur, Momentum und Trendbruch zählen zusammen höchstens ${TW.capUnconfirmed}, wenn Volumen und Sektorvergleich sie nicht bestätigen`,
        `Fehlende Daten werden herausgerechnet, unter ${TW.minQuality} % gibt es keinen Wert`],
      rel: ['me', 'trend200', 'atrp', 'umkehr'] }),
  e('entry', 'regel', ['handelsregel', 'trade_rule'], 'Handelsregel', 'Drei Einstiegskriterien, dazu die Risikosteuerung',
    'Fasst im Detail › Entry zusammen, ob jetzt ein guter Zeitpunkt für einen neuen Einstieg ist, worauf man sonst wartet und wie groß die Position sein darf.', {
      read: 'Das oberste zutreffende Urteil gilt: Fallendes Messer · Kein Aufwärtstrend · Daten fehlen · Trend unbestätigt · Langfristig zu schwach · Mittelfristig zu schwach · Einstieg noch zu früh · Einstieg möglich · Einstieg günstig. Eine schwache Woche heißt schwächer als die Region, nicht unbedingt ein Kursrückgang. In der Tabelle zeigt die Spalte „Regel“ das Urteil in Kurzform, die fünf Punkte darunter stehen für Kursstabilität, Trendrichtung, Stärke 6–12M, Stärke 3M und Woche. Der Ring im Detail › Entry zählt dieselben fünf, 5/5 heißt günstig oder möglich. Zu welchem Preis, sagt die Kaufzone.',
      calc: [`1 Kursstabilität: kritisch ab ${TR.knife} % unter dem 52-Wochen-Hoch, wenn der Kurs zugleich unter der SMA200 liegt`,
        `2 Trendrichtung: Kurs gegen SMA200 und Änderung der SMA200 über ${T200.fast} Handelstage, bis ±${de(T200.band)} % seitwärts. Bestätigt = darüber und steigend, negativ = darunter und nicht steigend. Bei kurzer Historie zählt eine kürzere Linie`,
        `3 Einstiegschance „günstig“, alle drei nötig: Stärke 6–12M ab ${TR.momentum}, 3 Monate im besten Drittel, Woche im schwächsten Drittel der Region`,
        `Stufe „möglich“: Stärke 6–12M ab ${TR.momentumMin} und 3 Monate in der oberen Hälfte, die schwache Woche bleibt Pflicht`,
        'Stärke 6–12M = Kursplus über 12 und 6 Monate ohne den letzten Monat ÷ ATRP, als Rang in der Region. Derselbe Wert macht 75 % der Spalte „Score“ aus. Der ME ist etwas anderes: Er bewertet, ob ein Rücksetzer gerade dreht',
        'Erlaubter Preisbereich für die Kaufzone: höchstens Kurs vor einer Woche plus Wochengrenze der Region, mindestens SMA200 und Kurs vor 3 Monaten plus 3-Monats-Mitte der Region',
        'Risikosteuerung ändert das Urteil nicht. Branche: Rückenwind, gemischt oder Gegenwind, Rechnung unter „Rückenwind und Gegenwind“',
        `Überdehnung: erhöht ab mehr als ${TR.over} % über der SMA200. Ändert das Urteil nicht, nur die Größe`,
        'Position = übliche ATRP der Region ÷ ATRP des Titels, höchstens 1,5-fach',
        `Verlustgrenze: feste Vorgabe −${TR.stop} % unter dem Einstieg`],
      rel: ['kaufzone', 'wind', 'me', 'tw', 'trend200', 'atrp'] }),
  e('entry', 'kaufzone', ['kaufzone'], 'Kaufzone', 'Schmales Preisband im Detail › Entry',
    'Nennt den Preis für einen Einstieg: das schmale Band unter oder am Kurs, in dem sich die meisten Unterstützungen treffen. Ob ein Einstieg passt, entscheidet weiter die Handelsregel.', {
      read: `Grün = die Handelsregel erlaubt den Einstieg, grau = vorgemerkt, die Regel ist noch nicht erfüllt. Bei fallendem Messer und ohne Aufwärtstrend gibt es keine Zone. Gut belegt ab 4 von 7 Methoden, mäßig bei 3, schwach bei 2. Schließt der Kurs unter „hinfällig“, trägt die Zone nicht mehr.`,
      warn: 'Eine Kaufzone ist eine Orientierung für Limit und Abstand, keine Prognose. Unterstützungen halten nicht zuverlässig.',
      calc: ['1 Wendepunkte: Tiefs und überschrittene Hochs der letzten 120 Handelstage, jüngere und mehrfach berührte zählen stärker',
        '2 Durchschnitte: SMA20, 50, 100 und 200, nur solange die Linie steigt',
        '3 Trendkanal: untere Linie eines steigenden oder waagerechten Kanals, stärker mit jeder Berührung',
        '4 Volumen: Preise, zu denen in 120 Tagen überdurchschnittlich viel gehandelt wurde',
        '5 Ø-Kaufpreis: volumengewichteter Durchschnittspreis seit Beginn des letzten Anstiegs (Anchored VWAP)',
        '6 Üblicher Rücksetzer: mittlere Tiefe früherer Rücksetzer dieses Titels, vom letzten Hoch gerechnet',
        '7 Rücksetzer-Marken: 38,2, 50 und 61,8 % des letzten Anstiegs (Fibonacci)',
        `Breite: höchstens ${de(BZ.wide)} übliche Tagesspannen (ATR) und nie über ${BZ.maxPct} %, danach auf die getroffenen Marken zugeschnitten`,
        `Suche: bis ${de(BZ.reach)} ATR, höchstens ${BZ.maxDist} % unter dem Kurs. Es gewinnt das Band mit den meisten Punkten (${Object.entries(BZ.w).map(([k, v]) => `${BZ_KIND[k]} ${de(v)}`).join(' · ')}), weiter entfernte werden abgewertet`,
        `Hinfällig: Schluss mehr als ${de(BZ.breakAtr)} ATR unter der Zone`],
      rel: ['regel', 'formation', 'atrp'] }),
  e('entry', 'crv', ['crv'], 'CRV', 'Chance-Risiko-Verhältnis',
    'Vergleicht die Luft bis zum nächsten Widerstand mit dem Abstand zum Stopp.', {
      read: `Ab ${de(ME.crvFull)} grün: Die Chance ist mindestens ${de(ME.crvFull)}-mal so groß wie das Risiko. Unter ${ME.crvZero} rot.`,
      warn: 'Rechnet mit dem TradingView-Schluss, nicht mit dem Live-Kurs. Ein Widerstand ist kein Kursziel.',
      calc: [`Stopp = nächste Unterstützung, mindestens 1 ATR bzw. ${ME.minRiskPct} % unter dem Kurs`, `Ohne Widerstand darüber zählen ${ME.blueSkyAtr} ATR als Luft`],
      rel: ['me', 'supres', 'atrp'] }),
  e('entry', 'setup', ['setup_mix', 'setup'], 'Setup', 'Preis-Situation und Trendwechsel',
    'Ordnet ein, wo der Kurs gerade steht: am Hoch, im Rücksetzer oder unter dem Trend.', {
      read: '🚀 über dem 52-Wochen-Hoch · 🎯 höchstens 2 % unter dem 1- bzw. 3-Monats-Hoch · 🔄 unter SMA20, aber über SMA50 · 📉 unter SMA50 · ➖ kein klares Setup · ⚠ Quartalszahlen in den nächsten 31 Tagen',
      warn: 'Langes Drücken auf diese Spalte öffnet den Filter, nicht das Glossar.',
      calc: ['Daneben die Umkehr: ↗ oder ↘ mit Wert, blass = früh', 'Zweite Zeile = Auslöser: GC/DC Golden oder Death Cross · 20↑50 SMA20 kreuzt SMA50 · S20↑ SMA20 dreht · Res↑ Widerstand gebrochen'],
      rel: ['umkehr', 'me', 'cross'] }),
  e('entry', 'umkehr', ['sma_rev'], 'Umkehr', 'SMA-Trendumkehr',
    'Misst, ob ein Trend gerade dreht. Bewertet wird der Wechsel, nicht der Zustand.', {
      read: `Von −100 bis +100. Ab ±${REV.EARLY} früh, ab ±${REV.CONFIRMED} bestätigt.`,
      warn: `Braucht mindestens ${REV.MIN} Handelstage SMA-Historie, sonst bleibt das Feld leer.`,
      calc: [`Kreuzung SMA20/50 ±${REV.CROSS_FAST} · Golden/Death Cross ±${REV.CROSS_SLOW} · SMA20 dreht ±${REV.FLIP} · Beschleunigung SMA50 ±${REV.ACC} · Kurs über oder unter SMA20 und SMA50 ±${REV.PRICE}`],
      rel: ['setup', 'cross', 'sma'] }),
  e('entry', 'supres', ['range_sup', 'range_pos', 'range_res', 'trade_sup_cl', 'trade_res_cl'], 'Sup · Range · Res', 'Unterstützung und Widerstand',
    'Sup ist die nächste Unterstützung unter dem Kurs, Res der nächste Widerstand darüber. Range zeigt, wo der Kurs dazwischen steht.', {
      read: 'Unter dem Preis steht der Abstand zum Kurs. Die Glocke zeigt einen Alarm am Level, ↑ oder ↓ ein gebrochenes Level.',
      warn: 'Das sind Zonen, keine exakten Marken. Ein Bruch zählt erst ab 0,5 % jenseits des Levels.',
      calc: ['Zonen entstehen, wo mehrere Marken nah beieinanderliegen: Hochs und Tiefs, SMA, Pivots, Bollinger, Donchian'],
      rel: ['crv', 'resbreak'] }),
  e('entry', 'resbreak', ['res_brk'], 'Res↑', 'Widerstand gebrochen',
    'Der Kurs ist seit gestern über einen Widerstand gestiegen.', {
      read: 'Der Wert ist der Abstand über dem höchsten gebrochenen Widerstand. Er gilt einen Handelstag.',
      calc: ['Zählt erst ab 0,5 % über dem Widerstand von gestern'], rel: ['supres', 'setup'] }),
  e('entry', 'brk', ['trade_breakout', 'trade_breakdown'], 'Brk↑% · Brk↓%', 'Ausbruch oder Abbruch',
    'Schätzt, wie wahrscheinlich in den nächsten etwa zehn Tagen ein Ausbruch nach oben oder ein Abrutschen ist.', {
      read: 'Je höher, desto mehr Anzeichen sprechen dafür. Ab 50 % gilt Brk↑% im Monitor als auffällig.',
      warn: 'Eine Faustregel aus der Kurshistorie von Lang & Schwarz, keine gemessene Wahrscheinlichkeit.',
      calc: ['Brk↑%: enge Spanne, Volumenbestätigung, Geldfluss am Tag, Flaggenmuster', 'Brk↓%: Volumenspitze ohne Anschluss, Verkaufstage, Nähe zum Hoch'], rel: ['vol', 'setup'] }),
  e('entry', 'entry', ['tv_entry_score'], 'Entry', 'Entry Timing Score',
    'Älterer Score für den kurzfristigen Zeitpunkt. Er belohnt überverkaufte Titel, die sich fangen.', {
      read: 'Ab 80 sehr günstig, ab 40 neutral, darunter ungünstig.',
      warn: 'Nicht mit dem ME verwechseln: Dieser Score verlangt keinen Aufwärtstrend. In der Portfolio-Ansicht heißt „Entry“ dagegen dein Einstandskurs.',
      calc: ['RSI 25 · MACD 20 · Stochastik 20 · Kurs zur EMA20 20 · Bollinger-Bänder 15'], rel: ['me', 'rsi', 'position'] }),

  /* ── Formationen (seit 31.12.2026): Übersicht, zwei Zustände, je Formation ein Eintrag aus FORM_TEXT ── */
  e('form', 'formation', ['formation', 'card_signal'], 'Chartformation', 'Überblick und Lesart',
    'Muster in den letzten 180 Handelstagen, mit den Marken, ab denen sie im Lehrbuch als Kauf- oder Verkaufssignal gelten.', {
      read: 'Ausbruch in Richtung des vorherrschenden Trends = Bestätigung, dagegen = mögliche Trendumkehr. Der Trend ist die Lage zur SMA200. Die gestrichelten Wege zeigen, was danach passieren kann: Marken und Ziele sind gerechnet, Verlauf und Dauer nur schematisch.',
      warn: 'Die Szenarien geben Orientierung, sie sind keine Prognose. In der eigenen Auszählung lagen Richtung und Zielquote so hoch wie bei denselben Linien an zufälligen Tagen. Das gilt für die automatische Erkennung der App. Sauber von Hand ausgewählte Formationen mit Blick auf Volumen und Umfeld, wie sie das Lehrbuch meint, sind damit nicht geprüft.',
      calc: ['Auszählung: 1.122 Aktien aus USA und Europa, rund 8 Jahre, 102.298 Formationen im Aufbau, je bis 63 Handelstage verfolgt. Nur heute notierte Firmen, ohne Kosten',
        '„Zufall“: dieselben Linien und Abstände, in üblichen Tagesspannen gerechnet, an zufällige Tage derselben Aktie gelegt',
        `Berührung: bis ${de(CP.touch)} ATR neben der Linie, mindestens ${CP.minTouch} Berührungen zusammen. Ausbruch: Schluss mehr als ${de(CP.brk)} ATR außerhalb, höchstens ${CP.fresh} Handelstage alt`],
      rel: ['form_break', 'form_fail', 'kaufzone', 'regel', 'atrp'] }),
  e('signs', 'leerverkauf', [], 'Leerverkäufe', 'Wie viele Aktien Leerverkäufer schulden', 'Bestand der leerverkauften Aktien geteilt durch den üblichen Tagesumsatz. Der Punkt zeigt den Rang unter den 2.400 größten US-Aktien: links wenig, rechts viel.', {
    read: '„günstig“ (grün): starke Aktie über 6 bis 12 Monate mit wenig Leerverkäufen (unterste 20 %). „heikel“ (orange): viele Leerverkäufe (oberste 20 %) bei einer starken oder schwachen Aktie. Sonst steht dort nur die Menge: wenig, üblich oder viel.',
    warn: 'Kleiner Effekt, kein Kaufsignal. Im Rückblick 2018 bis 2026 lief „günstig“ in 3 Monaten 0,9 Punkte besser als gleich starke Aktien, starke Aktien mit vielen Leerverkäufen 0,5 schlechter (nicht gesichert). Schwache mit vielen brachen 2,6 Punkte öfter um 20 % ein. Viele Leerverkäufe plus Kurssprung waren kein Vorteil.',
    calc: ['Quelle FINRA, nur US-Aktien, zwei Stichtage im Monat, veröffentlicht rund zwei Wochen später', 'Zählt nicht in Score, Handelsregel oder Rotation'], rel: ['score_neu', 'atrp', 'form_break'] }),
  e('form', 'form_break', [], 'Ausbruch', 'Kurs verlässt die Formation', `Ein Schlusskurs mehr als ${de(CP.brk)} übliche Tagesspannen (ATR) außerhalb der Linie. Er zählt ${CP.fresh} Handelstage lang als frisch.`, {
    book: 'Nach dem Ausbruch läuft der Kurs weiter, oft nach einem Rücklauf an die alte Linie. Hohes Volumen stützt ihn. Das rechnerische Ziel ergibt sich aus der Höhe der Formation.',
    seen: 'Das Ziel kam nach oben in 35 von 100 Fällen vor der Gegenseite (Zufall 35), nach unten in 26 (Zufall 27), im Median nach 22 bzw. 20 Handelstagen. Volumen am Ausbruchstag: „stabiler“ heißt mindestens 2,5-fach, solche Ausbrüche nach oben fielen seltener zurück (37 statt 42 von 100). „Wackelig“ heißt weniger als üblich, solche fielen öfter zurück (42 statt 37 von 100). Auf die Rendite wirkte das Volumen nur in Europa leicht, in den USA nicht. „Gebremst“ heißt hohes Volumen beim Ausbruch nach unten, das Ziel kam dann seltener als bei vergleichbaren Aktien. Dazwischen „neutral“. Der Effekt ist klein und gilt auch für starke Volumentage ohne Formation.', rel: ['form_fail', 'formation', 'vol'] }),
  e('form', 'form_fail', [], 'Fehlausbruch', 'Kurs fällt in die Formation zurück', 'Der Kurs war ausgebrochen und schließt wieder innerhalb der Linien.', {
    book: 'Das Signal ist hinfällig. Oft läuft der Kurs danach zur Gegenseite.', seen: '43 von 100 Ausbrüchen lagen binnen 10 Handelstagen wieder innen. Was nach einem Fehlausbruch folgt, ist nicht gemessen.', rel: ['form_break', 'formation'] }),
  ...Object.keys(CP_NAME).map((k) => formEntry(k)),
  /* ── Trend und Momentum ── */
  e('trend', 'bias', ['bias'], 'Bias', 'Richtung des Titels',
    'Misst, in welche Richtung und wie einheitlich ein Titel läuft.', {
      read: 'Von −100 (bearish) bis +100 (bullish). Unter ±10 neutral, ab ±30 deutlich, ab ±60 stark. Der Ring zeigt Regime, Trend und Momentum einzeln.',
      warn: 'Kein Einstiegssignal: Überhitzung zählt positiv, und frische Trends sehen ähnlich aus wie überdehnte.',
      calc: ['Regime 40 %: Kurs zur SMA200, SMA50 zur SMA200, Wochentrend', 'Trend 35 %: Tagestrend, ADX mit Richtung, Aroon, 1-Monats-Performance', 'Momentum 25 %: Woche, Tag, MACD, RSI', 'Hohes Volumen verstärkt um 10 %, dünnes dämpft um 10 %'],
      rel: ['me', 'dauer', 'sma', 'adx'] }),
  e('trend', 'dauer', ['trend_age'], 'Dauer', 'Trenddauer',
    'Wie lange die aktuelle Richtung schon anhält, in Tagen.', {
      read: 'Fett = aus der Kurshistorie gemessen. „≥“ = mindestens so lange.', warn: 'Ohne Historie nur eine Näherung.',
      calc: ['Ersatzweise das längste Zeitfenster, dessen Bewegung zum Bias passt, bei jungen Trends Aroon (höchstens 14 Tage)'], rel: ['bias', 'aroon'] }),
  e('trend', 'sma', ['tv_sma20', 'tv_sma50', 'tv_sma100', 'tv_sma200'], 'SMA · EMA', 'Gleitende Durchschnitte',
    'Durchschnittskurs der letzten Tage. SMA gewichtet alle Tage gleich, EMA die jüngsten stärker.', {
      read: 'SMA20 kurzfristig, SMA50 mittelfristig, SMA200 langfristig. Kurs über der Linie = Aufwärtstrend in diesem Zeitraum. Grün in der Tabelle: Kurs liegt darüber.',
      warn: 'Durchschnitte laufen dem Kurs hinterher.', rel: ['s200', 's200dist', 'smat', 'cross'] }),
  e('trend', 's20', ['sma20_slope'], 'S20 %', 'Steigung der SMA20',
    'Wie stark die 20-Tage-Linie gerade steigt oder fällt, in Prozent.', {
      read: `Groß = Änderung über ${S20.fast} Handelstage, klein darunter über ${S20.slow}. ▲ steigend · ▼ fallend · → flach bis ±${de(S20.flat)} %. Ist der große Wert kleiner als ein Viertel des kleinen, lässt der Schwung nach.`,
      warn: 'Dreht früh und deshalb oft. Kein Einstiegssignal.', rel: ['sma', 'spanne', 's200'] }),
  e('trend', 'spanne', ['trend_span', 'trend_fresh'], 'Trenddauer', 'Karten der Liste und Karte im Monitor',
    'Zeigt, wie lange ein Trend schon läuft und was der Kurs seitdem gemacht hat.', {
      read: 'Links junge, rechts reife Trends, oben im Plus. Gelb oben rechts = gut gelaufen, droht laut Trend-Ampel aber zu kippen.',
      warn: 'Wie lange ein Trend noch hält, sagt die Dauer nicht. Im Rückblick nicht geprüft.',
      calc: ['Beginn = letzte Kreuzung von SMA20 und SMA50, darüber aufwärts, darunter abwärts', 'Entwicklung = Schlusskurs jetzt gegen den Schluss am Tag der Kreuzung',
        `Je Monat = dieselbe Entwicklung auf ${SPAN.month} Handelstage umgerechnet`, 'Die Spalte „Dauer“ misst etwas anderes: das Alter der Bias-Richtung'], rel: ['dauer', 'cross', 's20'] }),
  e('trend', 'umbruch', [], 'Umbrüche', 'Zweiter Reiter im Monitor',
    'Zeigt Aktien ohne Auge, bei denen sich in den letzten 5 Handelstagen ungewöhnlich viel verändert hat, geordnet nach der Art der Veränderung.', {
      read: 'Dreht hoch = davor schwach, jetzt aufwärts · Zieht an = davor stabil oder stark, jetzt aufwärts · Kippt = davor stark, jetzt abwärts · Fällt weiter = davor schwach oder stabil, jetzt abwärts. „davor“ sind die gut drei Wochen vor den letzten 5 Tagen.',
      warn: 'Übersicht, keine Prognose: Im Rückblick liefen weniger als die Hälfte der Bewegungen danach in dieselbe Richtung weiter.',
      calc: [`Aufgenommen ab ${UM.min} Prozentpunkten Abstand zum Median der Region (USA oder Europa), der mindestens ${de(UM.z)}-mal so groß ist wie die übliche Schwankung über 5 Tage (ATRP × √5)`,
        `„davor“ gilt ab ±${UM.flat} % als stark oder schwach`, 'Reihenfolge nach Bewegung ÷ eigene Schwankung, bei Wechseln zählt die Bewegung davor mit',
        `Signal aufwärts und Signal abwärts: frisches Chartsignal, höchstens ${UM.sigDays} Handelstage alt, auch ohne starke Bewegung. Ausbruch aus einer Formation geht vor Kreuzung der SMA200 und Wechsel der Trend-Ampel`,
        'Formationen: alle Aktien ohne Auge mit gespeicherten Tageskerzen, Ausbrüche höchstens 10 Handelstage alt. Tippen öffnet die Titel als Karten, langes Drücken den Glossar-Eintrag',
        `Gruppe ab ${UM.groupN} Titeln, wenn sich mindestens ${UM.share * 100} % in dieselbe Richtung bewegen und der Median ab ${UM.groupMin} Prozentpunkten gegen den Markt liegt`,
        `Titel mit ATRP unter ${de(UM.minAtr)} % fehlen, meist läuft dort ein Übernahmeangebot`], rel: ['formation', 'spanne', 'atrp', 'vol'] }),
  e('trend', 's200', ['sma200_trend'], 'S200Ø', 'Wachstum der SMA200',
    'Wie stark die 200-Tage-Linie im Schnitt pro Monat steigt oder fällt.', {
      read: '▲ steigend · ▼ fallend · → seitwärts, bezogen auf die letzten rund 21 Handelstage.', warn: 'Braucht geladene Tageskerzen, sonst leer.', rel: ['sma', 's200dist'] }),
  e('trend', 'kurz', [], 'Ersatzwert', 'Kurze Kurshistorie, z. B. nach einem Börsengang',
    'Zahlen mit gepunkteter Linie stammen aus Ersatzrechnungen, weil der Titel noch keine SMA200 oder kein volles Jahr hat.', {
      read: 'SMA100, 50, 20 oder 10 ersetzt die SMA200. Score nutzt den längsten vorhandenen Zeitraum und zieht ihn zur Mitte. Substanz nimmt das letzte Geschäftsjahr.',
      warn: 'Im Rückblick sagten diese Werte die nächsten 3 Monate nach einem Börsengang nicht voraus. Vorsicht bleibt sinnvoll, weil es nur wenige Kurstage gibt.',
      rel: ['me', 'tw', 'trend200'] }),
  e('trend', 'ampel', ['trend_light'], 'Ampel', 'Trend-Ampel',
    'Zeigt auf einen Blick, wohin ein Titel über einige Wochen läuft und ob der Trend zu drehen droht.', {
      read: `Grüner Kreis = Aufwärtstrend, grau = seitwärts, roter Kreis = Abwärtstrend. Grünes Dreieck nach unten = Trend noch positiv, droht zu kippen. Rotes Dreieck nach oben = Trend noch negativ, könnte nach oben drehen. Lila Rand = Einstufung in den letzten ${TL.fresh} Handelstagen gewechselt.`,
      warn: 'Kein Kauf- oder Verkaufssignal. Im Rückblick wechselten Dreiecke meist die Farbe, sagten aber keine bessere oder schlechtere Rendite voraus. Knapp ein Viertel der Wechsel war nach höchstens 3 Tagen wieder zurückgenommen.',
      calc: [`Richtung: SMA20 über oder unter SMA50, dazu die SMA50 mindestens ${de(TL.band)} % in ${TL.slope} Handelstagen steigend oder fallend`, 'Dreieck grün: Kurs unter der SMA50 oder unter der fallenden SMA20', 'Dreieck rot: Kurs über der SMA50 oder über der steigenden SMA20'],
      rel: ['trend200', 'tw', 'me', 'sma'] }),
  e('trend', 'trend200', ['trend200'], '200er', 'Trend an der SMA200',
    'Verbindet zwei Fragen: Steht der Kurs über der 200-Tage-Linie, und steigt die Linie selbst?', {
      read: `Pfeil = Richtung der Linie, „über“ oder „unter“ = Lage des Kurses. ▲ über ist ein Aufwärtstrend, → über ein Übergang, ▼ über eine Erholung, ▲ unter ein möglicher Bruch, sonst kein Aufwärtstrend. Darunter die Änderung in ${T200.fast} Handelstagen, ↘ = Linie flacht ab, ! = Kurs über ${T200.over} % darüber.`,
      warn: 'Braucht Tageskerzen oder 10 Tage Historie. Unter der Linie waren Einbrüche im Rückblick etwas häufiger, auch bei gleicher ATRP.',
      calc: [`Flach bis ±${de(T200.band)} % in ${T200.fast} Handelstagen`], rel: ['s200', 's200dist', 'me', 'tw'] }),
  e('trend', 'phase', ['trend_phase'], 'Trendstärke und Quote', 'Fünf Phasen nach dem Abstand zur SMA200',
    'Teilt den Abstand zur SMA200 in fünf Phasen und nennt je Phase die Investitionsquote aus einem Trendfolge-Buch.', {
      warn: 'Die Quote kennt weder dein Depot noch dein Vermögen und ist keine Empfehlung. Sie ist am höchsten, wenn der Kurs am weitesten gelaufen ist. Dort waren im Rückblick auch große Rückschläge häufiger.',
      calc: [...PHASES.map((p, i) => `Phase ${p.nr}, ${p.label}: ${PHASES[i + 1] ? `${p.from} bis ${PHASES[i + 1].from}` : `mehr als ${p.from}`} % über der SMA200 → Quote ${p.quota} %`), 'Unter der SMA200: Quote 0 %'],
      rel: ['trend200', 's200dist', 'atrp'] }),
  e('trend', 's200dist', ['tv_sma200_dist'], '%S200', 'Abstand zur SMA200',
    'Wie weit der Kurs über oder unter der 200-Tage-Linie liegt.', {
      read: 'Positiv = darüber. Der Monitor wertet ab +30 % und ab −20 % als extrem.', warn: 'Ein sehr großer Abstand nach oben ist eher ein Zeichen für Überdehnung.', rel: ['sma', 's200', 'ath'] }),
  e('trend', 'smat', ['sma_ts'], 'SMA-T', 'SMA Trend Strength',
    'Wie sauber und stabil der Aufwärtstrend aus SMA20, 50, 100 und 200 aufgebaut ist.', {
      read: `Von 0 bis 100. Grün ab ${SMA_TS.STRONG} bei steigender SMA50, rot unter ${SMA_TS.WEAK} oder bei fallender SMA50. „~“ = kürzere Historie.`,
      calc: [`Reihenfolge der Linien ${SMA_TS.W.align} · Steigung ${SMA_TS.W.slope} · Abstand SMA20 zu SMA200 ${SMA_TS.W.sep} · Stabilität ${SMA_TS.W.stab}`], rel: ['sma', 'umkehr', 'staerke'] }),
  e('trend', 'cross', ['ma_cross'], 'Golden Cross · Death Cross', 'Kreuzung SMA50 und SMA200',
    'Golden Cross: Die SMA50 steigt über die SMA200. Death Cross: Sie fällt darunter.', {
      read: 'In der App abgekürzt als GC und DC.', warn: 'Ein spätes Signal, weil beide Linien träge sind.', rel: ['sma', 'umkehr', 'setup'] }),
  e('trend', 'rsi', ['tv_rsi'], 'RSI', 'Relative Strength Index',
    'Misst, wie einseitig der Kurs zuletzt gestiegen oder gefallen ist.', {
      read: `Von 0 bis 100. Unter 30 überverkauft, über 70 überkauft. Für den ME sind ${ME.rsiLo} bis ${ME.rsiHi} ideal.`,
      warn: 'In starken Trends kann der RSI lange über 70 bleiben.', rel: ['me', 'macd'] }),
  e('trend', 'macd', ['tv_macd', 'tv_macdsig'], 'MACD', 'Moving Average Convergence Divergence',
    'Vergleicht einen schnellen mit einem langsamen Durchschnitt und zeigt so, ob Schwung aufkommt.', {
      read: 'MACD über der Signallinie = Schwung nach oben, darunter = nach unten.', warn: 'Liefert in Seitwärtsphasen viele Fehlsignale.', rel: ['rsi', 'me'] }),
  e('trend', 'adx', ['tv_adx'], 'ADX', 'Average Directional Index',
    'Misst, wie stark ein Trend ist, aber nicht seine Richtung.', {
      read: 'Unter 20 kaum Trend, über 25 klarer Trend. Die Richtung liefern DI+ und DI−.', rel: ['bias', 'aroon'] }),
  e('trend', 'aroon', ['tv_aroonup120', 'tv_aroondn120', 'tv_aroonup1m', 'tv_aroondn1m'], 'Aroon', 'Aroon Up und Down',
    'Zeigt, wie lange das letzte Hoch (Up) und das letzte Tief (Down) zurückliegen.', {
      read: 'Nahe 100 = gerade erst erreicht. Up deutlich über Down spricht für einen Aufwärtstrend.', rel: ['adx', 'dauer'] }),
  e('trend', 'mom', ['momentum'], 'Mom', 'Momentum-Punkte',
    'Fasst Wachstum, Beschleunigung und Trendstärke zu einer Ampel zusammen.', {
      read: 'Ab 65 grün, ab 40 gelb, darunter rot. Quartalszahlen im nächsten Monat deckeln Grün auf Gelb.',
      calc: ['Monatswachstum 25 · ADX 20 · Beschleunigung 15 · RSI 15 · Aroon 15 · Volumen 10'], rel: ['bias', 'me'] }),
  e('trend', 'staerke', ['tv_trend_strength_score'], 'Stärke', 'Trend Strength Score',
    'Prüft, ob ein Aufwärtstrend intakt und gut gestützt ist.', {
      read: 'Ab 85 sehr stark, ab 55 mittel, darunter schwach.', calc: ['ADX 25 · Aroon 20 · SMA50 über SMA200 20 · Kurs über SMA50 15 · EMA10 über EMA20 10 · Volumen 10'], rel: ['smat', 'adx'] }),
  e('trend', 'trdr', ['trade_trendscore'], 'TrdR', 'Trend-Radar',
    'Kurzfristiger Trend über höchstens einen Monat.', {
      read: 'Von 0 bis 100. ⚡ = heute frisch gedreht.',
      calc: ['Steigung der LS-Kurse 30 % · Richtung Tag/Woche/Monat 20 % · Kurs über SMA20 und SMA50 15 % · Beschleunigung 15 % · Volumen 10 % · frische Kreuzung 10 %'], rel: ['mom', 'bias'] }),
  e('trend', 'mtfa', ['tv_mtfa'], 'MTFA', 'Multi-Timeframe-Alignment',
    'Zeigt, ob Tages-, Wochen- und Monatsbild in dieselbe Richtung zeigen.', {
      read: 'Drei Punkte: grün bullish, rot bearish, hohl neutral. Drei gleiche = einheitlich.', rel: ['bias'] }),
  e('trend', 'rating1d', ['tv_rating'], 'TV·1T', 'TradingView-Technik (Tag)',
    'Technisches Tagesurteil von TradingView aus gleitenden Durchschnitten und Indikatoren wie RSI und MACD.', {
      read: 'Von −1 bis +1. Über 0,1 Buy, über 0,5 Strong Buy, darunter gespiegelt Sell und Strong Sell.',
      warn: 'Keine Analystenmeinung. Kann „Buy“ zeigen, obwohl die Substanz schwach ist: Hier zählt nur der Kursverlauf.', rel: ['rating', 'substanz', 'bias'] }),
  e('trend', 'rating', ['tv_rating1m'], 'Trend · Rat1M', 'TradingView-Empfehlung 1 Monat',
    'Gesamturteil von TradingView aus vielen technischen Indikatoren.', {
      read: 'Von −1 bis +1. Ab etwa 0,6 gilt es im Monitor als „Strong Buy“.', warn: 'Rein technisch, keine Analystenmeinung.', rel: ['ana'] }),

  /* ── Qualität und Bewertung ── */
  e('value', 'score', ['tv_overall_score'], 'Score alt', 'Bisheriger Score',
    'Gesamtnote aus Performance, Wachstum, Trend und Finanzlage.', {
      read: 'Ab 70 stark, ab 55 gut, ab 40 gemischt, darunter schwach.',
      warn: 'Junge Performance wiegt schwer. Ein hoher Score sagt deshalb nicht, dass der Einstieg gerade günstig ist.',
      calc: ['Woche 15 · Monat 15 · EBITDA-Wachstum 15 · Stärke 12 · Trend 10 · Entry 10 · Health 10 · PCHS 8 · Tag 5', 'Fehlende Werte werden herausgerechnet, unter 40 % Datenbasis kein Score'],
      rel: ['health', 'staerke', 'entry', 'pchs'] }),
  e('value', 'score_neu', ['score_neu'], 'Score', 'Score für Trades bis 3 Monate',
    'Zeigt, wie stark ein Titel für die nächsten Wochen bis etwa 3 Monate dasteht.', {
      read: `Ab ${SCORE_NEU.strong} stark, ab ${SCORE_NEU.weak} mittel, darunter schwach. Gelber Rahmen: Score ab ${SCORE_NEU.warnScore}, aber Substanz höchstens ${SCORE_NEU.warnSub}.`,
      warn: 'Im Rückblick in Europa klar besser als der Zufall, in den USA nicht gesichert. Er sagt nicht, ob der Einstieg gerade günstig ist. Titel ohne volles Börsenjahr haben keinen Wert.',
      calc: [`Momentum ${SCORE_NEU.momentum} %: Kursplus über 12 und 6 Monate ohne den letzten Monat, geteilt durch die ATRP. Rang gegen Aktien aus derselben Region`,
        `Zahlen ${SCORE_NEU.zahlen} %: Gewinn- und Umsatzwachstum im Quartal und ob sich der Umsatz beschleunigt. Fehlen sie, zählt nur Momentum`,
        `Vergleichswerte vom ${SCORE_REF.date.split('-').reverse().join('.')}`],
      rel: ['substanz', 'score', 'atrp'] }),
  e('value', 'substanz', ['substanz'], 'Substanz', 'Spalte „Subst“: Firma und Preis für 2 bis 3 Jahre',
    'Zeigt, wie gut die Firma verdient und wie teuer die Aktie dafür ist.', {
      read: `Ab ${SCORE_NEU.strong} stark, ab ${SCORE_NEU.weak} mittel, darunter schwach. Schwache Titel brachen im Rückblick deutlich öfter ein.`,
      warn: 'Finanzwerte haben keinen Wert, weil die Kennzahlen dort nicht passen. Verglichen wird immer mit US-Firmen.',
      calc: ['Firma: ROIC · freier Cashflow zur Bilanzsumme · Aktienrückkäufe (neue Aktien zählen negativ)', 'Preis: Cashflow-, Gewinn- und Umsatzrendite', 'Beide Teile zählen gleich viel'],
      rel: ['score_neu', 'roic', 'health', 'fair'] }),
  e('value', 'fund', ['fund_check'], 'Vier Fragen', 'Detail › Fund.: Wachstum, Ertrag, Bilanz, Preis',
    'Fasst die Firmenzahlen in vier Urteilen zusammen und vergleicht sie mit der Branche.', {
      read: `Balken 0 bis 100: ab ${FC.strong} stark (Preis: günstig), ab ${FC.weak} mittel, darunter schwach (teuer). Frage antippen zeigt jede Kennzahl gegen die Branche, rechts ist immer besser.`,
      warn: 'Die Schwellen sind für alle Branchen gleich gesetzt und nicht im Rückblick geprüft. Niedrige Margen können in einer Branche normal sein, das zeigt erst der Vergleich. Reine Anzeige: zählt nicht in Substanz, Score oder Rotation.',
      calc: ['Wächst sie: Umsatz und Gewinn je Aktie doppelt, EBITDA einfach', 'Verdient sie gut: ROIC doppelt, operative Marge und FCF-Marge einfach', 'Steht sie solide: Schulden zu EBITDA doppelt, Schulden zu Eigenkapital und Liquidität einfach',
        'Preis: der Preis-Teil der Substanz, sonst KGV, EV/EBITDA und Kurs/FCF', `Branche: deine Titel im selben Sub-Sektor, unter ${FC.minPeers} der ganze Sektor. Mitte = Median`, 'Finanzwerte: Wachstum, ROE, Netto-Marge und KGV. GJ = Zahl des letzten Geschäftsjahres'],
      rel: ['substanz', 'fair', 'roic'] }),
  e('form', 'wolke', [], 'Kurswolke', 'Wo der Kurs am häufigsten lag',
    'Der violette Nebel hinter der Kursgrafik der aufgeklappten Karte zeigt, in welchen Preisbereichen der Kurs in den letzten 12 Monaten die meisten Tage verbracht hat. Je kräftiger, desto mehr Tage.', {
      read: 'Liegt der Kurs in der Wolke, bewegt er sich in seiner gewohnten Zone. Liegt er darüber oder darunter, hat er sie verlassen. Die Angabe im Bild nennt die Preisspanne der stärksten Zone und ihren Anteil an den Tagen.',
      warn: 'Reine Orientierung, keine Prognose. Nach einem starken Anstieg liegt die Wolke zwangsläufig weit unter dem Kurs, das heißt nicht, dass er dorthin zurückfällt.',
      calc: ['Tagesschlüsse der letzten 12 Monate von Lang & Schwarz, ohne Volumen, unabhängig vom gewählten Ausschnitt', 'Zone = Bereich mit mindestens halb so vielen Tagen wie an der dichtesten Stelle', 'Liegt noch kein ganzes Jahr vor, zählen die vorhandenen Tage, mindestens 120 Handelstage'],
      rel: ['kaufzone', 'kegel'] }),
  e('form', 'kegel', [], 'Kegel', 'Wahrscheinlichster Weg aus allen Ansätzen',
    'Legt alle Ansätze aus Detail › Prog. zu einem Mittelweg zusammen und zeigt darum, wo der Kurs am wahrscheinlichsten landet.', {
      read: 'Dunkler Bereich = 5 von 10 Fällen, heller = 8 von 10, Linie = Mitte. Die Neigung sagt, wie oft der Kurs dann über dem heutigen liegt: 53 bis 59 % leicht aufwärts, ab 60 % aufwärts.',
      warn: 'Die Breite ist geprüft, die Richtung kaum: In Jahren, die nicht zum Anpassen dienten, lagen 51 bis 52 % der Kurse im dunklen und 79 bis 81 % im hellen Bereich. Bei sehr schwankenden Aktien (ATRP über 5 %) waren es im hellen nur 72 bis 75 %. Wie gut Analystenziel und fairer Kurs die Mitte treffen, ist nicht geprüft, die Gewichte sind gesetzt. Quartalszahlen und Nachrichten kennt der Kegel nicht.',
      calc: [`Gewichte: ${Object.keys(CONE.w).map((k) => `${CONE_NAME[k]} ${CONE.w[k]} %`).join(' · ')}. Fehlt ein Ansatz, geht sein Gewicht an „Marktüblich“`,
        'Marktüblich: der mittlere Verlauf aller geprüften Aktien, rund 0,6 % im Monat. Momentum: gedämpfte Fortschreibung der letzten 1, 3 und 6 Monate',
        'Analysten: Ziel in 12 Monaten. Fairer Kurs: halber Weg in 12 Monaten. Formation: Ziel mal gemessene Häufigkeit, wirkt in den ersten 3 Monaten',
        'Kein Ansatz zieht weiter als eine übliche Schwankung, alle zusammen höchstens eine halbe', '„Ziel in 3 Monaten“ = Chance, dass der Kurs das Ziel in dieser Zeit mindestens einmal berührt, aus dem Kegel genähert'],
      rel: ['formation', 'prog', 'atrp'] }),
  e('value', 'prog', ['prog_score'], 'Prognose', 'Score im Detail › Prog.',
    'Fasst zusammen, wie viel Luft nach oben Modell, Analysten und fairer Kurs sehen.', {
      read: `Ab ${FS.strong} viel Luft, unter ${FS.weak} wenig. Die drei Teilwerte stehen oben im Reiter.`,
      warn: 'Die Gewichte sind gesetzt und nicht im Rückblick geprüft. Analystenziele allein sagten dort nichts Verlässliches voraus.',
      calc: [FS.parts.map((p) => `${p.label} ${p.w}`).join(' · '),
        `Modell: Wahrscheinlichkeit, in 6 Monaten über dem heutigen Kurs zu liegen (${FS.parts[0].lo} bis ${FS.parts[0].hi} %)`,
        `Analysten: Abstand des Konsensziels (${de(FS.parts[1].lo)} bis +${FS.parts[1].hi} %) · Fairer Kurs: Abstand (±${FS.parts[2].hi} %)`,
        'Fehlende Teile werden herausgerechnet'], rel: ['fair', 'score_neu', 'news'] }),
  e('signs', 'news', ['news_tone'], 'Tonalität', 'Score im Detail › News',
    'Zeigt, ob die Schlagzeilen der letzten 30 Tage eher gut oder schlecht klingen.', {
      read: `50 = ausgeglichen, ab ${NT.strong} freundlich, unter ${NT.weak} belastet. Grüne und rote Punkte zeigen, wie die einzelne Schlagzeile zählt.`,
      warn: 'Feste Wortregeln ohne KI, nur nach dem Wortlaut. Ironie und Zusammenhänge erkennt der Wert nicht, einzelne Meldungen können falsch eingestuft sein. Keine Vorhersage.',
      calc: ['Es zählen nur Schlagzeilen, die die Firma nennen, ohne Pflichtmitteilungen; gleiche Meldungen einmal', `Neue zählen mehr: Nach ${NT.halfDays} Tagen halbes Gewicht`,
        `Hoch- und Abstufungen ${de(NT.analyst.upgrade)}-fach, Kursziele ${de(NT.analyst.target_up)}-fach, neutrale ${de(NT.neutral)}-fach`, `Ab ${NT.minItems} gewerteten Meldungen`], rel: ['prog'] }),
  e('value', 'odds', ['odds_up', 'odds_down'], '+20% · −20%', 'Chance und Risiko in 3 Wochen',
    'Wie oft Aktien mit ähnlicher Schwankung in 15 Handelstagen mindestens einmal 20 % höher bzw. tiefer schlossen.', {
      read: 'Beide Werte zusammen lesen: Wer schnell steigen kann, kann auch schnell fallen.',
      warn: 'Gemessene Häufigkeit, keine Prognose. Quartalszahlen und Nachrichten sind nicht eingerechnet. Das Risiko ist eher zu niedrig, weil verschwundene Firmen in den Daten fehlen.',
      calc: ['Häufigkeit nach ATRP und Region, EU und USA 2000 bis 2026', 'Momentum und Score verbesserten die Schätzung nicht'], rel: ['atrp', 'score_neu', 'crv'] }),
  e('value', 'health', ['tv_health_score'], 'Health', 'Financial Health Score',
    'Bewertet Größe, Wachstum, Cashflow und Verschuldung.', {
      read: 'Von 0 bis 100. Ab 75 solide.', calc: ['Größe 15 · Umsatz- und EBITDA-Wachstum 35 · Cashflow und Marge 25 · Verschuldung 25'], rel: ['roic', 'ebitda'] }),
  e('value', 'pchs', ['tv_cycle_score'], 'PCHS', 'Lage im Kurszyklus',
    'Zeigt, wo der Kurs zwischen historischem Tief und Hoch steht.', {
      read: 'Hoch = nahe am Allzeithoch, niedrig = nahe am Tief.', warn: 'Misst nur die Lage, nicht die Qualität.',
      calc: ['Lage seit Beginn 40 · Abstand zum Allzeithoch 30 · 52 Wochen 20 · 6 Monate 10'], rel: ['ath', 'range52'] }),
  e('value', 'fair', ['tv_fair'], 'Fair%', 'Fairer Kurs',
    'Schätzt aus dem freien Cashflow, was die Aktie wert wäre, und zeigt den Abstand zum Kurs.', {
      read: 'Grün = fairer Kurs liegt über dem Kurs, rot = darunter. In der Trade-Ansicht steht der Kurs selbst.',
      warn: 'Hängt stark am Cashflow der letzten zwölf Monate. Bei Banken, hoher Verschuldung oder Ausreißerjahren wenig aussagekräftig.',
      calc: ['Discounted Cashflow über 10 Jahre, danach 2 % Wachstum', 'Das beobachtete Wachstum ist auf 15 % gedeckelt, ohne Angabe 8 %'], rel: ['pt', 'kgv'] }),
  e('value', 'pt', ['tv_pt', 'tv_analysts'], 'PTØ%', 'Analystenziel',
    'Abstand des durchschnittlichen Kursziels der Analysten zum Kurs.', {
      read: 'Grün = Ziel über dem Kurs, rot = darunter.', warn: 'Kursziele laufen dem Kurs oft hinterher.', calc: ['Quelle TradingView, ersatzweise Yahoo'], rel: ['ana', 'fair'] }),
  e('value', 'ptdrift', ['pt_drift'], 'ZielΔ', 'Zieländerung gegen Kurs',
    'Zeigt, ob Analysten ihre Ziele schneller anheben, als der Kurs steigt.', {
      read: 'Positiv = die Ziele laufen dem Kurs voraus. Negativ = der Kurs ist schneller.', warn: 'Nur Zusatzinfo, zählt in keinem Score. Die App zeichnet erst seit dem 24.12.2026 auf, vor Ende Januar bleibt das Feld leer.',
      calc: ['Änderung des Ø-Kursziels minus Kursänderung in Prozentpunkten, über 4 bis 14 Wochen'], rel: ['pt', 'ana'] }),
  e('value', 'ana', ['analyst_net'], 'Ana', 'Analysten-Saldo',
    'Hochstufungen und angehobene Kursziele gegen Abstufungen und gesenkte Ziele der letzten 30 Tage.', {
      read: 'Erst die positiven, dann die negativen Meldungen.', warn: 'Wird nur für Augen-Titel und auffällige Tagesbewegungen erfasst. Leer heißt also nicht „keine Meldung“.', rel: ['pt'] }),
  e('value', 'roic', ['tv_roic'], 'ROIC', 'Rendite auf das investierte Kapital',
    'Wie viel Gewinn ein Unternehmen aus dem eingesetzten Kapital macht.', {
      read: 'Grün ab 10 %, voll ab 25 %. Rot unter 0 %.', warn: 'Zwischen Branchen nur bedingt vergleichbar.', rel: ['health'] }),
  e('value', 'kgv', ['tv_pe', 'tv_eps'], 'KGV · EPS', 'Kurs-Gewinn-Verhältnis',
    'KGV: Kurs geteilt durch den Gewinn je Aktie der letzten zwölf Monate. EPS ist dieser Gewinn je Aktie.', {
      read: 'Niedriger = günstiger bewertet.', warn: 'Ohne Gewinn nicht aussagekräftig, bei schnell wachsenden Firmen meist hoch.', rel: ['fair'] }),
  e('value', 'ebitda', ['tv_ebitda', 'tv_ebitdagrowth'], 'EBITDA', 'Operatives Ergebnis',
    'Gewinn vor Zinsen, Steuern und Abschreibungen.', {
      read: 'Die Tönung zeigt das Wachstum zum Vorjahr, voll bei ±25 %. Rot auch bei negativem EBITDA.', rel: ['health'] }),
  e('value', 'div', ['tv_div'], 'Div%', 'Dividendenrendite',
    'Jährliche Dividende im Verhältnis zum Kurs.', { read: 'Volle Tönung ab 5 %.', warn: 'Eine sehr hohe Rendite kann an einem gefallenen Kurs liegen.' }),
  e('value', 'mcap', ['tv_mcap', 'mcap_usd'], 'MCap', 'Börsenwert', 'Alle Aktien mal Kurs, in der Währung der Börse.', { read: 'Im Detail › Fund. steht er als Punkt auf einer Größenskala, grob in US-Dollar. Kleine Striche = übrige Titel deines Bestands aus demselben Sub-Sektor (unter drei Titeln aus dem Sektor), kräftiger Strich = deren Median.', calc: ['Micro unter 300 Mio. · Small unter 2 Mrd. · Mid unter 10 Mrd. · Large unter 200 Mrd. · Mega darüber', 'Die Skala ist logarithmisch: gleicher Abstand = gleiches Vielfaches'], rel: ['cluster'] }),
  e('value', 'cluster', ['trade_cluster'], 'Cluster', 'Trade-Cluster',
    'Teilt Titel nach Schwankung und Größe ein.', {
      read: 'Stable · Moderate · Momentum · Hyper, von ruhig und groß bis stark schwankend und klein.',
      calc: ['Legt Gewinnziel und Stopp-Abstand fest: Ziel +5 %, +10 %, +18 % oder +30 %'], rel: ['atrp', 'mcap'] }),

  /* ── Markt und Sektor ── */
  e('market', 'ampel', [], 'Markttag-Ampel', 'Ist heute ein guter Einstiegstag?',
    'Bewertet das Marktumfeld des Tages, regelbasiert und ohne KI. Zu finden unter Briefing › Ampel.', {
      read: `Grün ab ${MD.green} „Einstiegstag“, gelb ab ${MD.yellow} „selektiv“, darunter rot „abwarten“.`,
      warn: 'Eher ein Risikofilter als ein Renditesignal: Der bisherige Teil-Backtest zeigt keinen verlässlichen Renditevorteil.',
      calc: [mdPts, `VIX ab ${MD.vixCap} = rot. Liegen S&P 500 und Nasdaq 100 beide unter der SMA200 oder weniger als ${MD.breadth200Cap} % der US-Aktien über ihrer SMA200, höchstens gelb`,
        'Drehen S&P 500 und Nasdaq 100 nach der Trend-Ampel beide nach unten: höchstens gelb. Eine Drehung nach oben hebt die Ampel nicht an'], rel: ['regime', 'breite', 'marktvolumen', 'vix', 'me'] }),
  e('market', 'regime', [], 'Marktregime', 'Bullenmarkt, Bärenmarkt oder seitwärts?',
    'Der lange Trend der großen Indizes in den USA, Europa und Asien, daneben die Richtung der letzten Wochen. Zu finden unter Briefing › Ampel.', {
      read: 'Bullenmarkt = Kurs über der steigenden SMA200, Bärenmarkt = Kurs unter einer SMA200, die nicht steigt, sonst seitwärts. „Dreht“ heißt: Die Trend-Ampel zeigt gegen das Regime.',
      warn: 'Im Rückblick über 25 Jahre ein Risikohinweis, kein Renditesignal: Nach einer Drehung nach unten waren Rückgänge über 5 % häufiger, die mittlere Rendite aber nicht schlechter.',
      calc: ['SMA200 über 20 Handelstage, flach bis ±0,5 %', 'Trend-Ampel wie je Titel, SMA50 über 10 Handelstage ab ±0,4 %', 'Region = Mehrheit ihrer Indizes, sonst „gemischt“'], rel: ['ampel'] }),
  e('market', 'breite', [], 'Marktbreite', 'Wie viele Aktien tragen den Markt?',
    'Anteil der Aktien über der SMA50 und Verhältnis von Gewinnern zu Verlierern.', {
      read: 'Steigt der Index bei schwacher Breite, ziehen nur wenige große Titel.', rel: ['ampel'] }),
  e('market', 'trendbreite', [], 'Trendbreite', 'Bestätigen die Aktien den Index?',
    'Anteil der Aktien, die in dieselbe Richtung laufen wie der Index. Steht in der Ampel unter den Indexkursen, für USA und Europa.', {
      read: 'Konvergenz = viele Aktien laufen mit, der Trend ist breit getragen. Divergenz = nur wenige laufen mit, eine Trendwende ist möglich.',
      calc: [`Index und Aktien gelten als aufwärts, wenn sie über ihrer SMA200 liegen. Konvergenz ab ${TB.conv} %, Divergenz unter ${TB.div} %`, 'USA: S&P 500 gegen Aktien ab 2 Mrd. USD, Europa: STOXX 600 gegen Aktien ab 1 Mrd. USD, also mehr Aktien als im Index'],
      rel: ['breite', 'regime'] }),
  e('market', 'vix', [], 'VIX', 'Erwartete Schwankung am US-Markt',
    'Zeigt, wie starke Schwankungen der Optionsmarkt für den S&P 500 erwartet.', {
      read: `Bis ${MD.vix[0]} ruhig, ab ${MD.vix[1]} angespannt, ab ${MD.vixCap} setzt er die Ampel auf Rot.`, rel: ['ampel'] }),
  e('market', 'marktvolumen', ['marktvolumen'], 'Volumen im Markt', 'Steckt der Handel eher in Gewinnern oder Verlierern?',
    'Zeigt, welcher Teil der Kursbewegung am US-Markt nach oben ging. Aktien mit ungewöhnlich viel Handel zählen dabei mehr. Zu finden unter Briefing › Ampel › Mehr zur Ampel.', {
      read: '0 % = alles fällt, 50 % = ausgeglichen, 100 % = alles steigt. Zwischen 45 und 55 % hat keine Seite die Oberhand. „90 % aufwärts“ heißt: Fast die gesamte Bewegung des Tages lag bei steigenden Aktien.',
      warn: 'Ein Tageswert, der stark schwankt und meist der Kursrichtung des Tages folgt. Er sagt nicht, ob insgesamt viel oder wenig gehandelt wurde, und ist keine Vorhersage.',
      calc: ['Je Aktie: Tagesveränderung × Handelsvolumen im Vergleich zum eigenen 30-Tage-Schnitt, höchstens ' + MD.rvCap + '-fach',
        'Wert = Summe der steigenden Aktien ÷ Summe aller Aktien, ohne Vorzeichen',
        'Beispiel: A steigt 2 % bei doppeltem Volumen = 4, B fällt 1 % bei normalem Volumen = 1. Ergebnis 4 von 5, also 80 % aufwärts',
        'Grundlage: US-Aktien ab 2 Mrd. USD. Vor der US-Eröffnung gilt der letzte Schluss',
        `In der Ampel ${MD_PARTS.find((p) => p.key === 'volume').max} von 100 Punkten: bis ${MD.volUp[0]} % keine, ab ${MD.volUp[1]} % alle`], rel: ['ampel', 'breite', 'vol'] }),
  e('market', 'dyn', ['dyn'], 'Dyn', 'Live-Dynamik',
    'Zeigt, wer heute die Oberhand hat und ob viel gehandelt wird.', {
      read: `Pfeil nach oben = Kurs über dem Tagesdurchschnitt (VWAP). Balken = Volumen gegen den Markt, auffällig ab ${de(DYN.loud)}×.`,
      warn: 'Meist 15 Minuten verzögert. Fließt bewusst nicht in den ME ein.',
      calc: ['Richtung = (Kurs − VWAP) ÷ ATR', 'Volumen = Menge zur gleichen Uhrzeit, geteilt durch den mittleren Titel des Marktes'], rel: ['vwap', 'vol', 'atrp'] }),
  e('market', 'vwap', [], 'VWAP', 'Volumengewichteter Durchschnittskurs',
    'Der Durchschnittspreis des Tages, gewichtet nach gehandelter Menge.', { read: 'Kurs darüber: Käufer des Tages liegen im Schnitt vorn.', rel: ['dyn'] }),
  e('market', 'sekr', ['sec_corr', 'sec_rs'], 'Sek-r', 'Bindung an den Sektor',
    'Wie eng ein Titel mit seinem Branchen-ETF läuft.', {
      read: 'Ab 0,6 eng, ab 0,3 mittel, darunter lose. Zweite Zeile: ETF und relative Stärke über 3 Monate.',
      warn: 'Für Titel außerhalb der USA nur eine Näherung. Braucht geladene Tageskerzen.',
      calc: ['Korrelation der Tagesrenditen über 60 Handelstage', 'Antippen wechselt: eng · lose · Leader · Nachzügler'], rel: ['relstark'] }),
  e('market', 'relstark', [], 'Relative Stärke', 'Besser als die Vergleichsgruppe?',
    'Performance eines Titels minus Performance von Sektor, ETF oder Bestand.', { read: 'Positiv = läuft besser als der Vergleich.', warn: 'Nicht mit dem RSI verwechseln.', rel: ['sekr', 'me', 'rsi'] }),
  e('market', 'wind', ['branche'], 'Rückenwind und Gegenwind', 'Trägt die Branche?',
    'Zeigt je Sektor und Sub-Sektor, ob die meisten Aktien der Branche im Aufwärtstrend sind. Zu finden unter Märkte › Sektoren und als „Branche“ im Detail › Entry.', {
      read: 'In der Sektor-Map getrennt für USA und Europa: ↗ Rückenwind · → gemischt · ↘ Gegenwind. Ohne Pfeil gibt es dort zu wenige Titel.',
      warn: 'Ein Hinweis auf das Umfeld, kein Kauf- oder Verkaufssignal. Im Rückblick brachte es nichts, Einstiege bei Gegenwind zu sperren.',
      calc: [`Anteil der Aktien der Region über ihrer SMA200 (USA ab 2 Mrd. USD, Europa ab 1 Mrd.): unter ${FIT.weak} % Gegenwind, bis unter ${FIT.ok} % gemischt, ab ${FIT.ok} % Rückenwind`,
        `Je Titel zählt der Sub-Sektor, unter ${REGIME.minGroup} Titeln der Sektor, sonst der Gesamtmarkt`,
        `Thema und These verschieben zusammen um höchstens eine Stufe. Themen aus der Karte „Themen“, höchstens ${FIT.themeMaxDays} Tage alt; in der Sektor-Map zählen sie nur beim zugehörigen Sub-Sektor`,
        'These des Sub-Sektors, sonst des Sektors; widerlegte oder vom Trend widersprochene zählen nicht',
        `Schwacher Gesamtmarkt = Index (S&P 500, STOXX 600) unter der SMA200 oder unter ${REGIME.breadth} % der Aktien darüber. Dann höchstens gemischt`],
      rel: ['regel', 'these', 'breite'] }),
  e('market', 'these', [], 'Sektor-These', 'Gretas Investmenthypothese',
    'Begründete Erwartung für einen Sektor oder Sub-Sektor, zu finden unter Märkte › Sektoren.', {
      read: 'Positiv, neutral oder negativ. Der Zustand zeigt, ob sie intakt, schwächer oder widerlegt ist.', warn: 'Eine negative These schließt einen Einstieg im ME aus.', rel: ['me'] }),

  /* ── Kurs und Schwankung ── */
  e('price', 'ls', ['ls_price', 'ls_chg', 'day_line', 'day_span'], 'LS · LSΔ', 'Kurs von Lang & Schwarz',
    'Aktueller Kurs in Euro am Handelsplatz von Trade Republic, LSΔ ist die Veränderung zum Vortag.', {
      read: 'Lädt automatisch nur mit eingeschaltetem Live-Schalter.', rel: ['perf'] }),
  e('price', 'perf', ['tv_chg1d', 'tv_chg1w', 'tv_chg1m', 'tv_perfw', 'tv_perf1m', 'tv_perf3m', 'tv_perf6m'], 'Δ1T · PerfW · Perf1M', 'Kursentwicklung',
    'Veränderung über einen Tag, eine Woche oder mehrere Monate laut TradingView.', {
      read: 'PerfW umfasst rund 5 Handelstage, Perf1M rund 21.', rel: ['ls', 'grm'] }),
  e('price', 'grm', ['tv_growth6m'], 'ØGr/M', 'Monatswachstum',
    'Durchschnittliches Kurswachstum pro Monat in den letzten sechs Monaten.', { warn: 'Ein einzelner Kurssprung kann den Wert prägen.', rel: ['perf'] }),
  e('price', 'atrp', ['atrp', 'tv_atrp', 'atrp_bar'], 'ATR · ATRP', 'Typische Tagesschwankung',
    'ATR ist die durchschnittliche Tagesspanne, ATRP dieselbe Spanne in Prozent des Kurses.', {
      read: 'Der Balken zeigt, wie viel davon die heutige Bewegung schon ausmacht. Je höher die ATRP, desto öfter kamen starke Einbrüche vor. Im Detail-Sheet unter Trade steht deshalb die passende Größe gegen eine übliche Position.',
      calc: ['Größe = übliche ATRP der Region ÷ ATRP des Titels, höchstens 1,5-fach'], rel: ['crv', 'cluster'] }),
  e('price', 'range52', ['range52', 'tv_h52hi', 'tv_h52lo'], '52W', 'Lage in der 52-Wochen-Spanne',
    'Wo der Kurs zwischen dem Tief und dem Hoch der letzten 52 Wochen steht.', { rel: ['ath'] }),
  e('price', 'ath', ['ath_dist', 'tv_hall', 'tv_lall'], 'ΔATH', 'Abstand zum Allzeithoch',
    'Wie weit der Kurs unter seinem höchsten Stand liegt.', { read: '0 % = am Hoch. Grün ab −5 %, rot ab −40 %.', rel: ['range52', 'pchs'] }),
  e('price', 'vol', ['trade_volr10', 'trade_volr30', 'tv_vol10d', 'tv_vol30d'], 'V/Ø30d · V/Ø10d', 'Volumen gegen Durchschnitt',
    'Aktuelles Handelsvolumen im Verhältnis zum Schnitt der letzten 30 oder 10 Tage.', { read: 'Über 100 % = mehr als üblich, ab 150 % auffällig.', rel: ['dyn', 'me'] }),
  e('price', 'pot', ['tv_upside', 'tv_downside'], '▲POT1M · ▼POT1M', 'Spanne für einen Monat',
    'Rechnerische Spanne nach oben und unten für die nächsten rund 21 Handelstage.', { warn: 'Eine Schätzung aus Schwankung und Trend, keine Prognose.', calc: ['Begrenzt durch den nächsten Widerstand bzw. die nächste Unterstützung'], rel: ['supres', 'atrp'] }),
  e('price', 'earnings', ['tv_earnings'], 'Earnings', 'Quartalszahlen', 'Termin der nächsten Quartalszahlen.', { warn: 'Rund um den Termin sind große Kurssprünge möglich.', rel: ['me', 'setup'] }),
  e('price', 'position', ['mk_entry', 'mk_pl', 'mk_pl_abs'], 'Entry · P/L', 'Deine Position',
    'Entry ist dein Einstandskurs aus der Merkliste, P/L der Gewinn oder Verlust in Prozent und absolut.', { read: 'Nur bei aktivem Stern-Filter sichtbar.', rel: ['stern'] }),

  /* ── Zeichen und Farben ── */
  UM_ENTRY('up', 'Dreht hoch', 'Davor schwach, in den letzten 5 Handelstagen ungewöhnlich stark aufwärts.', [`„davor“ = die gut drei Wochen vor den letzten 5 Tagen, schwach unter −${UM.flat} %`]),
  UM_ENTRY('run', 'Zieht an', 'Davor stabil oder stark, in den letzten 5 Handelstagen ungewöhnlich stark aufwärts.', [`„davor“ mindestens −${UM.flat} %`]),
  UM_ENTRY('tip', 'Kippt', 'Davor stark, in den letzten 5 Handelstagen ungewöhnlich stark abwärts.', [`„davor“ über +${UM.flat} %`]),
  UM_ENTRY('down', 'Fällt weiter', 'Davor schwach oder stabil, in den letzten 5 Handelstagen ungewöhnlich stark abwärts.', [`„davor“ höchstens +${UM.flat} %`]),
  UM_ENTRY('sigup', 'Signal aufwärts', 'Frisches Chartsignal nach oben: Ausbruch aus einer Formation, Kurs steigt über die SMA200 oder die Trend-Ampel dreht auf aufwärts.', [`Höchstens ${UM.sigDays} Handelstage alt, auch ohne starke Bewegung`]),
  UM_ENTRY('sigdown', 'Signal abwärts', 'Frisches Chartsignal nach unten: Ausbruch aus einer Formation, Kurs fällt unter die SMA200 oder die Trend-Ampel dreht auf abwärts.', [`Höchstens ${UM.sigDays} Handelstage alt, auch ohne starke Bewegung`]),
  UM_ENTRY('group', 'Ganze Gruppe', 'Ein Sub-Sektor, dessen Titel sich gemeinsam in eine Richtung bewegen.', [`Ab ${UM.groupN} Titeln, mindestens ${UM.share * 100} % in dieselbe Richtung, Median ab ${UM.groupMin} Prozentpunkten gegen den Markt. Zählt auch Titel mit Auge`]),
  UM_ENTRY('fresh', 'Neu in der App', `Titel, die in den letzten ${UM.newDays} Tagen dazugekommen sind.`, ['Unabhängig von Bewegung und Signal']),
  e('signs', 'stern', ['star'], 'Stern', 'Im Portfolio', 'Markiert Titel aus deinem Portfolio. In der Zeile erscheint links ein goldener Streifen.', { rel: ['auge', 'position'] }),
  e('signs', 'auge', ['watch'], 'Auge', 'Aktiv beobachtet', 'Markiert Titel, die du im Blick behalten willst, mit einem blauen Streifen links.', { read: 'Augen-Titel sind vor der Auto-Rotation geschützt, ebenso Titel mit Stern oder aktivem Alarm.', rel: ['stern', 'buckets'] }),
  e('signs', 'farbe', ['symbol'], 'Symbol und Farbstreifen', 'Kürzel und eigene Markierung', 'Kürzel der Aktie mit Börse. Der Streifen links zeigt deine eigene Farbe, Stern, Auge oder den Bucket.', { read: 'Langes Drücken auf ein Symbol in der Zeile öffnet die Farbwahl. Getönte Zeilen hast du noch nie geöffnet.', rel: ['stern', 'auge'] }),
  e('signs', 'buckets', [], 'Inbox · Watchlist · Archiv', 'Buckets', 'Neue Titel landen in der Inbox. Die besten wandern in die Watchlist, der Rest ins Archiv.', { read: 'Das erledigt die Auto-Rotation an Werktagen. Die Watchlist hat 50 Plätze plus alle geschützten Titel.', rel: ['auge', 'stern'] }),
  e('signs', 'handelbar', ['broker', 'tr_check'], 'TR · ✓', 'Handelbarkeit', 'TR zeigt, ob ein Titel bei Lang & Schwarz gelistet und damit sehr wahrscheinlich bei Trade Republic handelbar ist.', { read: '✓ gelistet · ✗ nicht gelistet · ? ungeprüft', rel: ['ls'] }),
  e('signs', 'land', ['isin_cc'], 'Land', 'Land laut ISIN', 'Flagge des Landes, in dem der Herausgeber der Aktie sitzt.', { warn: 'Kann vom Geschäftssitz abweichen, etwa Kaiman-Inseln bei chinesischen Firmen. Langes Drücken auf diese Spalte öffnet den Filter.' }),
];

/* Seit 24.12.2026 ohne eigene Spalte (im Rückblick ohne Vorhersagekraft). Die Einträge bleiben, weil alter Score, Rotation oder Monitor die Werte noch nutzen. */
const NO_COLUMN = { mom: 'Monitor', staerke: 'alter Score', trdr: 'Rotation und Monitor', entry: 'alter Score', pchs: 'alter Score und Monitor', health: 'alter Score und Rotation', mtfa: null };
for (const x of GLOSSARY) {
  if (!(x.id in NO_COLUMN)) continue;
  x.calc = [...(x.calc ?? []), `Seit 24.12.2026 ohne eigene Spalte${NO_COLUMN[x.id] ? `, wird noch genutzt von: ${NO_COLUMN[x.id]}` : ''}`];
}

const BY_ID = new Map(GLOSSARY.map((x) => [x.id, x]));
const BY_KEY = new Map(GLOSSARY.flatMap((x) => x.keys.map((k) => [k, x])));
export const glossaryById = (id) => BY_ID.get(id) ?? null;
export const glossaryByKey = (key) => BY_KEY.get(key) ?? null;

/** Spalten ohne eigenen Eintrag: { key, label, title, view } → Kurzeinträge der Gruppe „Weitere“, je Schlüssel einmal. */
export function columnEntries(columns) {
  const seen = new Set();
  return columns.filter((c) => c.key && !BY_KEY.has(c.key) && !seen.has(c.key) && seen.add(c.key))
    .map((c) => ({ id: `col:${c.key}`, keys: [c.key], group: 'more', term: c.label, name: c.view ? `Ansicht ${c.view}` : 'Spalte', short: c.title || c.label, rel: [] }));
}

const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Suche: jedes Wort muss vorkommen; Treffer im Begriff vor Treffern im Namen vor solchen im Text. Ohne Suchwort alles in Reihenfolge. */
export function searchGlossary(entries, query, group = null) {
  const words = norm(query).split(/\s+/).filter(Boolean);
  const pool = group ? entries.filter((x) => x.group === group) : entries;
  if (!words.length) return pool;
  const rank = (x) => {
    const term = norm(x.term), name = norm(x.name);
    if (!words.every((w) => `${term} ${name} ${norm([x.short, x.read, x.warn, x.book, x.seen, ...(x.calc ?? [])].join(' '))}`.includes(w))) return -1;
    if (term.split(/[\s·]+/).some((t) => t === words[0])) return 0;
    return term.includes(words[0]) ? 1 : name.includes(words[0]) ? 2 : 3;
  };
  return pool.map((x, i) => ({ x, i, r: rank(x) })).filter((o) => o.r >= 0).sort((a, b) => a.r - b.r || a.i - b.i).map((o) => o.x);
}
