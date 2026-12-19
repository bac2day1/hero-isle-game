// The archived pitch uses letter tiles instead of redistributing library previews.
export function thumb(name) {
  const words = name.replace(/^Building /, '').match(/[a-z0-9]+/gi);
  const label = words.slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  const tile = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#162038"/><text x="32" y="41" text-anchor="middle" font-family="system-ui" font-size="25" font-weight="800" fill="#ffd34d">${label}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(tile)}`;
}
