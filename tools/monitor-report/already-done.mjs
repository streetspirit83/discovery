/* Überspringt einen geplanten Monitor-Lauf, wenn für denselben Handelstag schon ein Lauf
   erfolgreich war. Nötig, weil GitHub geplante Läufe teils um Stunden verschiebt und es
   deshalb Nachzügler-Termine gibt (monitor-report.yml). Handelstag wie im Bericht: tradingDay().
   Seit 18.12.2026 zählt nur ein Lauf mit sauberen Schlusskursen (priceTiming: nicht während
   des US-Handels, Europa noch nicht im Folgetag). Ein Lauf zur falschen Zeit blockiert die
   späteren also nicht mehr; ein späterer sauberer Lauf ersetzt seinen Bericht. */
import { appendFileSync } from 'node:fs';
import { tradingDay } from './report.mjs';
import { priceTiming } from '../../ui/lib/market-calendar.js';

const { GH_TOKEN, REPO, RUN_ID, GITHUB_OUTPUT } = process.env;
const out = (skip) => { if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, `skip=${skip}\n`); };

try {
  const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/monitor-report.yml/runs?status=success&per_page=20`,
    { headers: { Authorization: `Bearer ${GH_TOKEN}`, Accept: 'application/vnd.github+json' } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const today = tradingDay();
  // Sauber = Start und Ende des Laufs liegen im selben Fenster mit echten Schlusskursen.
  const clean = (w) => [w.run_started_at || w.created_at, w.updated_at || w.run_started_at || w.created_at]
    .every((t) => { const at = new Date(t); return tradingDay(at) === today && priceTiming(at, today).ok; });
  const hit = (await r.json()).workflow_runs?.find((w) => String(w.id) !== String(RUN_ID) && clean(w));
  if (hit) {
    console.log(`Handelstag ${today} schon sauber berichtet (Lauf ${hit.id}, ${hit.run_started_at}) – überspringe.`);
    out('true');
  } else {
    const t = priceTiming(new Date(), today);
    console.log(`Handelstag ${today} noch nicht sauber berichtet – Bericht läuft${t.ok ? '' : ` (Kurse jetzt: US ${t.us}, Europa ${t.eu})`}.`);
    out('false');
  }
} catch (e) {
  // Im Zweifel laufen: ein doppelter Bericht schadet nicht (Upsert je Tag), ein fehlender schon.
  console.log(`Prüfung nicht möglich (${e.message}) – Bericht läuft.`);
  out('false');
}
