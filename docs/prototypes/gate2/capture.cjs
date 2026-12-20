// Standalone design-artifact QA. Never starts the app or calls its API.
const { chromium } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const evidence = path.resolve(__dirname, '../../../../../EVLiter-QA-Evidence/gate2-2026-12-16');
const sizes = { desktop: [1536, 1024], tablet: [768, 1024], mobile: [390, 844] };
const result = { scope: 'Standalone Gate 2 prototype only; no application/backend verification', screenshots: [], errors: [], interactions: [] };
async function main() {
  fs.mkdirSync(evidence, { recursive: true });
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    page.on('pageerror', e => result.errors.push({ type: 'page', message: e.message }));
    page.on('console', m => { if (m.type() === 'error') result.errors.push({ type: 'console', message: m.text() }); });
    page.on('requestfailed', r => result.errors.push({ type: 'request', url: r.url(), error: r.failure()?.errorText }));
    await page.route(/^https?:/, route => { result.errors.push({ type: 'unexpected external request' }); return route.abort(); });
    await page.goto(pathToFileURL(path.join(__dirname, 'index.html')).href);
    const scenes = await page.locator('#scene option').evaluateAll(options => options.map(o => o.value));
    for (const [device, [width, height]] of Object.entries(sizes)) {
      await page.setViewportSize({ width, height });
      await page.reload();
      for (const scene of scenes) {
        await page.locator('#scene').selectOption(scene);
        await page.evaluate(() => Promise.all([...document.images].map(i => i.decode().catch(() => {}))));
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        const state = await page.evaluate(() => ({
          overflow: document.documentElement.scrollWidth > innerWidth,
          brokenImages: [...document.images].filter(i => !i.complete || !i.naturalWidth).length,
          horizontalContainers: [...document.querySelectorAll('main,section,.panel,.surface')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.className),
          recenterCovered: (() => {
            const e = document.querySelector('.map-tools button');
            if (!e) return false;
            const r = e.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            return !e.contains(top);
          })(),
        }));
        if (state.overflow || state.brokenImages || state.horizontalContainers.length || state.recenterCovered) result.errors.push({ scene, device, ...state });
        const name = `${device}-${scene}.png`;
        await page.screenshot({ path: path.join(evidence, name) });
        result.screenshots.push({ scene, device, width, height, file: name });
      }
      const check = async (name, task) => {
        try { await task(); result.interactions.push({ device, name, status: 'PASS' }); }
        catch (e) { result.interactions.push({ device, name, status: 'FAIL', message: e.message }); }
      };
      const choose = value => page.locator('#scene').selectOption(value);
      const assert = (ok, message) => { if (!ok) throw new Error(message); };
      await check('Exactly three primary destinations', async () => {
        await choose('home');
        assert(await page.locator('.nav-item:visible').count() === 3, 'Expected Home, Vehicle, Activity');
      });
      await check('Demo station cannot start live navigation', async () => {
        await choose('demo');
        assert(await page.getByRole('button', { name: 'Live directions unavailable' }).isDisabled(), 'Directions must be disabled');
        await page.getByRole('button', { name: 'Create session record', exact: true }).click();
        assert(await page.locator('#scene').inputValue() === 'checking', 'Must check station first');
        assert(await page.getByRole('button', { name: 'Checking…', exact: true }).isDisabled(), 'Pending must block submit');
        await page.getByRole('button', { name: 'Preview failure', exact: true }).click();
        assert(await page.getByRole('button', { name: 'Create session record', exact: true }).isDisabled(), 'Failed check must block creation');
      });
      await check('Explicit confirmation required before leaving review', async () => {
        await choose('review');
        await page.locator('#confirmed').uncheck();
        assert(await page.locator('[data-save]').isDisabled(), 'Unconfirmed save enabled');
        await page.locator('#confirmed').check();
        await page.locator('[data-save]').click();
        assert(await page.locator('#scene').inputValue() === 'home', 'Confirmed local preview should enter Home');
      });
      await check('Station-to-route-to-arrival continuity', async () => {
        await choose('station');
        await page.getByRole('button', { name: 'Get directions', exact: true }).click();
        await page.getByRole('button', { name: 'Start navigation', exact: true }).click();
        await page.getByRole('button', { name: 'Preview arrival state', exact: true }).click();
        await page.getByRole('button', { name: 'Create session record', exact: true }).click();
        await page.getByRole('button', { name: 'Preview pass', exact: true }).click();
        assert(await page.locator('.panel').innerText().then(t => t.includes('Example charging hub')), 'Selected station lost');
      });
      await check('Keyboard focus treatment and reduced motion', async () => {
        await choose('home');
        await page.locator('#scene').focus();
        await page.keyboard.press('Tab');
        const focus = await page.evaluate(() => ({ visible: document.activeElement.matches(':focus-visible'), width: getComputedStyle(document.activeElement).outlineWidth }));
        assert(focus.visible && focus.width === '3px', 'Missing keyboard focus ring');
        await choose('loading');
        assert(await page.locator('.spinner').evaluate(e => getComputedStyle(e).animationName) === 'none', 'Reduced motion not honored');
      });
      await check('Lookup failure cannot bypass mandatory setup', async () => {
        await choose('lookup-failed');
        assert(await page.locator('[data-go="home"],a[href="#home"]').count() === 0, 'Lookup error offers Home bypass');
        await page.getByRole('button', { name: 'Retry profile check' }).click();
        assert(await page.locator('#scene').inputValue() === 'profile-check', 'Retry must check profile');
      });
      await check('Verified zero is visually distinct from unknown', async () => {
        await choose('activity-zero');
        assert(await page.locator('.summary').innerText().then(t => t.includes('0 kWh') && t.includes('NGN 0')), 'Zero lost');
        await choose('activity-mixed');
        assert(await page.locator('.summary .unavailable').allTextContents().then(v => v.every(t => t === 'Unavailable')), 'Unknown displayed as zero');
      });
      await check('Revalidated session requires valid battery input, then ends as record', async () => {
        await choose('station');
        await page.getByRole('button', { name: 'Create session record', exact: true }).click();
        await page.getByRole('button', { name: 'Preview pass', exact: true }).click();
        await page.getByRole('button', { name: 'Create session record', exact: true }).click();
        assert(await page.locator('#scene').inputValue() === 'start', 'Empty form should not proceed');
        await page.getByLabel('Starting battery').fill('40');
        await page.getByRole('button', { name: 'Create session record', exact: true }).click();
        await page.getByRole('button', { name: 'End record', exact: true }).click();
        assert(await page.getByRole('heading', { name: 'Record ended' }).isVisible(), 'Must end app record');
      });
    }
    const luminance = hex => {
      const values = hex.match(/\w\w/g).map(v => parseInt(v, 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
      return values[0] * .2126 + values[1] * .7152 + values[2] * .0722;
    };
    result.contrast = [
      ['Primary action', 'ffffff', '08783e', 4.5], ['Body', '132622', 'ffffff', 4.5],
      ['Muted', '5d6d67', 'f5f7f5', 4.5], ['Uncertainty', '865000', 'fff4d6', 4.5],
      ['Error', 'b42318', 'fff0ed', 4.5], ['Focus', '245bc1', 'ffffff', 3],
      ['Input boundary', '7e8d85', 'ffffff', 3],
    ].map(([name, a, b, minimum]) => {
      const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
      const ratio = (light + .05) / (dark + .05);
      return { name, ratio: Number(ratio.toFixed(2)), minimum, status: ratio >= minimum ? 'PASS' : 'FAIL' };
    });
    result.errors.push(...result.contrast.filter(c => c.status === 'FAIL'));
    result.browser = await browser.version();
    result.scenes = scenes.length;
  } finally {
    await browser.close();
    fs.writeFileSync(path.join(evidence, 'results.json'), JSON.stringify(result, null, 2));
  }
  console.log(JSON.stringify({ evidence, screenshots: result.screenshots.length, errors: result.errors, interactions: result.interactions }, null, 2));
  if (result.errors.length || result.interactions.some(t => t.status !== 'PASS')) process.exitCode = 1;
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
