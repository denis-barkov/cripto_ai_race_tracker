import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { chromium } from 'playwright';

const base = process.env.RACE_BROWSER_URL ?? 'http://127.0.0.1:4173';
const chrome = { channel: 'chrome', headless: true, args: ['--no-first-run'] };
const screenshotDir = '.local/screenshots';

test('desktop and mobile work on the assets-only Cloudflare preview', async t => {
  const browser = await chromium.launch(chrome);
  t.after(() => browser.close());
  const screenshots = new Map();
  const capture = async (name, surface) => {
    if (process.env.RACE_SCREENSHOTS === '1') screenshots.set(name, await surface.screenshot({ animations: 'disabled' }));
  };
  const viewports = [{ width: 1440, height: 1000 }, { width: 390, height: 844 }];
  let passed = 0;
  for (const viewport of viewports) {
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
        const manifest = await (await page.request.get(base + '/data/manifest.json')).json();
        if (process.env.RACE_EXPECT_MODE) assert.equal(manifest.mode, process.env.RACE_EXPECT_MODE);
        const demo = manifest.mode === 'fixture';
        const desktop = viewport.width >= 1000;
        if (demo) {
          await page.getByText('LOCAL DEMO').waitFor();
          await page.getByRole('heading', { name: 'Defenses ahead' }).waitFor();
          const chart = page.getByRole('img', { name: 'Resource comparison chart' });
          await chart.waitFor();
          assert.equal(await page.locator('#readout-capability').textContent(), '402');
          await capture(desktop ? 'desktop-dashboard.png' : 'mobile-dashboard.png', page);
          await page.getByRole('button', { name: '6M' }).click();
          const scrubber = page.getByRole('slider', { name: 'Inspect date' });
          assert.equal(await scrubber.getAttribute('max'), '5');
          await scrubber.press('Home');
          assert.equal(await page.locator('#readout-capability').textContent(), '265');
          await page.getByRole('button', { name: 'Reliability checkpoint' }).click();
          assert.equal(await page.locator('#readout-capability').textContent(), '344');
          assert.equal(await page.getByRole('meter').count(), 3);
          const latestTotal = await page.locator('.community-total').textContent();
          await page.getByLabel('Community day').selectOption({ index: 1 });
          assert.notEqual(await page.locator('.community-total').textContent(), latestTotal);
        } else {
          await page.getByRole('heading', { name: 'Insufficient evidence' }).waitFor();
          if (manifest.release) await page.getByText('Latest dated evidence', { exact: false }).waitFor();
          await capture(desktop ? 'desktop-dashboard.png' : 'mobile-dashboard.png', page);
        }
        if (desktop) await capture('defenses-and-community.png', page.locator('.dashboard-row'));
        await page.getByLabel('Network', { exact: true }).selectOption('ethereum');
        await page.getByText('Ethereum account signatures', { exact: true }).waitFor();
        if (demo) assert.equal(await page.locator('#readout-capability').textContent(), '317');
        await page.getByRole('button', { name: 'Future scenarios' }).click();
        await page.getByRole('img', { description: /normalized resources/ }).waitFor();
        const result = await page.locator('#quick-result').textContent();
        await page.getByRole('button', { name: 'Rapid' }).click();
        assert.notEqual(await page.locator('#quick-result').textContent(), result);
        if (desktop) await capture('future-scenarios.png', page.locator('.race-panel'));
        await page.locator('#quick-growth').press('ArrowRight');
        assert.equal(await page.locator('#growth-output').textContent(), '51%');
        await page.getByRole('button', { name: 'Observed history' }).click();
        if (!demo) await page.getByText('Comparable measurements unavailable').waitFor();
        await page.getByText('Research milestones and primary sources').click();
        await page.getByText('Quantum error correction below threshold').click();
        await page.getByRole('link', { name: 'Open primary source' }).waitFor();
        await page.getByRole('button', { name: 'Switch to dark theme' }).click();
        await page.reload();
        assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
        await page.getByRole('button', { name: 'Switch to light theme' }).click();
        await page.getByRole('button', { name: 'Guided simulator' }).focus();
        await page.keyboard.press('Enter');
        await page.getByRole('dialog').getByRole('heading', { name: 'Choose a network' }).waitFor();
        for (let step = 0; step < 4; step++) await page.getByRole('button', { name: 'Continue' }).click();
        await page.getByRole('heading', { name: /Modeled resource crossover/ }).waitFor();
        await page.getByRole('img', { name: /Your hypothetical capability/ }).waitFor();
        if (desktop) await capture('guided-simulator-result.png', page.getByRole('dialog'));
        await page.getByRole('button', { name: 'Reset' }).click();
        await page.getByRole('heading', { name: 'Choose a network' }).waitFor();
        await page.keyboard.press('Escape');
        assert.equal(await page.getByRole('dialog').count(), 0);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
        assert.equal(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), true);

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
        if (demo) {
          const releaseRoute = '**/data/releases/' + manifest.release + '.json';
          const release = await (await page.request.get(base + '/data/releases/' + manifest.release + '.json')).json();
          const liveManifest = { ...manifest, mode: 'live' };
          const liveRelease = { ...release, mode: 'live', community: { status: 'unconfigured' }, metrics: {} };
          delete liveRelease.demo;
          await page.route('**/data/manifest.json', route => route.fulfill({ json: liveManifest }));
          await page.route(releaseRoute, route => route.fulfill({ json: liveRelease }));
          await page.reload();
          await page.getByText('Latest dated evidence', { exact: false }).waitFor();
          await page.getByRole('heading', { name: 'Insufficient evidence' }).waitFor();
          assert.equal(await page.getByText('LOCAL DEMO').isVisible(), false);
          assert.equal(await page.getByRole('img', { name: 'Resource comparison chart' }).isVisible(), false);
          await page.unroute('**/data/manifest.json');
          await page.unroute(releaseRoute);
        }
        await page.route('**/data/manifest.json', route => route.abort());
        await page.reload();
        await page.getByRole('status').filter({ hasText: 'current snapshot could not be loaded' }).waitFor();
        passed++;
      } finally { await page.close(); }
    });
  }
  if (passed === viewports.length && screenshots.size) {
    await mkdir(screenshotDir, { recursive: true });
    await Promise.all([...screenshots].map(([name, contents]) => writeFile(join(screenshotDir, name), contents)));
  }
});
