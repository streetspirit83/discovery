/**
 * Netlify Function: dynamics-cron (geplant, seit 26.12.2026)
 * Startet um 15:00 und 20:00 Uhr Berlin die GitHub Action dynamics.yml per repository_dispatch. Grund: GitHub-Zeitpläne starten oft Stunden zu spät.
 *
 * Netlify rechnet in UTC, deshalb vier Zeiten; weitergereicht wird nur, wenn es in Berlin 15 oder 20 Uhr ist (Sommer- wie Winterzeit).
 * Ob Handelstag ist und ob der Stand schon vorliegt, prüft tools/dynamics/run.mjs. Env: GH_DISPATCH_TOKEN, optional GH_REPO (wie dossier-trigger).
 */
export const berlinHour = (now = new Date()) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', hourCycle: 'h23' }).format(now));

export default async () => {
  const h = berlinHour();
  if (h !== 15 && h !== 20) { console.log(`Berlin ${h} Uhr – nichts zu tun`); return new Response(null, { status: 200 }); }
  const token = process.env.GH_DISPATCH_TOKEN;
  if (!token) { console.error('GH_DISPATCH_TOKEN fehlt'); return new Response(null, { status: 500 }); }
  const res = await fetch(`https://api.github.com/repos/${process.env.GH_REPO || 'streetspirit83/discovery'}/dispatches`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'discovery-dynamics-cron' },
    body: JSON.stringify({ event_type: 'dynamics' }),
  });
  if (res.status === 204) console.log(`Dynamik-Stand ${h} Uhr angestossen`);
  else console.error(`GitHub dispatch HTTP ${res.status}: ${(await res.text().catch(() => '')).slice(0, 200)}`);
  return new Response(null, { status: res.status === 204 ? 200 : 502 });
};

export const config = { schedule: '0 13,14,18,19 * * 1-5' };
