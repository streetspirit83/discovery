/**
 * full-refresh.js — Aktualisieren-Knopf der Kopfzeile: lädt die ganze App neu (seit 29.12.2026).
 *
 * Holt index.html am Service Worker und am Browser-Cache vorbei, legt sie als Startseite in die App-Hülle
 * (`discovery-shell-*`, siehe `sw.js`) und lädt die Seite neu. Die `?v=`-Marken darin holen geänderte Dateien.
 * Die Hülle nicht leeren: Unveränderte Dateien kämen aus dem Speicher des Browsers, nicht über den
 * Service Worker, und fehlten danach offline. Einstellungen (localStorage)
 * und der Blob-Cache (IndexedDB) bleiben, die Daten gleicht der Start wie immer mit dem Server ab.
 * Ohne Verbindung bleibt alles, wie es ist, sonst ginge die Offline-Fassung verloren.
 */
const FLAG = 'discovery_full_refresh';
const NET_TIMEOUT_MS = 10000;
const WRITE_WAIT_MS = 8000;

/** `?v=`-Marke von app.js aus dem HTML der Startseite. */
export const versionOf = (html) => /app\.js\?v=([\w.-]+)/.exec(html || '')?.[1] ?? null;

const runningVersion = () => versionOf(document.querySelector('script[src*="app.js"]')?.getAttribute('src'));

/** Lädt die Seite neu. Wirft ohne Verbindung, dann ist nichts verändert. */
export async function fullRefresh({ settled } = {}) {
  let html = null;
  if (/^https?:$/.test(location.protocol) && !window.Capacitor) {
    // Eigene Adresse je Abruf: sonst antwortet der Service Worker aus seinem Cache.
    const res = await fetch(`index.html?fresh=${Date.now()}`, { cache: 'reload', signal: AbortSignal.timeout(NET_TIMEOUT_MS) });
    html = await res.text();
    if (!res.ok || !versionOf(html)) throw new Error(`Startseite nicht abrufbar (${res.status})`);
  }
  // Laufende Speichervorgänge nicht abschneiden.
  await Promise.race([Promise.resolve(settled?.()).catch(() => {}), new Promise((r) => setTimeout(r, WRITE_WAIT_MS))]);
  try {
    const shell = new URL('./', location.href).href;
    for (const key of html ? await caches.keys() : []) {
      if (!key.startsWith('discovery-shell-')) continue;
      await (await caches.open(key)).put(shell, new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
    }
  } catch { /* kein Cache-Speicher (file://, privater Modus) */ }
  try { sessionStorage.setItem(FLAG, runningVersion() ?? '-'); } catch { /* nur für den Hinweis danach */ }
  location.reload();
}

/** Nach dem Neuladen einmal: Hinweistext, sonst null. */
export function refreshNotice() {
  let before = null;
  try { before = sessionStorage.getItem(FLAG); sessionStorage.removeItem(FLAG); } catch { /* egal */ }
  if (!before) return null;
  const now = runningVersion();
  return now && now !== before ? `Neue Fassung geladen (${now})` : 'Neu geladen, Fassung ist aktuell';
}
