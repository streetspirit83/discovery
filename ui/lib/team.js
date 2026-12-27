/**
 * Team der Discovery App – reine Logik für den Briefing-Reiter „Team“.
 *
 * Die Rollen sind geplante Claude-Aufgaben (docs/TEAM.md). Was sie speichern, liegt im
 * market-Blob (`briefings`): die gewohnten Arten (daily, preview, watch, scout, ranking,
 * picks, hypo, trend) und seit 18.12.2026 die Art `team` für Befunde und Vorschläge der
 * Rollen, die sonst nur eine Push-Nachricht schicken (Jonas, Mira; Viktor mit Vorschlägen).
 *
 * team-Eintrag: {kind:'team', day, member, routine, title, lead, status: ok|befund|fehler,
 *   findings:[{text, level?: hoch|mittel|info}], proposals:[{what, why, evidence, risk, effort}],
 *   unchecked:[{text}], data_note?}
 * Je Tag und Rolle ein Eintrag (push.mjs: Schlüssel team:<day>:<member>).
 */

export const TEAM = [
  { key: 'greta', name: 'Greta', role: 'Investment Managerin', focus: 'Märkte, Hypothesen je Sektor, neue Titel, Social Media',
    routines: [
      { name: 'Markttag: Ampel, Termine und News', when: 'Mo–Fr 14:45' },
      { name: 'Wochenvorschau', when: 'Mo 7:08' },
      { name: 'Scout mit Reddit-Check', when: 'Sa 10:41' },
      { name: 'Sektor-Hypothesen', when: 'So 13:21' },
    ] },
  { key: 'viktor', name: 'Viktor', role: 'Trends & Signale', focus: 'Trends prüfen, Signalregeln verbessern',
    routines: [
      { name: 'Tagessieger', when: 'Mo–Fr 7:39' },
      { name: 'Trend-Check', when: 'Sa 12:38' },
      { name: 'Watchlist-Rückblick', when: 'So 9:34' },
      { name: 'Rankings', when: 'So 11:23' },
    ] },
  { key: 'jonas', name: 'Jonas', role: 'Daten & Quellen', focus: 'Daten korrekt und aktuell, Erfolgskontrolle, neue Quellen',
    routines: [
      { name: 'Datencheck', when: 'Di–Sa 8:19' },
      { name: 'Wochenbericht und Quellen-Radar', when: 'Sa 8:19' },
    ] },
  { key: 'mira', name: 'Mira', role: 'User Interface', focus: 'App schneller lesbar und einfacher',
    routines: [{ name: 'UI-Check', when: 'Mi 11:43, gerade Wochen' }] },
];

/* Wer liefert welche Art. `tab` = Briefing-Reiter, in dem der volle Eintrag steht; `go` = Sprungziel in ein anderes Modal (goFromBriefing in app.js), `where` = Ortsangabe. */
export const KIND_OWNER = {
  daily:   { member: 'greta',  routine: 'Markttag',            tab: 'daily' },
  preview: { member: 'greta',  routine: 'Wochenvorschau',      tab: 'preview' },
  scout:   { member: 'greta',  routine: 'Scout',               go: 'scout:week', where: 'Monitor › Scout' },
  hypo:    { member: 'greta',  routine: 'Sektor-Hypothesen',   go: 'sectors', where: 'Märkte › Sektoren' },
  trend:   { member: 'viktor', routine: 'Trend-Check',         go: 'sectors', where: 'Märkte › Sektoren' },
  picks:   { member: 'viktor', routine: 'Tagessieger',         go: 'rankings:picks', where: 'Monitor › Rankings › Tagessieger' },
  ranking: { member: 'viktor', routine: 'Rankings',            go: 'rankings:weekly', where: 'Monitor › Rankings › KI-Ranking' },
  watch:   { member: 'viktor', routine: 'Watchlist-Rückblick', tab: 'watch' },
};

export const STATUS = ['ok', 'befund', 'fehler'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const memberKey = (m) => String(m ?? '').trim().toLowerCase();
export const memberOf = (key) => TEAM.find((t) => t.key === memberKey(key)) ?? null;

/** Pflichtfelder eines team-Eintrags; leere Liste = gültig. */
export function validateTeam(b) {
  const errs = [];
  if (!memberOf(b?.member)) errs.push(`member muss ${TEAM.map((t) => t.name).join('|')} sein`);
  if (!b?.routine) errs.push('routine fehlt');
  if (b?.status != null && !STATUS.includes(b.status)) errs.push(`status muss ${STATUS.join('|')} sein`);
  for (const k of ['findings', 'proposals', 'unchecked']) {
    if (b?.[k] != null && !Array.isArray(b[k])) errs.push(`${k} muss eine Liste sein`);
  }
  if ((b?.proposals ?? []).some((p) => !p?.what)) errs.push('jeder Vorschlag braucht what');
  if ((b?.findings ?? []).some((f) => !(f?.text ?? (typeof f === 'string' ? f : null)))) errs.push('jeder Befund braucht text');
  return errs;
}

/* Kernaussage eines fremden Eintrags (Briefing, Scout …) für die Karte. */
function extract(b) {
  switch (b.kind) {
    case 'picks': return (b.picks ?? []).slice(0, 5).map((p) => p.symbol).filter(Boolean).join(' · ');
    case 'scout': return `${(b.items ?? []).length} neue Titel${b.social ? ' · Reddit-Check' : ''}`;
    case 'hypo': return `${(b.items ?? []).length} Hypothesen`;
    case 'trend': return `${(b.items ?? []).length} Branchen geprüft`;
    case 'watch': return (b.ranking ?? []).slice(0, 3).map((r) => r.symbol).filter(Boolean).join(' · ');
    default: return '';
  }
}

/**
 * Verlauf: ein Element je gespeichertem Eintrag mit bekannter Rolle, neueste zuerst.
 * @returns {{day, member, routine, kind, title, lead, status, findings, proposals, unchecked, extra, tab, where, data_note, ref}[]}
 */
export function teamFeed(briefings) {
  const out = [];
  for (const b of briefings ?? []) {
    if (!b?.day || !DAY.test(b.day)) continue;
    const kind = b.kind ?? 'daily';
    if (kind === 'team') {
      if (!memberOf(b.member)) continue;
      out.push({ day: b.day, member: memberKey(b.member), routine: b.routine ?? '', kind, title: b.title ?? '', lead: b.lead ?? '',
        status: STATUS.includes(b.status) ? b.status : ((b.findings ?? []).length ? 'befund' : 'ok'),
        findings: (b.findings ?? []).map((f) => (typeof f === 'string' ? { text: f } : f)).filter((f) => f?.text),
        proposals: (b.proposals ?? []).filter((p) => p?.what), unchecked: (b.unchecked ?? []).map((u) => (typeof u === 'string' ? { text: u } : u)).filter((u) => u?.text),
        extra: '', tab: null, where: null, data_note: b.data_note ?? null, at: b.saved_at ?? null, ref: b });
      continue;
    }
    const own = KIND_OWNER[kind];
    if (!own) continue;
    out.push({ day: b.day, member: own.member, routine: own.routine, kind, title: b.title ?? '', lead: b.lead ?? '',
      status: b.data_note ? 'befund' : 'ok', findings: [], proposals: [], unchecked: [], extra: extract(b),
      tab: own.tab ?? null, go: own.go ?? null, where: own.where ?? null, data_note: b.data_note ?? null, at: b.saved_at ?? null, ref: b });
  }
  return out.sort((a, b) => (a.day !== b.day ? (a.day < b.day ? 1 : -1) : String(b.at ?? '').localeCompare(String(a.at ?? ''))));
}

/** Vorschläge der letzten `days` Tage (ab `today`), neueste zuerst. */
export function openProposals(feed, today, days = 14) {
  const from = new Date(`${today}T12:00:00Z`);
  from.setUTCDate(from.getUTCDate() - days);
  const cut = from.toISOString().slice(0, 10);
  return feed.filter((e) => e.day >= cut).flatMap((e) => e.proposals.map((p) => ({ ...p, member: e.member, day: e.day, routine: e.routine })));
}

/** Letzter Eintrag je Rolle (für die Teamaufstellung: „zuletzt …“). */
export function lastByMember(feed) {
  const m = {};
  for (const e of feed) if (!m[e.member]) m[e.member] = e;
  return m;
}
