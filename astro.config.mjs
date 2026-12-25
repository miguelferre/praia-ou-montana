// @ts-check
/* global process */
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

// Praia ou montaña — sitio estático con una sola isla React (el dashboard).
// La i18n tiene espejo de rutas: / (es) y /gl/ (gl), con <head> y hreflang
// pre-renderizados por idioma (SEO multilingüe). El dashboard es la misma isla
// client:only en ambas rutas; el idioma se lo fija la ruta y el toggle navega.
// https://astro.build/config
// Publicación en GitHub Pages: la web cuelga de `/<repo>/`. El flujo de despliegue
// (.github/workflows/deploy.yml) pasa SITE_URL y SITE_BASE con lo que dice
// actions/configure-pages, así que un dominio propio no obliga a tocar este fichero.
// En local y en los tests no hay ninguna de las dos: raíz `/` y sin URL pública.
const site = process.env.SITE_URL || undefined;
const base = process.env.SITE_BASE || '/';

export default defineConfig({
  // Con `site`, Base.astro emite canonical, hreflang y Open Graph con URLs absolutas.
  ...(site ? { site } : {}),
  base,
  output: 'static',
  integrations: [react()],
});
