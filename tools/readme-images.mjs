import fs from 'node:fs';
import { chromium } from 'playwright';
import gifenc from 'gifenc';

const { GIFEncoder, quantize, applyPalette } = gifenc;
const BASE = process.env.BASE_URL ?? 'http://localhost:9000/';
const OUT = new URL('../docs/images/', import.meta.url);
const GIF_SOURCE = 'datasets/%EC%83%98%ED%94%8C/%EC%A7%91%2Chouse.png';
const GIF_WIDTH = 360;

try {
  const res = await fetch(new URL('datasets/index.json', BASE));
  if (!res.ok) throw new Error(String(res.status));
} catch {
  console.error(`${BASE} 에 사이트가 떠 있지 않습니다. 저장소 루트에서 make run 을 먼저 실행하세요.`);
  process.exit(1);
}

fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage({ viewport: { width: 760, height: 1000 }, colorScheme: 'dark' });
await page.addInitScript(() => {
  let seed = 7;
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
});

const answers = () => page.evaluate(async () => {
  const m = await import('./app.js');
  return m.round.items[m.round.index].answers;
});
const guess = async (text) => {
  await page.fill('#guess', text);
  await page.press('#guess', 'Enter');
};
const shoot = async (name) => {
  const height = await page.evaluate(() => Math.ceil(document.querySelector('main').getBoundingClientRect().bottom) + 24);
  await page.screenshot({ path: new URL(name, OUT).pathname, clip: { x: 0, y: 0, width: 760, height } });
  console.log(name);
};

await page.goto(BASE);
await page.locator('.topic').first().waitFor();
await page.waitForTimeout(500);
await shoot('start.png');

await page.click('.topic');
await page.click('#setup-counts [data-choice="custom"]');
await page.fill('#setup-value', '5');
await page.click('#setup-start');
await page.locator('#guess').waitFor();
await page.click('#sharpen');
await page.click('#sharpen');
await guess('개');
await guess('고양이');
await shoot('play.png');

const plan = [2, 'give-up', 3, 1, 5];
for (const [i, move] of plan.entries()) {
  if (i > 0) {
    await page.click('#next');
    await page.locator('#guess').waitFor({ state: 'visible' });
  }
  if (move === 'give-up') {
    await page.click('#giveup');
    await page.click('#giveup');
    continue;
  }
  for (let s = 0; s < move; s++) await page.click('#sharpen');
  await guess((await answers())[0]);
}
await page.click('#next');
await page.locator('#result-rows tr').first().waitFor();
await shoot('result.png');

const frames = await page.evaluate(async ({ src, width }) => {
  const { pixelate, loadMedia } = await import('./app.js');
  const { LEVELS, mosaicSize } = await import('./lib/quiz.mjs');
  const media = await loadMedia(src);
  const height = Math.round((width * media.height) / media.width);
  return LEVELS.map((level) => {
    const c = Object.assign(document.createElement('canvas'), { width, height });
    const g = c.getContext('2d');
    const size = mosaicSize(level, media.width, media.height);
    g.imageSmoothingEnabled = size === null;
    g.drawImage(size ? pixelate(media, size.cols, size.rows) : media.el, 0, 0, width, height);
    const label = size ? `${size.cols}×${size.rows}` : '원본';
    g.font = 'bold 20px sans-serif';
    const w = g.measureText(label).width + 20;
    g.fillStyle = 'rgba(0,0,0,.6)';
    g.beginPath(); g.roundRect(10, height - 42, w, 32, 8); g.fill();
    g.fillStyle = '#fff';
    g.fillText(label, 20, height - 19);
    return { width, height, data: Array.from(g.getImageData(0, 0, width, height).data) };
  });
}, { src: GIF_SOURCE, width: GIF_WIDTH });

const gif = GIFEncoder();
frames.forEach((f, i) => {
  const rgba = new Uint8ClampedArray(f.data);
  const palette = quantize(rgba, 256);
  gif.writeFrame(applyPalette(rgba, palette), f.width, f.height, {
    palette,
    delay: i === frames.length - 1 ? 1800 : 700,
  });
});
gif.finish();
fs.writeFileSync(new URL('demo.gif', OUT), gif.bytes());
console.log('demo.gif');

await browser.close();
