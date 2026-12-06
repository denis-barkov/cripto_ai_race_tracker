import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { chromium } from 'playwright';

const base = process.env.RACE_BROWSER_URL ?? 'http://127.0.0.1:4173';
const screenshotDir = '.local/screenshots';
const captureEnabled = process.env.RACE_SCREENSHOTS === '1';
const viewports = [
  { name: 'desktop', width: 1440, height: 1010 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile-large', width: 430, height: 932 },
  { name: 'mobile-small', width: 320, height: 740 },
];

test('the observatory works in both themes across viewport sizes', async t => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--no-first-run'] });
  t.after(() => browser.close());
  const screenshots = new Map();
  const capture = async (name, surface) => {
    if (captureEnabled) screenshots.set(name + '.png', await surface.screenshot({ animations: 'disabled' }));
  };
  let passed = 0;

  for (const { name, width, height } of viewports) {
    await t.test(name, async () => {
      const page = await browser.newPage({ viewport: { width, height }, colorScheme: 'light', reducedMotion: 'reduce' });
      page.setDefaultTimeout(7000);
      const errors = [];
      const outbound = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('request', request => { if (!request.url().startsWith(base + '/')) outbound.push(request.url()); });
      try {
        const response = await page.goto(base);
        assert.match(response.headers()['content-security-policy'] ?? '', /connect-src 'self'/);
        const manifest = await (await page.request.get(base + '/data/manifest.json')).json();
        if (process.env.RACE_EXPECT_MODE) assert.equal(manifest.mode, process.env.RACE_EXPECT_MODE);
        const demo = manifest.mode === 'fixture';
        const desktop = name === 'desktop';
        const chart = page.getByRole('img', { name: 'Resource comparison chart' });
        const observed = page.getByRole('button', { name: 'Observed history' });
        const future = page.getByRole('button', { name: 'Future scenarios' });
        const theme = page.locator('#theme');
        assert.equal(await theme.getAttribute('aria-label'), 'Switch to light theme');
        await page.evaluate(() => document.fonts.ready);
        assert.equal(await page.evaluate(() => [...document.fonts].some(font =>
          font.family.includes('Inter Variable') && font.status === 'loaded')), true);

        const condition = demo ? 'Defenses ahead' : 'Insufficient evidence';
        await page.getByRole('heading', { name: condition }).waitFor();
        if (demo) {
          await page.getByText('Simulated data', { exact: true }).waitFor();
          await chart.waitFor();
          assert.equal(await page.locator('#readout-capability').textContent(), '402');
        } else {
          await page.getByText('Comparable measurements unavailable').waitFor();
        }
        const checkFit = async () => {
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
          assert.equal(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), true);
        };
        await checkFit();
        if (desktop || name === 'mobile-large') await capture(name + '-dark', page);

        if (demo) {
          await page.getByRole('button', { name: '6M' }).click();
          const scrubber = page.getByRole('slider', { name: 'Inspect date' });
          assert.equal(await scrubber.getAttribute('max'), '5');
          await scrubber.press('Home');
          assert.equal(await page.locator('#readout-capability').textContent(), '265');
          await page.getByRole('button', { name: 'Reliability checkpoint' }).click();
          assert.equal(await page.locator('#readout-capability').textContent(), '344');
          await page.getByLabel('Chart date or year', { exact: true }).selectOption({ index: 5 });
          assert.equal(await page.locator('#readout-capability').textContent(), '402');
        }

        await page.getByLabel('Network', { exact: true }).selectOption('ethereum');
        await page.getByText('Ethereum account signatures', { exact: true }).waitFor();
        await page.getByRole('heading', { name: 'Flexible transaction validation' }).waitFor();
        assert.equal(await page.getByRole('heading', { name: 'Pay-to-Merkle-Root' }).count(), 0);
        if (demo) assert.equal(await page.locator('#readout-capability').textContent(), '317');

        const growth = page.locator('#quick-growth');
        const output = page.locator('#quick-result');
        const reference = await output.textContent();
        await growth.press('ArrowRight');
        assert.equal(await future.getAttribute('aria-pressed'), 'true');
        assert.equal(await page.getByRole('button', { name: 'Custom' }).getAttribute('aria-pressed'), 'true');
        await chart.waitFor();
        assert.notEqual(await output.textContent(), reference);
        await page.getByRole('button', { name: 'Rapid' }).click();
        assert.equal(await page.locator('#growth-output').textContent(), '+50% / yr');
        assert.notEqual(await output.textContent(), reference);

        const beforeActivation = await output.textContent();
        const beforeAdoption = await page.locator('#adoption-value').textContent();
        const adoptionChart = page.getByRole('img', { name: 'Hypothetical migration from start to horizon' });
        const geometry = await adoptionChart.evaluate(canvas => canvas.toDataURL());
        await page.locator('#quick-activation').press('Home');
        assert.notEqual(await page.locator('#adoption-value').textContent(), beforeAdoption);
        assert.notEqual(await adoptionChart.evaluate(canvas => canvas.toDataURL()), geometry);
        assert.equal(await output.textContent(), beforeActivation);
        const activatedAdoption = await page.locator('#adoption-value').textContent();
        await page.locator('#quick-migration').press('End');
        assert.notEqual(await page.locator('#adoption-value').textContent(), activatedAdoption);
        assert.equal(await output.textContent(), beforeActivation);
        await page.locator('#quick-reduction').press('End');
        assert.notEqual(await output.textContent(), beforeActivation);
        if (desktop || name === 'mobile-large') {
          await page.evaluate(() => window.scrollTo(0, 0));
          await capture(name + '-simulation', desktop ? page.locator('.race-panel') : page);
          if (!desktop) {
            await page.locator('#scenario-controls').scrollIntoViewIfNeeded();
            await capture('mobile-simulation-controls', page);
          }
        }

        await page.getByText('Advanced assumptions', { exact: true }).click();
        const requirement = page.locator('#quick-requirement');
        await requirement.fill('');
        assert.equal(await output.textContent(), 'Check assumptions');
        await requirement.fill('2000');
        assert.notEqual(await output.textContent(), 'Check assumptions');
        await page.getByRole('button', { name: 'Reset', exact: true }).click();
        assert.equal(await output.textContent(), reference);
        await observed.click();
        if (demo) assert.equal(await page.locator('#readout-capability').textContent(), '317');
        else await page.getByText('Comparable measurements unavailable').waitFor();

        if (demo) {
          const community = page.locator('#community');
          assert.equal(await community.getByRole('meter').count(), 3);
          await community.getByRole('img', { name: 'Daily opinion shares' }).waitFor();
          const latestTotal = await page.locator('.community-total').textContent();
          await page.getByLabel('Community day').selectOption({ index: 1 });
          assert.notEqual(await page.locator('.community-total').textContent(), latestTotal);
          await page.getByLabel('Community day').selectOption({ index: 0 });
          await page.getByText('Participation details').click();
          await page.getByText(/335 returning accounts/).waitFor();
        }
        await page.getByText('Latest development and next steps').first().click();
        await page.getByRole('link', { name: 'Ethereum Improvement Proposals' }).waitFor();
        if (desktop) await capture('defenses-and-community', page.locator('.dashboard-row'));
        await page.getByRole('link', { name: 'Chart methodology' }).click();
        assert.equal(await page.locator('#methodology').getAttribute('open'), '');
        const source = page.locator('#methodology').getByRole('link', { name: 'UK National Cyber Security Centre' });
        assert.match(await source.getAttribute('href'), /^https:\/\/www\.ncsc\.gov\.uk\//);
        assert.equal(await page.getByRole('dialog').count(), 0);

        await theme.click();
        await page.reload();
        assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
        await page.getByRole('heading', { name: condition }).waitFor();
        await checkFit();
        await future.click();
        await chart.waitFor();
        if (desktop) await capture('future-scenarios-light', page.locator('.race-panel'));
        await observed.click();
        if (desktop || name === 'mobile-large') {
          await page.evaluate(() => window.scrollTo(0, 0));
          await capture(name + '-light', page);
        }

        if (desktop) {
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
          if (demo) {
            const path = '/data/releases/' + manifest.release + '.json';
            const raw = await (await page.request.get(base + path)).json();
            const live = { ...raw, mode: 'live', community: { status: 'unconfigured' }, metrics: {} };
            delete live.demo;
            await page.route('**/data/manifest.json', route => route.fulfill({ json: { ...manifest, mode: 'live' } }));
            await page.route('**' + path, route => route.fulfill({ json: live }));
            await page.reload();
            await page.getByText('Waiting for the first survey results.').waitFor();
            await page.getByRole('heading', { name: 'Insufficient evidence' }).waitFor();
            assert.equal(await chart.isVisible(), false);
            assert.equal(await page.getByText('Simulated data', { exact: true }).isVisible(), false);
            await page.unroute('**/data/manifest.json');
            await page.unroute('**' + path);
          }
          await page.route('**/data/manifest.json', route => route.abort());
          await page.reload();
          await page.getByRole('status').filter({ hasText: 'current snapshot could not be loaded' }).waitFor();
        }

        assert.deepEqual(errors, []);
        assert.deepEqual(outbound, []);
        passed++;
      } finally { await page.close(); }
    });
  }
  if (passed === viewports.length && screenshots.size) {
    await mkdir(screenshotDir, { recursive: true });
    await Promise.all([...screenshots].map(([name, contents]) => writeFile(join(screenshotDir, name), contents)));
  }
});
