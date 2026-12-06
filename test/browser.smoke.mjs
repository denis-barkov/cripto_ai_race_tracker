import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import test from 'node:test';
import { chromium } from 'playwright';

const base = process.env.RACE_BROWSER_URL ?? 'http://127.0.0.1:4173';
const chrome = { channel: 'chrome', headless: true, args: ['--no-first-run'] };

test('desktop and mobile work on the assets-only Cloudflare preview', async t => {
  const browser = await chromium.launch(chrome);
  t.after(() => browser.close());
  for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
    await t.test(String(viewport.width), async () => {
      const page = await browser.newPage({ viewport, colorScheme: 'light', reducedMotion: 'reduce' });
      page.setDefaultTimeout(7000);
      const errors = [];
      const outbound = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('request', request => { if (!request.url().startsWith(base)) outbound.push(request.url()); });
      try {
        const response = await page.goto(base);
        assert.match(response.headers()['content-security-policy'] ?? '', /connect-src 'self'/);
        await page.getByRole('heading', { name: 'Insufficient evidence' }).waitFor();
        await page.getByText('Latest dated evidence', { exact: false }).waitFor();
        await page.getByLabel('Network', { exact: true }).selectOption('ethereum');
        await page.getByText('Ethereum account signatures', { exact: true }).waitFor();
        await page.getByRole('button', { name: 'Future scenarios' }).click();
        await page.getByRole('img', { description: /normalized resources/ }).waitFor();
        await page.getByRole('button', { name: 'Observed history' }).click();
        await page.getByText('Comparable measurements unavailable').waitFor();
        await page.getByRole('button', { name: 'Switch to dark theme' }).click();
        await page.reload();
        assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
        await page.getByRole('button', { name: 'Switch to light theme' }).click();
        await page.getByRole('button', { name: 'Launch simulator' }).focus();
        await page.keyboard.press('Enter');
        await page.getByRole('dialog').getByRole('heading', { name: 'Choose a network' }).waitFor();
        for (let step = 0; step < 4; step++) await page.getByRole('button', { name: 'Continue' }).click();
        await page.getByRole('heading', { name: /Modeled resource crossover/ }).waitFor();
        await page.getByRole('button', { name: 'Reset' }).click();
        await page.getByRole('heading', { name: 'Choose a network' }).waitFor();
        await page.keyboard.press('Escape');
        assert.equal(await page.getByRole('dialog').count(), 0);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
        assert.equal(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), true);

        const manifest = await (await page.request.get(base + '/data/manifest.json')).json();
        if (manifest.release) {
          await page.locator('#archive summary').click();
          await page.getByRole('link', { name: 'Download snapshot JSON' }).waitFor();
          const release = await page.request.get(base + '/data/releases/' + manifest.release + '.json');
          assert.equal(release.status(), 200);
          assert.match(release.headers()['cache-control'], /immutable/);
          assert.doesNotMatch(await release.text(), /respondentEmail|OPENAI_API_KEY|GOOGLE_CLIENT_SECRET/);
        }
        for (const path of ['/.env', '/runner/cli.mjs', '/api', '/private/state.json']) {
          assert.equal((await page.request.get(base + path)).status(), 404);
        }
        assert.deepEqual(errors, []);
        assert.deepEqual(outbound, []);
        if (process.env.RACE_SCREENSHOTS === '1') {
          await mkdir('.race/qa', { recursive: true });
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.screenshot({ path: '.race/qa/' + viewport.width + '.png' });
        }
        await page.route('**/data/manifest.json', route => route.abort());
        await page.reload();
        await page.getByRole('status').filter({ hasText: 'current snapshot could not be loaded' }).waitFor();
      } finally { await page.close(); }
    });
  }
});
