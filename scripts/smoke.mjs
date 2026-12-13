import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const base = process.env.BASE_URL ?? 'http://localhost:5173';
const outDir = 'docs/screenshots';
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, locale: 'pt-BR' });
const page = await context.newPage();
const errors = [];
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(`console: ${message.text()}`);
});
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));

await page.goto(base, { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
await page.screenshot({ path: `${outDir}/01-funcionario-claro.png`, fullPage: true });

await page.getByTestId('punch-button').click();
await page.getByPlaceholder('Buscar por nome ou matrícula').fill('Joana');
await page.waitForTimeout(300);
await page.locator('.employee-option').filter({ hasText: 'Joana Prado' }).click();
await page.getByRole('button', { name: 'Confirmar' }).click();
await page.waitForTimeout(900);
await page.screenshot({ path: `${outDir}/02-comprovante-batida.png`, fullPage: true });
const successVisible = await page.getByText('Ponto registrado').first().isVisible();
await page.locator('.dialog-close').click();

await page.goto(`${base}/rh/login`, { waitUntil: 'networkidle' });
await page.waitForTimeout(500);
await page.screenshot({ path: `${outDir}/03-login.png`, fullPage: true });
await page.getByRole('button', { name: /Entrar/ }).click();
await page.waitForURL('**/rh');
await page.waitForTimeout(1400);
await page.screenshot({ path: `${outDir}/04-dashboard.png`, fullPage: true });

await page.goto(`${base}/rh/funcionarios`, { waitUntil: 'networkidle' });
await page.waitForTimeout(900);
await page.screenshot({ path: `${outDir}/05-funcionarios.png`, fullPage: true });

await page.goto(`${base}/rh/espelho`, { waitUntil: 'networkidle' });
await page.waitForTimeout(900);
await page.screenshot({ path: `${outDir}/06-espelho.png`, fullPage: true });

await page.goto(`${base}/rh/relatorios`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
await page.screenshot({ path: `${outDir}/07-relatorios.png`, fullPage: true });

await page.getByRole('button', { name: 'Alternar tema' }).click();
await page.waitForTimeout(400);
await page.screenshot({ path: `${outDir}/08-relatorios-escuro.png`, fullPage: true });

await page.goto(base, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
await page.screenshot({ path: `${outDir}/09-funcionario-escuro.png`, fullPage: true });

console.log(JSON.stringify({ successVisible, errors }, null, 2));
await browser.close();
