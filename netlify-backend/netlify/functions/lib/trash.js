/**
 * Papierkorb und Friedhof (seit 25.12.2026, Auto-Rotation Version 6) – reine Logik für storage.js.
 *
 * Papierkorb = Blob `trash`, Kandidaten mit `_trash` {at, from, reason, blocked, score, sub}. Die App zeigt ihn im Monitor-Reiter
 * „Rotation“, von dort lässt sich ein Titel zurückholen. Nachladbare Grossfelder (Kerzen, News) fallen weg.
 * Friedhof = Blob `graveyard`, je Titel nur minimale Daten unter `items["SYM:BÖRSE"]`. Die App liest ihn nicht, er hält nur die
 * Quellen davon ab, den Titel sofort wieder zu bringen: `LOCK_DAYS` Tage (rund 63 Handelstage), mit `blocked` dauerhaft.
 * Von Hand hinzufügen (`append_candidate`) geht jederzeit.
 */
export const LOCK_DAYS = 91;
const HEAVY = ['swing_analysis', 'eur_basis', 'ls_history', 'company_news', 'tv_news'];
export const keyOf = (c) => `${String(c.symbol ?? '').toUpperCase()}:${String(c.exchange ?? '').toUpperCase()}`;
const ageDays = (iso, now) => { const t = Date.parse(iso ?? ''); return Number.isFinite(t) ? (now - t) / 864e5 : Infinity; };

/** items: [{id, reason, blocked, score, sub}] → Kandidaten aus `from` in den Papierkorb. */
export function trashInto(fromDoc, trashDoc, fromBlob, items, nowIso) {
  const by = new Map(items.map((i) => [i.id, i]));
  const moving = fromDoc.candidates.filter((c) => by.has(c.id));
  fromDoc.candidates = fromDoc.candidates.filter((c) => !by.has(c.id));
  const keys = new Set(moving.map(keyOf));
  trashDoc.candidates = trashDoc.candidates.filter((c) => !keys.has(keyOf(c)));
  for (const c of moving) {
    const i = by.get(c.id), slim = { ...c };
    for (const k of HEAVY) delete slim[k];
    slim._trash = { at: nowIso, from: fromBlob, reason: String(i.reason ?? '').slice(0, 200), blocked: !!i.blocked, score: i.score ?? null, sub: i.sub ?? null };
    trashDoc.candidates.push(slim);
  }
  return moving.length;
}

/** Zurückholen: → [{ to, candidate }], aus dem Papierkorb entfernt. Export und Inbox gehen ins Archiv, sonst zurück an den Ursprung. */
export function takeFromTrash(trashDoc, ids, nowIso) {
  const want = new Set(ids);
  const out = trashDoc.candidates.filter((c) => want.has(c.id)).map((c) => {
    const { _trash, ...candidate } = c;
    return { to: _trash?.from === 'watch' ? 'watch' : 'archive', candidate: { ...candidate, restored_at: nowIso, last_updated_at: nowIso } };
  });
  trashDoc.candidates = trashDoc.candidates.filter((c) => !want.has(c.id));
  return out;
}

/** Papierkorb älter als `days` (0 = alles) auf den Friedhof. */
export function bury(trashDoc, graveDoc, days, now) {
  const old = trashDoc.candidates.filter((c) => ageDays(c._trash?.at, now) >= days);
  graveDoc.items ??= {};
  for (const c of old) {
    const t = c._trash ?? {};
    graveDoc.items[keyOf(c)] = {
      isin: c.isin ?? c.tv_data?.isin ?? null, name: c.name ?? c.tv_data?.description ?? c.symbol, at: t.at ?? null, from: t.from ?? null,
      reason: t.reason ?? null, close: c.tv_data?.close ?? null, currency: c.tv_data?.currency ?? null, score: t.score ?? null, sub: t.sub ?? null, blocked: !!t.blocked,
    };
  }
  const gone = new Set(old);
  trashDoc.candidates = trashDoc.candidates.filter((c) => !gone.has(c));
  return old.length;
}

/** Schlüssel, die eine Quelle nicht neu anlegen darf. */
export function lockedKeys(trashDoc, graveDoc, now) {
  const keys = new Set(trashDoc.candidates.map(keyOf));
  for (const [k, g] of Object.entries(graveDoc.items ?? {})) if (g.blocked || ageDays(g.at, now) < LOCK_DAYS) keys.add(k);
  return keys;
}
