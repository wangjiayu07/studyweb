import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openPage } from "./cdp.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const base = "http://127.0.0.1:8765/";
const STORAGE_KEY = "xinghuo-maogai-quiz-v1";
const page = await openPage();
let step = 0;

function log(message) {
  step += 1;
  console.log(`[${String(step).padStart(2, "0")}] ${message}`);
}

async function getState() {
  return page.evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)}) || "null")`);
}

async function fresh(route = "home") {
  await page.goto(base + "?fresh=" + Date.now() + "#/home");
  await page.clearStorage();
  await page.goto(base + "?fresh=" + Date.now() + "#/" + route);
  await page.nextPaint(400);
}

async function go(route) {
  await page.evaluate(`location.hash = ${JSON.stringify("#/" + route)}`);
  await page.nextPaint(360);
}

async function currentQuestion() {
  return page.evaluate(`(() => {
    const st = JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)}));
    if (!st.session) return null;
    const q = MAOGAIGAOKAO_BANK.questions.find(x => x.id === st.session.qids[st.session.index]);
    const a = st.session.answers[q.id] || {};
    return { id: q.id, type: q.type, answer: q.answer, selected: a.selected || [], submitted: !!a.submitted, index: st.session.index, mode: st.session.mode, exam: st.session.exam };
  })()`);
}

async function clickKeys(keys) {
  for (const key of keys) {
    await page.click(`.option[data-key="${key}"]`);
  }
}

async function answerCurrent(style = "correct") {
  const q = await currentQuestion();
  let keys;
  if (style === "correct") keys = q.answer.split("");
  else {
    keys = "ABCD".split("").filter((key) => q.answer.indexOf(key) === -1);
    if (q.type === "multiple") keys = [q.answer[0], keys[0]];
    else keys = [keys[0]];
  }
  await clickKeys(keys);
  await page.click('[data-action="submit-answer"]');
  await page.nextPaint(180);
  return q;
}

async function finishPracticeWithCorrect(limit = 80) {
  let guard = 0;
  while ((await page.evaluate("location.hash")) !== "#/result" && guard < limit) {
    guard += 1;
    const q = await currentQuestion();
    if (!q) break;
    if (!q.submitted) {
      await clickKeys(q.answer.split(""));
      await page.click('[data-action="submit-answer"]');
    }
    await page.click('[data-action="next-question"]');
    await page.nextPaint(90);
  }
  assert.equal(await page.evaluate("location.hash"), "#/result", "practice should finish at the result page");
}

await page.viewport(1440, 1100);

// ---------------------------------------------------------------------------
// A. Fresh dashboard
// ---------------------------------------------------------------------------
log("Fresh home loads with 295 questions, 8 chapters and no errors");
await fresh("home");
assert.equal(await page.evaluate("document.title"), "首页 · 星火刷题");
assert.equal(await page.evaluate("document.querySelectorAll('.chapter-card').length"), 8);
assert.equal(await page.evaluate("document.querySelectorAll('.mode-card').length"), 3);
assert.equal(await page.evaluate("document.querySelectorAll('.bank-card').length"), 0);
assert.equal(await page.evaluate("document.querySelector('.nav-link[href=\"#/bank\"] .nav-badge').textContent"), "295");
assert.equal(await page.evaluate("document.documentElement.scrollWidth === document.documentElement.clientWidth"), true);
assert.equal(page.problems.length, 0);

// ---------------------------------------------------------------------------
// B. Chapter practice: select / submit / wrong book / note / favorite / persistence
// ---------------------------------------------------------------------------
log("Start chapter 1 and verify guard-free first session");
await page.click('[data-action="start-chapter"][data-chapter="1"]');
await page.nextPaint(400);
assert.equal(await page.evaluate("location.hash"), "#/quiz");
let st = await getState();
assert.equal(st.session.mode, "chapter");
assert.equal(st.session.qids.length, 35);
assert.equal(st.session.index, 0);
assert.equal(st.session.exam, false);
assert.equal(await page.evaluate("document.querySelector('[data-action=\"submit-answer\"]').disabled"), true);

log("Answer the first question incorrectly and verify feedback + wrong book");
const firstQ = await answerCurrent("wrong");
assert.equal(await page.evaluate("!!document.querySelector('.feedback.is-bad')"), true);
assert.match(await page.evaluate("document.querySelector('.feedback h3').textContent"), /回答错误/);
st = await getState();
assert.equal(st.wrongIds[0], firstQ.id);
assert.equal(st.records[firstQ.id].attempts, 1);
assert.equal(st.records[firstQ.id].lastCorrect, false);
assert.equal(await page.evaluate("document.querySelectorAll('.palette-btn.is-wrong').length"), 1);

log("Save a note, favorite the question, then reload mid-session");
await page.typeInto(".note-input", "群众路线：一切为了群众，一切依靠群众。");
st = await getState();
assert.equal(st.notes[firstQ.id], "群众路线：一切为了群众，一切依靠群众。");
await page.click('.fav-btn[data-action="toggle-favorite"]');
st = await getState();
assert.equal(st.favorites[0], firstQ.id);
assert.equal(await page.evaluate("document.querySelector('.fav-btn').getAttribute('aria-pressed')"), "true");
await page.click('[data-action="next-question"]');
await page.nextPaint(200);
assert.equal((await getState()).session.index, 1);
await page.goto(base + "?reload=" + Date.now() + "#/quiz");
await page.nextPaint(420);
st = await getState();
assert.equal(st.session.index, 1);
assert.equal(st.records[firstQ.id].attempts, 1);
assert.equal(st.wrongIds[0], firstQ.id);
assert.equal(await page.evaluate("document.querySelectorAll('.palette-btn.is-wrong').length"), 1);
assert.match(await page.evaluate("document.querySelector('.quiz-progress-row').textContent"), /第 2 \/ 35 题/);

log("Finish chapter 1 with all remaining answers correct");
await finishPracticeWithCorrect();
st = await getState();
assert.equal(st.lastResult.exam, false);
assert.equal(st.lastResult.correctCount, 34);
assert.equal(st.lastResult.total, 35);
assert.equal(st.lastResult.accuracy, 97);
assert.equal(st.wrongIds.length, 1);
assert.equal(st.wrongIds[0], firstQ.id);
assert.equal(await page.evaluate("document.querySelectorAll('.result-review .review-item').length"), 35);
assert.match(await page.evaluate("document.querySelector('.result-score strong').innerText"), /97/);
await page.screenshot(path.join(here, "screens", "result-97-1440.png"));

log("Filter result review to wrong questions");
await page.click('[data-action="set-result-filter"][data-filter="wrong"]');
await page.nextPaint(250);
assert.equal(await page.evaluate("document.querySelectorAll('.result-review .review-item').length"), 1);
assert.equal(await page.evaluate("document.querySelector('.result-review .review-item').dataset.qid"), firstQ.id);
await page.click(".result-review .review-item summary");
assert.equal(await page.evaluate("document.querySelector('.result-review .review-item').open"), true);

log("Retry the wrong question from the report and answer it correctly");
await page.click('[data-action="retry-result-wrong"]');
await page.nextPaint(350);
st = await getState();
assert.equal(st.session.mode, "wrong");
assert.deepEqual(st.session.qids, [firstQ.id]);
assert.equal(st.lastResult, null);
await answerCurrent("correct");
await page.click('[data-action="next-question"]');
await page.nextPaint(400);
st = await getState();
assert.equal(st.session, null);
assert.equal(st.wrongIds.length, 0);
assert.equal(st.lastResult.accuracy, 100);
assert.equal(await page.evaluate("!!document.querySelector('[data-action=\"retry-result-wrong\"]')"), false);

log("Wrong book is now empty; favorite survives and can be removed");
await go("wrong");
assert.match(await page.evaluate("document.querySelector('.empty-state h2').textContent"), /错题本还是空的/);
await page.screenshot(path.join(here, "screens", "wrong-empty-1440.png"));
await go("favorites");
assert.equal(await page.evaluate("document.querySelectorAll('.question-list .review-item').length"), 1);
assert.equal(await page.evaluate("document.querySelector('.question-list .review-item').dataset.qid"), firstQ.id);
assert.match(await page.evaluate("document.querySelector('.library-banner-copy').textContent"), /收藏了 1 道题/);
await page.screenshot(path.join(here, "screens", "favorites-1440.png"));
await page.click('.question-list [data-action="toggle-favorite"]');
await page.nextPaint(280);
st = await getState();
assert.equal(st.favorites.length, 0);
assert.match(await page.evaluate("document.querySelector('.empty-state h2').textContent"), /还没有收藏题目/);
assert.equal(page.problems.length, 0);

// ---------------------------------------------------------------------------
// C. Question bank: search, filters, load more, details, notes
// ---------------------------------------------------------------------------
log("Open bank: 295 questions, initial page of 16, filters and search");
await fresh("bank");
assert.equal(await page.evaluate("document.querySelectorAll('.bank-item').length"), 16);
assert.match(await page.evaluate("document.querySelector('.bank-result-summary').textContent"), /找到 295 道题/);
assert.match(await page.evaluate("document.querySelector('.bank-result-summary').textContent"), /覆盖全部 8 章/);
await page.typeInto("#bank-search", "邓小平 社会主义本质");
await page.nextPaint(180);
const searchCount = await page.evaluate("document.querySelectorAll('.bank-item').length");
assert.ok(searchCount > 0 && searchCount < 295, "keyword search should narrow the bank");
assert.match(await page.evaluate("document.querySelector('.bank-result-summary').textContent"), /已应用筛选/);
const searchTexts = await page.evaluate(
  "[...document.querySelectorAll('.bank-item')].map(e => e.textContent)"
);
assert.ok(searchTexts.every((text) => text.includes("邓小平") && text.includes("社会主义本质")));

await page.typeInto("#bank-search", "");
await page.typeInto("#bank-chapter", "1");
await page.typeInto("#bank-type", "multiple");
await page.nextPaint(180);
assert.match(await page.evaluate("document.querySelector('.bank-result-summary').textContent"), /找到 15 道题/);
assert.equal(await page.evaluate("document.querySelectorAll('.bank-item').length"), 15);
const bankIds = await page.evaluate("[...document.querySelectorAll('.bank-item')].map(e => e.dataset.qid)");
assert.ok(bankIds.every((qid) => qid.startsWith("c1-m")));

await page.click('[data-action="reset-bank-filters"]');
await page.nextPaint(180);
assert.equal(await page.evaluate("document.querySelector('#bank-search').value"), "");
assert.equal(await page.evaluate("document.querySelectorAll('.bank-item').length"), 16);
await page.click('[data-action="bank-load-more"]');
await page.nextPaint(180);
assert.equal(await page.evaluate("document.querySelectorAll('.bank-item').length"), 32);

log("Bank details show correct options; note and favorite persist");
await page.click(".bank-item summary");
assert.equal(await page.evaluate("document.querySelector('.bank-item').open"), true);
assert.equal(await page.evaluate("document.querySelector('.bank-item').querySelectorAll('.option.is-correct').length"), await page.evaluate("(() => { const id=document.querySelector('.bank-item').dataset.qid; return MAOGAIGAOKAO_BANK.questions.find(q=>q.id===id).answer.length; })()"));
const bankQid = await page.evaluate("document.querySelector('.bank-item').dataset.qid");
await page.typeInto(`.bank-item .note-input`, "错题本笔记：注意区分本质与基本特征。");
await page.click('.bank-item [data-action="toggle-favorite"]');
await page.nextPaint(180);
st = await getState();
assert.equal(st.notes[bankQid], "错题本笔记：注意区分本质与基本特征。");
assert.ok(st.favorites.includes(bankQid));
assert.equal(await page.evaluate("document.querySelector('.bank-item').open"), true, "favoriting should not collapse details");
assert.equal(await page.evaluate("document.querySelector('.bank-item [data-action=\"toggle-favorite\"] [data-fav-label]').textContent"), "取消收藏");
await page.screenshot(path.join(here, "screens", "bank-1440.png"));

log("No-result search shows friendly empty state and can be cleared");
await page.typeInto("#bank-search", "zzzz-no-question");
await page.nextPaint(160);
assert.match(await page.evaluate("document.querySelector('.empty-state h2').textContent"), /没有找到匹配的题目/);
await page.click('.empty-state [data-action="reset-bank-filters"]');
await page.nextPaint(180);
assert.equal(await page.evaluate("document.querySelectorAll('.bank-item').length"), 16);
assert.equal(page.problems.length, 0);

// ---------------------------------------------------------------------------
// D. Exam intro, active exam flow, manual submit, report/history
// ---------------------------------------------------------------------------
log("Exam intro and exam session construction");
await fresh("exam");
assert.match(await page.evaluate("document.querySelector('.subpage-head h1').textContent"), /模拟考试/);
assert.match(await page.evaluate("document.querySelector('.exam-side-card').textContent"), /还没有考试记录/);
await page.screenshot(path.join(here, "screens", "exam-intro-1440.png"));
await page.click('[data-action="start-exam"]');
await page.nextPaint(380);
st = await getState();
assert.equal(st.session.exam, true);
assert.equal(st.session.qids.length, 30);
assert.equal(st.session.qids.filter((id) => id.includes("-s")).length, 20);
assert.equal(st.session.qids.filter((id) => id.includes("-m")).length, 10);
const timeLeft = st.session.endsAt - Date.now();
assert.ok(timeLeft > 29 * 60 * 1000 && timeLeft <= 30 * 60 * 1000);
assert.match(await page.evaluate("document.querySelector('#exam-timer').textContent"), /29:5|30:00|28:5/);
assert.equal(await page.evaluate("!!document.querySelector('[data-action=\"submit-answer\"]')"), false);
await page.screenshot(path.join(here, "screens", "exam-quiz-1440.png"));

log("Exam allows changing an answer without showing correctness");
let examQ = await currentQuestion();
if (examQ.type === "single") {
  const wrongKey = "ABCD".split("").find((key) => examQ.answer.indexOf(key) === -1);
  await page.click(`.option[data-key="${wrongKey}"]`);
  assert.equal(await page.evaluate("!!document.querySelector('.feedback')"), false);
  await page.click(`.option[data-key="${examQ.answer}"]`);
} else {
  const wrongKey = "ABCD".split("").find((key) => examQ.answer.indexOf(key) === -1);
  await clickKeys([wrongKey]);
  await clickKeys([wrongKey]);
  await clickKeys(examQ.answer.split(""));
}
examQ = await currentQuestion();
assert.equal(examQ.selected.join(""), examQ.answer);
assert.equal(await page.evaluate("!!document.querySelector('.feedback')"), false);
assert.equal(await page.evaluate("document.querySelectorAll('.palette-btn.is-answered').length"), 1);

log("Jump to the last question with palette, confirm partial submit, grade exam");
await page.click('[data-action="go-question"][data-index="29"]');
await page.nextPaint(260);
assert.equal((await getState()).session.index, 29);
await page.click('[data-action="open-exam-submit"]');
assert.equal(await page.evaluate("document.querySelector('#confirm-dialog').open"), true);
assert.match(await page.evaluate("document.querySelector('#confirm-message').textContent"), /还有 29 道题未作答/);
await page.click("#confirm-cancel");
assert.equal(await page.evaluate("document.querySelector('#confirm-dialog').open"), false);
await page.click('[data-action="open-exam-submit"]');
await page.click("#confirm-ok");
await page.nextPaint(500);
assert.equal(await page.evaluate("location.hash"), "#/result");
st = await getState();
assert.equal(st.lastResult.exam, true);
assert.equal(st.lastResult.unansweredCount, 29);
assert.equal(st.lastResult.correctCount, 1);
assert.equal(st.lastResult.accuracy, 3);
assert.equal(st.examHistory.length, 1);
assert.equal(st.examHistory[0].correct, 1);
assert.equal(st.wrongIds.length, 29, "unanswered exam questions should enter the wrong book");
assert.match(await page.evaluate("document.querySelector('.result-copy h1').textContent"), /别着急/);
assert.equal(await page.evaluate("document.querySelectorAll('.result-review .review-item').length"), 30);
assert.equal(await page.evaluate("!!document.querySelector('[data-action=\"retry-result-wrong\"]')"), true);
assert.match(await page.evaluate("document.querySelector('.result-actions').textContent"), /重新组卷/);
await page.screenshot(path.join(here, "screens", "exam-result-1440.png"));

log("Exam report wrong filter shows 29 items; return to exam intro shows history");
await page.click('[data-action="set-result-filter"][data-filter="wrong"]');
await page.nextPaint(200);
assert.equal(await page.evaluate("document.querySelectorAll('.result-review .review-item').length"), 29);
await go("exam");
assert.match(await page.evaluate("document.querySelector('.exam-side-card').textContent"), /答对 1 \/ 30 题/);
assert.equal(await page.evaluate("!!document.querySelector('.exam-history-item')"), true);

log("Exam report retry builds a fresh 30-question paper");
await go("result");
await page.click('[data-action="retry-result"]');
await page.nextPaint(360);
st = await getState();
assert.equal(st.session.exam, true);
assert.equal(st.session.qids.length, 30);
assert.equal(st.session.index, 0);
assert.equal(Object.keys(st.session.answers).length, 0);

log("Expired exam auto-submits on reload");
await page.evaluate(`(() => {
  const s = JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)}));
  s.session.endsAt = Date.now() - 500;
  localStorage.setItem(${JSON.stringify(STORAGE_KEY)}, JSON.stringify(s));
})()`);
await page.goto(base + "?expired=" + Date.now() + "#/quiz");
await page.nextPaint(800);
assert.equal(await page.evaluate("location.hash"), "#/result");
st = await getState();
assert.equal(st.session, null);
assert.equal(st.lastResult.timedOut, true);
assert.match(await page.evaluate("document.querySelector('.result-copy h1').textContent"), /时间到，已自动交卷/);
assert.equal(st.examHistory.length, 2);
assert.equal(page.problems.length, 0);

// ---------------------------------------------------------------------------
// E. Data dialog, reset, and mobile layout
// ---------------------------------------------------------------------------
log("Learning data dialog opens, shows stats, and reset clears all learning data");
await go("home");
await page.click('.home-data-btn');
assert.equal(await page.evaluate("document.querySelector('#data-dialog').open"), true);
assert.match(await page.evaluate("document.querySelector('#data-dialog-body').textContent"), /本机保存/);
assert.equal(await page.evaluate("document.querySelectorAll('#data-dialog-body .data-summary > div').length"), 4);
await page.screenshot(path.join(here, "screens", "data-dialog-1440.png"));
await page.click('[data-action="request-reset"]');
assert.equal(await page.evaluate("document.querySelector('#confirm-dialog').open"), true);
await page.click("#confirm-ok");
await page.nextPaint(450);
st = await getState();
assert.equal(st.records && Object.keys(st.records).length, 0);
assert.equal(st.wrongIds.length, 0);
assert.equal(st.favorites.length, 0);
assert.equal(st.examHistory.length, 0);
assert.equal(st.session, null);
assert.equal(st.lastResult, null);
assert.equal(await page.evaluate("location.hash"), "#/home");
assert.equal(await page.evaluate("!!document.querySelector('#data-dialog').open"), false);
assert.match(await page.evaluate("document.querySelector('.hero-current-note')?.textContent || ''"), /^$/);

log("Mobile home and mobile quiz have no horizontal overflow; palette dialog works");
await page.viewport(390, 844, true);
await fresh("home");
assert.equal(await page.evaluate("document.documentElement.scrollWidth === document.documentElement.clientWidth"), true);
assert.equal(await page.evaluate("getComputedStyle(document.querySelector('.sidebar')).display"), "none");
assert.equal(await page.evaluate("getComputedStyle(document.querySelector('.mobile-nav')).display"), "grid");
await page.click('[data-action="start-chapter"][data-chapter="2"]');
await page.nextPaint(380);
assert.equal(await page.evaluate("document.documentElement.scrollWidth === document.documentElement.clientWidth"), true);
assert.notEqual(await page.evaluate("getComputedStyle(document.querySelector('.palette-mobile-btn')).display"), "none");
assert.equal(await page.evaluate("getComputedStyle(document.querySelector('.palette-card')).display"), "none");
await page.screenshot(path.join(here, "screens", "quiz-390.png"));
await page.click('[data-action="open-palette"]');
assert.equal(await page.evaluate("document.querySelector('#palette-dialog').open"), true);
assert.equal(await page.evaluate("document.querySelectorAll('#palette-dialog .palette-btn').length"), 50);
await page.screenshot(path.join(here, "screens", "palette-390.png"));
await page.click('#palette-dialog [data-action="go-question"][data-index="1"]');
await page.nextPaint(300);
assert.equal((await getState()).session.index, 1);
assert.equal(await page.evaluate("document.querySelector('#palette-dialog').open"), false);
await answerCurrent("wrong");
assert.equal(await page.evaluate("document.documentElement.scrollWidth === document.documentElement.clientWidth"), true);
await page.screenshot(path.join(here, "screens", "quiz-wrong-390.png"));
await page.click('[data-action="leave-quiz"]');
await page.nextPaint(380);
assert.equal(await page.evaluate("location.hash"), "#/home");
assert.match(await page.evaluate("document.querySelector('.hero-current-note').textContent"), /进行中/);
assert.match(await page.evaluate("document.querySelector('.hero-actions').textContent"), /继续上次练习/);
assert.equal(await page.evaluate("document.documentElement.scrollWidth === document.documentElement.clientWidth"), true);
assert.equal(page.problems.length, 0);

// Clean state so the preview starts fresh for the user.
await page.viewport(1440, 1100);
await fresh("home");
const finalState = await getState();
assert.equal(finalState === null || Object.keys(finalState.records || {}).length === 0, true);
assert.equal(finalState === null || finalState.session === null, true);
assert.equal(page.problems.length, 0);

log("ALL CHECKS PASSED");
await page.close();
