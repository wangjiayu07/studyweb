import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openPage } from './cdp.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));
const page=await openPage();
const base='http://127.0.0.1:8765/';
await page.viewport(1440,1100);
await page.goto(base+'#/home'); await page.clearStorage(); await page.goto(base+'#/home');
await page.click('[data-action="start-chapter"][data-chapter="1"]');
console.log('hash',await page.evaluate('location.hash'));
console.log('title',await page.evaluate("document.querySelector('.quiz-heading h1')?.textContent"));
console.log('sizes',await page.evaluate("[document.documentElement.scrollWidth, document.documentElement.clientWidth]"));
await page.screenshot(path.join(here,'screens','quiz-1440.png'));
const correct=await page.evaluate("(() => { const st=JSON.parse(localStorage.getItem('xinghuo-maogai-quiz-v1')); const q=MAOGAIGAOKAO_BANK.questions.find(x=>x.id===st.session.qids[0]); return {id:q.id,answer:q.answer,type:q.type}; })()");
console.log('first',correct);
for(const k of correct.answer){ await page.click('.option[data-key="'+k+'"]'); }
await page.screenshot(path.join(here,'screens','quiz-selected-1440.png'));
await page.click('[data-action="submit-answer"]');
console.log('feedback',await page.evaluate("document.querySelector('.feedback h3')?.textContent"));
await page.screenshot(path.join(here,'screens','quiz-answered-1440.png'));
console.log('problems',page.problems);
// finish by correct answers quickly
for(let n=0;n<35;n++){
  const route=await page.evaluate('location.hash');
  if(route==='#/result') break;
  const info=await page.evaluate(`(() => { const st=JSON.parse(localStorage.getItem('xinghuo-maogai-quiz-v1')); const q=MAOGAIGAOKAO_BANK.questions.find(x=>x.id===st.session.qids[st.session.index]); return {answer:q.answer,submitted:!!st.session.answers[q.id]?.submitted}; })()`);
  if(!info.submitted){
    const keys=await page.evaluate("JSON.parse(localStorage.getItem('xinghuo-maogai-quiz-v1')).session.answers[MAOGAIGAOKAO_BANK.questions.find(x=>x.id===JSON.parse(localStorage.getItem('xinghuo-maogai-quiz-v1')).session.qids[JSON.parse(localStorage.getItem('xinghuo-maogai-quiz-v1')).session.index])?.id]?.selected || []");
    for(const k of info.answer){ await page.click('.option[data-key="'+k+'"]'); }
    await page.click('[data-action="submit-answer"]');
  }
  await page.click('[data-action="next-question"]');
}
console.log('after finish hash',await page.evaluate('location.hash'), 'result?',await page.evaluate("document.querySelector('.result-score strong')?.innerText"));
await page.screenshot(path.join(here,'screens','result-1440.png'));
console.log('problems2',page.problems);
await page.close();
