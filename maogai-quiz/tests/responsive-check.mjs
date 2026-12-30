import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openPage } from './cdp.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)); const page=await openPage(); const base='http://127.0.0.1:8765/';
for (const [w,h] of [[1280,900],[1100,900],[1024,900],[961,900],[960,900],[768,900],[320,700]]) {
  await page.viewport(w,h,w<=960);
  await page.goto(base+'?resp='+Date.now()+'#/home'); await page.clearStorage(); await page.goto(base+'?resp='+Date.now()+'#/home'); await page.nextPaint(250);
  const home=await page.evaluate(`({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth, sidebar:getComputedStyle(document.querySelector('.sidebar')).display, mnav:getComputedStyle(document.querySelector('.mobile-nav')).display, modes:getComputedStyle(document.querySelector('.mode-grid')).gridTemplateColumns, stats:getComputedStyle(document.querySelector('.stat-grid')).gridTemplateColumns})`);
  await page.click('[data-action="start-chapter"][data-chapter="1"]'); await page.nextPaint(250);
  const quiz=await page.evaluate(`({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth, card:document.querySelector('.question-card').getBoundingClientRect().width, palette:getComputedStyle(document.querySelector('.palette-card')).display, mbtn:getComputedStyle(document.querySelector('.palette-mobile-btn')).display, grid:getComputedStyle(document.querySelector('.quiz-grid')).gridTemplateColumns})`);
  console.log(w, JSON.stringify({home,quiz}));
  if(w===1100) await page.screenshot(path.join(here,'screens','quiz-1100.png'));
  if(w===320) await page.screenshot(path.join(here,'screens','home-320.png'));
}
await page.viewport(1440,1100); await page.goto(base+'?resp='+Date.now()+'#/home'); await page.clearStorage(); await page.goto(base+'?resp='+Date.now()+'#/home');
await page.close();
