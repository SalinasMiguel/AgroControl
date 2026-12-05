import { expect, test } from '@playwright/test';
import { entrar } from './ayuda';

// Ajustar el borde de un lote: el área cambia en vivo, Ctrl+Z vuelve atrás y Cancelar no guarda nada.
test('ajustar el contorno de un lote sin guardar', async ({ page }) => {
  await entrar(page, 'sergio@agrocontrol.com');
  await page.goto('/mapa');

  const parcela = page.locator('.mapa-herramientas select');
  const conBorde = parcela.locator('option', { hasText: '✓' }).first();
  await parcela.selectOption((await conBorde.getAttribute('value')) ?? '');
  await page.getByRole('button', { name: 'Ajustar contorno' }).click();

  const superficie = page.locator('.mapa-superficie strong');
  await expect(superficie).toContainText('m²');
  const antes = await superficie.textContent();

  // Arrastrar una esquina (primero se lleva el mapa a la vista y se espera que termine de acercarse)
  await page.locator('.mapa').scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  const esquina = page.locator('.vertice:not(.vertice--medio)').first();
  const caja = await esquina.boundingBox();
  if (!caja) throw new Error('No se ve la esquina');
  await page.mouse.move(caja.x + caja.width / 2, caja.y + caja.height / 2);
  await page.mouse.down();
  await page.mouse.move(caja.x + 70, caja.y + 50, { steps: 8 }); // hacia adentro del mapa
  await page.mouse.up();
  await expect(superficie).not.toHaveText(antes ?? '');

  await page.keyboard.press('Control+z');
  await expect(superficie).toHaveText(antes ?? '');

  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.locator('.vertice')).toHaveCount(0);
});

test('descargar el KML de los lotes', async ({ page }) => {
  await entrar(page, 'sergio@agrocontrol.com');
  await page.goto('/mapa');
  const descarga = page.waitForEvent('download');
  await page.getByRole('button', { name: /Descargar KML/ }).click();
  const archivo = await descarga;
  expect(archivo.suggestedFilename()).toMatch(/\.kml$/);
});
