import { expect, test } from '@playwright/test';

test.describe('tela do funcionário', () => {
  test('registra ponto por nome e exibe comprovante', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('punch-button')).toBeVisible();

    await page.getByTestId('punch-button').click();
    await page.getByPlaceholder(/Buscar por nome/).fill('Joana');
    await page.locator('.employee-option').filter({ hasText: 'Joana Prado' }).click();
    await page.getByRole('button', { name: 'Confirmar' }).click();

    await expect(page.getByText('Ponto registrado').first()).toBeVisible();
    await expect(page.getByText(/Comprovante/i).first()).toBeVisible();
  });

  test('abre o espelho público e mostra a jornada do mês', async ({ page }) => {
    await page.goto('/espelho/e1');
    await expect(page.getByText('somente leitura', { exact: true })).toBeVisible();
    await expect(page.getByText(/Jornada prevista|Saldo do mês|Batidas/i).first()).toBeVisible();
    await expect(page.locator('.mirror-table tbody tr').first()).toBeVisible();
  });

  test('envia solicitação pelo navegador do funcionário', async ({ page }) => {
    await page.goto('/solicitacoes/e2');
    await page
      .getByRole('button', { name: /Nova solicitação/i })
      .first()
      .click();
    await page.getByLabel('Data').fill('2026-12-01');
    await page.getByLabel('Motivo').fill('Esqueci de registrar a saída no fim do expediente.');
    await page.getByRole('button', { name: /Enviar/i }).click();
    await expect(page.getByText(/Solicitação enviada/i).first()).toBeVisible();
  });
});
