/**
 * Returns the normalized Vite base URL (guaranteed trailing slash) for resolving
 * static files under `public/assets/`.
 */
export function getAssetBaseUrl(): string {
  const rawBase =
    typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
      ? import.meta.env.BASE_URL
      : './';
  return rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
}

/**
 * Resolves a relative public asset path (e.g. `assets/objects/campfire/campfire.gif`)
 * against the active Vite base URL.
 */
export function resolvePublicAssetUrl(relativePath: string): string {
  const clean = relativePath.replace(/^\/+/, '');
  return `${getAssetBaseUrl()}${clean}`;
}
