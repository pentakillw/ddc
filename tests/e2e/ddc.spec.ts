import { test, expect } from '@playwright/test';

const FORBIDDEN_DEMO_STRINGS = [
  'INS-1048',
  'INS-1047',
  'INS-1046',
  'INS-1045',
  'Ing. Carlos M.',
  'Ing. L. Martínez',
  'Frente 2 - Sector B',
  'Obra Metropolitana Sur',
  'RNC-024',
  '342 / 350',
];

const PUBLIC_ROUTES = [
  '/',
  '/plataforma',
  '/ensayos',
  '/certificacion',
  '/nosotros',
  '/contacto',
];

const WORKSPACE_ROUTES = [
  '/dashboard',
  '/inspections',
  '/tests',
  '/rnc',
  '/certificates',
  '/settings/projects',
  '/verify/consulta',
];

test.describe('DDC Quality Control Platform — Zero Demo Data & Responsive Audit', () => {
  for (const route of [...PUBLIC_ROUTES, ...WORKSPACE_ROUTES]) {
    test(`renders ${route} cleanly without demo data or horizontal overflow`, async ({
      page,
    }, testInfo) => {
      const consoleErrors: string[] = [];
      page.on('pageerror', (err) => consoleErrors.push(err.message));

      const response = await page.goto(route, { waitUntil: 'networkidle' });
      expect(response?.status()).toBeLessThan(400);

      // WCAG: Spanish lang attribute & main landmark
      await expect(page.locator('html')).toHaveAttribute('lang', 'es');
      await expect(page.locator('main#main-content')).toBeVisible();

      // Zero demo data assertion across entire DOM text
      const bodyText = await page.locator('body').innerText();
      for (const forbidden of FORBIDDEN_DEMO_STRINGS) {
        expect(bodyText, `Forbidden demo text "${forbidden}" found on ${route}`).not.toContain(
          forbidden
        );
      }

      // No horizontal overflow
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(
        overflow.scrollWidth,
        `Horizontal overflow detected on ${route} (${testInfo.project.name})`
      ).toBeLessThanOrEqual(overflow.clientWidth + 1);

      // Responsive chrome parity (workspace routes only)
      const isPublicRoute = PUBLIC_ROUTES.includes(route);
      if (!isPublicRoute && !route.startsWith('/verify/')) {
        const isMobile = testInfo.project.name.includes('mobile');
        const desktopSidebar = page.locator('aside[aria-label="Navegación principal"]');
        const mobileNav = page.locator('nav[aria-label="Navegación móvil inferior"]');

        if (isMobile) {
          await expect(mobileNav).toBeVisible();
          await expect(desktopSidebar).toBeHidden();
        } else {
          await expect(desktopSidebar).toBeVisible();
          await expect(mobileNav).toBeHidden();
        }
      }

      expect(consoleErrors, `Uncaught page errors on ${route}`).toEqual([]);
    });
  }

  test('dashboard shows 0 metrics and empty-state CTA when database is empty', async ({ page }) => {
    await page.goto('/dashboard', { waitUntil: 'networkidle' });
    await expect(page.getByText('0 / 0')).toBeVisible();
    await expect(page.getByText('0 Abiertas')).toBeVisible();
    await expect(page.getByText('0 Pruebas')).toBeVisible();
    await expect(page.getByText('0 INCIDENCIAS CRÍTICAS')).toBeVisible();
  });

  test('material tests live formulas compute concrete f_c and soil % GC', async ({ page }) => {
    await page.goto('/tests', { waitUntil: 'networkidle' });

    // Concrete calculation preview: load 450 kN, d=15cm (A=176.7146 cm2), target f'c=250
    await page.getByLabel(/Carga Máxima Prensa/i).fill('450');
    await expect(page.getByText('259.67 kg/cm²')).toBeVisible();
    await expect(page.getByText('CUMPLE', { exact: true })).toBeVisible();

    // Switch to Soil tab
    await page.getByRole('tab', { name: /Terracerías y Suelos/i }).click();
    await page.getByLabel(/PVS Seco Campo/i).fill('1880');
    await expect(page.getByText(/96\.41%/)).toBeVisible();
  });
});
