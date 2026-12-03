import fs from 'node:fs';
import { chromium } from 'playwright';

const OUT = new URL('../datasets/샘플/', import.meta.url);

function drawAll() {
  const W = 480, H = 360;
  const sky = (g, top = '#4aa3ff', bottom = '#cfeaff') => {
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, top); grad.addColorStop(1, bottom);
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
  };
  const ground = (g, y = 280, color = '#4caf50') => { g.fillStyle = color; g.fillRect(0, y, W, H - y); };
  const circle = (g, x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
  const poly = (g, pts, color) => {
    g.fillStyle = color; g.beginPath(); g.moveTo(...pts[0]);
    pts.slice(1).forEach((p) => g.lineTo(...p)); g.closePath(); g.fill();
  };
  const roundRect = (g, x, y, w, h, r, color) => { g.fillStyle = color; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };

  const scenes = {
    '집,house.png': (g) => {
      sky(g); ground(g);
      g.fillStyle = '#8d5524'; g.fillRect(300, 70, 30, 70);
      g.fillStyle = '#e4572e'; g.fillRect(140, 160, 200, 130);
      poly(g, [[120, 165], [240, 70], [360, 165]], '#6b3e26');
      g.fillStyle = '#fff3c4'; g.fillRect(165, 190, 45, 40); g.fillRect(270, 190, 45, 40);
      g.fillStyle = '#4b2e1e'; g.fillRect(222, 215, 36, 75);
    },
    '해,태양,sun.png': (g) => {
      sky(g, '#2f80ed', '#9fd3ff');
      g.strokeStyle = '#ffb703'; g.lineWidth = 14; g.lineCap = 'round';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        g.beginPath(); g.moveTo(240 + Math.cos(a) * 105, 180 + Math.sin(a) * 105);
        g.lineTo(240 + Math.cos(a) * 150, 180 + Math.sin(a) * 150); g.stroke();
      }
      circle(g, 240, 180, 85, '#ffd60a');
    },
    '나무,tree.png': (g) => {
      sky(g); ground(g, 290);
      g.fillStyle = '#7a4a24'; g.fillRect(220, 190, 40, 110);
      circle(g, 240, 140, 80, '#2d8a3e'); circle(g, 180, 175, 55, '#2d8a3e'); circle(g, 300, 175, 55, '#2d8a3e');
      circle(g, 225, 120, 30, '#3fae52');
    },
    '사과,apple.png': (g) => {
      g.fillStyle = '#fdf6e3'; g.fillRect(0, 0, W, H);
      circle(g, 205, 200, 95, '#d62828'); circle(g, 275, 200, 95, '#d62828');
      circle(g, 210, 165, 25, '#ef6f6f');
      g.fillStyle = '#5a3a1a'; g.fillRect(234, 70, 12, 50);
      g.fillStyle = '#4caf50'; g.beginPath(); g.ellipse(285, 85, 40, 18, -0.4, 0, Math.PI * 2); g.fill();
    },
    '신호등,traffic light.png': (g) => {
      g.fillStyle = '#d9ecf7'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#555'; g.fillRect(232, 250, 16, 110);
      roundRect(g, 190, 20, 100, 240, 24, '#222');
      circle(g, 240, 70, 30, '#ff3b30'); circle(g, 240, 140, 30, '#5a4a00'); circle(g, 240, 210, 30, '#0a4a1f');
    },
    '무지개,rainbow.png': (g) => {
      sky(g, '#5aa9e6', '#d6eeff');
      const colors = ['#e63946', '#f77f00', '#fcbf49', '#2a9d8f', '#277da1', '#3a0ca3', '#7209b7'];
      colors.forEach((c, i) => {
        g.strokeStyle = c; g.lineWidth = 18;
        g.beginPath(); g.arc(240, 320, 200 - i * 18, Math.PI, 0); g.stroke();
      });
      [[60, 315], [420, 315]].forEach(([x, y]) => {
        circle(g, x - 30, y, 32, '#fff'); circle(g, x + 10, y - 15, 38, '#fff'); circle(g, x + 45, y, 30, '#fff');
      });
    },
  };

  return Object.fromEntries(Object.entries(scenes).map(([file, draw]) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    draw(c.getContext('2d'));
    return [file, c.toDataURL('image/png')];
  }));
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage();
const images = await page.evaluate(drawAll);
await browser.close();

fs.mkdirSync(OUT, { recursive: true });
for (const [file, dataUrl] of Object.entries(images)) {
  fs.writeFileSync(new URL(file, OUT), Buffer.from(dataUrl.split(',')[1], 'base64'));
  console.log(file);
}
