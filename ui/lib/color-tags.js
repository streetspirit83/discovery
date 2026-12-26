/**
 * Farbmarkierung je Titel (seit 06.12.2026): eigene Cluster/Listen per Farbe.
 * Gespeichert als `color_tag` am Kandidaten im Blob, gilt damit auf allen Geräten.
 * Bewusst ohne Blau (Auge) und Grau (Archiv) und ohne Gold (Stern).
 */
export const COLOR_TAGS = [
  { key: 'red',    label: 'Rot',    color: '#e5484d' },
  { key: 'orange', label: 'Orange', color: '#f76b15' },
  { key: 'green',  label: 'Grün',   color: '#30a46c' },
  { key: 'teal',   label: 'Türkis', color: '#12a594' },
  { key: 'purple', label: 'Lila',   color: '#8e4ec6' },
  { key: 'pink',   label: 'Pink',   color: '#d6409f' },
];
const BY_KEY = new Map(COLOR_TAGS.map((t) => [t.key, t]));
export const colorTagOf = (c) => BY_KEY.get(c?.color_tag) ?? null;
