/**
 * Chartformation im Kerzen-Chart (Lightweight Charts, Series-Primitive; seit 31.12.2026, Vorgabe David): Fläche zwischen oberer und unterer Linie hinter den Kerzen
 * und der Name direkt an der Formation. Die Linien selbst sind normale Line-Series (candidate-detail.js). Wandert beim Zoomen und Verschieben mit.
 * `lines` [{ role, data: [{ time, value }] }] in Anzeige-Währung, `avoid` rechter Rand in px, an dem die Preisschilder der Levels stehen.
 */
export function formationPrimitive({ name, lines, color, halo, font = 'sans-serif', avoid = 64 }) {
  let chart = null, series = null;
  const of = (r) => lines.find((l) => l.role === r)?.data, upper = of('upper'), lower = of('lower');
  const px = (d) => d.map((p) => [chart.timeScale().timeToCoordinate(p.time), series.priceToCoordinate(p.value)]).filter(([x, y]) => x != null && y != null);
  const fill = (ctx) => {
    if (!upper || !lower) return;
    const u = px(upper), l = px(lower); if (u.length < 2 || l.length < 2) return;
    ctx.beginPath(); [...u, ...l.reverse()].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
    ctx.globalAlpha = 0.1; ctx.fillStyle = color; ctx.fill(); ctx.globalAlpha = 1;
  };
  // Name über der oberen Linie, ist dort kein Platz im Bild unter der unteren; bei runden Böden unter dem Scheitel.
  const label = (ctx, W, H) => {
    ctx.font = `600 12px ${font}`; const w = ctx.measureText(name).width, main = (upper ?? of('curve') ?? of('poly') ?? lines[0].data), round = !upper;
    const spots = round ? [[main, 18], [main, -8]] : [[upper, -8], [lower, 18], [upper, 18], [lower, -8]];
    for (const [d, dy] of spots) {
      const v = px(d).filter(([x, y]) => x >= 0 && x <= W && y + dy > 14 && y + dy < H - 6); if (!v.length) continue;
      const base = round ? v.reduce((a, b) => (b[1] > a[1] ? b : a)) : v[v.length >> 1], x = Math.max(6, Math.min(W - avoid - w, base[0] - w / 2));
      // Schräge Linien: Die Schrift muss auf ihrer ganzen Breite frei von der Linie bleiben.
      const under = v.filter(([q]) => q >= x - 4 && q <= x + w + 4).map((q) => q[1]), y = under.length ? (dy < 0 ? Math.min(...under) : Math.max(...under)) + dy : base[1] + dy;
      if (y < 14 || y > H - 6) continue;
      ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = halo; ctx.strokeText(name, x, y); ctx.fillStyle = color; ctx.fillText(name, x, y);
      return;
    }
  };
  const view = (zOrder, draw) => ({ zOrder: () => zOrder, renderer: () => ({ draw: (t) => t.useMediaCoordinateSpace(({ context, mediaSize }) => { context.save(); draw(context, mediaSize.width, mediaSize.height); context.restore(); }) }) });
  const views = [view('bottom', fill), view('top', label)];
  return { attached: (p) => { ({ chart, series } = p); }, detached: () => { chart = series = null; }, updateAllViews() {}, paneViews: () => (chart ? views : []) };
}
