/**
 * Prefijo de despliegue. En GitHub Pages la web cuelga de `/<repo>/`, no de la raíz:
 * toda ruta absoluta del sitio (datos, idioma espejo) pasa por `withBase`.
 * `import.meta.env.BASE_URL` lo fija `base` en astro.config.mjs ('/' en local y tests).
 */
const BASE = (import.meta.env.BASE_URL ?? '/').replace(/\/+$/, '');

/** Antepone el prefijo de despliegue a una ruta absoluta del sitio (`/data/x.json`). */
export function withBase(path: string): string {
  return `${BASE}${path.startsWith('/') ? path : `/${path}`}`;
}
