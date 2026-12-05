import { expect, type Page } from '@playwright/test';

export async function entrar(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel(/contraseña/i).fill('agro123');
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
  // El saludo va sobre el título del inicio (el título ahora es el clima de hoy)
  await expect(page.getByText(/^(Buen día|Buenas tardes|Buenas noches),/)).toBeVisible();
}

export const ir = (page: Page, nombre: string) =>
  page.locator('.sidebar').getByRole('link', { name: nombre, exact: true }).click();

export const unico = () => Date.now().toString(36).toUpperCase();
