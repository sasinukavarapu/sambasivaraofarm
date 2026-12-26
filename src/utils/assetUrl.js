/**
 * Resolve public/ assets relative to Vite's configured BASE_URL so images, icons,
 * and videos load cleanly on both root domains (Vercel) and subpaths (GitHub Pages).
 */
export function assetUrl(relativePath) {
  const base = import.meta.env.BASE_URL || './';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  const cleanPath = String(relativePath || '').replace(/^\/+/, '');
  return `${cleanBase}${cleanPath}`;
}
