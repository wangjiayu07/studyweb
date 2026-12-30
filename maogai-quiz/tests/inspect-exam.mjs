import { openPage } from './cdp.mjs';
const page=await openPage(); const base='http://127.0.0.1:8765/';
await page.viewport(1440,1100);
await page.goto(base+'?inspect='+Date.now()+'#/exam');
console.log(await page.evaluate(`(() => { const f=document.querySelectorAll('.exam-fact')[2]; const s=f.querySelector('strong'); const r=s.getBoundingClientRect(); const cs=getComputedStyle(s); const rp=f.getBoundingClientRect(); return {html:f.innerHTML, strongRect:[r.x,r.y,r.width,r.height], factRect:[rp.width,rp.height], fontSize:cs.fontSize, display:cs.display, ws:cs.whiteSpace, childRects:[...s.children].map(c=>({text:c.textContent,rect:(()=>{const q=c.getBoundingClientRect();return [q.x,q.y,q.width,q.height]})()}))}; })()`));
console.log(await page.evaluate("document.querySelectorAll('.exam-fact strong')[2].innerText"));
await page.close();
