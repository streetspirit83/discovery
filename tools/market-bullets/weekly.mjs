/**
 * Wochencheck der Schlagzeilen-Themen für Gretas Sonntagsroutine (Logik `weeklyThemeCheck` in ui/lib/news-themes.js).
 * Der Monitor-Lauf legt das Ergebnis als `news_theme_check` in „Discovery Rankings.json“. Von Hand: node tools/market-bullets/weekly.mjs
 */
import { feedItems, mergeFeeds, weeklyThemeCheck, THEME_FEEDS } from '../../ui/lib/news-themes.js';

export async function loadNewsThemeCheck(custom = []) {
  let failed = 0;
  const lists = await Promise.all(THEME_FEEDS.map(async ([sym, lang]) => {
    try {
      const r = await fetch(`https://news-headlines.tradingview.com/v2/headlines?client=web&lang=${lang}&symbol=${encodeURIComponent(sym)}`, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return feedItems(await r.json(), lang);
    } catch { failed++; return []; }
  }));
  if (failed > THEME_FEEDS.length / 2) throw new Error(`${failed} von ${THEME_FEEDS.length} Feeds fehlen`);
  return { ...weeklyThemeCheck(mergeFeeds(lists), custom), feeds_failed: failed };
}
if (process.argv[1]?.endsWith('weekly.mjs')) console.log(JSON.stringify(await loadNewsThemeCheck(), null, 1));
