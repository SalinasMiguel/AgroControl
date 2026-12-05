import { expect, test } from '@playwright/test';
import { entrar, unico } from './ayuda';

test('Ctrl+K encuentra una sección por palabra del campo', async ({ page }) => {
  await entrar(page, 'sergio@agrocontrol.com');
  await page.keyboard.press('Control+k');
  const buscador = page.getByRole('dialog', { name: 'Buscar sección' });
  await expect(buscador).toBeVisible();
  await buscador.getByRole('textbox').fill('diésel');
  await expect(buscador.getByRole('option').first()).toContainText(/Insumos|Maquinaria/);
  await buscador.getByRole('textbox').press('Enter');
  await expect(page).toHaveURL(/\/(insumos|maquinaria)$/);
  await expect(buscador).toBeHidden();
});

test('los tres modos de navegación llevan a una sección', async ({ page }) => {
  await entrar(page, 'sergio@agrocontrol.com');
  const elegir = async (nombre: string) => {
    await page.getByTitle('Cómo navegar').click();
    await page.getByRole('menuitemradio', { name: new RegExp(nombre) }).click();
  };

  await elegir('Rueda');
  await page.getByRole('button', { name: 'Abrir la rueda de secciones' }).click();
  const rueda = page.getByRole('dialog', { name: 'Navegación en rueda' });
  await expect(rueda).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(rueda).toBeHidden();

  await elegir('Tarjetas');
  await page.locator('.barra-tarjetas').getByRole('link', { name: /Finanzas/ }).click();
  await expect(page).toHaveURL(/\/finanzas$/);

  await elegir('Lista completa');
  await expect(page.locator('.sidebar').getByRole('link', { name: 'Campañas', exact: true })).toBeVisible();
});

test('una estancia nueva se registra y entra con su prueba gratis', async ({ page }) => {
  const id = unico();
  await page.goto('/registro');
  await page.getByLabel('Empresa o estancia').fill(`Estancia E2E ${id}`);
  await page.getByLabel('Su nombre').fill('Prueba Automática');
  await page.getByLabel('Correo').fill(`e2e-${id.toLowerCase()}@prueba.bo`);
  await page.getByLabel('Contraseña').fill('agro12345');
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page.getByText(/^(Buen día|Buenas tardes|Buenas noches), Prueba/)).toBeVisible();
  // No ve nada de la empresa demo.
  await page.locator('.sidebar').getByRole('link', { name: 'Predios', exact: true }).click();
  await expect(page.getByText('Fundo San José')).toHaveCount(0);
});

test('sin sesión la raíz muestra la página de venta y la demo entra a mirar', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/conocer$/);
  await expect(page.getByRole('heading', { name: /Su campo, en orden/ })).toBeVisible();
  await expect(page.locator('#precios').getByRole('heading', { level: 3 })).toHaveCount(3);
  // La visita sin cuenta solo existe si el servidor la ofrece (agrocontrol.visita.*)
  const salud = await (await page.request.get(`${process.env.E2E_API ?? 'http://localhost:8080/api'}/health`)).json() as { visita?: boolean };
  if (!salud.visita) return;
  await page.getByRole('button', { name: 'Ver una estancia de ejemplo' }).click();
  await expect(page.locator('.topbar').getByText(/^supervisor$/i)).toBeVisible();
});

test('el botón Opinar manda un comentario desde cualquier pantalla', async ({ page }) => {
  await entrar(page, 'jefe@agrocontrol.com');
  await page.getByRole('button', { name: 'Opinar sobre la app' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Cuéntenos' });
  await dialogo.getByRole('radio', { name: 'Algo falla' }).click();
  await dialogo.getByRole('textbox').fill('Prueba automática del botón Opinar');
  await dialogo.getByRole('button', { name: 'Enviar' }).click();
  await expect(dialogo.getByText(/Gracias/)).toBeVisible();
  await page.screenshot({ path: process.env.CAPTURA ?? 'test-results/opinar.png' });
});
