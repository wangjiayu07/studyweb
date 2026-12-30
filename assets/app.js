(function () {
  "use strict";

  const BANK = window.MAOGAIGAOKAO_BANK;
  if (!BANK) {
    document.body.innerHTML = "<p style='padding:40px;font-family:sans-serif'>题库数据未能加载，请确认 data/questions.js 与 index.html 在同一网站目录中。</p>";
    return;
  }

  const QUESTIONS = BANK.questions;
  const QMAP = new Map(QUESTIONS.map((q) => [q.id, q]));
  const CHAPTERS = BANK.meta.chapters;
  const CHMAP = new Map(CHAPTERS.map((c) => [c.id, c]));
  const TOTAL = QUESTIONS.length;
  const STORAGE_KEY = "xinghuo-maogai-quiz-v1";
  const SYNC_STORAGE_KEY = "xinghuo-maogai-sync-v1";
  const GITHUB_API = "https://api.github.com";
  const GITHUB_API_VERSION = "2022-11-28";
  const SYNC_DEBOUNCE_MS = 1200;
  const SYNC_POLL_MS = 30000;
  const DAILY_GOAL = 20;
  const EXAM_SECONDS = 30 * 60;
  const CHAPTER_SHORT = {
    1: "毛泽东思想",
    2: "新民主主义革命",
    3: "社会主义改造",
    4: "初步探索",
    5: "理论体系形成发展",
    6: "邓小平理论",
    7: "“三个代表”重要思想",
    8: "科学发展观",
  };
  const MODE_LABELS = {
    chapter: "章节练习",
    random: "随机练习",
    wrong: "错题强化",
    favorites: "收藏重练",
    exam: "模拟考试",
    custom: "专项练习",
  };
  const WEEKDAYS = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];

  const ICONS = {
    sparkle: '<path d="M12 2.8c1 4.9 3.9 7.9 8.7 9.2-4.8 1.3-7.7 4.3-8.7 9.2-1-4.9-3.9-7.9-8.7-9.2C8.1 10.7 11 7.7 12 2.8Z"/>',
    home: '<path d="M3.5 10.6 12 3.7l8.5 6.9"/><path d="M5.5 9.4v10.9h13V9.4"/><path d="M9.4 20.3v-6.1h5.2v6.1"/>',
    exam: '<rect x="4.5" y="3" width="15" height="18" rx="2.6"/><path d="M8.5 8h7M8.5 12h4"/><path d="m12.8 16.2 1.5 1.6 3.1-3.2"/>',
    book: '<path d="M4 5.5c2.8-.8 5.5-.2 8 1.6 2.5-1.8 5.2-2.4 8-1.6v13c-2.8-.8-5.5-.2-8 1.6-2.5-1.8-5.2-2.4-8-1.6v-13Z"/><path d="M12 7.1v13"/>',
    wrong: '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.6"/><path d="M4 4.2v4.4h4.4"/><path d="m9.5 9.5 5 5m0-5-5 5"/>',
    rotate: '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.6"/><path d="M4 4.2v4.4h4.4"/>',
    star: '<path d="m12 2.9 2.8 5.7 6.3.9-4.6 4.5 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L2.9 9.5l6.3-.9L12 2.9Z"/>',
    shuffle: '<path d="M3 7.5h2.8c3.9 0 4.8 9 8.8 9H21"/><path d="m18 13.5 3 3-3 3"/><path d="M3 16.5h2.8c1.4 0 2.5-1.1 3.5-2.7"/><path d="M13.8 7.5H21"/><path d="m18 4.5 3 3-3 3"/>',
    arrowRight: '<path d="M4 12h16"/><path d="m14 6 6 6-6 6"/>',
    arrowLeft: '<path d="M20 12H4"/><path d="m10 6-6 6 6 6"/>',
    arrowUpRight: '<path d="M7 17 17 7"/><path d="M8 7h9v9"/>',
    check: '<path d="m5 12.5 4.2 4.2L19 6.8"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    clock: '<circle cx="12" cy="12" r="8.6"/><path d="M12 7.5v5l3.2 1.9"/>',
    flame: '<path d="M12.3 3.2c.6 3.9 5.9 5.8 5.9 11.1a6.2 6.2 0 0 1-12.4 0c0-2.2 1-3.9 2.3-5.1.4 1.6 1.2 2.7 2.4 3.2.1-3.6.8-6.3 1.8-9.2Z"/>',
    target: '<circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="4.7"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>',
    layers: '<path d="m12 3.5 8.8 4.7L12 12.9 3.2 8.2 12 3.5Z"/><path d="m3.2 12.3 8.8 4.7 8.8-4.7"/><path d="m3.2 16.4 8.8 4.7 8.8-4.7"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M7 7l.8 12.5h8.4L17 7"/><path d="M10 11v5M14 11v5"/>',
    download: '<path d="M12 3.5v11M7.5 10.5 12 15l4.5-4.5"/><path d="M4.5 19.5h15"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    search: '<circle cx="10.7" cy="10.7" r="6.5"/><path d="m16 16 4.3 4.3"/>',
    flag: '<path d="M5 21V4.2c4.3-2.5 9 2.2 14 0v10c-5 2.2-9.7-2.5-14 0"/>',
    info: '<circle cx="12" cy="12" r="8.6"/><path d="M12 10.5v5M12 7.6v.2"/>',
    save: '<path d="M5 4h11l3 3v13H5V4Z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
    grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
    lock: '<rect x="5" y="10" width="14" height="10" rx="2.3"/><path d="M8.5 10V7.3a3.5 3.5 0 0 1 7 0V10"/>',
    compass: '<circle cx="12" cy="12" r="8.7"/><path d="m15.6 8.4-2.1 5.1-5.1 2.1 2.1-5.1 5.1-2.1Z"/>',
    cloud: '<path d="M7 18.6h10.1a4.1 4.1 0 0 0 .5-8.2A6.3 6.3 0 0 0 5.5 9.5 4.6 4.6 0 0 0 7 18.6Z"/>',
    sync: '<path d="M20 5v5h-5"/><path d="M4 19v-5h5"/><path d="M5.3 8.4A8 8 0 0 1 19 9M18.7 15.6A8 8 0 0 1 5 15"/>',
    key: '<circle cx="8" cy="15.5" r="4.3"/><path d="m11.1 12.4 8.3-8.3M16 7.5l2.5 2.5M13.5 10l2.2 2.2"/>',
  };

  function icon(name, size = 20, extraClass = "") {
    return (
      '<svg class="icon' +
      (extraClass ? " " + extraClass : "") +
      '" width="' +
      size +
      '" height="' +
      size +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      (ICONS[name] || "") +
      "</svg>"
    );
  }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function pad2(value) {
    return String(value).padStart(2, "0");
  }

  function dayKey(timestamp = Date.now()) {
    const d = new Date(timestamp);
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }

  function formatDateLong(timestamp = Date.now()) {
    const d = new Date(timestamp);
    return d.getFullYear() + "年" + (d.getMonth() + 1) + "月" + d.getDate() + "日 " + WEEKDAYS[d.getDay()];
  }

  function formatDateTime(timestamp) {
    const d = new Date(timestamp);
    return (d.getMonth() + 1) + "月" + d.getDate() + "日 " + pad2(d.getHours()) + ":" + pad2(d.getMinutes());
  }

  function formatClock(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    return pad2(Math.floor(totalSec / 60)) + ":" + pad2(totalSec % 60);
  }

  function formatDuration(seconds) {
    const totalSec = Math.max(0, Math.round(seconds));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return h > 0 ? h + ":" + pad2(m) + ":" + pad2(s) : pad2(m) + ":" + pad2(s);
  }

  function cnChapter(chapter) {
    return "一二三四五六七八"[chapter - 1];
  }

  function chapterOf(id) {
    return CHMAP.get(Number(id));
  }

  function shortChapter(id) {
    return CHAPTER_SHORT[Number(id)] || "";
  }

  function formatStem(stem) {
    return esc(stem).replace(/（\s*）/g, '<span class="stem-blank" aria-hidden="true"></span><span class="sr-only">（填空）</span>');
  }

  function formatPicked(selected) {
    return selected && selected.length ? selected.join(" ") : "未作答";
  }

  function typeLabel(q) {
    return q.type === "single" ? "单选题" : "多选题";
  }

  function locationLabel(q) {
    return "第" + cnChapter(q.chapter) + "章 " + shortChapter(q.chapter) + " · 第 " + q.number + " 题";
  }

  function shuffleCopy(list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function makeId(prefix) {
    return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
  }

  // ------------------------------------------------------------------------
  // State
  // ------------------------------------------------------------------------

  function blankState() {
    return {
      version: 1,
      records: {},
      wrongIds: [],
      favorites: [],
      notes: {},
      daily: {},
      examHistory: [],
      session: null,
      lastResult: null,
      updatedAt: 0,
    };
  }

  function normalizeState(parsed) {
    const base = blankState();
    if (!parsed || typeof parsed !== "object") return base;
    const loaded = Object.assign(base, parsed);
    if (!loaded.records || typeof loaded.records !== "object") loaded.records = {};
    if (!Array.isArray(loaded.wrongIds)) loaded.wrongIds = [];
    if (!Array.isArray(loaded.favorites)) loaded.favorites = [];
    if (!loaded.notes || typeof loaded.notes !== "object") loaded.notes = {};
    if (!loaded.daily || typeof loaded.daily !== "object") loaded.daily = {};
    if (!Array.isArray(loaded.examHistory)) loaded.examHistory = [];
    if (loaded.session && (!Array.isArray(loaded.session.qids) || !loaded.session.qids.length)) loaded.session = null;
    loaded.wrongIds = loaded.wrongIds.filter((id) => QMAP.has(id));
    loaded.favorites = loaded.favorites.filter((id) => QMAP.has(id));
    const updatedAt = Number(loaded.updatedAt);
    loaded.updatedAt = Number.isFinite(updatedAt) ? updatedAt : 0;
    return loaded;
  }

  function loadState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return blankState();
      return normalizeState(JSON.parse(raw));
    } catch (error) {
      return blankState();
    }
  }

  let state = loadState();
  let storageOk = true;
  let syncConfig = loadSyncConfig();
  let syncDebounceTimer = null;
  let syncPollTimer = null;
  let syncInFlight = false;
  let syncConnecting = false;
  let syncQueued = false;

  function writeLocalState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      storageOk = true;
    } catch (error) {
      storageOk = false;
    }
  }

  function saveState(options) {
    const opts = options || {};
    if (!opts.fromRemote) state.updatedAt = Math.max(Date.now(), (Number(state.updatedAt) || 0) + 1);
    writeLocalState();
    if (!opts.fromRemote) scheduleSync();
  }

  const ui = {
    bankQuery: "",
    bankChapter: "all",
    bankType: "all",
    bankLimit: 16,
    resultFilter: "all",
    syncDraft: null,
    syncFormError: "",
  };

  let pendingConfirm = null;
  let toastTimer = null;
  let timerHandle = null;
  let dom = {};

  const CHAPTER_TOTALS = {};
  CHAPTERS.forEach((chapter) => {
    const list = QUESTIONS.filter((q) => q.chapter === chapter.id);
    CHAPTER_TOTALS[chapter.id] = {
      total: list.length,
      single: list.filter((q) => q.type === "single").length,
      multiple: list.filter((q) => q.type === "multiple").length,
    };
  });

  function calcStreak() {
    const active = new Set(
      Object.keys(state.daily).filter((key) => {
        const entry = state.daily[key];
        return entry && Number(entry.attempts) > 0;
      })
    );
    if (!active.size) return 0;
    const cursor = new Date();
    cursor.setHours(12, 0, 0, 0);
    if (!active.has(dayKey(cursor.getTime()))) cursor.setDate(cursor.getDate() - 1);
    let count = 0;
    while (active.has(dayKey(cursor.getTime()))) {
      count += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return count;
  }

  function getStats() {
    const records = Object.values(state.records).filter((record) => record && Number(record.attempts) > 0);
    const attempts = records.reduce((sum, record) => sum + (Number(record.attempts) || 0), 0);
    const correct = records.reduce((sum, record) => sum + (Number(record.correct) || 0), 0);
    const mastered = records.filter((record) => record.lastCorrect).length;
    const today = state.daily[dayKey()] || { attempts: 0, correct: 0 };
    return {
      answered: records.length,
      mastered,
      attempts,
      correct,
      accuracy: attempts ? Math.round((correct / attempts) * 100) : 0,
      wrong: state.wrongIds.length,
      favorites: state.favorites.length,
      streak: calcStreak(),
      todayAttempts: Number(today.attempts) || 0,
      todayCorrect: Number(today.correct) || 0,
    };
  }

  function chapterStats(chapterId) {
    const totals = CHAPTER_TOTALS[chapterId] || { total: 0 };
    let answered = 0;
    let correct = 0;
    Object.keys(state.records).forEach((qid) => {
      const q = QMAP.get(qid);
      if (!q || q.chapter !== chapterId) return;
      const rec = state.records[qid];
      if (!rec || !rec.attempts) return;
      answered += 1;
      if (rec.lastCorrect) correct += 1;
    });
    return { total: totals.total, answered, correct, percent: totals.total ? Math.round((answered / totals.total) * 100) : 0 };
  }

  function recordAttempt(qid, selected, correct) {
    const previous = state.records[qid] || {
      attempts: 0,
      correct: 0,
      streak: 0,
      lastCorrect: null,
      lastSelected: [],
      lastAt: 0,
    };
    previous.attempts = (Number(previous.attempts) || 0) + 1;
    previous.correct = (Number(previous.correct) || 0) + (correct ? 1 : 0);
    previous.streak = correct ? (Number(previous.streak) || 0) + 1 : 0;
    previous.lastCorrect = !!correct;
    previous.lastSelected = selected.slice();
    previous.lastAt = Date.now();
    state.records[qid] = previous;

    state.wrongIds = state.wrongIds.filter((id) => id !== qid);
    if (!correct) state.wrongIds.unshift(qid);

    const key = dayKey();
    const today = state.daily[key] || { attempts: 0, correct: 0 };
    today.attempts = (Number(today.attempts) || 0) + 1;
    today.correct = (Number(today.correct) || 0) + (correct ? 1 : 0);
    state.daily[key] = today;
  }

  // ------------------------------------------------------------------------
  // Sessions
  // ------------------------------------------------------------------------

  function createSession(options) {
    const now = Date.now();
    return {
      id: makeId("s"),
      mode: options.mode || "custom",
      title: options.title || "专项练习",
      chapterId: options.chapterId || null,
      qids: options.qids.slice(),
      index: 0,
      answers: {},
      startedAt: now,
      exam: !!options.exam,
      endsAt: options.exam ? now + (options.timeLimitSec || EXAM_SECONDS) * 1000 : null,
    };
  }

  function buildChapterSession(chapterId) {
    const chapter = chapterOf(chapterId);
    if (!chapter) return null;
    const qids = QUESTIONS.filter((q) => q.chapter === chapterId).map((q) => q.id);
    return createSession({ mode: "chapter", title: chapter.title, chapterId, qids });
  }

  function buildRandomSession() {
    const qids = shuffleCopy(QUESTIONS.map((q) => q.id)).slice(0, 20);
    return createSession({ mode: "random", title: "随机练习", qids });
  }

  function buildWrongSession(ids) {
    const qids = (ids || state.wrongIds).filter((id) => QMAP.has(id));
    if (!qids.length) return null;
    return createSession({ mode: "wrong", title: "错题强化", qids: qids.slice() });
  }

  function buildFavoriteSession() {
    const qids = state.favorites.filter((id) => QMAP.has(id));
    if (!qids.length) return null;
    return createSession({ mode: "favorites", title: "收藏重练", qids: qids.slice() });
  }

  function buildExamSession() {
    const singles = shuffleCopy(QUESTIONS.filter((q) => q.type === "single")).slice(0, 20);
    const multiples = shuffleCopy(QUESTIONS.filter((q) => q.type === "multiple")).slice(0, 10);
    const qids = shuffleCopy(singles.concat(multiples).map((q) => q.id));
    return createSession({ mode: "exam", title: "模拟考试", qids, exam: true, timeLimitSec: EXAM_SECONDS });
  }

  function sessionQuestion(session) {
    return session ? QMAP.get(session.qids[session.index]) : null;
  }

  function sessionAnswer(session, qid) {
    return (session && session.answers[qid]) || { selected: [] };
  }

  function sessionDoneCount(session) {
    if (!session) return 0;
    return session.qids.filter((qid) => {
      const answer = session.answers[qid];
      if (!answer) return false;
      return session.exam ? (answer.selected || []).length > 0 : !!answer.submitted;
    }).length;
  }

  function countUnsubmitted(session) {
    if (!session) return 0;
    return session.qids.filter((qid) => {
      const answer = session.answers[qid];
      if (session.exam) return !answer || !(answer.selected || []).length;
      return !answer || !answer.submitted;
    }).length;
  }

  function describeSession(session) {
    if (!session) return "";
    if (session.mode === "exam") return "模拟考试";
    if (session.mode === "chapter" && session.chapterId) return "第" + cnChapter(session.chapterId) + "章 " + session.title;
    return MODE_LABELS[session.mode] || "专项练习";
  }

  function launchSession(session) {
    if (!session) return;
    if (dom.confirmDialog && dom.confirmDialog.open) dom.confirmDialog.close();
    if (dom.paletteDialog && dom.paletteDialog.open) dom.paletteDialog.close();
    state.session = session;
    state.lastResult = null;
    saveState();
    navigate("#/quiz");
  }

  function withSessionGuard(buildFn) {
    if (state.session && state.session.exam && Date.now() >= state.session.endsAt) {
      finishSession(true);
      return;
    }
    const proceed = () => {
      const next = buildFn();
      if (next) launchSession(next);
    };
    if (!state.session) {
      proceed();
      return;
    }
    openConfirm({
      title: "开始新的练习？",
      message: "当前还有一次未完成的「" + describeSession(state.session) + "」。开始新练习后，这次进度会被替换。",
      confirmLabel: "继续开始",
      onConfirm: proceed,
    });
  }

  // ------------------------------------------------------------------------
  // Routing and shell
  // ------------------------------------------------------------------------

  function currentRoute() {
    const raw = window.location.hash.replace(/^#\/?/, "").split("?")[0];
    return raw || "home";
  }

  function navigate(hash) {
    const target = hash.indexOf("#") === 0 ? hash : "#/" + hash;
    if (window.location.hash === target) {
      renderRoute({ scroll: true });
    } else {
      window.location.hash = target;
    }
  }

  function renderShell() {
    dom.app.innerHTML =
      '<aside class="sidebar" id="sidebar"></aside>' +
      '<div class="page-wrap">' +
      '<header class="mobile-header" id="mobile-header"></header>' +
      '<main class="main" id="main" tabindex="-1"></main>' +
      "</div>" +
      '<nav class="mobile-nav" id="mobile-nav" aria-label="移动端主导航"></nav>';
    dom.sidebar = document.getElementById("sidebar");
    dom.mobileHeader = document.getElementById("mobile-header");
    dom.mobileNav = document.getElementById("mobile-nav");
    dom.main = document.getElementById("main");
  }

  function activeNav(route) {
    const session = state.session;
    const result = state.lastResult;
    if (route === "home") return "home";
    if (route === "bank") return "bank";
    if (route === "wrong") return "wrong";
    if (route === "favorites") return "favorites";
    if (route === "exam") return "exam";
    if (route === "quiz" && session) {
      if (session.mode === "exam") return "exam";
      if (session.mode === "wrong") return "wrong";
      if (session.mode === "favorites") return "favorites";
      return "home";
    }
    if (route === "result" && result) {
      if (result.exam) return "exam";
      if (result.mode === "wrong") return "wrong";
      if (result.mode === "favorites") return "favorites";
      return "home";
    }
    return "";
  }

  function renderChrome(route) {
    const active = activeNav(route);
    const stats = getStats();
    const todayPercent = clamp(Math.round((stats.todayAttempts / DAILY_GOAL) * 100), 0, 100);
    const focusText =
      stats.todayAttempts >= DAILY_GOAL
        ? "今日目标已达成，保持这份手感。"
        : stats.todayAttempts === 0
          ? "从第一题开始，给今天一个好开头。"
          : "再答 " + (DAILY_GOAL - stats.todayAttempts) + " 题，完成今日小目标。";

    const navItem = (key, href, label, iconName, badge) =>
      '<a class="nav-link' +
      (active === key ? " is-active" : "") +
      '" href="' +
      href +
      '"' +
      (active === key ? ' aria-current="page"' : "") +
      ">" +
      icon(iconName, 19) +
      "<span>" +
      label +
      "</span>" +
      (badge !== undefined && badge !== null ? '<span class="nav-badge">' + badge + "</span>" : "") +
      "</a>";

    dom.sidebar.innerHTML =
      '<a class="brand" href="#/home" aria-label="星火刷题首页">' +
      '<span class="brand-mark">' +
      icon("sparkle", 27) +
      "</span>" +
      '<span class="brand-text"><strong>星火刷题</strong><small>毛概 · 选择题专项</small></span>' +
      "</a>" +
      '<div class="side-label">学 习</div>' +
      '<nav class="side-nav" aria-label="主导航">' +
      navItem("home", "#/home", "首页", "home") +
      navItem("exam", "#/exam", "模拟考试", "exam") +
      navItem("bank", "#/bank", "全部题库", "book", TOTAL) +
      "</nav>" +
      '<div class="side-label">巩 固</div>' +
      '<nav class="side-nav" aria-label="复习导航">' +
      navItem("wrong", "#/wrong", "错题本", "wrong", stats.wrong) +
      navItem("favorites", "#/favorites", "收藏夹", "star", stats.favorites) +
      "</nav>" +
      '<div class="side-spacer"></div>' +
      '<div class="side-focus">' +
      '<div class="side-focus-head"><span>今日练习</span>' +
      icon("sparkle", 16) +
      "</div>" +
      '<span class="side-focus-number">' +
      stats.todayAttempts +
      " <small>/ " +
      DAILY_GOAL +
      " 题</small></span>" +
      '<div class="side-focus-bar"><span style="width:' +
      todayPercent +
      '%"></span></div>' +
      "<p>" +
      focusText +
      "</p>" +
      "</div>" +
      '<div class="side-foot">' +
      '<button type="button" class="text-link-btn" data-action="open-data">' +
      icon("chart", 13) +
      "学习数据</button>" +
      '<button type="button" class="text-link-btn sync-link" data-action="open-sync" data-sync-button>' +
      syncDotHtml() +
      "云同步</button>" +
      "</div>";

    dom.mobileHeader.innerHTML =
      '<a class="mobile-brand" href="#/home" aria-label="星火刷题首页">' +
      '<span class="brand-mark">' +
      icon("sparkle", 21) +
      "</span>" +
      "<strong>星火刷题</strong><small>毛概选择题</small>" +
      "</a>" +
      '<span class="mobile-header-actions">' +
      '<button type="button" class="mobile-header-note" data-action="open-sync" data-sync-button>' +
      icon("cloud", 14) +
      "<span>云同步</span>" +
      syncDotHtml() +
      "</button>" +
      '<button type="button" class="mobile-header-note" data-action="open-data" aria-label="查看学习数据">' +
      icon("chart", 14) +
      "<span>学习数据</span></button>" +
      "</span>";

    const mobileItem = (key, href, label, iconName) =>
      '<a class="mobile-nav-item' +
      (active === key ? " is-active" : "") +
      '" href="' +
      href +
      '"' +
      (active === key ? ' aria-current="page"' : "") +
      ">" +
      icon(iconName, 21) +
      "<span>" +
      label +
      "</span>" +
      (key === "wrong" && stats.wrong > 0 ? '<span class="mobile-nav-badge">' + stats.wrong + "</span>" : "") +
      (key === "favorites" && stats.favorites > 0 ? '<span class="mobile-nav-badge">' + stats.favorites + "</span>" : "") +
      "</a>";

    dom.mobileNav.innerHTML =
      mobileItem("home", "#/home", "首页", "home") +
      mobileItem("exam", "#/exam", "考试", "exam") +
      mobileItem("bank", "#/bank", "题库", "book") +
      mobileItem("wrong", "#/wrong", "错题", "wrong") +
      mobileItem("favorites", "#/favorites", "收藏", "star");
    updateSyncIndicators();
  }

  function clearTimer() {
    if (timerHandle) {
      window.clearInterval(timerHandle);
      timerHandle = null;
    }
  }

  function setupTimer() {
    clearTimer();
    const session = state.session;
    if (!session || !session.exam) return;
    const tick = () => {
      if (!state.session || state.session.id !== session.id || !state.session.exam) {
        clearTimer();
        return;
      }
      const remaining = Math.max(0, state.session.endsAt - Date.now());
      const el = document.getElementById("exam-timer");
      if (el) {
        el.innerHTML = icon("clock", 16) + "<span>" + formatClock(remaining) + "</span>";
        el.classList.toggle("is-urgent", remaining <= 5 * 60 * 1000);
      }
      if (remaining <= 0) {
        clearTimer();
        finishSession(true);
      }
    };
    tick();
    timerHandle = window.setInterval(tick, 500);
  }

  function renderRoute(options) {
    const opts = options || {};
    clearTimer();
    let route = currentRoute();
    const validRoutes = ["home", "bank", "wrong", "favorites", "exam", "quiz", "result"];

    if (validRoutes.indexOf(route) === -1) {
      route = "home";
      try {
        window.history.replaceState(null, "", "#/home");
      } catch (error) {
        window.location.hash = "#/home";
      }
    }
    if (route === "quiz" && !state.session) {
      route = "home";
      try {
        window.history.replaceState(null, "", "#/home");
      } catch (error) {
        window.location.hash = "#/home";
      }
    }
    if (route === "result" && !state.lastResult) {
      route = "home";
      try {
        window.history.replaceState(null, "", "#/home");
      } catch (error) {
        window.location.hash = "#/home";
      }
    }
    if (route === "quiz" && state.session && state.session.exam && Date.now() >= state.session.endsAt) {
      finishSession(true);
      return;
    }

    let html = "";
    let pageTitle = "首页";
    if (route === "home") {
      html = renderHomeView();
    } else if (route === "quiz") {
      html = renderQuizView();
      pageTitle = MODE_LABELS[state.session.mode] || "刷题";
    } else if (route === "result") {
      html = renderResultView();
      pageTitle = "练习报告";
    } else if (route === "wrong") {
      html = renderLibraryView("wrong");
      pageTitle = "错题本";
    } else if (route === "favorites") {
      html = renderLibraryView("favorites");
      pageTitle = "收藏夹";
    } else if (route === "bank") {
      html = renderBankView();
      pageTitle = "全部题库";
    } else if (route === "exam") {
      html = renderExamView();
      pageTitle = "模拟考试";
    }

    document.title = pageTitle + " · 星火刷题";
    dom.main.innerHTML = '<div class="main-inner">' + html + "</div>";
    renderChrome(route);
    if (route === "quiz" && state.session && state.session.exam) setupTimer();
    if (opts.scroll !== false) window.scrollTo(0, 0);
  }

  function refreshPreserveScroll() {
    const y = window.scrollY;
    renderRoute({ scroll: false });
    window.scrollTo(0, y);
  }

  // ------------------------------------------------------------------------
  // Small UI pieces
  // ------------------------------------------------------------------------

  function showToast(message, tone) {
    if (!dom.toast) return;
    dom.toast.textContent = message;
    dom.toast.classList.remove("is-error");
    if (tone === "error") dom.toast.classList.add("is-error");
    dom.toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      dom.toast.classList.remove("is-visible");
    }, 2800);
  }

  function openConfirm(options) {
    pendingConfirm = options.onConfirm || null;
    dom.confirmTitle.textContent = options.title || "请确认";
    dom.confirmMessage.textContent = options.message || "";
    dom.confirmOk.textContent = options.confirmLabel || "确定";
    dom.confirmOk.className = "btn " + (options.danger ? "btn-danger" : "btn-primary");
    dom.confirmCancel.textContent = options.cancelLabel || "取消";
    dom.confirmSymbol.className = "modal-symbol" + (options.danger ? " is-danger" : "");
    dom.confirmSymbol.innerHTML = icon(options.danger ? "trash" : "compass", 23);
    if (!dom.confirmDialog.open) dom.confirmDialog.showModal();
  }

  function closeAllDialogs() {
    [dom.confirmDialog, dom.paletteDialog, dom.dataDialog, dom.syncDialog].forEach((dialog) => {
      if (dialog && dialog.open) dialog.close();
    });
  }

  function renderNoteBox(qid, context) {
    const value = state.notes[qid] || "";
    const inputId = "note-" + context + "-" + qid;
    return (
      '<div class="note-box">' +
      '<label class="note-head" for="' +
      inputId +
      '"><span>我的笔记</span><small data-note-status>' +
      (value ? "已保存" : "仅保存在本机") +
      "</small></label>" +
      '<textarea id="' +
      inputId +
      '" class="note-input" data-note-input data-qid="' +
      qid +
      '" rows="2" placeholder="写下这道题的记忆点或易错点…">' +
      esc(value) +
      "</textarea>" +
      "</div>"
    );
  }

  function optionHtml(q, key, selected, submitted, interactive) {
    const isSelected = selected.indexOf(key) !== -1;
    const isCorrectAnswer = q.answer.indexOf(key) !== -1;
    let cls = "option";
    if (isSelected) cls += " is-selected";
    if (submitted) {
      if (isCorrectAnswer) cls += " is-correct";
      else if (isSelected) cls += " is-wrong";
      cls += " is-locked";
    }
    let flag = "";
    let stateIcon = "";
    if (submitted) {
      const isPartialMultiple = q.type === "multiple" && selected.length > 0 && selected.slice().sort().join("") !== q.answer;
      if (isCorrectAnswer) {
        flag =
          '<span class="option-flag">' +
          (isSelected ? "你的选择" : isPartialMultiple ? "漏选" : "正确答案") +
          "</span>";
        stateIcon = '<span class="option-state">' + icon("check", 16) + "</span>";
      } else if (isSelected) {
        flag = '<span class="option-flag">你的选择</span>';
        stateIcon = '<span class="option-state">' + icon("x", 15) + "</span>";
      }
    }
    const text = q.options.find((option) => option.key === key).text;
    if (interactive) {
      return (
        '<button type="button" class="' +
        cls +
        '" data-action="select-option" data-key="' +
        key +
        '" aria-pressed="' +
        (isSelected ? "true" : "false") +
        '"' +
        (submitted ? " disabled" : "") +
        ">" +
        '<span class="option-key">' +
        key +
        '</span><span class="option-text">' +
        esc(text) +
        "</span>" +
        flag +
        stateIcon +
        "</button>"
      );
    }
    return (
      '<div class="' +
      cls +
      '">' +
      '<span class="option-key">' +
      key +
      '</span><span class="option-text">' +
      esc(text) +
      "</span>" +
      flag +
      stateIcon +
      "</div>"
    );
  }

  function optionsHtml(q, selected, submitted, interactive) {
    return (
      '<div class="options" role="group" aria-label="选项">' +
      q.options.map((option) => optionHtml(q, option.key, selected, submitted, interactive)).join("") +
      "</div>"
    );
  }

  function answerRevealHtml(q) {
    const correctOptions = q.answer.split("").map((key) => {
      const option = q.options.find((item) => item.key === key);
      return '<p class="answer-option"><span>' + key + ".</span>" + esc(option.text) + "</p>";
    });
    return (
      '<div class="answer-reveal">' +
      '<span class="answer-reveal-label">正确选项</span>' +
      correctOptions.join("") +
      '<div class="answer-meta"><span>知识定位：' +
      esc(locationLabel(q)) +
      "</span><span>答案据原始题库</span></div>" +
      "</div>"
    );
  }

  function feedbackHtml(q, answer) {
    const correct = !!answer.correct;
    const selected = answer.selected || [];
    const message = correct
      ? "你的选择与正确答案一致。"
      : "你选择了 <strong>" + formatPicked(selected) + "</strong>，正确答案是 <strong>" + q.answer.split("").join(" ") + "</strong>。";
    return (
      '<div class="feedback ' +
      (correct ? "is-ok" : "is-bad") +
      '" role="status">' +
      '<span class="feedback-icon">' +
      icon(correct ? "check" : "x", 18) +
      "</span>" +
      '<div class="feedback-body">' +
      "<h3>" +
      (correct ? "回答正确" : "回答错误") +
      "<small>" +
      (correct ? "识记准确，继续保持。" : "把正确答案记下来，下次就不会错。") +
      "</small></h3>" +
      '<p class="feedback-summary">' +
      message +
      "</p>" +
      answerRevealHtml(q) +
      "</div></div>"
    );
  }

  function favoriteButtonHtml(qid, active, extraClass) {
    return (
      '<button type="button" class="' +
      (extraClass || "fav-btn") +
      (active ? " is-active" : "") +
      '" data-action="toggle-favorite" data-qid="' +
      qid +
      '" aria-pressed="' +
      (active ? "true" : "false") +
      '" aria-label="' +
      (active ? "取消收藏本题" : "收藏本题") +
      '" title="' +
      (active ? "取消收藏" : "收藏本题") +
      '">' +
      icon("star", 18) +
      "</button>"
    );
  }

  function chapterTruncatedName(chapterId) {
    return CHAPTER_SHORT[chapterId] || chapterOf(chapterId).title;
  }

  // ------------------------------------------------------------------------
  // Home
  // ------------------------------------------------------------------------

  function renderHomeView() {
    const stats = getStats();
    const answeredPercent = Math.round((stats.answered / TOTAL) * 100);
    const active = state.session;
    const activeDone = active ? sessionDoneCount(active) : 0;
    const syncFootnote = isSyncEnabled()
      ? "学习记录保存在本机并自动同步到 GitHub 私有仓库"
      : "学习记录仅保存在当前浏览器";
    const hour = new Date().getHours();
    const greeting = hour < 5 ? "夜深了" : hour < 11 ? "上午好" : hour < 13 ? "中午好" : hour < 18 ? "下午好" : "晚上好";
    const activeName =
      active && active.mode === "chapter" && active.chapterId
        ? "第" + cnChapter(active.chapterId) + "章 · " + shortChapter(active.chapterId)
        : active
          ? MODE_LABELS[active.mode] || "练习"
          : "";
    const heroPrimary = active
      ? '<a class="btn btn-light btn-lg" href="#/quiz">' +
        icon(active.exam ? "exam" : "arrowRight", 18) +
        (active.exam ? "继续模拟考试" : "继续上次练习") +
        "</a>"
      : '<button type="button" class="btn btn-light btn-lg" data-action="start-random">' +
        icon("shuffle", 18) +
        "开始今日练习" +
        icon("arrowRight", 17) +
        "</button>";
    const activeNote = active
      ? '<div class="hero-current-note"><i></i>进行中 · ' +
        esc(activeName) +
        " · 已答 " +
        activeDone +
        " / " +
        active.qids.length +
        " 题</div>"
      : "";

    const ringRadius = 66;
    const ringCirc = 2 * Math.PI * ringRadius;
    const ringOffset = ringCirc * (1 - answeredPercent / 100);

    const statDefs = [
      {
        label: "累计作答",
        value: stats.attempts,
        unit: "次",
        iconName: "layers",
        tone: "red",
        note: "覆盖 " + stats.answered + " / " + TOTAL + " 道题",
      },
      {
        label: "正确率",
        value: stats.attempts ? stats.accuracy : 0,
        unit: "%",
        iconName: "target",
        tone: "green",
        note: stats.attempts ? "累计答对 " + stats.correct + " 次" : "答题后自动统计",
      },
      {
        label: "连续学习",
        value: stats.streak,
        unit: "天",
        iconName: "flame",
        tone: "amber",
        note: stats.streak > 0 ? "保持节奏，每天进步一点" : "完成今日练习，点亮连续记录",
      },
      {
        label: "错题待巩固",
        value: stats.wrong,
        unit: "题",
        iconName: "wrong",
        tone: "blue",
        note: stats.wrong > 0 ? "答对后自动移出错题本" : "当前没有待复习错题",
      },
    ];

    const statsHtml = statDefs
      .map(
        (item) =>
          '<div class="stat-card">' +
          '<div class="stat-head"><span class="stat-label">' +
          item.label +
          '</span><span class="stat-icon icon-tone-' +
          item.tone +
          '">' +
          icon(item.iconName, 17) +
          "</span></div>" +
          '<div class="stat-value">' +
          item.value +
          "<small>" +
          item.unit +
          "</small></div>" +
          '<p class="stat-note">' +
          item.note +
          "</p></div>"
      )
      .join("");

    const wrongNote = stats.wrong > 0 ? "把做错的题再练一遍，把易错点变成得分点。" : "目前没有错题，保持这份手感。";
    const modeHtml =
      '<section aria-labelledby="quick-title">' +
      '<div class="section-head"><div><p class="eyebrow">QUICK START</p><h2 id="quick-title">快捷练习</h2></div></div>' +
      '<div class="mode-grid">' +
      '<button type="button" class="mode-card" data-action="start-random">' +
      '<span class="mode-icon icon-tone-amber">' +
      icon("shuffle", 21) +
      "</span>" +
      '<span class="mode-copy"><h3>随机练习 <small>20 题</small></h3><p>打乱章节顺序，随机抽题保持手感。</p></span>' +
      '<span class="mode-arrow">' +
      icon("arrowUpRight", 15) +
      "</span></button>" +
      '<a class="mode-card" href="#/exam">' +
      '<span class="mode-icon icon-tone-blue">' +
      icon("exam", 21) +
      "</span>" +
      '<span class="mode-copy"><h3>模拟考试 <small>30 题 · 30 分钟</small></h3><p>20 道单选 + 10 道多选，交卷后统一评分。</p></span>' +
      '<span class="mode-arrow">' +
      icon("arrowUpRight", 15) +
      "</span></a>" +
      '<button type="button" class="mode-card" data-action="start-wrong">' +
      '<span class="mode-icon icon-tone-red">' +
      icon("wrong", 21) +
      "</span>" +
      '<span class="mode-copy"><h3>错题强化 <small>' +
      stats.wrong +
      " 题待复习</small></h3><p>" +
      wrongNote +
      "</p></span>" +
      '<span class="mode-arrow">' +
      icon("arrowUpRight", 15) +
      "</span></button>" +
      "</div></section>";

    const chaptersHtml = CHAPTERS.map(renderChapterCard).join("");

    return (
      '<section class="home-view">' +
      '<header class="home-greeting">' +
      '<div><p class="date-line">' +
      icon("clock", 14) +
      "<span>" +
      formatDateLong() +
      "</span>" +
      "<h1>" +
      greeting +
      "，<em>同学</em></h1></div>" +
      '<div class="home-head-actions">' +
      '<button type="button" class="btn btn-soft btn-sm home-sync-btn" data-action="open-sync" data-sync-button>' +
      icon("cloud", 15) +
      "云同步" +
      syncDotHtml() +
      "</button>" +
      '<button type="button" class="btn btn-soft btn-sm home-data-btn" data-action="open-data">' +
      icon("chart", 15) +
      "学习数据</button>" +
      "</div>" +
      "</header>" +
      '<section class="hero-card" aria-labelledby="hero-title">' +
      '<div class="hero-copy">' +
      '<span class="hero-kicker">' +
      icon("sparkle", 14) +
      "毛概 · 选择题专项</span>" +
      '<h2 id="hero-title">把每一道题，练成<br><span class="accent">考场上的底气。</span></h2>' +
      "<p>295 道教材同步选择题，按章节循序练习，也能随机抽题、模拟考试。错题自动归档，每一次作答都算数。</p>" +
      activeNote +
      '<div class="hero-actions">' +
      heroPrimary +
      '<a class="btn btn-hero-ghost btn-lg" href="#/bank">浏览全部题库' +
      icon("arrowUpRight", 16) +
      "</a></div>" +
      '<div class="hero-mobile-progress"><span>全题库进度</span><strong>' +
      stats.answered +
      " / " +
      TOTAL +
      "</strong><span>" +
      answeredPercent +
      "%</span></div>" +
      "</div>" +
      '<div class="hero-art" aria-hidden="true"><div class="hero-art-inner">' +
      '<svg class="hero-star" viewBox="0 0 310 310" fill="none">' +
      '<circle cx="155" cy="155" r="132" stroke="rgba(255,255,255,.13)" stroke-width="1" stroke-dasharray="2 9"/>' +
      '<path d="M155 40c7 43 30 67 90 82-60 15-83 39-90 82-7-43-30-67-90-82 60-15 83-39 90-82Z" fill="rgba(255,255,255,.055)" stroke="rgba(244,210,160,.25)"/>' +
      '<path d="M155 88c3 20 14 31 42 38-28 7-39 18-42 38-3-20-14-31-42-38 28-7 39-18 42-38Z" fill="rgba(244,210,160,.09)"/>' +
      "</svg>" +
      '<div class="hero-ring-wrap">' +
      '<svg class="hero-ring" viewBox="0 0 174 174" aria-hidden="true">' +
      '<defs><linearGradient id="heroRingGradient" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3ca8f"/><stop offset="1" stop-color="#de8d72"/></linearGradient></defs>' +
      '<circle class="hero-ring-track" cx="87" cy="87" r="' +
      ringRadius +
      '"/>' +
      '<circle class="hero-ring-value" cx="87" cy="87" r="' +
      ringRadius +
      '" stroke-dasharray="' +
      ringCirc.toFixed(2) +
      '" stroke-dashoffset="' +
      ringOffset.toFixed(2) +
      '" transform="rotate(-90 87 87)"/>' +
      "</svg>" +
      '<div class="ring-content"><span class="ring-caption">全题库进度</span><strong>' +
      stats.answered +
      "<small> / " +
      TOTAL +
      "</small></strong><em>" +
      answeredPercent +
      "% 已练</em></div></div>" +
      '<p class="hero-art-caption">稳扎稳打，每一步都算数</p>' +
      "</div></div></section>" +
      '<div class="stat-grid">' +
      statsHtml +
      "</div>" +
      modeHtml +
      '<section aria-labelledby="chapters-title">' +
      '<div class="section-head"><div><p class="eyebrow">CHAPTER PRACTICE</p><h2 id="chapters-title">分章节练习</h2></div>' +
      '<a class="section-link" href="#/bank">查看完整题库' +
      icon("arrowRight", 14) +
      "</a></div>" +
      '<div class="chapter-grid">' +
      chaptersHtml +
      "</div></section>" +
      '<div class="home-foot">题库共 ' +
      TOTAL +
      " 道选择题 · 内容整理自原始 DOCX 题库 · " +
      syncFootnote +
      "</div>" +
      "</section>"
    );
  }

  function renderChapterCard(chapter) {
    const totals = CHAPTER_TOTALS[chapter.id];
    const stats = chapterStats(chapter.id);
    return (
      '<button type="button" class="chapter-card" data-action="start-chapter" data-chapter="' +
      chapter.id +
      '" aria-label="开始练习第' +
      cnChapter(chapter.id) +
      "章 " +
      esc(chapter.title) +
      '">' +
      '<div class="chapter-head"><span class="chapter-index">' +
      pad2(chapter.id) +
      "<i></i></span>" +
      '<span class="chapter-count">' +
      totals.single +
      " 单选 · " +
      totals.multiple +
      " 多选</span></div>" +
      "<h3>" +
      esc(chapter.title) +
      "</h3>" +
      '<p class="chapter-desc">' +
      esc(chapter.description) +
      "</p>" +
      '<div class="chapter-foot">' +
      '<div class="chapter-progress"><div class="chapter-progress-meta"><span>已练 <strong>' +
      stats.answered +
      "</strong> / " +
      stats.total +
      " 题</span><span>" +
      stats.percent +
      '%</span></div><div class="bar"><span style="width:' +
      stats.percent +
      '%"></span></div></div>' +
      '<span class="chapter-go">' +
      icon("arrowRight", 16) +
      "</span></div></button>"
    );
  }

  // ------------------------------------------------------------------------
  // Practice
  // ------------------------------------------------------------------------

  function sessionKicker(session) {
    if (session.mode === "exam") return "模拟考试 · " + session.qids.length + " 题 · 30 分钟";
    return (MODE_LABELS[session.mode] || "专项练习") + " · 共 " + session.qids.length + " 题";
  }

  function paletteLegendHtml(exam) {
    const items = exam
      ? [
          ["current", "当前"],
          ["answered", "已答"],
          ["", "未答"],
        ]
      : [
          ["current", "当前"],
          ["correct", "答对"],
          ["wrong", "答错"],
          ["picked", "已选"],
          ["", "未答"],
        ];
    return (
      '<div class="palette-legend">' +
      items
        .map(
          (item) =>
            '<span class="legend-item"><i class="legend-dot ' + item[0] + '"></i>' + item[1] + "</span>"
        )
        .join("") +
      "</div>"
    );
  }

  function paletteButtonsHtml(session) {
    return (
      '<div class="palette-grid" role="group" aria-label="题目导航">' +
      session.qids
        .map((qid, index) => {
          const answer = session.answers[qid] || {};
          const selected = answer.selected || [];
          let stateClass = "";
          let statusText = "未答";
          if (session.exam) {
            if (selected.length) {
              stateClass = " is-answered";
              statusText = "已答";
            }
          } else if (answer.submitted) {
            stateClass = answer.correct ? " is-correct" : " is-wrong";
            statusText = answer.correct ? "答对" : "答错";
          } else if (selected.length) {
            stateClass = " is-picked";
            statusText = "已选";
          }
          const current = session.index === index;
          if (current) {
            stateClass += " is-current";
            statusText = "当前题，" + statusText;
          }
          return (
            '<button type="button" class="palette-btn' +
            stateClass +
            '" data-action="go-question" data-index="' +
            index +
            '" aria-label="第 ' +
            (index + 1) +
            " 题，" +
            statusText +
            '"' +
            (current ? ' aria-current="true"' : "") +
            ">" +
            (index + 1) +
            "</button>"
          );
        })
        .join("") +
      "</div>"
    );
  }

  function paletteBodyHtml(session) {
    const tip =
      session.mode === "exam"
        ? "<strong>交卷前</strong>不会显示正误，可以返回检查或修改；倒计时结束后系统会自动交卷。"
        : "<strong>答错的题</strong>会自动收入错题本；之后重新答对，就会自动移出。";
    return paletteButtonsHtml(session) + paletteLegendHtml(session.exam) + '<p class="palette-tip">' + tip + "</p>";
  }

  function renderPaletteCard(session) {
    return (
      '<aside class="palette-card" aria-label="答题卡">' +
      '<div class="palette-head"><h3>答题卡</h3><span>' +
      sessionDoneCount(session) +
      " / " +
      session.qids.length +
      "</span></div>" +
      paletteBodyHtml(session) +
      "</aside>"
    );
  }

  function renderQuizView() {
    const session = state.session;
    if (!session) return "";
    const q = sessionQuestion(session);
    if (!q) return '<section class="empty-state"><h2>题目加载失败</h2><p>请返回首页重新开始练习。</p></section>';
    const answer = session.answers[q.id] || { selected: [] };
    const selected = answer.selected || [];
    const submitted = !!answer.submitted;
    const total = session.qids.length;
    const isLast = session.index === total - 1;
    const isFav = state.favorites.indexOf(q.id) !== -1;
    const doneCount = sessionDoneCount(session);
    const allSubmitted = !session.exam && countUnsubmitted(session) === 0;

    const kicker = sessionKicker(session);
    const progressPercent = Math.round(((session.index + 1) / total) * 100);
    const typeClass = q.type === "single" ? "pill-single" : "pill-multiple";
    const hint =
      q.type === "single"
        ? session.exam
          ? "选择一个最符合题意的选项，交卷后统一判分。"
          : "请选择一个最符合题意的选项。"
        : session.exam
          ? "多选题 · 选出所有正确选项，交卷后统一判分。"
          : "多选题 · 选出所有正确选项，全部选对才得分。";

    let primaryAction = "";
    if (session.exam) {
      primaryAction = isLast
        ? '<button type="button" class="btn btn-primary action-primary" data-action="open-exam-submit">' +
          icon("flag", 17) +
          "检查并交卷</button>"
        : '<button type="button" class="btn btn-primary action-primary" data-action="next-question">下一题' +
          icon("arrowRight", 17) +
          "</button>";
    } else if (!submitted) {
      primaryAction =
        '<button type="button" class="btn btn-primary action-primary" data-action="submit-answer"' +
        (selected.length ? "" : " disabled") +
        ">" +
        icon("check", 17) +
        "提交答案</button>";
    } else {
      const label = allSubmitted ? "查看练习结果" : isLast ? "继续未答题" : "下一题";
      primaryAction =
        '<button type="button" class="btn btn-primary action-primary" data-action="next-question">' +
        icon(allSubmitted ? "flag" : "arrowRight", 17) +
        label +
        "</button>";
    }

    const topStatus = session.exam
      ? '<span class="pill pill-red">考试进行中</span>'
      : '<span class="pill pill-green">进度自动保存</span>';
    const timerOrPalette =
      (session.exam
        ? '<span class="timer-pill" id="exam-timer" role="timer" aria-label="考试剩余时间">' +
          icon("clock", 16) +
          "<span>" +
          formatClock(Math.max(0, session.endsAt - Date.now())) +
          "</span></span>"
        : "") +
      '<button type="button" class="btn btn-soft btn-sm palette-mobile-btn" data-action="open-palette">' +
      icon("grid", 16) +
      "答题卡</button>" +
      '<button type="button" class="btn btn-soft btn-sm leave-btn" data-action="leave-quiz">' +
      icon("save", 15) +
      "返回首页</button>";

    let afterOptions = "";
    if (submitted) {
      afterOptions = feedbackHtml(q, answer) + renderNoteBox(q.id, "quiz");
    }

    return (
      '<section class="quiz-view">' +
      '<div class="quiz-topbar"><a class="back-link" href="#/home">' +
      icon("arrowLeft", 16) +
      "返回首页</a>" +
      topStatus +
      "</div>" +
      '<div class="quiz-heading"><div><p class="eyebrow">' +
      esc(kicker) +
      "</p><h1>" +
      esc(session.title) +
      "</h1></div>" +
      '<div class="quiz-tools">' +
      timerOrPalette +
      "</div></div>" +
      '<div class="quiz-progress-row"><span>第 <strong>' +
      (session.index + 1) +
      "</strong> / " +
      total +
      ' 题</span><div class="bar"><span style="width:' +
      progressPercent +
      '%"></span></div><span>' +
      (session.exam ? "已答 " + doneCount + " 题" : "已答 " + doneCount + " / " + total + " 题") +
      "</span></div>" +
      '<div class="quiz-grid">' +
      '<article class="question-card" aria-labelledby="question-stem">' +
      '<div class="question-meta"><span class="pill ' +
      typeClass +
      '">' +
      typeLabel(q) +
      '</span><span class="question-location">' +
      esc(locationLabel(q)) +
      "</span>" +
      favoriteButtonHtml(q.id, isFav, "fav-btn") +
      "</div>" +
      '<h2 class="question-stem" id="question-stem">' +
      formatStem(q.stem) +
      "</h2>" +
      '<p class="question-hint">' +
      hint +
      "</p>" +
      optionsHtml(q, selected, submitted, true) +
      afterOptions +
      '<div class="question-actions">' +
      '<button type="button" class="btn btn-outline btn-sm" data-action="prev-question"' +
      (session.index === 0 ? " disabled" : "") +
      ">" +
      icon("arrowLeft", 16) +
      "上一题</button>" +
      (!session.exam && !submitted
        ? '<button type="button" class="text-btn muted action-skip" data-action="skip-question">先跳过</button>'
        : "") +
      primaryAction +
      "</div>" +
      '<div class="keyboard-hint"><kbd>1</kbd>–<kbd>4</kbd> 选择 <span>·</span> <kbd>Enter</kbd> ' +
      (session.exam ? "下一题" : "提交 / 下一题") +
      ' <span>·</span> <kbd>←</kbd><kbd>→</kbd> 切题</div>' +
      "</article>" +
      renderPaletteCard(session) +
      "</div></section>"
    );
  }

  // ------------------------------------------------------------------------
  // Exam introduction
  // ------------------------------------------------------------------------

  function renderExamView() {
    const history = Array.isArray(state.examHistory) ? state.examHistory.slice(0, 5) : [];
    const activeExam = state.session && state.session.exam;
    const actionHtml = activeExam
      ? '<a class="btn btn-light btn-lg" href="#/quiz">' +
        icon("arrowRight", 18) +
        "继续本次考试" +
        "</a>"
      : '<button type="button" class="btn btn-light btn-lg" data-action="start-exam">' +
        icon("exam", 18) +
        "开始模拟考试" +
        icon("arrowRight", 17) +
        "</button>";
    const noteText = activeExam
      ? "你有一场进行中的考试，倒计时不会因返回首页而暂停。"
      : state.session
        ? "开始考试会替换当前未完成的练习。"
        : "建议留出连续的 30 分钟，安静地完成这次自测。";

    const historyHtml = history.length
      ? '<ul class="exam-history">' +
        history
          .map(
            (entry) =>
              '<li class="exam-history-item"><span class="history-score ' +
              (entry.accuracy < 60 ? "is-low" : "") +
              '" aria-label="正确率 ' +
              entry.accuracy +
              '%">' +
              entry.accuracy +
              '</span><span class="exam-history-copy"><strong>答对 ' +
              entry.correct +
              " / " +
              entry.total +
              " 题</strong><span>" +
              formatDateTime(entry.date) +
              " · 用时 " +
              formatDuration(entry.durationSec) +
              "</span></span></li>"
          )
          .join("") +
        "</ul>"
      : '<div class="exam-history-empty">还没有考试记录。<br>完成一次模拟考试，这里会留下你的成绩。</div>';

    return (
      '<section class="exam-view">' +
      '<div class="subpage-head"><div><p class="eyebrow">MOCK EXAM</p><h1>模拟考试</h1>' +
      '<p class="subpage-desc">用一次限时自测，检验这一阶段的复习成果。交卷后统一评分，并为你整理本次错题。</p></div></div>' +
      '<div class="exam-layout">' +
      '<section class="exam-main-card" aria-labelledby="exam-card-title">' +
      '<span class="exam-card-icon">' +
      icon("exam", 26) +
      "</span>" +
      '<h2 id="exam-card-title">一次接近真实考场的<br>限时自测。</h2>' +
      "<p>题目从 8 个章节中随机抽取，覆盖单选与多选。作答过程中不显示正误，交卷后可以逐题复盘。</p>" +
      '<div class="exam-facts">' +
      '<div class="exam-fact"><strong>30</strong><span>道题 · 满分 100 分</span></div>' +
      '<div class="exam-fact"><strong>30</strong><span>分钟倒计时</span></div>' +
      '<div class="exam-fact"><strong>20 + 10</strong><span>单选 + 多选</span></div>' +
      "</div>" +
      '<ul class="exam-rules">' +
      "<li>" +
      icon("check", 15) +
      "<span>作答时只记录你的选择，不立即显示正误；可随时返回修改。</span></li>" +
      "<li>" +
      icon("check", 15) +
      "<span>倒计时结束后自动交卷；未作答的题目按错误计入成绩。</span></li>" +
      "<li>" +
      icon("check", 15) +
      "<span>交卷后生成正确率报告，本次错题可一键加入重练。</span></li>" +
      "</ul>" +
      '<div class="exam-actions">' +
      actionHtml +
      '<p class="exam-note">' +
      noteText +
      "</p></div>" +
      "</section>" +
      '<aside class="exam-side-card" aria-labelledby="exam-history-title">' +
      '<p class="eyebrow">RECENT SCORES</p>' +
      '<h3 id="exam-history-title">最近考试</h3>' +
      historyHtml +
      '<p class="exam-suggest">小提示：先做有把握的题，遇到拿不准的多选题，可以用排除法逐个判断。</p>' +
      "</aside>" +
      "</div></section>"
    );
  }

  // ------------------------------------------------------------------------
  // Result
  // ------------------------------------------------------------------------

  function resultHeadline(result) {
    if (result.timedOut) return "时间到，已自动交卷。";
    if (result.accuracy >= 90) return "发挥出色，继续保持。";
    if (result.accuracy >= 80) return "基础扎实，再进一步。";
    if (result.accuracy >= 60) return "稳中有进，重点复盘错题。";
    return "别着急，先吃透这份错题。";
  }

  function renderResultReviewItem(q, position, answer) {
    const correct = !!answer.correct;
    const selected = answer.selected || [];
    const isFav = state.favorites.indexOf(q.id) !== -1;
    const typeClass = q.type === "single" ? "pill-single" : "pill-multiple";
    return (
      '<details class="review-item" data-qid="' +
      q.id +
      '"><summary>' +
      '<span class="review-status ' +
      (correct ? "is-correct" : "") +
      '">' +
      icon(correct ? "check" : "x", 15) +
      "</span>" +
      '<span class="review-main"><span class="review-meta"><span class="pill ' +
      typeClass +
      '">' +
      typeLabel(q) +
      "</span><span>第 " +
      position +
      " 题</span><span>" +
      esc(locationLabel(q)) +
      '</span></span><span class="review-stem">' +
      formatStem(q.stem) +
      "</span></span>" +
      '<span class="review-side">' +
      (correct ? "答对" : selected.length ? "答错" : "未作答") +
      '<span class="review-chevron">' +
      icon("chevronDown", 15) +
      "</span></span></summary>" +
      '<div class="review-body">' +
      optionsHtml(q, selected, true, false) +
      '<div class="review-answerbar"><span>正确答案 <strong>' +
      q.answer.split("").join(" ") +
      '</strong></span><span>你的选择 <span class="your-answer ' +
      (correct ? "is-correct" : "") +
      '">' +
      formatPicked(selected) +
      "</span></span></div>" +
      renderNoteBox(q.id, "result") +
      '<div class="review-actions"><span class="review-location">答案据原始题库</span>' +
      '<button type="button" class="text-btn" data-action="toggle-favorite" data-qid="' +
      q.id +
      '" aria-pressed="' +
      (isFav ? "true" : "false") +
      '"><span data-fav-label>' +
      (isFav ? "取消收藏" : "收藏本题") +
      "</span></button></div>" +
      "</div></details>"
    );
  }

  function renderResultView() {
    const result = state.lastResult;
    if (!result) return "";
    const answers = result.answers || {};
    const wrongIds = result.qids.filter((qid) => !answers[qid] || !answers[qid].correct);
    const unanswered = Number(result.unansweredCount) || 0;
    const incorrectAnswered = Math.max(0, result.total - result.correctCount - unanswered);
    const ringRadius = 80;
    const ringCirc = 2 * Math.PI * ringRadius;
    const ringOffset = ringCirc * (1 - clamp(result.accuracy, 0, 100) / 100);
    const isLow = result.accuracy < 60;
    const filter = wrongIds.length && ui.resultFilter === "wrong" ? "wrong" : "all";
    const shownIds = filter === "wrong" ? wrongIds : result.qids;
    const reviewHtml = shownIds
      .map((qid) => renderResultReviewItem(QMAP.get(qid), result.qids.indexOf(qid) + 1, answers[qid] || { selected: [], correct: false }))
      .join("");
    const tabsHtml = wrongIds.length
      ? '<div class="filter-tabs" role="group" aria-label="题目筛选">' +
        '<button type="button" class="filter-tab' +
        (filter === "all" ? " is-active" : "") +
        '" data-action="set-result-filter" data-filter="all" aria-pressed="' +
        (filter === "all") +
        '">全部题目</button>' +
        '<button type="button" class="filter-tab' +
        (filter === "wrong" ? " is-active" : "") +
        '" data-action="set-result-filter" data-filter="wrong" aria-pressed="' +
        (filter === "wrong") +
        '">只看错题（' +
        wrongIds.length +
        "）</button></div>"
      : "";

    const wrongRetry = wrongIds.length
      ? '<button type="button" class="btn btn-primary btn-lg" data-action="retry-result-wrong">' +
        icon("wrong", 18) +
        "重练本次错题</button>"
      : "";
    const retry =
      '<button type="button" class="btn ' +
      (wrongIds.length ? "btn-outline" : "btn-primary") +
      ' btn-lg" data-action="retry-result">' +
      icon(result.exam ? "shuffle" : "rotate", 17) +
      (result.exam ? "重新组卷" : "再练一次") +
      "</button>";

    return (
      '<section class="result-view">' +
      '<div class="result-hero">' +
      '<div class="result-copy"><p class="eyebrow">' +
      (result.exam ? "模拟考试报告" : "练习报告") +
      "</p><h1>" +
      resultHeadline(result) +
      "</h1><p>" +
      esc(result.title) +
      " · " +
      formatDateTime(result.finishedAt) +
      " · 共 " +
      result.total +
      " 题</p>" +
      '<div class="result-actions">' +
      wrongRetry +
      retry +
      '<a class="btn btn-soft btn-lg" href="#/home">返回首页</a>' +
      "</div></div>" +
      '<div class="result-score-wrap" role="img" aria-label="正确率 ' +
      result.accuracy +
      '%">' +
      '<svg class="result-ring" viewBox="0 0 188 188" aria-hidden="true">' +
      '<defs><linearGradient id="resultRingGradient" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' +
      (isLow ? "#b1504c" : "#367b65") +
      '"/><stop offset="1" stop-color="' +
      (isLow ? "#d89b71" : "#d1a362") +
      '"/></linearGradient></defs>' +
      '<circle class="result-ring-track" cx="94" cy="94" r="' +
      ringRadius +
      '"/>' +
      '<circle class="result-ring-value" cx="94" cy="94" r="' +
      ringRadius +
      '" stroke-dasharray="' +
      ringCirc.toFixed(2) +
      '" stroke-dashoffset="' +
      ringOffset.toFixed(2) +
      '" transform="rotate(-90 94 94)"/>' +
      "</svg>" +
      '<div class="result-score"><strong>' +
      result.accuracy +
      "<small>%</small></strong><span>正确率</span></div>" +
      "</div></div>" +
      '<div class="result-stats">' +
      '<div class="result-stat"><span>答对</span><strong>' +
      result.correctCount +
      "<small>/ " +
      result.total +
      ' 题</small></strong></div>' +
      '<div class="result-stat"><span>答错</span><strong>' +
      incorrectAnswered +
      "<small>题</small></strong></div>" +
      '<div class="result-stat"><span>未答</span><strong>' +
      unanswered +
      "<small>题</small></strong></div>" +
      '<div class="result-stat"><span>用时</span><strong>' +
      formatDuration(result.durationSec) +
      "</strong></div>" +
      "</div>" +
      '<section class="result-review" aria-labelledby="result-review-title">' +
      '<div class="result-review-head"><div><p class="eyebrow">REVIEW</p><h2 id="result-review-title">逐题复盘</h2></div>' +
      tabsHtml +
      "</div>" +
      '<div class="question-list">' +
      reviewHtml +
      "</div></section></section>"
    );
  }

  // ------------------------------------------------------------------------
  // Wrong book and favorites
  // ------------------------------------------------------------------------

  function renderLibraryItem(q, kind) {
    const rec = state.records[q.id];
    const hasRec = !!(rec && rec.attempts);
    const correct = hasRec ? !!rec.lastCorrect : false;
    const selected = hasRec && Array.isArray(rec.lastSelected) ? rec.lastSelected : [];
    const isFav = state.favorites.indexOf(q.id) !== -1;
    const typeClass = q.type === "single" ? "pill-single" : "pill-multiple";
    let statusClass = "";
    let statusIconName = "star";
    if (kind === "wrong" || hasRec) {
      statusClass = correct ? "is-correct" : "";
      statusIconName = correct ? "check" : "x";
    } else {
      statusClass = "is-neutral";
      statusIconName = "star";
    }
    const sideText =
      kind === "wrong"
        ? hasRec
          ? "答错 " + Math.max(1, (Number(rec.attempts) || 1) - (Number(rec.correct) || 0)) + " 次"
          : "待巩固"
        : hasRec
          ? "已练 " + rec.attempts + " 次"
          : "尚未作答";
    const yourLabel =
      kind === "favorites" && !hasRec
        ? '<span>你的作答 <span class="your-answer">尚未作答</span></span>'
        : '<span>上次选择 <span class="your-answer ' +
          (correct ? "is-correct" : "") +
          '">' +
          formatPicked(selected) +
          "</span></span>";

    return (
      '<details class="review-item" data-qid="' +
      q.id +
      '"><summary>' +
      '<span class="review-status ' +
      statusClass +
      '">' +
      icon(statusIconName, 15) +
      "</span>" +
      '<span class="review-main"><span class="review-meta"><span class="pill ' +
      typeClass +
      '">' +
      typeLabel(q) +
      "</span><span>" +
      esc(locationLabel(q)) +
      '</span></span><span class="review-stem">' +
      formatStem(q.stem) +
      "</span></span>" +
      '<span class="review-side">' +
      sideText +
      '<span class="review-chevron">' +
      icon("chevronDown", 15) +
      "</span></span></summary>" +
      '<div class="review-body">' +
      optionsHtml(q, selected, true, false) +
      '<div class="review-answerbar"><span>正确答案 <strong>' +
      q.answer.split("").join(" ") +
      "</strong></span>" +
      yourLabel +
      "</div>" +
      renderNoteBox(q.id, kind) +
      '<div class="review-actions"><span class="review-location">' +
      esc(chapterOf(q.chapter).title) +
      "</span>" +
      '<span class="review-actions-buttons">' +
      '<button type="button" class="text-btn" data-action="toggle-favorite" data-qid="' +
      q.id +
      '" aria-pressed="' +
      (isFav ? "true" : "false") +
      '"><span data-fav-label>' +
      (isFav ? "取消收藏" : "收藏本题") +
      "</span></button>" +
      (kind === "wrong"
        ? '<button type="button" class="text-btn danger" data-action="remove-wrong" data-qid="' +
          q.id +
          '">移出错题本</button>'
        : "") +
      "</span></div></div></details>"
    );
  }

  function renderLibraryView(kind) {
    const isWrong = kind === "wrong";
    const ids = (isWrong ? state.wrongIds : state.favorites).filter((qid) => QMAP.has(qid));
    const title = isWrong ? "错题本" : "收藏夹";
    const description = isWrong
      ? "答错的题会自动收入这里；在错题练习中重新答对，它就会自动移出。也可以逐题查看答案，写下自己的记忆点。"
      : "把值得反复看的题留在这里。点击题目即可展开答案与选项，也可以一键开始收藏重练。";
    const eyebrow = isWrong ? "REVIEW & MASTER" : "SAVED FOR LATER";
    const head =
      '<div class="subpage-head"><div><p class="eyebrow">' +
      eyebrow +
      "</p><h1>" +
      title +
      '</h1><p class="subpage-desc">' +
      description +
      "</p></div></div>";

    if (!ids.length) {
      const emptyTitle = isWrong ? "错题本还是空的" : "还没有收藏题目";
      const emptyCopy = isWrong
        ? "这表示目前没有需要巩固的错题。去做一组练习，遇到拿不准的题，认真记下它的答案与依据。"
        : "在刷题时点击题目右上角的星标，或在题库中收藏题目，它们就会出现在这里。";
      return (
        '<section class="library-view">' +
        head +
        '<div class="empty-state"><div class="empty-art">' +
        icon(isWrong ? "wrong" : "star", 38) +
        "</div><h2>" +
        emptyTitle +
        "</h2><p>" +
        emptyCopy +
        '</p><a class="btn btn-primary" href="#/home">' +
        icon("arrowRight", 17) +
        "去章节练习</a></div></section>"
      );
    }

    const banner = isWrong
      ? '<div class="library-banner is-wrong"><span class="library-banner-icon">' +
        icon("wrong", 25) +
        '</span><div class="library-banner-copy"><strong>还有 ' +
        ids.length +
        ' 道题等待攻克</strong><p>错题并不可怕，把每一个易错点弄懂，就是下一次的得分点。</p></div>' +
        '<div class="library-banner-actions"><button type="button" class="btn btn-primary" data-action="start-wrong">' +
        icon("arrowRight", 17) +
        "开始错题强化</button></div></div>"
      : '<div class="library-banner is-favorite"><span class="library-banner-icon">' +
        icon("star", 25) +
        '</span><div class="library-banner-copy"><strong>收藏了 ' +
        ids.length +
        ' 道题</strong><p>这里是你亲手挑出的重点题，随时可以回来再看一遍。</p></div>' +
        '<div class="library-banner-actions"><button type="button" class="btn btn-primary" data-action="start-favorites">' +
        icon("arrowRight", 17) +
        "开始收藏重练</button></div></div>";
    const toolbar =
      '<div class="library-toolbar"><h2>' +
      (isWrong ? "待巩固题目" : "我的收藏") +
      "</h2><span>点击题目，展开答案与笔记</span></div>";
    const items = ids.map((qid) => renderLibraryItem(QMAP.get(qid), kind)).join("");
    return "<section class=\"library-view\">" + head + banner + toolbar + '<div class="question-list">' + items + "</div></section>";
  }

  // ------------------------------------------------------------------------
  // Question bank
  // ------------------------------------------------------------------------

  function renderBankItem(q) {
    const isFav = state.favorites.indexOf(q.id) !== -1;
    const typeClass = q.type === "single" ? "pill-single" : "pill-multiple";
    const number = QUESTIONS.indexOf(q) + 1;
    return (
      '<details class="bank-item" data-qid="' +
      q.id +
      '"><summary>' +
      '<span class="bank-number">' +
      pad2(number) +
      "</span>" +
      '<span class="review-main"><span class="review-meta"><span class="pill ' +
      typeClass +
      '">' +
      typeLabel(q) +
      "</span><span>" +
      esc(locationLabel(q)) +
      '</span></span><span class="review-stem">' +
      formatStem(q.stem) +
      "</span></span>" +
      '<span class="review-side">查看答案<span class="review-chevron">' +
      icon("chevronDown", 15) +
      "</span></span></summary>" +
      '<div class="bank-body">' +
      optionsHtml(q, q.answer.split(""), true, false) +
      '<div class="review-answerbar"><span>正确答案 <strong>' +
      q.answer.split("").join(" ") +
      "</strong></span><span>答案据原始题库</span></div>" +
      renderNoteBox(q.id, "bank") +
      '<div class="review-actions"><span class="review-location">' +
      esc(chapterOf(q.chapter).title) +
      "</span>" +
      '<button type="button" class="text-btn" data-action="toggle-favorite" data-qid="' +
      q.id +
      '" aria-pressed="' +
      (isFav ? "true" : "false") +
      '"><span data-fav-label>' +
      (isFav ? "取消收藏" : "收藏本题") +
      "</span></button></div></div></details>"
    );
  }

  function filteredBankQuestions() {
    const query = ui.bankQuery.trim().toLowerCase();
    const tokens = query.split(/\s+/).filter(Boolean);
    return QUESTIONS.filter((q) => {
      if (ui.bankChapter !== "all" && q.chapter !== Number(ui.bankChapter)) return false;
      if (ui.bankType !== "all" && q.type !== ui.bankType) return false;
      if (!tokens.length) return true;
      const haystack = (
        q.stem +
        " " +
        q.options.map((o) => o.text).join(" ") +
        " " +
        chapterOf(q.chapter).title +
        " " +
        typeLabel(q)
      ).toLowerCase();
      return tokens.every((token) => haystack.indexOf(token) !== -1);
    });
  }

  function renderBankResultsHtml() {
    const filtered = filteredBankQuestions();
    const total = filtered.length;
    const hasFilter = !!ui.bankQuery.trim() || ui.bankChapter !== "all" || ui.bankType !== "all";
    const summary =
      '<div class="bank-result-summary"><span>找到 <strong>' +
      total +
      "</strong> 道题" +
      (hasFilter ? " · 已应用筛选" : " · 覆盖全部 8 章") +
      (hasFilter ? '</span><button type="button" class="bank-reset" data-action="reset-bank-filters">清除筛选</button>' : "</span>") +
      "</div>";
    if (!total) {
      return (
        summary +
        '<div class="empty-state"><div class="empty-art">' +
        icon("search", 37) +
        '</div><h2>没有找到匹配的题目</h2><p>换个关键词，或清除筛选条件再试试。</p>' +
        '<button type="button" class="btn btn-primary btn-sm" data-action="reset-bank-filters">清除筛选</button></div>'
      );
    }
    const shown = filtered.slice(0, ui.bankLimit);
    const list = shown.map(renderBankItem).join("");
    const more =
      ui.bankLimit < total
        ? '<div class="bank-load-more"><button type="button" class="btn btn-soft" data-action="bank-load-more">加载更多 <span>还有 ' +
          (total - ui.bankLimit) +
          " 题</span></button></div>"
        : "";
    return summary + '<div class="bank-list">' + list + "</div>" + more;
  }

  function renderBankView() {
    const chapterOptions = CHAPTERS.map(
      (chapter) =>
        '<option value="' +
        chapter.id +
        '"' +
        (ui.bankChapter === String(chapter.id) ? " selected" : "") +
        ">第" +
        cnChapter(chapter.id) +
        "章 " +
        esc(shortChapter(chapter.id)) +
        "</option>"
    ).join("");
    return (
      '<section class="bank-view">' +
      '<div class="subpage-head"><div><p class="eyebrow">QUESTION BANK</p><h1>全部题库</h1>' +
      '<p class="subpage-desc">按章节、题型或关键词查题。展开任意一题即可查看正确选项，也可以随手收藏或写下自己的记忆点。</p></div></div>' +
      '<div class="bank-filter-card">' +
      '<label class="search-field"><span class="sr-only">搜索题目</span>' +
      icon("search", 18) +
      '<input id="bank-search" class="search-input" type="search" autocomplete="off" placeholder="搜索题干或选项关键词…" value="' +
      esc(ui.bankQuery) +
      '"></label>' +
      '<select id="bank-chapter" class="select-field" aria-label="按章节筛选"><option value="all">全部章节</option>' +
      chapterOptions +
      "</select>" +
      '<select id="bank-type" class="select-field" aria-label="按题型筛选"><option value="all">全部题型</option>' +
      '<option value="single"' +
      (ui.bankType === "single" ? " selected" : "") +
      '>单选题</option><option value="multiple"' +
      (ui.bankType === "multiple" ? " selected" : "") +
      ">多选题</option></select>" +
      "</div>" +
      '<div id="bank-results">' +
      renderBankResultsHtml() +
      "</div></section>"
    );
  }

  function renderBankResultsOnly() {
    const box = document.getElementById("bank-results");
    if (box) box.innerHTML = renderBankResultsHtml();
  }

  // ------------------------------------------------------------------------
  // Optional GitHub sync (private repository via the Contents API)
  // ------------------------------------------------------------------------

  function normalizeSyncPath(value) {
    let path = String(value == null ? "" : value)
      .trim()
      .replace(/\\/g, "/")
      .replace(/\/+/g, "/")
      .replace(/^\/+|\/+$/g, "");
    if (!path) return "progress.json";
    if (path.length > 180) return null;
    if (path.split("/").some((segment) => !segment || segment === "." || segment === "..")) return null;
    return path;
  }

  function loadSyncConfig() {
    try {
      const raw = window.localStorage.getItem(SYNC_STORAGE_KEY);
      if (!raw) return null;
      const saved = JSON.parse(raw);
      if (!saved || typeof saved !== "object" || !saved.owner || !saved.repo || !saved.token) return null;
      return {
        owner: String(saved.owner).trim(),
        repo: String(saved.repo).trim(),
        branch: typeof saved.branch === "string" ? saved.branch.trim() : "",
        path: normalizeSyncPath(saved.path) || "progress.json",
        token: String(saved.token),
        lastSha: saved.lastSha || null,
        lastSyncedAt: Number(saved.lastSyncedAt) || 0,
        lastRemoteUpdatedAt: Number(saved.lastRemoteUpdatedAt) || 0,
        lastError: typeof saved.lastError === "string" ? saved.lastError : "",
        lastErrorAt: Number(saved.lastErrorAt) || 0,
        defaultBranch: typeof saved.defaultBranch === "string" ? saved.defaultBranch : "",
      };
    } catch (error) {
      return null;
    }
  }

  function persistSyncConfig() {
    try {
      if (syncConfig) window.localStorage.setItem(SYNC_STORAGE_KEY, JSON.stringify(syncConfig));
      else window.localStorage.removeItem(SYNC_STORAGE_KEY);
    } catch (error) {
      // The local study record still works if storage is unavailable.
    }
  }

  function isSyncEnabled() {
    return !!(syncConfig && syncConfig.owner && syncConfig.repo && syncConfig.token);
  }

  function encodeBase64Utf8(value) {
    const bytes = new TextEncoder().encode(value);
    let binary = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function decodeBase64Utf8(value) {
    const binary = atob(String(value).replace(/\s+/g, ""));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function githubHeaders(token) {
    return {
      Accept: "application/vnd.github+json",
      Authorization: "Bearer " + token,
      "X-GitHub-Api-Version": GITHUB_API_VERSION,
    };
  }

  async function githubFetch(cfg, apiPath, options) {
    const opts = options || {};
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timeoutId = controller ? window.setTimeout(() => controller.abort(), 22000) : null;
    let response;
    try {
      response = await window.fetch(GITHUB_API + apiPath, {
        method: opts.method || "GET",
        headers: Object.assign(githubHeaders(cfg.token), opts.body ? { "Content-Type": "application/json" } : {}, opts.headers || {}),
        body: opts.body ? JSON.stringify(opts.body) : undefined,
        cache: "no-store",
        signal: controller ? controller.signal : undefined,
      });
    } catch (error) {
      const wrapped = new Error("网络连接失败");
      wrapped.network = true;
      wrapped.name = error && error.name === "AbortError" ? "AbortError" : "NetworkError";
      throw wrapped;
    } finally {
      if (timeoutId) window.clearTimeout(timeoutId);
    }
    let data = null;
    const text = await response.text();
    if (text) {
      try {
        data = JSON.parse(text);
      } catch (error) {
        data = null;
      }
    }
    if (!response.ok) {
      const requestError = new Error((data && data.message) || response.statusText || "GitHub 请求失败");
      requestError.status = response.status;
      requestError.details = (data && data.message) || "";
      throw requestError;
    }
    return data;
  }

  function repoApiRoot(cfg) {
    return "/repos/" + encodeURIComponent(cfg.owner) + "/" + encodeURIComponent(cfg.repo);
  }

  function encodedSyncPath(cfg) {
    return cfg.path.split("/").map((segment) => encodeURIComponent(segment)).join("/");
  }

  function isValidRemotePayload(payload) {
    return !!(
      payload &&
      typeof payload === "object" &&
      payload.format === "xinghuo-maogai-progress" &&
      Number(payload.schemaVersion) === 1 &&
      payload.data &&
      typeof payload.data === "object"
    );
  }

  function makeRemotePayload(snapshot) {
    const data = JSON.parse(JSON.stringify(snapshot || state));
    return {
      format: "xinghuo-maogai-progress",
      schemaVersion: 1,
      app: "星火刷题",
      updatedAt: Number(data.updatedAt) || 0,
      savedAt: Date.now(),
      data,
    };
  }

  async function githubGetFile(cfg) {
    const ref = cfg.branch ? "?ref=" + encodeURIComponent(cfg.branch) : "";
    let data;
    try {
      data = await githubFetch(cfg, repoApiRoot(cfg) + "/contents/" + encodedSyncPath(cfg) + ref);
    } catch (error) {
      if (error.status === 404) return { exists: false, sha: null, payload: null };
      throw error;
    }
    if (Array.isArray(data)) {
      throw new Error("配置的进度路径是目录，请填写具体的 JSON 文件名。");
    }
    if (!data || data.type !== "file" || typeof data.content !== "string") {
      throw new Error("无法读取云端进度文件的内容。");
    }
    let payload;
    try {
      payload = JSON.parse(decodeBase64Utf8(data.content));
    } catch (error) {
      throw new Error("云端进度文件不是有效的 JSON，已取消同步以免覆盖。");
    }
    if (!isValidRemotePayload(payload)) {
      throw new Error("云端文件不是星火刷题的进度文件，请检查填写的路径。");
    }
    return { exists: true, sha: data.sha, payload };
  }

  async function putSyncFile(cfg, payload, sha) {
    const body = {
      message: sha ? "chore(sync): update learning progress" : "chore(sync): create learning progress",
      content: encodeBase64Utf8(JSON.stringify(payload)),
    };
    if (cfg.branch) body.branch = cfg.branch;
    if (sha) body.sha = sha;
    let result;
    try {
      result = await githubFetch(cfg, repoApiRoot(cfg) + "/contents/" + encodedSyncPath(cfg), { method: "PUT", body });
    } catch (error) {
      if (error.status === 409 || (error.status === 422 && /sha/i.test(error.details || ""))) {
        const conflict = new Error("文件在同步过程中被另一台设备更新。");
        conflict.conflict = true;
        throw conflict;
      }
      throw error;
    }
    if (!result || !result.content || !result.content.sha) {
      throw new Error("GitHub 未返回更新后的文件版本。");
    }
    return result.content.sha;
  }

  function friendlyGitHubError(error) {
    if (!error) return "同步失败，请稍后再试。";
    if (error.name === "AbortError") return "连接 GitHub 超时，请检查网络后重试。";
    if (error.network) return "无法连接 GitHub，请检查网络后重试。";
    if (error.status === 401) return "Token 无效或已过期，请重新生成后再试。";
    if (error.status === 403) {
      const detail = String(error.details || "").toLowerCase();
      if (detail.indexOf("rate limit") !== -1) return "GitHub API 请求过于频繁，请稍后再试。";
      if (detail.indexOf("saml") !== -1 || detail.indexOf("sso") !== -1) return "此组织要求 Token 通过 SSO 授权，请先在 GitHub 中完成授权。";
      return "Token 权限不足：请确认已对该私有仓库授予 Contents 的 Read and write 权限。";
    }
    if (error.status === 404) return "未找到仓库或分支：请检查 GitHub 用户名、仓库名和分支名，并确认 Token 可以访问该私有仓库。";
    if (error.status === 422) return "GitHub 拒绝了写入请求：请确认分支存在，且 Token 拥有 Contents 的读写权限。";
    return error.message || "同步失败，请稍后再试。";
  }

  function hasLearningData(source) {
    if (!source || typeof source !== "object") return false;
    return !!(
      (source.records && Object.keys(source.records).length) ||
      (source.wrongIds && source.wrongIds.length) ||
      (source.favorites && source.favorites.length) ||
      (source.notes && Object.keys(source.notes).length) ||
      (source.examHistory && source.examHistory.length) ||
      (source.daily && Object.keys(source.daily).length) ||
      source.session
    );
  }

  function formatSyncTime(timestamp) {
    const d = new Date(timestamp);
    return formatDateTime(timestamp) + ":" + pad2(d.getSeconds());
  }

  function branchDisplay(cfg) {
    return cfg.branch || cfg.defaultBranch || "默认分支";
  }

  function getSyncStatusInfo() {
    if (!syncConfig) {
      return {
        kind: "off",
        dot: "is-off",
        heading: "尚未开启云同步",
        message: "学习记录目前只保存在当前浏览器。开启后，换浏览器或手机也能接着学。",
        title: "GitHub 云同步未开启",
      };
    }
    if (syncConnecting) {
      return {
        kind: "syncing",
        dot: "is-syncing",
        heading: "正在连接 GitHub…",
        message: "正在验证 Token 与私有仓库权限。",
        title: "GitHub 云同步正在连接…",
      };
    }
    if (syncInFlight) {
      return {
        kind: "syncing",
        dot: "is-syncing",
        heading: "正在同步…",
        message: "正在与 GitHub 私有仓库交换学习进度。",
        title: "GitHub 云同步进行中…",
      };
    }
    if (syncConfig.lastError) {
      return {
        kind: "error",
        dot: "is-error",
        heading: "同步遇到问题",
        message: syncConfig.lastError,
        title: "GitHub 云同步异常：" + syncConfig.lastError,
      };
    }
    if (syncConfig.lastSyncedAt) {
      return {
        kind: "synced",
        dot: "is-ok",
        heading: "已连接 GitHub",
        message: "上次同步：" + formatSyncTime(syncConfig.lastSyncedAt),
        title: "GitHub 云同步已开启，最近同步 " + formatDateTime(syncConfig.lastSyncedAt),
      };
    }
    return {
      kind: "idle",
      dot: "is-idle",
      heading: "已连接 GitHub",
      message: "等待首次同步。",
      title: "GitHub 云同步已连接",
    };
  }

  function syncSummaryShort() {
    const info = getSyncStatusInfo();
    if (info.kind === "off") return "未开启 · 记录仅保存在当前浏览器";
    if (info.kind === "syncing") return "正在与 GitHub 同步…";
    if (info.kind === "error") return "同步异常，点击查看";
    if (info.kind === "synced") return "已同步 · " + formatDateTime(syncConfig.lastSyncedAt);
    return "已连接，等待同步";
  }

  function syncDotHtml() {
    return '<span class="sync-dot ' + getSyncStatusInfo().dot + '" data-sync-dot aria-hidden="true"></span>';
  }

  function updateSyncIndicators() {
    const info = getSyncStatusInfo();
    document.querySelectorAll("[data-sync-dot]").forEach((dot) => {
      dot.className = "sync-dot " + info.dot;
    });
    document.querySelectorAll("[data-sync-button]").forEach((button) => {
      button.setAttribute("title", info.title);
      button.setAttribute("aria-label", info.title);
    });
    if (dom.dataDialog && dom.dataDialog.open) renderDataDialogBody();
  }

  function isUserEditing() {
    const active = document.activeElement;
    return !!(active && active.closest && active.closest("input, textarea, select, [contenteditable='true']"));
  }

  function canAutoApplyRemote() {
    return document.visibilityState === "visible" && !document.querySelector("dialog[open]") && !isUserEditing();
  }

  function installRemoteState(payload) {
    const incoming = normalizeState(payload.data);
    incoming.updatedAt = Number(payload.updatedAt) || Number(payload.data && payload.data.updatedAt) || 0;
    state = incoming;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      storageOk = true;
    } catch (error) {
      storageOk = false;
    }
    ui.resultFilter = "all";
    refreshPreserveScroll();
  }

  function scheduleSync(delay) {
    if (!isSyncEnabled() || syncConnecting) return;
    window.clearTimeout(syncDebounceTimer);
    syncDebounceTimer = window.setTimeout(
      () => {
        syncDebounceTimer = null;
        syncNow({ reason: "local-change" });
      },
      typeof delay === "number" ? delay : SYNC_DEBOUNCE_MS
    );
  }

  async function syncNow(options) {
    const opts = options || {};
    if (!isSyncEnabled()) {
      if (opts.manual) openSyncDialog();
      return false;
    }
    if (syncConnecting) {
      syncQueued = true;
      return false;
    }
    if (syncInFlight) {
      syncQueued = true;
      return false;
    }
    syncInFlight = true;
    updateSyncIndicators();
    if (dom.syncDialog && dom.syncDialog.open) renderSyncDialogBody();

    const cfgAtStart = syncConfig;
    const localAtStart = Number(state.updatedAt) || 0;
    const hadErrorBefore = syncConfig.lastError || "";
    let scheduleDelay = 700;

    try {
      const remote = await githubGetFile(cfgAtStart);
      if (syncConfig !== cfgAtStart) return false;

      if (remote.exists) {
        const remoteAt = Number(remote.payload.updatedAt) || 0;
        if (remoteAt > localAtStart) {
          if ((Number(state.updatedAt) || 0) !== localAtStart) {
            syncQueued = true;
            return false;
          }
          if (!opts.manual && !canAutoApplyRemote()) {
            if (!document.querySelector("dialog[open]")) {
              syncQueued = true;
              scheduleDelay = 2600;
            }
            return false;
          }
          syncConfig.lastSha = remote.sha;
          syncConfig.lastSyncedAt = Date.now();
          syncConfig.lastRemoteUpdatedAt = remoteAt;
          syncConfig.lastError = "";
          syncConfig.lastErrorAt = 0;
          persistSyncConfig();
          installRemoteState(remote.payload);
          if (opts.manual || opts.notify) showToast("已拉取 GitHub 上的最新学习进度。");
          return true;
        }
      }

      if ((Number(state.updatedAt) || 0) !== localAtStart) {
        syncQueued = true;
        return false;
      }

      if (
        remote.exists &&
        remote.sha === cfgAtStart.lastSha &&
        (Number(remote.payload.updatedAt) || 0) === localAtStart
      ) {
        syncConfig.lastSyncedAt = Date.now();
        syncConfig.lastRemoteUpdatedAt = localAtStart;
        syncConfig.lastError = "";
        syncConfig.lastErrorAt = 0;
        persistSyncConfig();
        if (opts.manual) showToast("已是最新，学习进度已同步。");
        else if (hadErrorBefore) showToast("GitHub 云同步已恢复。");
        return true;
      }

      const snapshot = JSON.parse(JSON.stringify(state));
      const payload = makeRemotePayload(snapshot);
      let newSha;
      try {
        newSha = await putSyncFile(cfgAtStart, payload, remote.exists ? remote.sha : null);
      } catch (error) {
        if (error.conflict) {
          syncQueued = true;
          scheduleDelay = 320;
          if (opts.manual) showToast("云端刚有更新，正在重新同步。");
          return false;
        }
        throw error;
      }
      if (syncConfig !== cfgAtStart) return false;
      syncConfig.lastSha = newSha;
      syncConfig.lastSyncedAt = Date.now();
      syncConfig.lastRemoteUpdatedAt = localAtStart;
      syncConfig.lastError = "";
      syncConfig.lastErrorAt = 0;
      persistSyncConfig();
      if ((Number(state.updatedAt) || 0) !== localAtStart) {
        syncQueued = true;
        scheduleDelay = 350;
      }
      if (opts.manual) showToast("学习进度已同步到 GitHub 私有仓库。");
      else if (hadErrorBefore) showToast("GitHub 云同步已恢复。");
      return true;
    } catch (error) {
      if (syncConfig === cfgAtStart) {
        const message = friendlyGitHubError(error);
        const isNewError = syncConfig.lastError !== message;
        syncConfig.lastError = message;
        syncConfig.lastErrorAt = Date.now();
        persistSyncConfig();
        if (opts.manual || isNewError) showToast("云同步失败：" + message, "error");
      }
      return false;
    } finally {
      syncInFlight = false;
      updateSyncIndicators();
      if (dom.syncDialog && dom.syncDialog.open) renderSyncDialogBody();
      if (syncQueued && !syncConnecting) {
        syncQueued = false;
        scheduleSync(scheduleDelay);
      }
    }
  }

  function blankSyncDraft() {
    return { owner: "", repo: "", branch: "", path: "progress.json", token: "" };
  }

  function syncDraftFromConfig() {
    if (!syncConfig) return blankSyncDraft();
    return {
      owner: syncConfig.owner,
      repo: syncConfig.repo,
      branch: syncConfig.branch || "",
      path: syncConfig.path || "progress.json",
      token: syncConfig.token,
    };
  }

  function openSyncDialog() {
    if (dom.dataDialog && dom.dataDialog.open) dom.dataDialog.close();
    const loaded = loadSyncConfig();
    if (loaded) syncConfig = loaded;
    ui.syncDraft = syncDraftFromConfig();
    ui.syncFormError = "";
    renderSyncDialogBody();
    if (!dom.syncDialog.open) dom.syncDialog.showModal();
  }

  function renderSyncDialogBody() {
    const cfg = syncConfig;
    const info = getSyncStatusInfo();
    const draft = ui.syncDraft || syncDraftFromConfig();
    const locked = syncConnecting ? " disabled" : "";
    const disabledSync = syncInFlight || syncConnecting ? " disabled" : "";
    const statusIcon = info.kind === "error" ? "info" : info.kind === "synced" ? "check" : "cloud";
    const spinnerClass = info.kind === "syncing" || syncConnecting ? " is-spinning" : "";
    const repoLine = cfg
      ? '<p class="sync-repo-line"><span>' +
        esc(cfg.owner + "/" + cfg.repo) +
        "</span><span>" +
        esc(branchDisplay(cfg)) +
        "</span><span>" +
        esc(cfg.path) +
        "</span></p>"
      : "";
    const syncAction = cfg
      ? '<button type="button" class="btn btn-primary btn-sm" data-action="sync-now"' +
        disabledSync +
        ">" +
        icon("sync", 15) +
        (syncInFlight ? "同步中…" : "立即同步") +
        "</button>"
      : "";
    const fieldsetDisabled = locked;
    const alphaNumeric = syncConnecting ? ' aria-busy="true"' : "";
    const repoUrl = cfg
      ? "https://github.com/" + encodeURIComponent(cfg.owner) + "/" + encodeURIComponent(cfg.repo)
      : "";
    const errorBox = ui.syncFormError
      ? '<div class="sync-form-error" role="alert">' + icon("info", 16) + "<span>" + esc(ui.syncFormError) + "</span></div>"
      : "";
    const footer = cfg
      ? '<div class="sync-footer"><a class="sync-repo-link" href="' +
        repoUrl +
        '" target="_blank" rel="noopener noreferrer">' +
        icon("arrowUpRight", 14) +
        "在 GitHub 查看仓库</a>" +
        '<button type="button" class="text-btn danger" data-action="sync-disconnect"' +
        disabledSync +
        ">断开同步</button></div>" +
        '<p class="sync-footnote">断开只会清除本机保存的 Token 和连接设置，不会删除 GitHub 仓库里的进度文件。</p>'
      : "";
    const submitLabel = syncConnecting ? "正在验证并同步…" : cfg ? "保存并重新同步" : "连接并开启同步";
    const actionHint = cfg
      ? "重新连接前，如果本机和云端都有记录，会采用更新时间较新的一份。"
      : "连接后会自动上传本机记录，或载入云端已有记录。";

    dom.syncDialogBody.innerHTML =
      '<div class="sync-body">' +
      '<div class="sync-status-card is-' +
      info.kind +
      '"' +
      alphaNumeric +
      '><span class="sync-status-icon' +
      spinnerClass +
      '">' +
      icon(statusIcon, 22) +
      '</span><div class="sync-status-copy"><h3>' +
      esc(info.heading) +
      "</h3><p>" +
      esc(info.message) +
      "</p>" +
      repoLine +
      "</div>" +
      syncAction +
      "</div>" +
      '<details class="sync-guide"' +
      (cfg ? "" : " open") +
      "><summary><span>第一次使用？查看私有仓库与 Token 创建步骤</span>" +
      icon("chevronDown", 16) +
      "</summary>" +
      '<ol class="sync-steps">' +
      '<li><strong>新建私有仓库：</strong>打开 <a href="https://github.com/new" target="_blank" rel="noopener noreferrer">github.com/new</a>，填写仓库名（例如 <code>maogai-study-progress</code>），Visibility 选择 <strong>Private</strong>。仓库可以留空。</li>' +
      '<li><strong>创建细粒度 Token：</strong>打开 <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">Fine-grained personal access tokens</a>；Repository access 选择 <em>Only select repositories</em> 并只勾选刚建的私有仓库；Repository permissions 中把 <strong>Contents</strong> 设为 <strong>Read and write</strong>。</li>' +
      '<li><strong>填写并连接：</strong>换浏览器或手机时，填入同一个仓库和 Token 即可自动同步。Token 只保存在当前浏览器。</li>' +
      "</ol></details>" +
      '<form id="sync-form" class="sync-form" novalidate>' +
      '<div class="sync-form-grid">' +
      '<label class="sync-field"><span>GitHub 用户名 / 组织</span><input type="text" data-sync-field="owner" value="' +
      esc(draft.owner) +
      '" placeholder="例如 octocat" autocomplete="username" autocapitalize="none" spellcheck="false"' +
      fieldsetDisabled +
      "></label>" +
      '<label class="sync-field"><span>进度仓库名</span><input type="text" data-sync-field="repo" value="' +
      esc(draft.repo) +
      '" placeholder="maogai-study-progress" autocomplete="off" autocapitalize="none" spellcheck="false"' +
      fieldsetDisabled +
      "></label>" +
      "</div>" +
      '<div class="sync-form-grid">' +
      '<label class="sync-field"><span>分支 <small>可选</small></span><input type="text" data-sync-field="branch" value="' +
      esc(draft.branch) +
      '" placeholder="留空使用默认分支" autocomplete="off" autocapitalize="none" spellcheck="false"' +
      fieldsetDisabled +
      "></label>" +
      '<label class="sync-field"><span>进度文件路径</span><input type="text" data-sync-field="path" value="' +
      esc(draft.path) +
      '" placeholder="progress.json" autocomplete="off" spellcheck="false"' +
      fieldsetDisabled +
      "></label>" +
      "</div>" +
      '<label class="sync-field"><span>Fine-grained personal access token</span><input type="password" data-sync-field="token" value="' +
      esc(draft.token) +
      '" placeholder="github_pat_…" autocomplete="off" autocapitalize="none" spellcheck="false"' +
      fieldsetDisabled +
      "></label>" +
      '<p class="sync-field-hint">Token 仅保存在当前浏览器；请只授予此私有仓库的 <strong>Contents: Read and write</strong> 权限，不要填写账号密码。</p>' +
      errorBox +
      '<div class="sync-form-actions"><p>' +
      esc(actionHint) +
      '</p><button type="submit" class="btn btn-primary" data-sync-submit' +
      fieldsetDisabled +
      ">" +
      (syncConnecting ? icon("sync", 16, "is-spinning") : "") +
      submitLabel +
      "</button></div>" +
      "</form>" +
      '<p class="sync-warning">' +
      icon("lock", 15) +
      "<span><strong>安全提示：</strong>不要使用 GitHub 账号密码或对所有仓库都有写权限的 Token。公共电脑上使用后，请点击“断开同步”清除本机保存的 Token。</span></p>" +
      footer +
      "</div>";
  }

  async function connectSync() {
    if (syncConnecting) return;
    if (syncInFlight) {
      showToast("当前正在同步，请稍候再修改连接设置。", "error");
      return;
    }
    const draft = ui.syncDraft || blankSyncDraft();
    const owner = String(draft.owner || "").trim();
    const repo = String(draft.repo || "").trim();
    const branch = String(draft.branch || "").trim();
    const path = normalizeSyncPath(draft.path);
    const token = String(draft.token || "").trim();
    const invalidName = /^[A-Za-z0-9_.-]+$/;
    let validation = "";
    if (!owner || !repo || !token) validation = "请完整填写 GitHub 用户名 / 组织、仓库名和 Token。";
    else if (!invalidName.test(owner) || !invalidName.test(repo)) validation = "GitHub 用户名和仓库名只能包含字母、数字、点、下划线和连字符。";
    else if (!path) validation = "进度文件路径格式不正确，请使用类似 progress.json 的文件名。";
    if (validation) {
      ui.syncFormError = validation;
      renderSyncDialogBody();
      showToast(validation, "error");
      return;
    }

    window.clearTimeout(syncDebounceTimer);
    syncDebounceTimer = null;
    syncQueued = false;
    syncConnecting = true;
    ui.syncFormError = "";
    updateSyncIndicators();
    renderSyncDialogBody();
    const candidate = {
      owner,
      repo,
      branch,
      path,
      token,
      lastSha: null,
      lastSyncedAt: 0,
      lastRemoteUpdatedAt: 0,
      lastError: "",
      lastErrorAt: 0,
      defaultBranch: "",
    };

    try {
      const repoInfo = await githubFetch(candidate, repoApiRoot(candidate));
      if (!repoInfo || repoInfo.private !== true) {
        const publicError = new Error("PUBLIC_REPO");
        publicError.code = "PUBLIC_REPO";
        throw publicError;
      }
      candidate.defaultBranch = repoInfo.default_branch || "";
      if (branch) {
        try {
          await githubFetch(candidate, repoApiRoot(candidate) + "/branches/" + encodeURIComponent(branch));
        } catch (branchError) {
          if (branchError.status === 404) {
            const missingBranch = new Error("BAD_BRANCH");
            missingBranch.code = "BAD_BRANCH";
            throw missingBranch;
          }
          throw branchError;
        }
      }

      const remote = await githubGetFile(candidate);
      let message = "";
      if (remote.exists) {
        const remoteAt = Number(remote.payload.updatedAt) || 0;
        const localAt = Number(state.updatedAt) || 0;
        if (!hasLearningData(state) || remoteAt > localAt) {
          syncConfig = Object.assign({}, candidate, {
            lastSha: remote.sha,
            lastSyncedAt: Date.now(),
            lastRemoteUpdatedAt: remoteAt,
          });
          persistSyncConfig();
          installRemoteState(remote.payload);
          message = "已连接 GitHub，并载入了云端学习进度。";
        } else {
          if (!state.updatedAt) state.updatedAt = Date.now();
          writeLocalState();
          const newSha = await putSyncFile(candidate, makeRemotePayload(state), remote.sha);
          syncConfig = Object.assign({}, candidate, {
            lastSha: newSha,
            lastSyncedAt: Date.now(),
            lastRemoteUpdatedAt: Number(state.updatedAt) || 0,
          });
          persistSyncConfig();
          message = "已连接 GitHub，并上传了本机学习进度。";
        }
      } else {
        if (!state.updatedAt) {
          state.updatedAt = Date.now();
          writeLocalState();
        }
        const newSha = await putSyncFile(candidate, makeRemotePayload(state), null);
        syncConfig = Object.assign({}, candidate, {
          lastSha: newSha,
          lastSyncedAt: Date.now(),
          lastRemoteUpdatedAt: Number(state.updatedAt) || 0,
        });
        persistSyncConfig();
        message = "已连接 GitHub 云同步，并创建了进度文件。";
      }
      ui.syncDraft = syncDraftFromConfig();
      ui.syncFormError = "";
      syncConnecting = false;
      updateSyncIndicators();
      renderSyncDialogBody();
      showToast(message);
    } catch (error) {
      syncConnecting = false;
      let message;
      if (error && error.code === "PUBLIC_REPO") message = "为保护笔记隐私，请把进度仓库设为 Private（私有）后再连接。";
      else if (error && error.code === "BAD_BRANCH") message = "分支不存在，请留空使用默认分支，或填写正确的分支名。";
      else message = friendlyGitHubError(error);
      ui.syncFormError = message;
      updateSyncIndicators();
      renderSyncDialogBody();
      showToast(message, "error");
    }
  }

  function requestDisconnectSync() {
    if (syncConnecting || syncInFlight) {
      showToast("正在同步，请稍候再断开。", "error");
      return;
    }
    openConfirm({
      title: "断开 GitHub 云同步？",
      message: "将清除本机保存的 Token 和连接设置。本机学习记录和 GitHub 仓库里的进度文件不会被删除。",
      confirmLabel: "断开同步",
      danger: true,
      onConfirm: () => {
        window.clearTimeout(syncDebounceTimer);
        syncDebounceTimer = null;
        syncQueued = false;
        syncConfig = null;
        persistSyncConfig();
        ui.syncDraft = blankSyncDraft();
        ui.syncFormError = "";
        updateSyncIndicators();
        if (dom.syncDialog && dom.syncDialog.open) renderSyncDialogBody();
        showToast("已断开云同步，本机学习记录不受影响。");
      },
    });
  }

  function manualSync() {
    if (!isSyncEnabled()) {
      showToast("请先填写仓库信息和 Token。");
      return;
    }
    if (syncInFlight || syncConnecting) {
      showToast("正在同步，请稍候。");
      return;
    }
    syncNow({ manual: true });
  }

  // ------------------------------------------------------------------------
  // Actions
  // ------------------------------------------------------------------------

  function selectOption(key) {
    const session = state.session;
    if (!session) return;
    const q = sessionQuestion(session);
    if (!q) return;
    const answer = session.answers[q.id] || { selected: [] };
    if (answer.submitted) return;
    let selected = (answer.selected || []).slice();
    if (q.type === "single") {
      selected = [key];
    } else if (selected.indexOf(key) !== -1) {
      selected = selected.filter((item) => item !== key);
    } else {
      selected.push(key);
    }
    selected.sort();
    session.answers[q.id] = Object.assign({}, answer, { selected });
    saveState();
    refreshPreserveScroll();
  }

  function submitAnswer() {
    const session = state.session;
    if (!session || session.exam) return;
    const q = sessionQuestion(session);
    if (!q) return;
    const answer = session.answers[q.id];
    if (!answer || answer.submitted || !answer.selected || !answer.selected.length) return;
    const selected = answer.selected.slice().sort();
    const correct = selected.join("") === q.answer;
    session.answers[q.id] = Object.assign({}, answer, { selected, submitted: true, correct });
    recordAttempt(q.id, selected, correct);
    saveState();
    refreshPreserveScroll();
    window.requestAnimationFrame(() => {
      const feedback = document.querySelector(".feedback");
      if (feedback) {
        const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        feedback.scrollIntoView({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
      }
    });
  }

  function nextQuestion() {
    const session = state.session;
    if (!session) return;
    if (session.exam) {
      if (session.index >= session.qids.length - 1) {
        requestExamSubmit();
        return;
      }
      session.index += 1;
      saveState();
      renderRoute({ scroll: true });
      return;
    }
    const q = sessionQuestion(session);
    const answer = q ? session.answers[q.id] : null;
    if (!answer || !answer.submitted) return;
    if (countUnsubmitted(session) === 0) {
      finishSession(false);
      return;
    }
    if (session.index < session.qids.length - 1) {
      session.index += 1;
      saveState();
      renderRoute({ scroll: true });
      return;
    }
    const missingIndex = session.qids.findIndex((qid) => !session.answers[qid] || !session.answers[qid].submitted);
    if (missingIndex !== -1) {
      session.index = missingIndex;
      saveState();
      renderRoute({ scroll: true });
      showToast("还有 " + countUnsubmitted(session) + " 题未作答，已跳转到下一道。");
    }
  }

  function prevQuestion() {
    const session = state.session;
    if (!session || session.index <= 0) return;
    session.index -= 1;
    saveState();
    renderRoute({ scroll: true });
  }

  function skipQuestion() {
    const session = state.session;
    if (!session || session.exam) return;
    const q = sessionQuestion(session);
    const answer = q ? session.answers[q.id] : null;
    if (answer && answer.submitted) return;
    let nextIndex = session.index + 1;
    if (nextIndex >= session.qids.length) {
      nextIndex = session.qids.findIndex(
        (qid, index) => index !== session.index && (!session.answers[qid] || !session.answers[qid].submitted)
      );
      if (nextIndex === -1) {
        showToast("已经是最后一道题了，完成作答后再继续吧。");
        return;
      }
    }
    session.index = nextIndex;
    saveState();
    renderRoute({ scroll: true });
  }

  function goToQuestion(index) {
    const session = state.session;
    if (!session) return;
    const target = Number(index);
    if (!Number.isInteger(target) || target < 0 || target >= session.qids.length) return;
    session.index = target;
    saveState();
    if (dom.paletteDialog && dom.paletteDialog.open) dom.paletteDialog.close();
    renderRoute({ scroll: true });
  }

  function requestExamSubmit() {
    const session = state.session;
    if (!session || !session.exam) return;
    const left = countUnsubmitted(session);
    openConfirm({
      title: "确认交卷？",
      message: left
        ? "还有 " + left + " 道题未作答，未作答的题目将按错误计分。交卷后不能再修改答案。"
        : "所有题目都已作答。交卷后将统一评分，不能再修改答案。",
      confirmLabel: left ? "仍然交卷" : "确认交卷",
      onConfirm: () => finishSession(false),
    });
  }

  function finishSession(auto) {
    const session = state.session;
    if (!session) return;
    if (!session.exam && countUnsubmitted(session) > 0) {
      showToast("还有 " + countUnsubmitted(session) + " 题未完成，请先作答。", "error");
      return;
    }
    const resultAnswers = {};
    let correctCount = 0;
    let unanswered = 0;
    session.qids.forEach((qid) => {
      const q = QMAP.get(qid);
      if (!q) return;
      const answer = session.answers[qid] || { selected: [] };
      const selected = (answer.selected || []).slice().sort();
      const correct = selected.length > 0 && selected.join("") === q.answer;
      if (correct) correctCount += 1;
      if (session.exam) {
        if (!selected.length) unanswered += 1;
        recordAttempt(qid, selected, correct);
      }
      resultAnswers[qid] = { selected, submitted: true, correct };
    });
    const total = session.qids.length;
    const valid = session.qids.filter((qid) => QMAP.has(qid)).length;
    const finalTotal = valid || total;
    const endTime = session.exam ? Math.min(Date.now(), session.endsAt) : Date.now();
    const result = {
      id: makeId("r"),
      mode: session.mode,
      title: session.title,
      qids: session.qids.slice(),
      answers: resultAnswers,
      correctCount,
      total: finalTotal,
      wrongCount: finalTotal - correctCount,
      unansweredCount: unanswered,
      accuracy: finalTotal ? Math.round((correctCount / finalTotal) * 100) : 0,
      durationSec: Math.max(1, Math.round((endTime - session.startedAt) / 1000)),
      finishedAt: Date.now(),
      exam: !!session.exam,
      chapterId: session.chapterId || null,
      timedOut: !!auto,
    };
    state.lastResult = result;
    state.session = null;
    ui.resultFilter = "all";
    if (session.exam) {
      state.examHistory.unshift({
        id: result.id,
        date: result.finishedAt,
        correct: result.correctCount,
        total: result.total,
        accuracy: result.accuracy,
        durationSec: result.durationSec,
      });
      state.examHistory = state.examHistory.slice(0, 10);
    }
    saveState();
    closeAllDialogs();
    navigate("#/result");
    showToast(
      auto
        ? "考试时间到，已自动交卷。"
        : session.exam
          ? "已交卷，成绩已生成。"
          : "练习完成，成绩已生成。"
    );
  }

  function retryResult() {
    const result = state.lastResult;
    if (!result) return;
    if (result.exam) {
      launchSession(buildExamSession());
      return;
    }
    const qids = result.qids.filter((qid) => QMAP.has(qid));
    if (!qids.length) return;
    launchSession(
      createSession({
        mode: result.mode,
        title: result.title,
        chapterId: result.chapterId,
        qids,
      })
    );
  }

  function retryResultWrong() {
    const result = state.lastResult;
    if (!result) return;
    const wrongIds = result.qids.filter((qid) => !result.answers[qid] || !result.answers[qid].correct);
    if (!wrongIds.length) {
      showToast("本次没有错题，做得不错。");
      return;
    }
    launchSession(createSession({ mode: "wrong", title: "错题强化", qids: wrongIds }));
  }

  function syncFavoriteButtons(qid, active) {
    const buttons = document.querySelectorAll('button[data-action="toggle-favorite"][data-qid="' + qid + '"]');
    buttons.forEach((button) => {
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
      button.setAttribute("aria-label", active ? "取消收藏本题" : "收藏本题");
      button.title = active ? "取消收藏" : "收藏本题";
      const label = button.querySelector("[data-fav-label]");
      if (label) label.textContent = active ? "取消收藏" : "收藏本题";
    });
  }

  function toggleFavorite(qid) {
    const q = QMAP.get(qid);
    if (!q) return;
    const active = state.favorites.indexOf(qid) === -1;
    if (active) state.favorites.unshift(qid);
    else state.favorites = state.favorites.filter((id) => id !== qid);
    saveState();
    if (currentRoute() === "favorites") {
      refreshPreserveScroll();
    } else {
      syncFavoriteButtons(qid, active);
    }
    showToast(active ? "已收藏本题。" : "已取消收藏。");
  }

  function removeWrong(qid) {
    if (state.wrongIds.indexOf(qid) === -1) return;
    state.wrongIds = state.wrongIds.filter((id) => id !== qid);
    saveState();
    refreshPreserveScroll();
    showToast("已移出错题本。");
  }

  function openPaletteDialog() {
    const session = state.session;
    if (!session) return;
    dom.paletteDialogBody.innerHTML = paletteBodyHtml(session);
    if (!dom.paletteDialog.open) dom.paletteDialog.showModal();
  }

  function renderDataDialogBody() {
    const stats = getStats();
    const syncInfo = getSyncStatusInfo();
    const privacyText = isSyncEnabled()
      ? "<strong>同步已开启：</strong>学习记录会写入你指定的 GitHub 私有仓库，Token 只保存在当前浏览器。可随时导出备份；更换设备后可在“云同步”中填入同一仓库继续学习。"
      : "<strong>本机保存：</strong>练习记录、错题、收藏和笔记只保存在当前浏览器，不会上传到网络。开启“云同步”后才会备份到你的 GitHub 私有仓库；也可以先用下方按钮导出备份。";
    dom.dataDialogBody.innerHTML =
      '<div class="sync-entry"><span class="sync-entry-icon ' +
      syncInfo.dot +
      '">' +
      icon("cloud", 21) +
      '</span><div class="sync-entry-copy"><strong>GitHub 云同步</strong><span>' +
      esc(syncSummaryShort()) +
      '</span></div><button type="button" class="btn btn-soft btn-sm" data-action="open-sync">' +
      (isSyncEnabled() ? "查看" : "去开启") +
      "</button></div>" +
      '<div class="data-summary">' +
      "<div><strong>" +
      stats.answered +
      "</strong><span>已练题数</span></div>" +
      "<div><strong>" +
      stats.attempts +
      "</strong><span>累计作答次数</span></div>" +
      "<div><strong>" +
      stats.accuracy +
      "%</strong><span>累计正确率</span></div>" +
      "<div><strong>" +
      stats.wrong +
      "</strong><span>错题待巩固</span></div>" +
      "</div>" +
      '<p class="privacy-note">' +
      privacyText +
      "</p>" +
      '<div class="data-actions"><button type="button" class="btn btn-soft btn-sm" data-action="export-data">' +
      icon("download", 15) +
      "导出学习记录</button>" +
      '<div class="right-actions"><button type="button" class="text-btn danger" data-action="request-reset">清空学习数据</button>' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="close-data">完成</button></div></div>';
  }

  function openDataDialog() {
    renderDataDialogBody();
    if (!dom.dataDialog.open) dom.dataDialog.showModal();
  }

  function exportData() {
    try {
      const payload = {
        app: "星火刷题",
        exportedAt: new Date().toISOString(),
        data: {
          records: state.records,
          wrongIds: state.wrongIds,
          favorites: state.favorites,
          notes: state.notes,
          daily: state.daily,
          examHistory: state.examHistory,
        },
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "星火刷题-学习记录-" + dayKey() + ".json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast("学习记录已导出。");
    } catch (error) {
      showToast("导出失败，请稍后再试。", "error");
    }
  }

  function requestReset() {
    const syncResetNote = isSyncEnabled()
      ? " 当前已开启 GitHub 云同步，清空后也会在下次同步时清空云端进度文件；GitHub 历史提交仍可找回旧版本。"
      : "";
    openConfirm({
      title: "清空全部学习数据？",
      message: "已练进度、错题本、收藏、笔记和模拟考试记录都会被清空，且无法恢复。" + syncResetNote,
      confirmLabel: "确认清空",
      danger: true,
      onConfirm: () => {
        state = blankState();
        ui.bankQuery = "";
        ui.bankChapter = "all";
        ui.bankType = "all";
        ui.bankLimit = 16;
        ui.resultFilter = "all";
        saveState();
        closeAllDialogs();
        navigate("#/home");
        showToast("学习数据已清空。");
      },
    });
  }

  function resetBankFilters() {
    ui.bankQuery = "";
    ui.bankChapter = "all";
    ui.bankType = "all";
    ui.bankLimit = 16;
    const search = document.getElementById("bank-search");
    const chapter = document.getElementById("bank-chapter");
    const type = document.getElementById("bank-type");
    if (search) search.value = "";
    if (chapter) chapter.value = "all";
    if (type) type.value = "all";
    renderBankResultsOnly();
  }

  function handleAction(action, element) {
    switch (action) {
      case "start-random":
        withSessionGuard(buildRandomSession);
        break;
      case "start-chapter": {
        const chapterId = Number(element.dataset.chapter);
        withSessionGuard(() => buildChapterSession(chapterId));
        break;
      }
      case "start-exam":
        if (state.session && state.session.exam) navigate("#/quiz");
        else withSessionGuard(buildExamSession);
        break;
      case "start-wrong":
        if (!state.wrongIds.length) {
          navigate("#/wrong");
          showToast("错题本还是空的，先去做一组练习吧。");
        } else {
          withSessionGuard(buildWrongSession);
        }
        break;
      case "start-favorites":
        if (!state.favorites.length) {
          navigate("#/favorites");
          showToast("还没有收藏题目，遇到重点题记得点亮星标。");
        } else {
          withSessionGuard(buildFavoriteSession);
        }
        break;
      case "open-data":
        openDataDialog();
        break;
      case "close-data":
        if (dom.dataDialog.open) dom.dataDialog.close();
        break;
      case "export-data":
        exportData();
        break;
      case "request-reset":
        requestReset();
        break;
      case "open-sync":
        openSyncDialog();
        break;
      case "close-sync":
        if (dom.syncDialog.open) dom.syncDialog.close();
        break;
      case "sync-now":
        manualSync();
        break;
      case "sync-disconnect":
        requestDisconnectSync();
        break;
      case "open-palette":
        openPaletteDialog();
        break;
      case "close-palette":
        if (dom.paletteDialog.open) dom.paletteDialog.close();
        break;
      case "leave-quiz": {
        const wasExam = !!(state.session && state.session.exam);
        navigate("#/home");
        showToast(wasExam ? "考试仍在计时，可随时回来继续。" : "进度已保存，可随时回来继续。");
        break;
      }
      case "select-option":
        selectOption(element.dataset.key);
        break;
      case "submit-answer":
        submitAnswer();
        break;
      case "next-question":
        nextQuestion();
        break;
      case "prev-question":
        prevQuestion();
        break;
      case "skip-question":
        skipQuestion();
        break;
      case "go-question":
        goToQuestion(element.dataset.index);
        break;
      case "open-exam-submit":
        requestExamSubmit();
        break;
      case "toggle-favorite":
        toggleFavorite(element.dataset.qid);
        break;
      case "remove-wrong":
        removeWrong(element.dataset.qid);
        break;
      case "retry-result":
        retryResult();
        break;
      case "retry-result-wrong":
        retryResultWrong();
        break;
      case "set-result-filter":
        ui.resultFilter = element.dataset.filter === "wrong" ? "wrong" : "all";
        refreshPreserveScroll();
        break;
      case "bank-load-more":
        ui.bankLimit += 16;
        renderBankResultsOnly();
        break;
      case "reset-bank-filters":
        resetBankFilters();
        break;
      default:
        break;
    }
  }

  // ------------------------------------------------------------------------
  // Event handlers
  // ------------------------------------------------------------------------

  function handleClick(event) {
    const target = event.target.closest("[data-action]");
    if (!target) return;
    const action = target.dataset.action;
    if (
      action === "open-data" ||
      action === "close-data" ||
      action === "request-reset" ||
      action === "close-palette" ||
      action === "open-palette" ||
      action === "open-sync" ||
      action === "close-sync"
    ) {
      event.preventDefault();
    }
    handleAction(action, target);
  }

  function handleInput(event) {
    const target = event.target;
    if (target.matches && target.matches("[data-sync-field]")) {
      if (!ui.syncDraft) ui.syncDraft = blankSyncDraft();
      ui.syncDraft[target.dataset.syncField] = target.value;
      if (ui.syncFormError) {
        ui.syncFormError = "";
        const errorBox = dom.syncDialog.querySelector(".sync-form-error");
        if (errorBox) errorBox.remove();
      }
      return;
    }
    if (target.id === "bank-search") {
      ui.bankQuery = target.value;
      ui.bankLimit = 16;
      renderBankResultsOnly();
      return;
    }
    if (target.matches && target.matches("[data-note-input]")) {
      const qid = target.dataset.qid;
      const value = target.value;
      if (!qid) return;
      if (value.trim()) state.notes[qid] = value;
      else delete state.notes[qid];
      saveState();
      const box = target.closest(".note-box");
      const status = box ? box.querySelector("[data-note-status]") : null;
      if (status) status.textContent = value.trim() ? "已保存" : "仅保存在本机";
    }
  }

  function handleChange(event) {
    const target = event.target;
    if (target.id === "bank-chapter") {
      ui.bankChapter = target.value;
      ui.bankLimit = 16;
      renderBankResultsOnly();
    } else if (target.id === "bank-type") {
      ui.bankType = target.value;
      ui.bankLimit = 16;
      renderBankResultsOnly();
    }
  }

  function handleSubmit(event) {
    if (event.target && event.target.id === "sync-form") {
      event.preventDefault();
      connectSync();
    }
  }

  function handleKeyDown(event) {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    if (currentRoute() !== "quiz" || !state.session) return;
    if (document.querySelector("dialog[open]")) return;
    const target = event.target;
    if (
      target &&
      target.closest &&
      target.closest("input, textarea, select, button, a, summary, [contenteditable]")
    ) {
      return;
    }
    const session = state.session;
    const q = sessionQuestion(session);
    if (!q) return;
    const answer = session.answers[q.id] || { selected: [] };
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    let optionKey = null;
    if (/^[1-4]$/.test(key)) optionKey = "ABCD"[Number(key) - 1];
    else if (/^[a-d]$/.test(key)) optionKey = key.toUpperCase();
    if (optionKey) {
      event.preventDefault();
      if (!answer.submitted) selectOption(optionKey);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (session.exam) {
        nextQuestion();
      } else if (!answer.submitted) {
        if ((answer.selected || []).length) submitAnswer();
      } else {
        nextQuestion();
      }
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      if (session.exam) nextQuestion();
      else if (answer.submitted) nextQuestion();
      else skipQuestion();
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      prevQuestion();
    }
  }

  function bindEvents() {
    document.addEventListener("click", handleClick);
    document.addEventListener("input", handleInput);
    document.addEventListener("change", handleChange);
    document.addEventListener("submit", handleSubmit);
    document.addEventListener("keydown", handleKeyDown);
    dom.confirmCancel.addEventListener("click", () => dom.confirmDialog.close());
    dom.confirmOk.addEventListener("click", () => {
      const callback = pendingConfirm;
      pendingConfirm = null;
      dom.confirmDialog.close();
      if (typeof callback === "function") callback();
    });
    dom.confirmDialog.addEventListener("close", () => {
      pendingConfirm = null;
    });
    [dom.confirmDialog, dom.paletteDialog, dom.dataDialog, dom.syncDialog].forEach((dialog) => {
      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) dialog.close();
      });
    });
    [dom.dataDialog, dom.syncDialog].forEach((dialog) => {
      dialog.addEventListener("close", () => {
        if (isSyncEnabled() && !syncConnecting && !dom.syncDialog.open) syncNow({ reason: "dialog-close" });
      });
    });
    window.addEventListener("hashchange", () => renderRoute({ scroll: true }));
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && !document.querySelector("dialog[open]")) {
        syncNow({ reason: "visibility" });
      }
    });
    window.addEventListener("online", () => {
      syncNow({ reason: "online" });
    });
  }

  function init() {
    dom.app = document.getElementById("app");
    dom.toast = document.getElementById("toast");
    dom.confirmDialog = document.getElementById("confirm-dialog");
    dom.confirmTitle = document.getElementById("confirm-title");
    dom.confirmMessage = document.getElementById("confirm-message");
    dom.confirmSymbol = document.getElementById("confirm-symbol");
    dom.confirmCancel = document.getElementById("confirm-cancel");
    dom.confirmOk = document.getElementById("confirm-ok");
    dom.paletteDialog = document.getElementById("palette-dialog");
    dom.paletteDialogBody = document.getElementById("palette-dialog-body");
    dom.dataDialog = document.getElementById("data-dialog");
    dom.dataDialogBody = document.getElementById("data-dialog-body");
    dom.syncDialog = document.getElementById("sync-dialog");
    dom.syncDialogBody = document.getElementById("sync-dialog-body");

    renderShell();
    document
      .querySelectorAll(
        "#palette-dialog [data-action='close-palette'], #data-dialog [data-action='close-data'], #sync-dialog [data-action='close-sync']"
      )
      .forEach((button) => {
        button.innerHTML = icon("x", 18);
      });
    bindEvents();
    if (!window.location.hash) {
      try {
        window.history.replaceState(null, "", "#/home");
      } catch (error) {
        window.location.hash = "#/home";
      }
    }
    renderRoute({ scroll: true });
    window.setTimeout(() => {
      if (isSyncEnabled()) syncNow({ reason: "startup" });
    }, 350);
    syncPollTimer = window.setInterval(() => {
      if (
        document.visibilityState === "visible" &&
        !document.querySelector("dialog[open]") &&
        !isUserEditing()
      ) {
        syncNow({ reason: "poll" });
      }
    }, SYNC_POLL_MS);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
