import { openPage } from './cdp.mjs';
const page=await openPage(); const base='http://127.0.0.1:8765/';
await page.viewport(1440,1100); await page.goto(base+'?net='+Date.now()+'#/home'); await page.clearStorage(); await page.goto(base+'?net='+Date.now()+'#/home');
console.log('resources',await page.evaluate("performance.getEntriesByType('resource').map(e=>e.name)"));
console.log('external links',await page.evaluate("[...document.querySelectorAll('[src],[href]')].map(e=>e.getAttribute('src')||e.getAttribute('href')).filter(x=>/^https?:|^\\/\\//.test(x))"));
console.log('data check',await page.evaluate("(() => { const b=MAOGAIGAOKAO_BANK; return {total:b.meta.total, actual:b.questions.length, single:b.questions.filter(q=>q.type==='single').length, multiple:b.questions.filter(q=>q.type==='multiple').length, badOptions:b.questions.filter(q=>q.options.length!==4).length, badAnswers:b.questions.filter(q=>q.answer.split('').some(k=>!'ABCD'.includes(k))).length, sampleFixed:b.questions.find(q=>q.id==='c1-s03').options.map(o=>o.text)}; })()"));
await page.close();
