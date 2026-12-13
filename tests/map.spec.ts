import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const sample = readFileSync(new URL('../demo/before.json', import.meta.url), 'utf8');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

async function expectMapInFrame(page: Page, size: number) {
  await expect(page.locator('.inspect')).toHaveCount(size);
  await expect
    .poll(() =>
      page.locator('.map-window').evaluate((frame) => {
        const box = frame.getBoundingClientRect();
        return Array.from(
          frame.querySelectorAll('.inspect, .station-caption, .collapse-button'),
        ).every((button) => {
          const rect = button.getBoundingClientRect();
          return (
            rect.top >= box.top - 1 &&
            rect.left >= box.left - 1 &&
            rect.bottom <= box.bottom + 1 &&
            rect.right <= box.right + 1
          );
        });
      }),
    )
    .toBe(true);
}

test('map, table and property inspector use one selection and one scale', async ({ page }) => {
  await page.goto('/');
  const scan = button(page, 'Inspect Seq Scan node 1.1.1');
  const sort = button(page, 'Inspect Sort node 1.1');
  await scan.focus();
  await page.keyboard.press('ArrowRight');
  await expect(sort).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(sort).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { name: 'Sort', exact: true })).toBeVisible();
  await page.getByLabel('Operation measure').selectOption('cost');
  await expect(page.locator('.station.selected .station-value')).toHaveText('4,667.36 cost');
  await button(page, 'Table').click();
  await expect(page.locator('.plan-row.selected .row-time')).toHaveText('4,667.36 cost');
  await page.getByLabel('Operation measure').selectOption('rows');
  await button(page, 'Map').click();
  await expect(page.locator('.station.selected .station-value')).toHaveText('20 rows');
  await button(page, 'Collapse all').click();
  await page.getByRole('searchbox').fill('missing-order');
  await expect(page.locator('.search-empty')).toBeVisible();
  await page.getByRole('button', { name: /Many rows discarded/ }).click();
  await expect(scan).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('searchbox')).toHaveValue('');
  await expect(scan).toBeFocused();
});

test('recorded regional join exposes its real branches, SQL, gauges and scale controls', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/');
  await button(page, 'Regional join').click();
  await expectMapInFrame(page, 5);
  await expect(page.locator('.wire-branch')).toHaveCount(4);
  await expect(page.getByRole('heading', { name: 'Hash Join', exact: true })).toBeVisible();
  await expect(page.getByText('(o.customer_id = c.customer_id)', { exact: true })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.mouse.move(0, 0);
  await page.screenshot({ path: 'docs/regional-join.png', animations: 'disabled' });
  await button(page, 'SQL').click();
  await expect(page.locator('.statement code')).toContainText('JOIN planscope_customers');
  await button(page, 'SQL').click();
  const join = page.locator('.station.selected');
  await expect(join.locator('.station-value')).toHaveText('64.146 ms');
  const arc = await join
    .locator('.gauge-ring')
    .evaluate((el) => parseFloat((el as SVGCircleElement).style.strokeDasharray));
  expect(arc).toBeCloseTo((64.146 / 98.27) * 100, 2);
  await page.getByLabel('Operation measure').selectOption('rows');
  await expect(join.locator('.station-value')).toHaveText('160,000 rows');
  await button(page, 'Zoom in').click();
  await expect(page.locator('.map-window')).toHaveClass(/pannable/);
  await button(page, 'Fit map').click();
  await expectMapInFrame(page, 5);
  await button(page, 'Collapse Hash node 1.1.2').click();
  await expect(page.locator('.inspect')).toHaveCount(4);
  await button(page, 'Expand Hash node 1.1.2').click();
  await expectMapInFrame(page, 5);
  await page.getByLabel('Operation measure').selectOption('time');
  await page.locator('.station-caption').filter({ hasText: '1.976 ms' }).click();
  await expect(page.locator('.selected-operation')).toContainText('planscope_customers');
});

test('mobile maps fit, support branch disclosure, and keep the table readable without lateral scrolling', async ({
  page,
}) => {
  await page.goto('/');
  for (const width of [320, 390, 760, 1280, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await button(page, 'Before index').click();
    await expectMapInFrame(page, 3);
    await button(page, 'After index').click();
    await expectMapInFrame(page, 4);
    await button(page, 'Regional join').click();
    await expectMapInFrame(page, 5);
    await button(page, 'Collapse Hash Join node 1.1').click();
    await expect(page.locator('.inspect')).toHaveCount(2);
    await button(page, 'Expand all').click();
    await button(page, 'Table').click();
    expect(
      await page.locator('.tree-table').evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    await button(page, 'Map').click();
  }
});

test('selecting a comparison operation opens its actual plan and keeps the other capture for comparison', async ({
  page,
}) => {
  await page.goto('/');
  await button(page, 'Compare plans').click();
  await button(page, 'Operation count').click();
  await expect(page.locator('.series-header > strong')).toHaveText(['3', '4']);
  await page.getByRole('button', { name: /Bitmap Index Scan/ }).click();
  await expect(page.getByRole('heading', { name: 'Bitmap Index Scan', exact: true })).toBeVisible();
  await expect(page.locator('.summary-stat.execution')).toContainText('0.313 ms');
  await button(page, 'Compare plans').click();
  await expect(page.locator('.series-header > strong')).toHaveText(['0.313 ms', '21.659 ms']);
  await page
    .getByLabel('Change comparison')
    .selectOption({ label: 'Orders lookup · estimates only' });
  await expect(page.locator('.series-header > strong')).toHaveText(['0.313 ms', 'Not recorded']);
  await expect(page.getByText('Unavailable', { exact: true })).toBeVisible();
});

test('dropped JSON stays local and deleted analyses can be restored', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().startsWith('http')) requests.push(request.url());
  });
  await page.goto('/');
  await button(page, 'Import plan').click();
  const transfer = await page.evaluateHandle((input) => {
    const data = new DataTransfer();
    data.items.add(new File([input], 'payments.json', { type: 'application/json' }));
    return data;
  }, sample);
  await page.getByRole('dialog').dispatchEvent('drop', { dataTransfer: transfer });
  await expect(page.getByLabel('Analysis name')).toHaveValue('payments');
  await button(page, 'Analyze plan').click();
  await expect(page.getByRole('heading', { name: 'payments', exact: true })).toBeVisible();
  await expect(button(page, 'SQL')).toHaveCount(0);
  await button(page, 'Save').click();
  await button(page, 'Delete saved payments').click();
  await expect(button(page, 'payments')).toHaveCount(0);
  await button(page, 'Undo').click();
  await page.reload();
  await expect(button(page, 'payments')).toBeVisible();
  const origin = new URL(page.url()).origin;
  expect(requests.filter((url) => new URL(url).origin !== origin)).toEqual([]);
});
