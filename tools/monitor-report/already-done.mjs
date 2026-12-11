/* Überspringt einen geplanten Monitor-Lauf, wenn für denselben Handelstag schon ein Lauf
   erfolgreich war. Nötig, weil GitHub geplante Läufe teils um Stunden verschiebt und es
   deshalb Nachzügler-Termine gibt (monitor-report.yml). Handelstag wie im Bericht: tradingDay(). */
import { appendFileSync } from 'node:fs';
import { tradingDay } from './report.mjs';

const { GH_TOKEN, REPO, RUN_ID, GITHUB_OUTPUT } = process.env;
const out = (skip) => { if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, `skip=${skip}\n`); };

try {
  const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/monitor-report.yml/runs?status=success&per_page=20`,
    { headers: { Authorization: `Bearer ${GH_TOKEN}`, Accept: 'application/vnd.github+json' } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const today = tradingDay();
  const hit = (await r.json()).workflow_runs?.find((w) => String(w.id) !== String(RUN_ID)
    && tradingDay(new Date(w.run_started_at || w.created_at)) === today);
  if (hit) {
    console.log(`Handelstag ${today} schon berichtet (Lauf ${hit.id}, ${hit.run_started_at}) – überspringe.`);
    out('true');
  } else {
    console.log(`Handelstag ${today} noch offen – Bericht läuft.`);
    out('false');
  }
} catch (e) {
  // Im Zweifel laufen: ein doppelter Bericht schadet nicht (Upsert je Tag), ein fehlender schon.
  console.log(`Prüfung nicht möglich (${e.message}) – Bericht läuft.`);
  out('false');
}
