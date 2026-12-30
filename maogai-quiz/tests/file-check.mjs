import { openPage } from './cdp.mjs';
const page=await openPage();
await page.viewport(1280,900);
const fileUrl='file:///D:/dsh-work/projects/maogai-quiz/site/index.html#/home';
await page.goto(fileUrl); await page.nextPaint(500);
console.log('file title:',await page.evaluate('document.title'));
console.log('bank length:',await page.evaluate('window.MAOGAIGAOKAO_BANK?.questions?.length'));
console.log('hash:',await page.evaluate('location.hash'));
console.log('problems:',page.problems);
try { console.log('storage test:',await page.evaluate("(() => { try { localStorage.setItem('__file_test','1'); const v=localStorage.getItem('__file_test'); localStorage.removeItem('__file_test'); return v; } catch(e) { return e.name+': '+e.message; } })()")); } catch(e) { console.log('storage eval failed', e.message); }
await page.click('[data-action="start-chapter"][data-chapter="1"]'); await page.nextPaint(300);
console.log('file quiz hash:',await page.evaluate('location.hash'),'options:',await page.evaluate("document.querySelectorAll('.option').length"));
await page.screenshot('D:/dsh-work/projects/maogai-quiz/tests/screens/file-home-quiz.png');
console.log('problems2:',page.problems);
await page.close();
