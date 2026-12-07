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
      const page = await browser.newPage({ hasTouch: name.startsWith('mobile'), viewport: { width, height }, colorScheme: 'light', reducedMotion: 'reduce' });
      page.setDefaultTimeout(7000);
      const errors = [];
      const outbound = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('request', request => { if (!request.url().startsWith(base + '/') && !request.url().startsWith('blob:' + base + '/')) outbound.push(request.url()); });
      try {
        const response = await page.goto(base);
        assert.match(response.headers()['content-security-policy'] ?? '', /connect-src 'self'/);
        const manifest = await (await page.request.get(base + '/data/manifest.json')).json();
        if (process.env.RACE_EXPECT_MODE) assert.equal(manifest.mode, process.env.RACE_EXPECT_MODE);
        const demo = manifest.mode === 'fixture';
        const desktop = name === 'desktop';
        const chart = page.getByRole('img', { name: 'Resource comparison chart' });
        const observed = page.getByRole('button', { name: 'What’s happened' });
        const future = page.getByRole('button', { name: 'Future outlook' });
        const theme = page.locator('#theme');
        assert.equal(await theme.getAttribute('aria-label'), 'Switch to light theme');
        await page.evaluate(() => document.fonts.ready);
        assert.equal(await page.evaluate(() => [...document.fonts].some(font =>
          font.family.includes('Inter Variable') && font.status === 'loaded')), true);

        await chart.waitFor();
        if (demo) {
          await page.getByText('Simulated data', { exact: true }).waitFor();
          await chart.waitFor();
          assert.equal(await page.locator('#readout-capability').textContent(), '402');
        } else {
          await chart.waitFor();
          assert.equal(await future.getAttribute('aria-pressed'), 'true');
          if (desktop || name === 'mobile-large') await capture(name + '-dark', page);
          const chartHelp = page.getByText('How the chart and defense plan work', { exact: true });
          await page.getByRole('heading', { name: 'Simulate your own scenario' }).waitFor();
          assert.equal(await page.locator('#explore .info-disclosure').count(), 1);
          assert.equal(await page.locator('#chart-guide-text').isVisible(), false);
          if (name.startsWith('mobile')) await chartHelp.tap();
          else await chartHelp.press('Enter');
          await page.getByText('The pink line shows', { exact: false }).waitFor();
          await chartHelp.press('Enter');
          await observed.click();
          const history = page.getByRole('list', { name: 'Published milestones' });
          await history.getByRole('link', { name: /Bitcoin contributors propose/ }).first().waitFor();
          assert.equal(await page.locator('#published-resources').isVisible(), false);
          assert.equal(await page.locator('#explore').isVisible(), false);
          if (desktop) await capture('observed-milestones', history);
        }
        const checkFit = async () => {
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
          assert.equal(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), true);
        };
        await checkFit();
        assert.equal(await page.locator('#quick-growth').isVisible(), false);
        if (demo && (desktop || name === 'mobile-large')) await capture(name + '-dark', page);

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
        await page.getByText('How Ethereum protects accounts', { exact: true }).waitFor();
        await page.getByRole('heading', { name: 'Let Ethereum accounts use new protections' }).waitFor();
        assert.equal(await page.getByRole('heading', { name: 'Reduce exposure in certain Bitcoin transactions' }).count(), 0);
        if (demo) assert.equal(await page.locator('#readout-capability').textContent(), '317');

        const technology = page.getByRole('group', { name: 'Technology scenario' });
        const output = page.locator('#quick-result');
        const shareButton = page.locator('.race-head').getByRole('button', { name: 'Share the Current Race' });
        await technology.getByRole('button', { name: 'Conventional chips', exact: true }).click();
        await chart.waitFor();
        const horizonAtStart = await page.getByLabel('Years to explore').inputValue();
        const firstYear = await page.locator('#chart-date option').first().textContent();
        const beforeSpeedup = await page.locator('#classical-duration').textContent();
        const beforeClassical = await chart.evaluate(element => element.toDataURL());
        await page.getByText('Same speed each year', { exact: true }).waitFor();
        if (desktop) await capture('classical-simulation', page.locator('.race-body'));
        await technology.getByRole('button', { name: 'Conventional chips + AI', exact: true }).click();
        await page.getByText('No AI speedup assumed', { exact: true }).waitFor();
        assert.equal(await page.locator('#classical-duration').textContent(), beforeSpeedup);
        assert.equal(await chart.evaluate(element => element.toDataURL()), beforeClassical);
        await page.getByLabel('Assumed shortcut from AI').selectOption('1000');
        assert.notEqual(await page.locator('#classical-duration').textContent(), beforeSpeedup);
        assert.notEqual(await chart.evaluate(element => element.toDataURL()), beforeClassical);
        await page.getByText('Work needed without AI', { exact: true }).waitFor();
        assert.equal(await page.getByRole('list', { name: 'Published milestones' }).isVisible(), false);
        if (desktop) await capture('ai-research', page.locator('.race-body'));
        await shareButton.click();
        const share = page.getByRole('dialog');
        await share.getByRole('img', { name: /Conventional chips \+ AI/ }).waitFor();
        await share.getByRole('button', { name: 'Close' }).click();
        await technology.getByRole('button', { name: 'Quantum roadmap', exact: true }).click();
        await chart.waitFor();
        assert.equal(await page.getByLabel('Years to explore').inputValue(), horizonAtStart);
        assert.equal(await page.locator('#chart-date option').first().textContent(), firstYear);
        await page.getByRole('link', { name: /IBM Starling target/ }).waitFor();
        if (!demo) {
          assert.equal(await page.locator('#readout-capability').textContent(), '200');
          assert.equal(await page.locator('#readout-threshold').textContent(), '1,200');
        }
        const defaultDate = await output.textContent();
        assert.match(defaultDate, /^(?:20\d{2}|Beyond 20\d{2})/);
        const baseline = await chart.evaluate(element => element.toDataURL());
        await technology.getByRole('button', { name: 'AI-accelerated quantum' }).click();
        assert.notEqual(await chart.evaluate(element => element.toDataURL()), baseline);
        assert.match(await page.locator('#growth-output').textContent(), /^\+97(?:\.\d+)?% \/ yr$/);
        assert.equal(await page.locator('#reduction-output').textContent(), '×2');
        const beforeActivation = await output.textContent();
        const defensePlan = page.getByLabel('Defense plan');
        await defensePlan.selectOption('none');
        assert.equal(await page.locator('#adoption-value').textContent(), '0%');
        assert.equal(await page.locator('#forecast-events').getByText(/New protection starts/).count(), 0);
        assert.equal(await output.textContent(), beforeActivation);
        await defensePlan.selectOption('delayed');
        assert.equal(await output.textContent(), beforeActivation);
        await page.getByText(/20\d{2} · New protection starts/).waitFor();
        const horizon = page.getByLabel('Years to explore');
        await horizon.selectOption('25');
        const timeline = page.getByLabel('Chart date or year', { exact: true });
        const timelineYear = async option => Number((await option.textContent()).match(/\b\d{4}\b/)[0]);
        assert.equal(await timelineYear(timeline.locator('option').last()) - await timelineYear(timeline.locator('option').first()), 25);
        await horizon.selectOption('15');
        assert.equal(await output.textContent(), beforeActivation);
        await defensePlan.selectOption('timely');
        await page.getByRole('heading', { name: 'Simulate your own scenario' }).waitFor();
        const growth = page.locator('#quick-growth');
        assert.equal(await growth.isVisible(), true);
        const originalGeometry = await chart.evaluate(element => element.toDataURL());
        await growth.press('ArrowRight');
        assert.notEqual(await chart.evaluate(element => element.toDataURL()), originalGeometry);
        const customizedCrossover = await output.textContent();
        const beforeAdoption = await page.locator('#adoption-value').textContent();
        const adoptionChart = page.getByRole('img', { name: 'Estimated share using new protection over time' });
        const geometry = await adoptionChart.evaluate(element => element.toDataURL());
        await defensePlan.selectOption('custom');
        await page.locator('#quick-activation').press('Home');
        assert.notEqual(await page.locator('#adoption-value').textContent(), beforeAdoption);
        assert.notEqual(await adoptionChart.evaluate(element => element.toDataURL()), geometry);
        assert.equal(await output.textContent(), customizedCrossover);
        const activatedAdoption = await page.locator('#adoption-value').textContent();
        await page.locator('#quick-migration').press('End');
        assert.notEqual(await page.locator('#adoption-value').textContent(), activatedAdoption);
        assert.equal(await output.textContent(), customizedCrossover);
        const beforeEfficiency = await chart.evaluate(element => element.toDataURL());
        await page.locator('#quick-reduction').press('End');
        assert.notEqual(await chart.evaluate(element => element.toDataURL()), beforeEfficiency);
        if (desktop || name === 'mobile-large') {
          await page.evaluate(() => window.scrollTo(0, 0));
          await capture(name + '-simulation', desktop ? page.locator('.race-panel') : page);
          if (!desktop) {
            await page.locator('#scenario-controls').scrollIntoViewIfNeeded();
            await capture('mobile-simulation-controls', page);
          }
        }

        await page.getByText('Starting values', { exact: true }).click();
        const requirement = page.locator('#quick-requirement');
        await requirement.fill('');
        assert.equal(await chart.isVisible(), false);
        await requirement.fill('2000');
        assert.equal(await chart.isVisible(), true);
        await page.getByRole('button', { name: 'Reset custom settings', exact: true }).click();
        assert.equal(await output.textContent(), beforeActivation);
        await observed.click();
        if (demo) assert.equal(await page.locator('#readout-capability').textContent(), '317');
        else await page.getByRole('list', { name: 'Published milestones' }).waitFor();

        assert.equal(await growth.isVisible(), false);
        await page.getByLabel('Network', { exact: true }).selectOption('overview');
        await page.getByRole('heading', { name: 'Security across blockchains' }).waitFor();
        assert.equal(await chart.isVisible(), false);
        assert.equal(await output.isVisible(), false);
        assert.equal(await page.locator('#network-overview article').count(), 2);
        if (desktop) await capture('blockchain-overview', page.locator('.race-panel'));
        await page.getByLabel('Network', { exact: true }).selectOption('ethereum');
        if (demo) assert.equal(await page.locator('#readout-capability').textContent(), '317');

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
        await page.locator('#methodology summary').click();
        assert.equal(await page.locator('#methodology').getAttribute('open'), '');
        const source = page.locator('#methodology').getByRole('link', { name: 'NCSC reviews AI-assisted cryptography research' });
        assert.match(await source.getAttribute('href'), /^https:\/\/www\.ncsc\.gov\.uk\//);
        await page.getByText('Compare classical, AI and quantum computing', { exact: true }).click();
        assert.equal(await page.locator('#technology-cards article').count(), 4);
        if (desktop) await capture('race-intelligence', page.locator('#research-basis'));
        if (desktop && !demo) {
          assert.equal(await page.locator('#personal-contact').isVisible(), false);
          await page.getByText('About this view', { exact: true }).click();
          await page.getByText('Lab results, estimates and proposal dates', { exact: false }).waitFor();
        }
        await technology.getByRole('button', { name: 'Quantum roadmap', exact: true }).click();
        await shareButton.click();
        const exportImage = share.getByRole('img', { name: /Shareable race chart: AI vs. Ethereum/ });
        await exportImage.waitFor();
        const pixels = () => exportImage.evaluate(async preview => {
          await preview.decode();
          const canvas = document.createElement('canvas');
          canvas.width = preview.naturalWidth;
          canvas.height = preview.naturalHeight;
          canvas.getContext('2d').drawImage(preview, 0, 0);
          return canvas.toDataURL();
        });
        await share.getByRole('link', { name: 'Download image' }).waitFor();
        const caption = await share.getByRole('textbox', { name: 'Prepared post' }).inputValue();
        assert.match(caption, /The Crypto Race · AI vs\. Ethereum/);
        if (!demo) {
          assert.match(caption, /Data updated .*UTC/);
        }
        const publicConfig = await (await page.request.get(base + '/data/public.json')).json();
        assert.ok(caption.includes(publicConfig.site ?? base));
        for (const platform of ['X', 'LinkedIn', 'Reddit']) {
          const social = share.getByRole('link', { name: platform, exact: true });
          assert.equal(await social.getAttribute('target'), '_blank');
          assert.match(await social.getAttribute('rel'), /noopener/);
        }
        if (desktop) {
          const socialRoute = /^https:\/\/x\.com\/intent\/tweet/;
          await page.context().route(socialRoute, route => route.fulfill({ body: 'Share destination' }));
          const sourceUrl = page.url();
          const popup = page.waitForEvent('popup');
          await share.getByRole('link', { name: 'X', exact: true }).click();
          const socialPage = await popup;
          await socialPage.waitForURL(socialRoute);
          assert.equal(page.url(), sourceUrl);
          await socialPage.close();
          await page.context().unroute(socialRoute);
          const before = await pixels();
          await capture('share-roadmap', exportImage);
          await share.getByRole('button', { name: 'Close' }).click();
          await technology.getByRole('button', { name: 'AI-accelerated quantum', exact: true }).click();
          await page.getByRole('button', { name: 'Share the Current Race' }).click();
          if (!demo) await share.getByRole('img', { name: /AI-accelerated quantum/ }).waitFor();
          const after = await pixels();
          assert.notEqual(after, before);
          await capture('share-accelerated', exportImage);
        }
        await share.getByRole('button', { name: 'Close' }).click();

        await theme.click();
        await page.reload();
        assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
        await chart.waitFor();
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
          await page.route('**/data/public.json', route => route.fulfill({ json: { author: 'Test author', site: 'https://example.org/',
            linkedin: 'https://www.linkedin.com/in/example/', stripe: 'https://buy.stripe.com/example', github: 'https://github.com/example/project' } }));
          await page.reload();
          await page.getByRole('link', { name: 'Connect with Me on LinkedIn' }).waitFor();
          assert.equal(await page.locator('#stripe-link').getAttribute('href'), 'https://buy.stripe.com/example');
          assert.equal(await page.locator('#github-link').getAttribute('href'), 'https://github.com/example/project');
          await page.unroute('**/data/public.json');
          if (manifest.release) {
            const path = '/data/releases/' + manifest.release + '.json';
            const raw = await (await page.request.get(base + path)).json();
            const live = { ...raw, mode: 'live', community: { status: 'unconfigured' }, metrics: {} };
            delete live.demo;
            await page.route('**/data/manifest.json', route => route.fulfill({ json: { ...manifest, mode: 'live' } }));
            await page.route('**' + path, route => route.fulfill({ json: live }));
            await page.reload();
            await chart.waitFor();
            assert.equal(await page.locator('#published-resources').isVisible(), false);
            assert.equal(await page.locator('#community').isVisible(), false);
            assert.equal(await page.locator('#community-nav').isVisible(), false);
            await observed.click();
            assert.equal(await chart.isVisible(), false);
            assert.equal(await page.getByText('Simulated data', { exact: true }).isVisible(), false);
            const nextReleaseId = '77'.repeat(12);
            const nextReleasePath = '/data/releases/' + nextReleaseId + '.json';
            const nextScience = { ...live.science.bitcoin, observations: [{
              sourceId: 'test-lab', date: '2026-12-01', benchmark: 'secp256k1-signature-workload', capability: 300, threshold: 1200,
            }] };
            const nextEvidence = [...live.evidence, {
              id: 'test-lab', class: 'Peer-reviewed demonstration', title: 'Test result', networks: ['bitcoin'],
              date: '2026-12-01', url: 'https://example.org/lab', summary: 'Documented demonstration',
            }];
            await page.route('**' + nextReleasePath, route => route.fulfill({ json: {
              ...live, science: { ...live.science, bitcoin: nextScience }, evidence: nextEvidence,
            } }));
            await page.unroute('**/data/manifest.json');
            await page.route('**/data/manifest.json', route => route.fulfill({ json: { ...manifest, mode: 'live', release: nextReleaseId } }));
            await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
            await page.getByRole('heading', { name: 'Comparable lab results' }).waitFor();
            await chart.waitFor();
            assert.equal(await page.locator('#readout-capability').textContent(), '300');
            assert.equal(await page.locator('#readout-date a').getAttribute('href'), 'https://example.org/lab');
            await page.unroute('**' + nextReleasePath);
            await page.unroute('**/data/manifest.json');
            await page.route('**/data/manifest.json', route => route.fulfill({ json: { ...manifest, mode: 'live' } }));
            const formUrl = 'https://forms.gle/exampleForm';
            await page.unroute('**' + path);
            const configured = { ...live, community: { status: 'awaiting_results', formUrl } };
            await page.route('**' + path, route => route.fulfill({ json: configured }));
            await page.reload();
            await page.getByRole('heading', { name: 'Community pulse' }).waitFor();
            assert.equal(await page.locator('#community-nav').isVisible(), true);
            assert.equal(await page.locator('#form-link').getAttribute('href'), formUrl);
            await page.getByText('Waiting for the first survey results.').waitFor();
            await page.unroute('**' + path);
            const stale = { ...live, community: { status: 'suppressed', minimum: 10, formUrl,
              stale: true, checkedAt: '2026-12-05T12:00:00Z' } };
            await page.route('**' + path, route => route.fulfill({ json: stale }));
            await page.reload();
            await page.getByText('Waiting for at least 10 valid accounts.').waitFor();
            await page.getByText('Showing the last available update', { exact: false }).waitFor();
            await page.unroute('**/data/manifest.json');
            await page.unroute('**' + path);
          }
          await page.route('**/data/manifest.json', route => route.abort());
          await page.reload();
          await page.getByRole('status').filter({ hasText: 'current snapshot could not be loaded' }).waitFor();
          await page.getByRole('button', { name: 'Share the Current Race' }).click();
          await page.getByRole('img', { name: /Shareable race summary.*Published milestones/ }).waitFor();
          await page.getByRole('link', { name: 'Download image' }).waitFor();
          await page.getByRole('button', { name: 'Close' }).click();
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
