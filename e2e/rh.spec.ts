import { expect, test, type Page } from '@playwright/test';

async function login(page: Page) {
  await page.goto('/rh/login');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/rh\/?$/);
  await expect(page.getByRole('heading', { name: /^Olá,/ })).toBeVisible();
}

test.describe('operação do RH', () => {
  test('faz login, abre o painel e navega pelos funcionários', async ({ page }) => {
    await login(page);
    await expect(page.getByText(/Presentes hoje|Horas registradas hoje/i).first()).toBeVisible();

    await page
      .getByRole('link', { name: /Funcionários/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/rh\/funcionarios/);
    await expect(page.getByRole('heading', { name: /Funcionários/i })).toBeVisible();
    await expect(page.getByRole('row', { name: /Joana Prado/i })).toBeVisible();
  });

  test('abre o espelho, confere o selo e navega para relatórios', async ({ page }) => {
    await login(page);
    await page.goto('/rh/espelho');
    await expect(page.getByRole('heading', { name: /Espelho de ponto/i })).toBeVisible();
    await expect(page.getByText(/sem selo|selo íntegro/i).first()).toBeVisible();

    await page.goto('/rh/relatorios');
    await expect(page.getByRole('heading', { name: /Relatórios/i })).toBeVisible();
    await expect(
      page.getByText(/Horas trabalhadas|Banco de horas|Absenteísmo/i).first(),
    ).toBeVisible();
  });

  test('aprova uma solicitação pendente', async ({ page }) => {
    await login(page);
    await page.goto('/rh/solicitacoes');
    await expect(page.getByRole('heading', { name: /Solicitações/i })).toBeVisible();
    const approve = page.getByRole('button', { name: /Aprovar/i }).first();
    await expect(approve).toBeVisible();
    await approve.click();
    await page.getByRole('button', { name: 'Confirmar decisão' }).click();
    await expect(page.getByText(/Solicitação aprovada/i).first()).toBeVisible();
  });

  test('protege a área do RH sem sessão', async ({ page }) => {
    await page.goto('/rh');
    await expect(page).toHaveURL(/\/rh\/login/);
    await expect(page.getByRole('heading', { name: /Acesso do RH/i })).toBeVisible();
  });
});
