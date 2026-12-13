import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

async function expectNoSeriousViolations(page: import('@playwright/test').Page, name: string) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const serious = results.violations.filter(
    (violation) => violation.impact === 'critical' || violation.impact === 'serious',
  );
  expect(
    serious,
    `${name}: ${serious.map((violation) => `${violation.id} (${violation.nodes.length})`).join(', ')}`,
  ).toEqual([]);
}

test.describe('acessibilidade WCAG AA', () => {
  test('tela de ponto do funcionário', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('punch-button')).toBeVisible();
    await expectNoSeriousViolations(page, 'funcionário');
  });

  test('login do RH', async ({ page }) => {
    await page.goto('/rh/login');
    await expect(page.getByRole('heading', { name: /Acesso do RH/i })).toBeVisible();
    await expectNoSeriousViolations(page, 'login');
  });

  test('painel do RH', async ({ page }) => {
    await page.goto('/rh/login');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByRole('heading', { name: /^Olá,/ })).toBeVisible();
    await expectNoSeriousViolations(page, 'painel');
  });
});
