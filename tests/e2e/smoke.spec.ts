import { expect, test } from '@playwright/test';

// Bloquea tiles/estilo del mapa: los smoke tests validan la app, no MapLibre, y
// así no dependen de la red (convención del proyecto: los tests no tocan servicios).
test.beforeEach(async ({ page }) => {
  await page.route(/openfreemap\.org|tiles\.|\.pbf|\.mvt/, (route) => route.abort());
});

test('carga el dashboard con datos reales (zod acepta el catálogo)', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: /Praia/ })).toBeVisible();
  // Si la isla hidrata y los datos validan, aparecen los controles y los pesos;
  // si zod rechazara los bundles, se vería el aviso de error en su lugar.
  await expect(page.getByLabel('Tu base', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Ajusta lo que te importa' })).toBeVisible();
  await expect(page.getByText('⚠️')).toHaveCount(0);
});

test('el veredicto del día se renderiza', async ({ page }) => {
  await page.goto('/');
  // El encabezado del veredicto ("Hoy mejor…") siempre está; el resultado varía.
  await expect(page.getByText('Hoy mejor…')).toBeVisible();
});

test('el cambio de idioma ES→GL actualiza texto y URL', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'GL', exact: true }).click();
  // El toggle navega a la ruta espejo /gl/ (el idioma lo fija la ruta, no la query).
  await expect(page).toHaveURL(/\/gl\//);
  await expect(page.getByText(/hoxe en Galicia/i)).toBeVisible();
});

test('ajustar un peso lo persiste en la URL y sobrevive a la recarga', async ({ page }) => {
  await page.goto('/');
  // Los ajustes finos van plegados (el consejo es lo primero): se abren para tocarlos.
  await page.getByRole('heading', { name: 'Ajusta lo que te importa' }).click();
  await page.getByRole('radio', { name: 'Cercanía: 5 de 5' }).click();
  await expect(page).toHaveURL(/[?&]w=/);

  // Un enlace con pesos propios abre los ajustes al cargar, para que se vean.
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Cercanía: 5 de 5' })).toBeChecked();
});

test('elegir base la refleja en la URL', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Tu base', { exact: true }).selectOption({ label: 'Esteiro (Muros)' });
  await expect(page).toHaveURL(/base=esteiro/);
});

test('base libre: geocodifica un lugar y fija una base personalizada', async ({ page }) => {
  // Nominatim mockeado → test hermético (no depende de un servicio vivo).
  await page.route(/nominatim\.openstreetmap\.org\/search/, (route) =>
    route.fulfill({
      json: [{ display_name: 'Lugo, Galicia, España', lat: '43.0396', lon: '-7.4568' }],
    }),
  );
  await page.goto('/');
  await page.getByPlaceholder(/Otra base/).fill('Lugo');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(page).toHaveURL(/base=custom/);
  await expect(page).toHaveURL(/bn=Lugo/);
  // La base libre aparece como opción seleccionada del selector.
  await expect(page.getByLabel('Tu base', { exact: true })).toHaveValue('custom');
});

test('en el móvil los controles van plegados y se abren al tocarlos', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByText('Hoy mejor…')).toBeVisible();
  // Plegados: el selector de base no se ve hasta abrir el resumen. (Cuánto ocupa el
  // consejo depende del día y de los nombres: se mide a mano, ver DESIGN.md.)
  const base = page.getByLabel('Tu base', { exact: true });
  await expect(base).toBeHidden();
  // Sin desborde horizontal.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
  await page.locator('.controls-fold > summary').click();
  await expect(base).toBeVisible();
});

test('en el mapa solo los diez mejores llevan etiqueta y todos se anuncian con su nombre', async ({
  page,
}) => {
  await page.goto('/');
  const markers = page.locator('.map button.marker');
  await expect(markers.first()).toBeVisible();
  const total = await markers.count();
  const dots = await page.locator('.map button.marker.is-dot').count();
  // No depende del día: con diez destinos o menos no hay puntos; con más, el resto lo son.
  expect(dots).toBe(Math.max(0, total - 10));
  // El nombre accesible es el destino y su dato, no solo la cifra.
  await expect(markers.first()).toHaveAttribute('aria-label', /\D{3,}, \S+/);
});
