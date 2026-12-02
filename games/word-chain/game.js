/* 끝말잇기 — 컴퓨터와 번갈아 낱말을 잇는 문해력 게임
   한 판: 컴퓨터가 첫 낱말을 내면, 학생이 그 끝 글자로 시작하는 낱말을 이어 쓴다. 학생 낱말 10개를 이으면 성공.
   점수(1~5점)·마일리지·하루 판 수·랭킹은 수상한 단톡방과 같은 규칙이며 서버(Apps Script "게임기록" 시트)가 정한다.
   - 점수: 성공하면 5점에서 실수 1번마다, 힌트를 썼으면 1점 더 줄어든다(성공하면 최저 2점). 하트 3개를 잃어 실패해도 참여한 판은 1점.
   - 낱말 확인: 컴퓨터가 아는 낱말(기본 낱말 + 학습 어휘)은 바로 통과, 모르는 낱말은 서버가 우리말샘 사전에서 "표준 일반어 명사"인지 확인한다.
   - 구글 시트에 연결되지 않은 환경(내 컴퓨터에서 시험할 때)은 '시험 모드'로 기록·보상 없이 연습만 하고, 사전 확인은 건너뛴다. */
(function () {
  "use strict";
  const GAME_ID = "word-chain";
  const TARGET = 10;           // 학생이 이어야 하는 낱말 수
  const MIN_END_WORDS = 3;     // 컴퓨터가 이을 낱말이 없을 때 '항복'으로 인정하는 최소 낱말 수(너무 일찍 끝나는 한방 낱말 방지)
  const KEY = "moonhae15_game_wordchain_v1";
  const app = document.getElementById("app");
  const topRight = document.getElementById("topRight");
  const APP_HOME = "../../index.html";

  try {
    const th = localStorage.getItem("moonhae15_theme");
    if (th) document.documentElement.setAttribute("data-theme", th);
  } catch (e) {}

  /* ---------- 낱말 규칙(두음법칙·낱말 목록) ---------- */
  const IOTIZED = [2, 3, 6, 7, 12, 17, 20];       // ㅑ ㅒ ㅕ ㅖ ㅛ ㅠ ㅣ
  function dueum(ch) {                              // 라→나, 리→이, 녀→여 …  (끝 글자가 ch일 때 다음 낱말이 시작해도 되는 다른 글자)
    const code = ch.charCodeAt(0) - 0xAC00;
    if (code < 0 || code > 11171) return [];
    const ini = Math.floor(code / 588), med = Math.floor((code % 588) / 28), fin = code % 28;
    const make = i => String.fromCharCode(0xAC00 + (i * 21 + med) * 28 + fin);
    if (ini === 5) return [make(IOTIZED.includes(med) ? 11 : 2)];     // ㄹ → ㅇ / ㄴ
    if (ini === 2 && IOTIZED.includes(med)) return [make(11)];         // ㄴ → ㅇ
    return [];
  }
  const allowedStarts = ch => [ch].concat(dueum(ch));

  const VOCAB = new Map();                          // 학습 어휘: 낱말 → 뜻풀이
  (window.WC_VOCAB || []).forEach(v => VOCAB.set(v.w, v.d));
  const POOL = Array.from(new Set((window.WC_BASE || []).concat(Array.from(VOCAB.keys()))));
  const POOL_SET = new Set(POOL);
  const BY_FIRST = {};
  POOL.forEach(w => { (BY_FIRST[w[0]] = BY_FIRST[w[0]] || []).push(w); });
  const lastCh = w => w[w.length - 1];

  /** 이 글자로 시작할 수 있는, 아직 안 쓴 컴퓨터 낱말들 */
  function candidates(ch, used) {
    const out = [];
    allowedStarts(ch).forEach(s => (BY_FIRST[s] || []).forEach(w => { if (!used.has(w)) out.push(w); }));
    return out;
  }
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];

  /** 컴퓨터가 낼 낱말: 학생이 다음에 이을 수 있도록 끝 글자에 이을 낱말이 충분히 남은 것만, 학습 어휘를 자주 */
  function computerWord(ch, used) {
    const all = candidates(ch, used);
    if (!all.length) return null;
    const safe = all.filter(w => candidates(lastCh(w), new Set([...used, w])).length >= 3);
    const pool = safe.length ? safe : all;
    const vocab = pool.filter(w => VOCAB.has(w));
    return (vocab.length && Math.random() < 0.5) ? pick(vocab) : pick(pool);
  }
  window.WC_LOGIC = { dueum, allowedStarts, candidates, computerWord, POOL, VOCAB };

  /* ---------- 학생 · 서버 ---------- */
  const ENDPOINT = ((typeof APP_CONFIG !== "undefined" && APP_CONFIG.SHEET_WEBAPP_URL) || "").trim();
  let student = null;
  let preview = false;
  try { student = JSON.parse(sessionStorage.getItem("moonhae15_preview")); preview = !!student; } catch (e) {}   // 관리자 미리보기(이 탭)
  if (!student) { try { student = JSON.parse(localStorage.getItem("moonhae15_student")); } catch (e) {} }
  const idQuery = () => `grade=${encodeURIComponent(student.grade)}&cls=${encodeURIComponent(student.cls)}&number=${encodeURIComponent(student.number)}&studentId=${encodeURIComponent(student.id)}`;

  async function apiStatus() {
    if (!ENDPOINT) return { status: "local" };
    if (!student) return { status: "nologin" };
    try {
      const res = await fetch(`${ENDPOINT}?gameStatus=1&game=${GAME_ID}&${idQuery()}`);
      if (!res.ok) return { status: "error", reason: "network" };
      const data = await res.json();
      if (data && data.status === "ok" && (typeof data.playsLeft !== "number" || data.game !== GAME_ID)) return { status: "error", reason: "server_old" };   // 서버가 아직 끝말잇기를 모르는 옛 버전
      return data;
    } catch (e) { return { status: "error", reason: "network" }; }
  }
  async function apiRanking() {
    if (!ENDPOINT || !student) return null;
    try {
      const res = await fetch(`${ENDPOINT}?gameRanking=1&${idQuery()}`);
      if (!res.ok) return null;
      const d = await res.json();
      return d && d.status === "ok" ? d : null;
    } catch (e) { return null; }
  }
  async function apiResult(payload) {
    for (let attempt = 0; attempt <= 2; attempt++) {
      try {
        const res = await fetch(ENDPOINT, { method: "POST", body: JSON.stringify(payload) });
        if (res.ok) return await res.json();
      } catch (e) { /* 아래에서 다시 시도 */ }
      if (attempt < 2) await new Promise(r => setTimeout(r, 500 * (attempt + 1)));
    }
    return { status: "error", reason: "network" };
  }
  const wordCache = new Map();
  /** 사전 확인: {valid, def} / 확인하지 못했으면 {error} */
  async function apiWordCheck(word) {
    if (wordCache.has(word)) return wordCache.get(word);
    for (let attempt = 0; attempt <= 1; attempt++) {
      try {
        const res = await fetch(`${ENDPOINT}?wordCheck=1&word=${encodeURIComponent(word)}&${idQuery()}`);
        if (res.ok) {
          const d = await res.json();
          if (d && d.status === "ok") { const r = { valid: !!d.valid, def: d.def || "" }; wordCache.set(word, r); return r; }
          if (d && d.reason) return { error: d.reason };
        }
      } catch (e) { /* 다시 시도 */ }
      await new Promise(r => setTimeout(r, 400));
    }
    return { error: "network" };
  }

  /* ---------- 저장(이 기기에만: 시험 모드용) ---------- */
  let store = { best: {} };
  try { store = JSON.parse(localStorage.getItem(KEY)) || store; } catch (e) {}
  if (!store.best) store.best = {};
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} };

  let G = { status: "loading" };
  let RK = null;
  const isLocal = () => G.status === "local";
  const canPlay = () => isLocal() || (G.status === "ok" && G.learned && G.playsLeft > 0);
  function localDate() { return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10); }
  const todayDate = () => (G.status === "ok" && G.date) ? G.date : localDate();
  const caseId = () => "wc-" + todayDate().replace(/-/g, "");
  const bestToday = () => (G.status === "ok" ? (G.best && G.best[caseId()]) : store.best[caseId()]) || 0;

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const heartsHtml = (n, max = 5) => Array.from({ length: max }, (_, i) => `<span class="${i < n ? "" : "star-off"}">❤️</span>`).join("");
  const playId = () => "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  const rankChip = () => (RK && RK.schoolRank > 0 ? (RK.test ? `<span class="chip2">🧪 테스트 반 · 참고 전교 ${RK.schoolRank}위</span>` : `<span class="chip2">🏆 전교 ${RK.schoolRank}위 · 우리 반 ${RK.classRank}위</span>`) : "");

  function toast(msg) {
    let t = document.getElementById("toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("show"), 2200);
  }

  /* ---------- 홈 ---------- */
  function statusBanner() {
    if (G.status === "loading") return `<div class="card status"><b>⏳ 오늘의 상태를 확인하고 있어요…</b></div>`;
    if (G.status === "nologin") return `<div class="card status warn"><b>🔑 먼저 문해력 15분에 로그인해 주세요</b><p class="sub">게임은 로그인한 학생만 할 수 있어요.</p><a class="btn small" href="${APP_HOME}">로그인하러 가기</a></div>`;
    if (G.status === "error" && G.reason === "server_old") return `<div class="card status"><b>🛠️ 게임을 준비하고 있어요</b><p class="sub">곧 열려요! 조금만 기다려 주세요.</p></div>`;
    if (G.status === "error") return `<div class="card status warn"><b>😵 연결이 불안정해요</b><p class="sub">잠시 뒤에 다시 시도해 주세요.</p><button class="btn small" id="retryStatus" type="button">다시 확인</button></div>`;
    if (G.status === "local") return `<div class="card status"><b>🧪 시험 모드</b><p class="sub">구글 시트에 연결되지 않아 기록·보상 없이 연습만 하고, 낱말 사전 확인도 건너뛰어요.</p></div>`;
    if (!G.learned) return `<div class="card status warn"><b>🔒 오늘 학습을 먼저 끝내면 열려요</b><p class="sub">오늘의 학습 회차를 완료하면 게임이 열려요.</p><a class="btn small" href="${APP_HOME}">학습하러 가기</a></div>`;
    const chips = `<div class="chips"><span class="chip2">${esc(G.title || "")}</span><span class="chip2">❤️ 총 ${G.totalPoints || 0}점</span><span class="chip2">🪙 게임 ${G.mileage || 0}P</span>${rankChip()}</div>`;
    if (G.playsLeft <= 0) return `<div class="card status"><b>🌙 오늘 끝말잇기를 모두 했어요</b><p class="sub">오늘 한 판 ${G.plays}/${G.limit}판 · 내일 또 만나요!</p>${chips}<a class="btn small ghost" href="${APP_HOME}#game">게임 허브로</a></div>`;
    return `<div class="card status ok"><b>✅ 오늘 남은 판 ${G.playsLeft} / ${G.limit}판</b>${chips}</div>`;
  }
  function topStatus() {
    topRight.innerHTML = G.status === "ok" ? `<span class="left-pill" title="오늘 남은 판">🎟️ ${G.playsLeft}/${G.limit}</span>` : "";
  }

  function renderHome() {
    topStatus();
    const best = bestToday();
    const open = canPlay();
    app.innerHTML = `
      <h1 style="font-size:24px">끝말잇기</h1>
      <p class="lead">컴퓨터와 번갈아 낱말을 이어 보세요. <b>학습한 어휘</b>로 이으면 뜻도 알려 줘요!</p>
      ${statusBanner()}
      <button class="wc-start-card${open ? "" : " locked"}" id="startBtn" type="button">
        <span class="wc-start-ico"><span class="ico-ko">가나</span></span>
        <span class="wc-start-body">
          <span class="wc-start-name">오늘의 끝말잇기</span><br>
          <span class="wc-start-sub">낱말 ${TARGET}개를 이으면 성공 · 하트 3개</span>
        </span>
        <span class="stars heart-score">${open || best ? (best ? heartsHtml(best) + `<small>오늘 ${best}점</small>` : heartsHtml(0)) : "🔒"}</span>
      </button>
      <div class="card">
        <b>규칙</b>
        <ul class="wc-rules">
          <li>컴퓨터가 낸 낱말의 <b>끝 글자</b>로 시작하는 낱말을 쓰세요. (두음법칙: ‘리→이’, ‘라→나’, ‘녀→여’처럼 바뀐 글자도 돼요)</li>
          <li><b>두 글자 이상의 명사</b>만 쓸 수 있어요. 이미 나온 낱말은 다시 쓸 수 없어요.</li>
          <li>틀리면 ❤️가 하나씩 줄고, 3개를 잃으면 판이 끝나요. 💡 힌트를 쓰면 1점이 줄어요.</li>
          <li>점수는 1~5점이에요. 실수·힌트 없이 성공하면 <b>5점</b>(성공하면 최저 2점), 실패해도 참여 <b>1점</b>이에요.</li>
          <li>마일리지: 오늘 점수가 새 최고일 때만 쌓여요 — 3점 +${(G.reward || [0, 0, 0, 2, 3, 5])[3]}P, 4점 +${(G.reward || [0, 0, 0, 2, 3, 5])[4]}P, 5점 +${(G.reward || [0, 0, 0, 2, 3, 5])[5]}P (오늘 두 판 중 높은 점수만 남아요).</li>
        </ul>
      </div>
      <a class="btn small ghost" href="${APP_HOME}#game" style="text-decoration:none;display:inline-block">게임 허브로</a>`;
    document.getElementById("startBtn").addEventListener("click", () => {
      if (!canPlay()) { toast(G.status === "ok" && G.learned ? "오늘 끝말잇기를 모두 했어요. 내일 또 만나요!" : "오늘 학습을 먼저 끝내면 열려요."); return; }
      startRound();
    });
    const rs = document.getElementById("retryStatus");
    if (rs) rs.addEventListener("click", boot);
  }

  /* ---------- 한 판 ---------- */
  let S = null;
  const timers = [];
  const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); };
  const clearTimers = () => { while (timers.length) clearTimeout(timers.pop()); };

  function startRound() {
    clearTimers();
    const used = new Set();
    let first = null;
    for (let t = 0; t < 30 && !first; t++) {
      const w = pick(POOL);
      if (candidates(lastCh(w), new Set([w])).length >= 4) first = w;
    }
    if (!first) first = POOL[0];
    used.add(first);
    S = { used, log: [{ who: "com", word: first }], mine: 0, hearts: 3, hint: false, hintCount: 0, pid: playId(), busy: false, over: false, result: null };
    renderRound();
    setMsg("컴퓨터가 먼저 시작했어요. 끝 글자로 이어 보세요!", "info");
  }

  function needHtml() {
    const w = S.log[S.log.length - 1].word, ch = lastCh(w);
    const alt = dueum(ch);
    return `<div class="wc-need">‘${esc(w)}’의 끝 글자 <span class="wc-syl">${esc(ch)}</span>(으)로 시작하는 낱말은?${alt.length ? `<small>두음법칙으로 ‘${esc(alt.join("’, ‘"))}’(으)로 시작해도 돼요</small>` : ""}</div>`;
  }

  function wordBubble(e) {
    const def = VOCAB.get(e.word) || e.def || "";
    const vocab = VOCAB.has(e.word);
    const w = esc(e.word);
    const body = `${w.slice(0, -1)}<b>${w.slice(-1)}</b>`;
    return `<div class="wc-row${e.who === "me" ? " me" : ""}">
      <div class="wc-ava">${e.who === "me" ? "🙂" : "🤖"}</div>
      <div class="wc-bub"><div class="wc-word">${body}${vocab ? `<span class="wc-badge">📘 배운 어휘</span>` : ""}</div>${def ? `<div class="wc-def">${esc(def)}</div>` : ""}</div></div>`;
  }

  function renderRound() {
    topStatus();
    const pct = Math.round((S.mine / TARGET) * 100);
    app.innerHTML = `
      <div class="wc-meter">
        <span class="wc-hearts" id="wcHearts"></span>
        <div class="wc-meter-bar"><div class="wc-meter-fill" id="wcFill" style="width:${pct}%"></div></div>
        <span class="wc-meter-text" id="wcCount">내 낱말 ${S.mine}/${TARGET}</span>
      </div>
      <div class="wc-log" id="wcLog" aria-live="polite">${S.log.map(wordBubble).join("")}</div>
      <div id="wcNeed">${needHtml()}</div>
      <form class="wc-form" id="wcForm" autocomplete="off">
        <input class="wc-input" id="wcInput" type="text" lang="ko" maxlength="8" placeholder="낱말을 입력하세요" enterkeyhint="send" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="이을 낱말">
        <button class="btn" id="wcSend" type="submit">보내기</button>
      </form>
      <div class="wc-tools">
        <button class="btn small ghost" id="wcHint" type="button">💡 힌트 (−1점)</button>
        <button class="btn small ghost" id="wcGiveUp" type="button">그만하기</button>
      </div>
      <div class="wc-msg" id="wcMsg" role="status"></div>
      <div id="wcHintBox"></div>`;
    paintHearts();
    const form = document.getElementById("wcForm");
    form.addEventListener("submit", e => { e.preventDefault(); submitWord(); });
    document.getElementById("wcHint").addEventListener("click", showHint);
    document.getElementById("wcGiveUp").addEventListener("click", () => {
      if (S.over || S.busy) return;
      if (confirm("그만하면 이번 판은 실패(참여 1점)로 기록돼요. 그만할까요?")) finishRound(false, "그만두었어요.");
    });
    scrollLog();
    focusInput();
  }

  const $ = id => document.getElementById(id);
  function paintHearts() {
    const el = $("wcHearts");
    if (el) el.innerHTML = Array.from({ length: 3 }, (_, i) => `<span class="${i < S.hearts ? "" : "heart-lost"}">❤️</span>`).join("");
  }
  function setMsg(text, kind) {
    const el = $("wcMsg");
    if (!el) return;
    el.className = "wc-msg" + (kind ? " " + kind : "");
    el.textContent = text || "";
  }
  function scrollLog() { const l = $("wcLog"); if (l) l.scrollTop = l.scrollHeight; }
  function focusInput() { const i = $("wcInput"); if (i && !i.disabled) { try { i.focus({ preventScroll: true }); } catch (e) { i.focus(); } } }
  function lock(on) {
    S.busy = on;
    const i = $("wcInput"), b = $("wcSend");
    if (i) i.disabled = on;
    if (b) b.disabled = on;
  }
  function addLog(entry) {
    S.log.push(entry);
    const l = $("wcLog");
    if (l) { l.insertAdjacentHTML("beforeend", wordBubble(entry)); scrollLog(); }
    const n = $("wcNeed"); if (n) n.innerHTML = needHtml();
    const hb = $("wcHintBox"); if (hb) hb.innerHTML = "";
  }
  function sysLine(text) {
    const l = $("wcLog");
    if (l) { l.insertAdjacentHTML("beforeend", `<div class="wc-sys">${esc(text)}</div>`); scrollLog(); }
  }

  /** 실수(하트 −1). 하트가 모두 없어지면 판이 끝난다 */
  function mistake(text) {
    S.hearts--;
    paintHearts();
    const inp = $("wcInput");
    if (inp) { inp.classList.remove("bad"); void inp.offsetWidth; inp.classList.add("bad"); }
    if (S.hearts <= 0) { setMsg(text, "bad"); finishRound(false, "하트를 모두 잃었어요."); return; }
    setMsg(`${text} (❤️ ${S.hearts}개 남았어요)`, "bad");
    focusInput();
  }

  async function submitWord() {
    if (!S || S.over || S.busy) return;
    const input = $("wcInput");
    const word = (input.value || "").replace(/\s/g, "");
    if (!word) { setMsg("낱말을 입력해 주세요.", "info"); return; }
    if (!/^[가-힣]+$/.test(word)) { setMsg("한글로만 써 주세요. (자음·모음만 쓰거나 숫자·기호는 안 돼요)", "info"); return; }
    if (word.length < 2) { setMsg("두 글자 이상의 낱말을 써 주세요.", "info"); return; }
    if (word.length > 7) { setMsg("낱말이 너무 길어요. 7글자까지만 돼요.", "info"); return; }

    const prev = S.log[S.log.length - 1].word, need = lastCh(prev);
    if (!allowedStarts(need).includes(word[0])) { input.value = ""; mistake(`‘${need}’(으)로 시작해야 해요.`); return; }
    if (S.used.has(word)) { input.value = ""; mistake("이미 나온 낱말이에요."); return; }

    let def = "";
    if (!POOL_SET.has(word) && !isLocal()) {                         // 컴퓨터가 모르는 낱말 → 서버가 사전에서 확인
      lock(true);
      setMsg("📖 사전에서 확인하는 중…", "info");
      const r = await apiWordCheck(word);
      lock(false);
      if (S.over) return;
      if (r.error) {
        setMsg(r.error === "quota" ? "오늘은 사전 확인을 너무 많이 했어요. 컴퓨터가 아는 쉬운 낱말로 이어 주세요." : r.error === "nokey" ? "사전 연결이 아직 준비되지 않았어요. 선생님께 알려 주세요." : "사전 연결이 불안정해요. 잠시 뒤에 다시 보내 주세요. (실수로 세지 않아요)", "info");
        focusInput();
        return;
      }
      if (!r.valid) { input.value = ""; mistake("사전에서 ‘일반 명사’로 찾을 수 없는 낱말이에요."); return; }
      // 사전의 뜻풀이는 뜻이 여럿인 낱말(분위기, 소원 …)에서 엉뚱한 뜻이 붙을 수 있어 보여 주지 않는다. 뜻은 학습 어휘(VOCAB)만 보여 준다.
    }

    // 이 낱말로 끝나면 컴퓨터가 이을 낱말이 없을 때: 너무 일찍 끝나지 않게 한다
    const usedNext = new Set([...S.used, word]);
    const reply = candidates(lastCh(word), usedNext).length ? true : false;
    if (!reply && S.mine + 1 < MIN_END_WORDS) {
      input.value = "";
      setMsg(`‘${lastCh(word)}’(으)로 끝나면 컴퓨터가 이을 낱말이 없어서 너무 일찍 끝나요. 다른 낱말로 이어 볼까요? (실수로 세지 않아요)`, "info");
      focusInput();
      return;
    }

    // 통과
    input.value = "";
    S.used.add(word);
    S.mine++;
    addLog({ who: "me", word, def });
    $("wcFill").style.width = Math.round((S.mine / TARGET) * 100) + "%";
    $("wcCount").textContent = `내 낱말 ${S.mine}/${TARGET}`;
    setMsg(VOCAB.has(word) ? "👏 배운 어휘로 이었어요!" : "좋아요!", "good");
    if (S.mine >= TARGET) { finishRound(true, `낱말 ${TARGET}개를 이었어요!`); return; }
    if (!reply) { finishRound(true, "컴퓨터가 이을 낱말이 없어요. 항복!"); return; }

    lock(true);
    later(() => {
      if (S.over) return;
      const w = computerWord(lastCh(word), S.used);
      if (!w) { lock(false); finishRound(true, "컴퓨터가 이을 낱말이 없어요. 항복!"); return; }
      S.used.add(w);
      addLog({ who: "com", word: w });
      lock(false);
      focusInput();
    }, 650);
  }

  function showHint() {
    if (!S || S.over || S.busy) return;
    const ch = lastCh(S.log[S.log.length - 1].word);
    const all = candidates(ch, S.used);
    S.hint = true;
    const box = $("wcHintBox");
    if (!all.length) { box.innerHTML = `<div class="wc-hint">💡 컴퓨터는 이을 낱말이 떠오르지 않아요. 사전에 있는 낱말을 직접 떠올려 보세요!</div>`; return; }
    // 학습 어휘면 "뜻"이 단서(첫 글자만 보여 줌), 아니면 앞 두 글자까지 보여 준다(두 글자 낱말이면 첫 글자만)
    const vocab = all.filter(w => VOCAB.has(w));
    const longer = all.filter(w => w.length >= 3);
    const w = vocab.length ? pick(vocab) : (longer.length ? pick(longer) : pick(all));
    const d = VOCAB.get(w);
    const reveal = (d || w.length < 3) ? 1 : 2;
    const shown = w.slice(0, reveal) + "○".repeat(w.length - reveal);
    box.innerHTML = `<div class="wc-hint">💡 <b>${esc(shown)}</b> (${w.length}글자)${d ? `<br><span style="color:var(--text-dim)">뜻: ${esc(d)}</span>` : ""}<br><small style="color:var(--text-faint)">힌트를 쓰면 이번 판은 1점이 줄어요.</small></div>`;
    S.hintCount++;
    focusInput();
  }

  /* ---------- 마무리 ---------- */
  function finishRound(solved, why) {
    if (!S || S.over) return;
    S.over = true;
    clearTimers();
    const lost = 3 - Math.max(0, S.hearts);
    const points = solved ? Math.max(2, 5 - lost - (S.hint ? 1 : 0)) : 1;
    S.result = { solved, lost, points };
    renderResult(why);
    submitResult();
  }

  function renderResult(why) {
    const { solved, lost, points } = S.result;
    const vocabUsed = S.log.filter(e => VOCAB.has(e.word));
    const recap = S.log.map(e => `<li><span class="who2">${e.who === "me" ? "🙂" : "🤖"}</span><b>${esc(e.word)}</b>${VOCAB.has(e.word) ? ` <span class="wc-badge">📘</span>` : ""}${(VOCAB.get(e.word) || e.def) ? `<small>${esc(VOCAB.get(e.word) || e.def)}</small>` : ""}</li>`).join("");
    app.innerHTML = `
      <div class="card reveal">
        <h2>${solved ? "🎉 끝말잇기 성공!" : "😢 아쉬워요"}</h2>
        <p style="text-align:center;margin:2px 0 6px">${esc(why || "")}</p>
        <div class="big-stars">${heartsHtml(points)}</div>
        <div class="point-line"><b>${points}점</b> <span>/ 5점</span></div>
        <div class="score-note">${solved ? `실수 ${lost}번${S.hint ? " · 힌트 사용 −1점" : ""}` : "참여한 판은 1점이 쌓여요."}${vocabUsed.length ? ` · 📘 배운 어휘 ${vocabUsed.length}개 만났어요` : ""}</div>
        <div class="reward-line" id="rewardLine"></div>
        <ul class="wc-recap">${recap}</ul>
        <div class="btn-row" id="endBtns"></div>
      </div>`;
  }

  async function submitResult() {
    const { lost, points } = S.result;
    if (isLocal()) {
      const id = caseId();
      if (points > (store.best[id] || 0)) { store.best[id] = points; save(); }
      rewardLine("🧪 시험 모드라 기록하지 않아요.");
      endButtons(true);
      return;
    }
    if (preview) {
      rewardLine("👁️ 관리자 미리보기라 기록하지 않아요.");
      endButtons(true);
      return;
    }
    rewardLine("⏳ 기록하고 있어요…");
    const res = await apiResult({
      action: "gameResult", game: GAME_ID, caseId: caseId(), points, lost, hint: S.hint,
      playId: S.pid, studentId: student.id, grade: student.grade, cls: student.cls, number: student.number,
    });
    if (res && res.status === "ok") {
      G = res;
      if (res.gained > 0) addLocalMileage(res.gained);
      rewardLine(res.gained > 0
        ? `🪙 <b>+${res.gained}P</b> 마일리지가 쌓였어요!`
        : (points === 1 ? "참여 점수 1점이 쌓였어요. 다시 도전하면 더 잘할 수 있어요!" : (res.newBest ? "이번엔 마일리지 보상은 없지만 새 최고 점수예요!" : "오늘 이미 받은 점수라 이번에는 점수와 마일리지가 더 늘지 않아요.")), res.gained > 0);
      endButtons(true);
    } else if (res && res.reason === "limit") {
      G = Object.assign({}, G, { playsLeft: 0, plays: res.plays || G.plays });
      rewardLine("오늘 할 수 있는 판을 모두 해서 이번 판은 기록되지 않았어요.");
      endButtons(true);
    } else if (res && res.reason === "not_learned") {
      G = Object.assign({}, G, { learned: false });
      rewardLine("오늘 학습을 먼저 끝내야 기록돼요. 학습을 마친 뒤 다시 도전해 주세요.");
      endButtons(true);
    } else {
      rewardLine(`😵 기록을 보내지 못했어요. <button class="btn small" id="resend" type="button">다시 보내기</button>`);
      const rs = $("resend");
      if (rs) rs.addEventListener("click", submitResult);
      endButtons(false);
    }
  }

  function rewardLine(html, good) {
    const el = $("rewardLine");
    if (!el) return;
    el.innerHTML = html;
    el.classList.toggle("good", !!good);
  }
  function addLocalMileage(n) {
    if (!student) return;
    try {
      const key = "moonhae15_progress_" + student.id;
      const p = JSON.parse(localStorage.getItem(key) || "{}");
      p.mileage = (p.mileage || 0) + n;
      localStorage.setItem(key, JSON.stringify(p));
    } catch (e) {}
  }

  function endButtons(recorded) {
    const box = $("endBtns");
    if (!box) return;
    const more = isLocal() || (G.status === "ok" && G.learned && G.playsLeft > 0);
    let html = "";
    if (more && recorded) html += `<button class="btn" id="again">↻ 한 판 더</button>`;
    else if (recorded) html += `<div class="score-note" style="width:100%">🌙 오늘 끝말잇기는 여기까지예요. 내일 또 만나요!</div>`;
    html += `<button class="btn ghost" id="home">처음 화면</button><a class="btn ghost" style="text-decoration:none" href="${APP_HOME}#game">게임 허브로</a>`;
    box.innerHTML = html;
    const a = $("again"); if (a) a.addEventListener("click", startRound);
    const h = $("home"); if (h) h.addEventListener("click", renderHome);
    topStatus();
  }

  async function boot() {
    G = { status: "loading" };
    renderHome();
    G = await apiStatus();
    renderHome();
    if (G.status === "ok") { RK = await apiRanking(); renderHome(); }
  }
  boot();
})();
