// ONE GUY ONE JAR — dev harness: play a run with forced-centered sits
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1600,900'],
  defaultViewport: { width: 1600, height: 900 },
});
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

await page.goto('http://127.0.0.1:5182/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await sleep(2500);
await page.screenshot({ path: 'jg-01-title.png' });
console.log('title:', JSON.stringify(await page.evaluate(() => window.__game.phase)));

// start run
await page.evaluate(() => window.__game.start());
await sleep(600);
console.log('after start:', JSON.stringify(await page.evaluate(() => ({ phase: window.__game.phase, time: window.__game.time }))));
await page.screenshot({ path: 'jg-02-play.png' });

// force a few perfect sits
let shots = 0;
for (let i = 0; i < 4; i++) {
  await page.evaluate(() => { window.__game.forceCenter(); window.__game.sit(); });
  // wait for the impact (phase -> result)
  let st;
  for (let w = 0; w < 20; w++) {
    await sleep(120);
    st = await page.evaluate(() => ({ phase: window.__game.phase, result: window.__game.result, jarAlive: window.__game.jarAlive, score: window.__game.score, blood: window.__game.blood, stats: window.__game.stats }));
    if (st.phase === 'result') break;
  }
  console.log(`sit ${i + 1}:`, JSON.stringify(st));
  if (shots === 0) { await page.screenshot({ path: 'jg-03-shatter.png' }); shots = 1; }
  if (shots === 1) { await sleep(450); await page.screenshot({ path: 'jg-04-blood.png' }); shots = 2; }
  // stand up happens ~900ms after result; wait for phase to be play again
  for (let w = 0; w < 10; w++) { const p = await page.evaluate(() => window.__game.phase); if (p === 'play') break; await sleep(300); }
}

// one deliberate miss: offset far right
await page.evaluate(() => { window.__game.setX(0.25); window.__game.sit(); });
for (let w = 0; w < 20; w++) { await sleep(120); const p = await page.evaluate(() => window.__game.phase); if (p === 'result') break; }
await sleep(250);
console.log('miss sit:', JSON.stringify(await page.evaluate(() => ({ phase: window.__game.phase, result: window.__game.result, score: window.__game.score, stats: window.__game.stats }))));
await page.screenshot({ path: 'jg-05-miss.png' });

// end the run
await page.evaluate(() => window.__game.end());
await sleep(1500);
const over = await page.evaluate(() => ({ phase: window.__game.phase, score: window.__game.score, blood: window.__game.blood }));
console.log('over:', JSON.stringify(over));
await page.screenshot({ path: 'jg-06-over.png' });

console.log('errors:', errors.length ? errors : 'none');
await browser.close();
