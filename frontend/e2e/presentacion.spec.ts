import { expect, test } from '@playwright/test';
import { entrar } from './ayuda';

test.describe('primera vez en este dispositivo', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('la presentación sale una sola vez y se repite desde el perfil', async ({ page }) => {
    await entrar(page, 'sergio@agrocontrol.com').catch(() => undefined); // el diálogo modal tapa el saludo
    const presentacion = page.getByRole('dialog', { name: 'Bienvenido a AgroControl' });
    await expect(presentacion).toBeVisible();
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Siguiente' }).click();
    await page.getByRole('button', { name: 'Empezar' }).click();
    await page.reload();
    await expect(page.getByText(/^(Buen día|Buenas tardes|Buenas noches), Sergio/)).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.locator('.topbar__avatar-boton').click();
    await page.getByRole('menuitem', { name: 'Ver la presentación' }).click();
    await expect(presentacion).toBeVisible();
  });
});

test('la barra de color cambia los colores y quedan guardados', async ({ page }) => {
  await entrar(page, 'sergio@agrocontrol.com');
  const primario = () => page.locator('.sidebar').evaluate((e) => getComputedStyle(e).backgroundColor);
  const antes = await primario();
  await page.getByRole('button', { name: 'Apariencia', exact: true }).click();
  await page.getByRole('slider').fill('250');
  expect(await primario()).not.toBe(antes);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-tono', '');
});

test('al marcar inactivo a un trabajador se ve por qué', async ({ page }) => {
  const nombre = `Melissa ${Date.now().toString(36)}`;
  await entrar(page, 'sergio@agrocontrol.com');
  await page.goto('/personal');
  await page.getByRole('button', { name: 'Nuevo trabajador' }).click();
  await page.getByLabel('Nombre').fill(nombre);
  await page.getByLabel('Pago por día (Bs)').fill('150');
  await page.getByRole('button', { name: 'Guardar trabajador' }).click();
  const fila = page.getByRole('row', { name: new RegExp(nombre) });
  await fila.getByRole('button', { name: 'Marcar inactivo' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Vacaciones' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Marcar inactivo' }).click();
  await expect(fila).toContainText('Vacaciones');
  await fila.getByRole('button', { name: 'Reactivar' }).click();
  await expect(fila).not.toContainText('Vacaciones');
});

test('el foco sugiere abonos según el cultivo', async ({ page }) => {
  await entrar(page, 'jefe@agrocontrol.com');
  await page.goto('/labores');
  await page.getByRole('button', { name: /Nueva labor|Planificar labor/ }).first().click();
  const campana = page.locator('.entity-form').getByLabel('Campaña');
  await campana.selectOption((await campana.locator('option', { hasText: 'Maíz' }).first().getAttribute('value'))!);
  await page.getByLabel('Tipo de labor').selectOption('FERTILIZACION');
  await page.locator('.foco summary').click();
  await expect(page.locator('.foco')).toContainText('Urea 46%');
  await expect(page.locator('.foco')).toContainText('análisis de suelo');
});
