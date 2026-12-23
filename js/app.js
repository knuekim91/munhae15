/* ============================================================
   문해력 15분 — 앱 로직
   ============================================================ */

const TYPE_META = {
  learn:    { icon: "📘" },
  practice: { icon: "✍️" },
  review:   { icon: "🔄" },
};

/* 흔한 두 글자 성(복성) — 이 성이면 앞 두 글자를 이름에서 뗀다 */
const COMPOUND_SURNAMES = ["남궁","황보","제갈","선우","독고","사공","서문","동방","어금","망절","공손"];

/* 성을 뗀 이름만 반환 (예: "김보민" → "보민", "황보수림" → "수림") */
function givenName(fullName){
  if(!fullName) return "";
  const prefix2 = fullName.slice(0, 2);
  if(fullName.length >= 3 && COMPOUND_SURNAMES.includes(prefix2)) return fullName.slice(2);
  return fullName.length >= 2 ? fullName.slice(1) : fullName;
}

/* 한글 이름 부름말 조사(받침 유무에 따라 "아"/"야") + 이름 없으면 빈 문자열 */
function nameCall(){
  const student = getStudent();
  const name = givenName(student && student.name);
  if(!name) return "";
  const last = name.charCodeAt(name.length - 1);
  if(last < 0xAC00 || last > 0xD7A3) return `${name}! `;
  const hasBatchim = (last - 0xAC00) % 28 !== 0;
  return `${name}${hasBatchim ? "아" : "야"}! `;
}

/* ---------------- progress store (학생별로 분리 저장) ---------------- */
function progressKey(){
  const s = getStudent();
  return s ? `moonhae15_progress_${s.id}` : null;
}
function loadProgress(){
  const key = progressKey();
  if(!key) return { completed:{}, scores:{}, streak:0, lastDate:null, mileage:0 };
  try{
    return JSON.parse(dataStore().getItem(key)) || { completed:{}, scores:{}, streak:0, lastDate:null, mileage:0 };
  }catch(e){
    return { completed:{}, scores:{}, streak:0, lastDate:null, mileage:0 };
  }
}
function saveProgress(p){
  const key = progressKey();
  if(key) dataStore().setItem(key, JSON.stringify(p));
}
let PROGRESS = { completed:{}, scores:{}, streak:0, lastDate:null, mileage:0 };

/* ---------------- 학습 마일리지 ---------------- */
const MILEAGE_BASE = 10;          // 회차 완료 기본 적립
const MILEAGE_PERFECT_BONUS = 5;  // 확인·복습 100점 보너스
const MILEAGE_BONUS_CHANCE = .18; // 깜짝 보너스 등장 확률(너무 잦지도 짜지도 않게)
const MILEAGE_BONUS_MIN = 15;
const MILEAGE_BONUS_MAX = 30;

function showBonusMileage(amount){
  const el = document.createElement("div");
  el.className = "bonus-mileage-popup";
  el.innerHTML = `
    <div class="bonus-mileage-emoji">🎉</div>
    <div class="bonus-mileage-text">깜짝 보너스 마일리지!</div>
    <div class="bonus-mileage-amount">+${amount}<span>P</span></div>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add("show"));
  setTimeout(() => {
    el.classList.remove("show");
    setTimeout(() => el.remove(), 400);
  }, 2600);
}

/* 날짜는 한국 시각(UTC+9) 기준 — UTC로 계산하면 오전 9시에 날짜가 바뀐다 */
function kstDateStr(ms){ return new Date(ms + 9 * 3600 * 1000).toISOString().slice(0,10); }
function todayStr(){ return kstDateStr(Date.now()); }

/* lastDate에서 오늘로 연속 학습이 이어지는지 여부.
   lastDateKst와 다른 lastDate는 예전 방식(UTC)으로 저장한 값이라, 오전 9시 전에 학습했다면
   실제보다 하루 이르다. 학생의 연속 기록이 끊기지 않도록 그런 값은 그저께까지 인정한다. */
function streakContinues(){
  const now = Date.now();
  if(PROGRESS.lastDate === kstDateStr(now - 864e5)) return true;
  const utcRecord = PROGRESS.lastDateKst !== PROGRESS.lastDate;
  return utcRecord && PROGRESS.lastDate === kstDateStr(now - 2 * 864e5);
}

/* 오늘 이미 다른 회차를 완료해서, 새 회차(dayId)를 오늘 더 진행할 수 없는지 여부 */
function dailyLimitBlocks(dayId){
  if(PROGRESS.completed[dayId]) return false; // 이미 완료한 회차는 다시 봐도 무방
  const today = todayStr();
  const sub = subjectIdOf(dayId);
  if(sub){ // 교과 문해력은 과목마다 따로 하루 1회차 (관리자 미리보기는 제한 없음)
    if(isPreview()) return false;
    const last = (PROGRESS.subjectLast || {})[sub];
    return !!last && last.date === today && last.id !== dayId;
  }
  return PROGRESS.lastDate === today && !!PROGRESS.lastCompletedId && PROGRESS.lastCompletedId !== dayId;
}

function markComplete(dayId, score){
  const today = todayStr();
  const already = PROGRESS.completed[dayId];

  if(!already && dailyLimitBlocks(dayId)){
    toast("오늘 학습은 이미 완료했어요! 내일 다시 이어서 해요 🌙");
    return false;
  }

  if(score !== undefined) PROGRESS.scores[dayId] = score;
  PROGRESS.completed[dayId] = true;

  let mileageEarned = 0;
  let bonusMileage = 0;
  if(!already){
    const sub = subjectIdOf(dayId);
    if(sub){ // 교과 문해력은 연속 학습일·기본 과정의 하루 제한에 섞지 않는다
      PROGRESS.subjectLast = Object.assign({}, PROGRESS.subjectLast, { [sub]: { date: today, id: dayId } });
    } else {
      if(PROGRESS.lastDate !== today){
        PROGRESS.streak = streakContinues() ? (PROGRESS.streak||0) + 1 : 1;
      }
      PROGRESS.lastDate = today;
      PROGRESS.lastDateKst = today; // 이 lastDate가 한국 날짜라는 표시
      PROGRESS.lastCompletedId = dayId;
    }

    mileageEarned = MILEAGE_BASE + (score === 100 ? MILEAGE_PERFECT_BONUS : 0);
    if(Math.random() < MILEAGE_BONUS_CHANCE){
      bonusMileage = Math.floor(MILEAGE_BONUS_MIN + Math.random() * (MILEAGE_BONUS_MAX - MILEAGE_BONUS_MIN + 1));
      mileageEarned += bonusMileage;
    }
    PROGRESS.mileage = (PROGRESS.mileage || 0) + mileageEarned;
  }
  saveProgress(PROGRESS);
  renderSidebar();
  updateHeader();
  logActivity(findDay(dayId), score, mileageEarned || undefined);
  if(bonusMileage > 0) showBonusMileage(bonusMileage);
  return true;
}

/* 학습 완료 후 "다음 학습으로" 이동 버튼 / 안내 문구 */
function appendNextAction(row, dayId){
  const sub = subjectIdOf(dayId);
  const nextId = sub ? nextSubjectDayId(dayId) : nextDayId(dayId);
  const note = document.createElement("div");
  note.className = "page-sub";
  note.style.margin = "12px 0 0";

  if(!nextId){
    note.textContent = sub ? "🎉 이 과목의 낱말 학습을 모두 완료했어요!" : "🎉 모든 커리큘럼을 완료했어요!";
    row.parentNode.insertBefore(note, row.nextSibling);
    return;
  }
  if(dailyLimitBlocks(nextId)){
    note.textContent = "오늘 학습은 여기까지! 다음 학습은 내일 이어서 할 수 있어요 🌙";
    row.parentNode.insertBefore(note, row.nextSibling);
    return;
  }
  const nextBtn = document.createElement("button");
  nextBtn.className = "btn btn-ghost";
  nextBtn.textContent = "다음 학습으로 →";
  nextBtn.addEventListener("click", () => { location.hash = nextId; });
  row.appendChild(nextBtn);
}

function totalDayCount(){
  return CURRICULUM.reduce((n, wk) => n + wk.days.length, 0);
}

function updateHeader(){
  const total = totalDayCount();
  const done = Object.keys(PROGRESS.completed).filter(id => !subjectIdOf(id)).length; // 교과 문해력은 전체 진도에서 뺀다
  const pct = Math.round((done/total)*100);
  document.getElementById("globalProgressBar").style.width = pct + "%";
  document.getElementById("globalProgressLabel").textContent = `${done} / ${total}일`;
  document.getElementById("streakCount").textContent = PROGRESS.streak || 0;
  const mileageEl = document.getElementById("mileageCount");
  if(mileageEl) mileageEl.textContent = PROGRESS.mileage || 0;
}

/* ---------------- theme ---------------- */
function initTheme(){
  const saved = localStorage.getItem("moonhae15_theme");
  if(saved) document.documentElement.setAttribute("data-theme", saved);
  document.getElementById("themeBtn").addEventListener("click", () => {
    const cur = document.documentElement.getAttribute("data-theme");
    const isDark = cur ? cur === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    const next = isDark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("moonhae15_theme", next);
  });
}

/* ---------------- sidebar ---------------- */
function renderSidebar(){
  const nav = document.getElementById("sidebarNav");
  nav.innerHTML = "";
  const currentId = location.hash.replace("#","") || "";

  if(typeof renderGameRoute === "function"){
    const gameLink = document.createElement("a");
    gameLink.className = "game-nav" + (currentId === "game" ? " active" : "");
    gameLink.href = "#game";
    gameLink.innerHTML = `<span class="game-logo" aria-hidden="true">GAME</span><span class="game-nav-text"><b>게임</b><small>학습 후 게임마다 하루 2판</small></span><span class="game-nav-go">▶</span>`;
    nav.appendChild(gameLink);
  }

  if(typeof APP_CONFIG !== "undefined" && APP_CONFIG.WORKSHEETS_PDF_URL){
    const resourceGroup = document.createElement("div");
    resourceGroup.className = "week-group resource-group open";

    const resourceList = document.createElement("div");
    resourceList.className = "week-days";
    const resourceLink = document.createElement("a");
    resourceLink.className = "day-item resource-file-item";
    resourceLink.href = encodeURI(APP_CONFIG.WORKSHEETS_PDF_URL);
    resourceLink.target = "_blank";
    resourceLink.rel = "noopener";
    resourceLink.innerHTML = `
      <span class="day-type-icon">📁</span>
      <span class="day-label">전체 학습지 (PDF)</span>`;
    resourceList.appendChild(resourceLink);
    resourceGroup.appendChild(resourceList);
    nav.appendChild(resourceGroup);
  }

  if(typeof EXAM_LIST !== "undefined" && EXAM_LIST.length){
    if(typeof ensureExamStatus === "function") ensureExamStatus();

    const examGroup = document.createElement("div");
    examGroup.className = "week-group exam-group open";

    const examHead = document.createElement("div");
    examHead.className = "week-head exam-section-head";
    examHead.innerHTML = `<span class="week-title">📝 정기고사</span>`;
    examGroup.appendChild(examHead);

    const examList = document.createElement("div");
    examList.className = "week-days";
    EXAM_LIST.forEach(ex => {
      const state = (typeof examStateOf === "function") ? examStateOf(ex.id) : "before";
      const linkable = state === "open" || state === "closed";
      const item = document.createElement(linkable ? "a" : "div");
      item.className = "day-item exam-file-item"
        + (state === "open" ? " exam-open" : state === "before" ? " exam-wait" : "")
        + (currentId === "exam-" + ex.id ? " active" : "");
      if(linkable) item.href = "#exam-" + ex.id;
      const tag = state === "open" ? "응시 가능" : state === "closed" ? "종료" : "시험 예정";
      item.innerHTML = `
        <span class="day-type-icon">📝</span>
        <span class="day-label">${ex.term} ${ex.label}</span>
        <span class="day-tag">${tag}</span>`;
      examList.appendChild(item);
    });
    examGroup.appendChild(examList);
    nav.appendChild(examGroup);
  }

  const mySubjects = subjectsForStudent(getStudent());
  if(mySubjects.length){
    const head = document.createElement("div");
    head.className = "week-head exam-section-head subject-section-head";
    head.innerHTML = `<span class="week-title">📐 교과 문해력</span>`;
    nav.appendChild(head);
    mySubjects.filter(s => s.worksheet).forEach(s => {
      const link = document.createElement("a");
      link.className = "day-item resource-file-item";
      link.href = encodeURI(s.worksheet);
      link.target = "_blank";
      link.rel = "noopener";
      link.innerHTML = `
        <span class="day-type-icon">📁</span>
        <span class="day-label">${s.name} 활동지 (PDF)</span>`;
      nav.appendChild(link);
    });
    mySubjects.forEach(s => buildSubjectWeeks(s).forEach(wk => {
      nav.appendChild(buildWeekGroup(wk, currentId, s.published ? "" : ` <span class="exam-badge">미공개</span>`));
    }));
    const mainHead = document.createElement("div");
    mainHead.className = "week-head exam-section-head";
    mainHead.innerHTML = `<span class="week-title">📖 문해력 15분</span>`;
    nav.appendChild(mainHead);
  }

  CURRICULUM.forEach(wk => nav.appendChild(buildWeekGroup(wk, currentId)));
}

function buildWeekGroup(wk, currentId, badge){
    const group = document.createElement("div");
    group.className = "week-group";
    const containsCurrent = wk.days.some(d => d.id === currentId);
    if(containsCurrent) group.classList.add("open");

    const doneCount = wk.days.filter(d => PROGRESS.completed[d.id]).length;

    const head = document.createElement("button");
    head.className = "week-head";
    head.innerHTML = `
      <span class="week-badge">${wk.week}주</span>
      <span class="week-title">${wk.topic.title}${wk.exam ? ` <span class="exam-badge">📝 ${wk.exam.label}</span>` : ""}${badge || ""}</span>
      <span class="week-meta">${doneCount}/${wk.days.length}</span>
      <span class="week-chevron">›</span>`;
    head.addEventListener("click", () => group.classList.toggle("open"));
    group.appendChild(head);

    const list = document.createElement("div");
    list.className = "week-days";
    wk.days.forEach(d => {
      const meta = TYPE_META[d.type];
      const hasContent = !!(typeof DAY_CONTENT !== "undefined" && DAY_CONTENT[d.id]);
      const item = document.createElement("div");
      item.className = "day-item" + (d.id===currentId ? " active":"") + (PROGRESS.completed[d.id] ? " done":"") + (!hasContent ? " locked":"");
      item.innerHTML = `
        <span class="day-dot"></span>
        <span class="day-type-icon">${meta.icon}</span>
        <span class="day-label">${d.label}</span>
        <span class="day-tag">${d.tag}</span>`;
      item.addEventListener("click", () => { location.hash = d.id; });
      list.appendChild(item);
    });
    group.appendChild(list);
    return group;
}

/* ---------------- mobile sidebar toggle ---------------- */
function initMobileNav(){
  const sidebar = document.getElementById("sidebar");
  const overlay = document.getElementById("mobileOverlay");
  // 넓은 화면(PC)에서는 메뉴가 본문을 가리지 않고 옆으로 밀어내며(본문 폭 줄임), 좁은 화면에서는 기존처럼 서랍으로 덮는다
  const wide = () => window.matchMedia("(min-width: 900px)").matches;
  const open = () => { sidebar.classList.add("open"); document.body.classList.add("menu-open"); overlay.hidden = wide(); };
  const close = () => { sidebar.classList.remove("open"); document.body.classList.remove("menu-open"); overlay.hidden = true; };
  document.getElementById("menuBtn").addEventListener("click", () => {
    if(wide() && sidebar.classList.contains("open")) close(); else open();
  });
  document.getElementById("closeSidebarBtn").addEventListener("click", close);
  overlay.addEventListener("click", close);
  window.addEventListener("hashchange", () => { if(!wide()) close(); });
  window.addEventListener("resize", () => { if(sidebar.classList.contains("open")) overlay.hidden = wide(); });
}

/* ---------------- toast ---------------- */
function toast(msg){
  let t = document.getElementById("toast");
  if(!t){
    t = document.createElement("div");
    t.id = "toast"; t.className = "toast";
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove("show"), 1800);
}

/* ---------------- router ---------------- */
function router(){
  const id = location.hash.replace("#","") || firstAvailableDay();
  const content = document.getElementById("content");

  if(id.startsWith("exam-") && typeof renderExamRoute === "function"){
    content.innerHTML = "";
    content.scrollTop = 0; window.scrollTo(0,0);
    renderExamRoute(content, id.slice(5));
    renderSidebar();
    return;
  }
  if(id === "game" && typeof renderGameRoute === "function"){
    if(typeof leaveExamRoute === "function") leaveExamRoute();
    content.innerHTML = "";
    content.scrollTop = 0; window.scrollTo(0,0);
    renderGameRoute(content);
    renderSidebar();
    return;
  }
  if(typeof leaveExamRoute === "function") leaveExamRoute();

  const day = findDay(id);
  content.innerHTML = "";
  content.scrollTop = 0; window.scrollTo(0,0);

  if(!day){ content.innerHTML = `<div class="card placeholder-card">페이지를 찾을 수 없습니다.</div>`; return; }

  const data = (typeof DAY_CONTENT !== "undefined") ? DAY_CONTENT[id] : null;

  if(data && dailyLimitBlocks(id)){
    renderCrumb(content, day);
    renderDailyLimitNotice(content, day);
  } else if(!data){
    renderCrumb(content, day);
    renderPlaceholder(content, day);
  } else {
    if(!day.subject) renderWorksheetTip(content); // 교과 문해력 활동지는 메뉴의 별도 링크로 연다
    renderCrumb(content, day);
    if(day.type === "learn"){
      renderLearnDay(content, day, data);
    } else if(day.type === "practice"){
      renderPracticeDay(content, day, data);
    } else if(day.type === "review"){
      renderQuizDay(content, day, data, "이번 주 복습 완료!");
    }
  }

  renderSidebar();
}

function renderWorksheetTip(content){
  const tip = document.createElement("div");
  tip.className = "worksheet-tip";
  tip.innerHTML = `📎 <span>이 화면과 선생님이 나눠주신 <b>학습지</b>를 나란히 펴 두고 함께 풀어보세요! 눈으로 읽고 손으로 쓰면 두 배 더 오래 기억나요 ✍️💫</span>`;
  content.appendChild(tip);
}

function renderCrumb(content, day){
  const subject = day.subject ? getSubject(day.subject) : null;
  if(subject){
    const c = document.createElement("div");
    c.className = "crumb";
    c.innerHTML = `<span class="unit-chip" style="background:${subject.color}">교과 문해력 · ${subject.name}</span><span>${day.week}주차</span>`;
    content.appendChild(c);
    return;
  }
  const unit = day.unit ? getUnit(day.unit) : null;
  const crumb = document.createElement("div");
  crumb.className = "crumb";
  crumb.innerHTML = unit
    ? `<span class="unit-chip" style="background:${unit.color}">${unit.name}</span><span>${day.week}주차</span>`
    : `<span class="unit-chip" style="background:#94989f">${day.week}주차</span>`;
  content.appendChild(crumb);
}

function renderDailyLimitNotice(content, day){
  const card = document.createElement("div");
  card.className = "card placeholder-card";
  card.innerHTML = `
    <div class="placeholder-emoji">🌙</div>
    <div style="font-weight:800;font-size:16px;margin-bottom:6px;">오늘 학습은 이미 완료했어요!</div>
    <div>하루에 한 회차씩 차근차근 학습해요. '${day.label}'은(는) 내일 이어서 진행할 수 있어요.</div>`;
  content.appendChild(card);
}

function renderPlaceholder(content, day){
  const card = document.createElement("div");
  card.className = "card placeholder-card";
  card.innerHTML = `
    <div class="placeholder-emoji">🚧</div>
    <div style="font-weight:800;font-size:16px;margin-bottom:6px;">${day.label}</div>
    <div>이 회차는 콘텐츠 준비 중입니다. 곧 채워질 예정이에요!</div>`;
  content.appendChild(card);
}

/* ---------------- LEARN day (어휘 익히기) ---------------- */
function renderLearnDay(content, day, data){
  const h1 = document.createElement("h1");
  h1.className = "page-title";
  h1.textContent = day.topic + " — " + day.tag;
  content.appendChild(h1);

  const sub = document.createElement("p");
  sub.className = "page-sub";
  sub.textContent = data.intro || "";
  content.appendChild(sub);
  renderExtras(content, day, data, "top");

  const checkpointTracker = { total: 0, done: new Set() };
  let checkpointCursor = 0;
  data.words.forEach((w, i) => {
    content.appendChild(renderWordCard(w, i+1));
    // 단어 2개마다 확인 문제 삽입 (원본 교재 방식)
    if((i+1) % 2 === 0 && data.checkpoints && data.checkpoints[checkpointCursor]){
      checkpointTracker.total++;
      content.appendChild(renderCheckpoint(data.checkpoints[checkpointCursor], checkpointCursor+1, checkpointTracker));
      checkpointCursor++;
    }
  });

  if(data.confusable){
    content.appendChild(renderConfusable(data.confusable));
  }
  renderExtras(content, day, data, "bottom");

  const row = document.createElement("div");
  row.className = "btn-row";
  const btn = document.createElement("button");
  btn.className = "btn btn-primary";
  const done = PROGRESS.completed[day.id];
  btn.textContent = done ? "✓ 학습 완료됨" : "오늘 어휘 학습 완료";
  btn.addEventListener("click", () => {
    if(!done && checkpointTracker.done.size < checkpointTracker.total){
      toast(`${nameCall()}Q1~Q${checkpointTracker.total} 중 안 푼 문제가 있구나! 그걸 다 해결해야 완료 버튼이 눌러져 ^^`);
      return;
    }
    if(!markComplete(day.id)) return;
    btn.textContent = "✓ 학습 완료됨";
    toast(data.doneMsg || "잘했어요! 내일은 확인 문제로 복습해요 🙌");
    appendNextAction(row, day.id);
  });
  row.appendChild(btn);
  content.appendChild(row);
  if(done) appendNextAction(row, day.id);
}

function renderWordCard(w, idx){
  const card = document.createElement("div");
  card.className = "card word-card";
  card.innerHTML = `
    <div class="word-head">
      <span class="quiz-num">${idx}</span>
      <span class="word-term">${w.term}</span>
      ${w.hanja ? `<span class="word-hanja">${w.hanja} · ${w.hanjaMeaning||""}</span>` : ""}
    </div>
    <div class="word-def">${w.definition}</div>
    <div class="word-example">${highlightTerm(w.example, w.term)}</div>
    ${w.note ? `<div class="word-note">💡 ${w.note}</div>` : ""}
  `;
  return card;
}

function highlightTerm(text, term){
  if(!text || !term) return text || "";
  return text.split(term).join(`<b>${term}</b>`);
}

function renderConfusable(c){
  const card = document.createElement("div");
  card.className = "card confusable-box";
  card.innerHTML = `
    <div class="confusable-title">⭐ 헷갈리기 쉬운 어휘</div>
    <div class="confusable-grid">
      <div class="confusable-side">
        <h4>${c.left.term} <span style="font-size:12px;color:var(--text-faint);">${c.left.hanja||""}</span></h4>
        <p>${c.left.definition}</p>
        <div class="ex">예) ${c.left.example}</div>
      </div>
      <div class="confusable-vs">VS</div>
      <div class="confusable-side">
        <h4>${c.right.term} <span style="font-size:12px;color:var(--text-faint);">${c.right.hanja||""}</span></h4>
        <p>${c.right.definition}</p>
        <div class="ex">예) ${c.right.example}</div>
      </div>
    </div>
    ${c.tip ? `<div class="confusable-tip">🧠 ${c.tip}</div>` : ""}
  `;
  return card;
}

/* 빈칸 선택 효과: 정답이면 반짝이며 톡 튀고, 오답이면 한 번 흔들린다 */
function playBlankFx(btn, ok){
  btn.classList.remove("fx-correct","fx-wrong");
  void btn.offsetWidth;                      // 같은 버튼을 다시 눌러도 애니메이션이 다시 시작되게
  btn.classList.add(ok ? "fx-correct" : "fx-wrong");
  if(!ok || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
  const marks = ["✦","✧","✦","✧","✦","✧","✦","✧"];
  marks.forEach((m, i) => {
    const sp = document.createElement("span");
    sp.className = "blank-spark";
    sp.textContent = m;
    const ang = (Math.PI * 2 * i) / marks.length + (Math.random() - 0.5) * 0.5;
    const r = 30 + Math.random() * 14;
    sp.style.setProperty("--dx", Math.round(Math.cos(ang) * r) + "px");
    sp.style.setProperty("--dy", Math.round(Math.sin(ang) * r * 0.8) + "px");
    sp.style.animationDelay = (i % 3) * 40 + "ms";
    btn.appendChild(sp);
    setTimeout(() => sp.remove(), 900);
  });
}

function renderCheckpoint(cp, num, tracker){
  const card = document.createElement("div");
  card.className = "card checkpoint";
  const label = document.createElement("div");
  label.className = "checkpoint-label";
  label.textContent = `Q${num}. 알맞은 단어는?`;
  card.appendChild(label);

  const sentenceEl = document.createElement("div");
  sentenceEl.className = "blank-sentence";
  const parts = cp.text.split("__BLANK__");
  const blankCount = parts.length - 1;
  const answeredBlanks = new Set();
  parts.forEach((part, i) => {
    sentenceEl.appendChild(document.createTextNode(part));
    if(i < parts.length - 1){
      const group = document.createElement("span");
      group.className = "blank-btn-group";
      cp.options.forEach((opt, oi) => {
        const b = document.createElement("button");
        b.className = "blank-opt";
        b.textContent = opt;
        b.addEventListener("click", () => {
          const correctIdx = cp.answers[i];
          [...group.children].forEach(c => c.classList.remove("selected","correct","incorrect"));
          if(oi === correctIdx){ b.classList.add("correct"); playBlankFx(b, true); }
          else{ b.classList.add("incorrect"); group.children[correctIdx].classList.add("correct"); playBlankFx(b, false); }
          answeredBlanks.add(i);
          if(tracker && answeredBlanks.size >= blankCount) tracker.done.add(num);
        });
        group.appendChild(b);
      });
      sentenceEl.appendChild(group);
    }
  });
  card.appendChild(sentenceEl);
  return card;
}

/* ---------------- PRACTICE / REVIEW / ASSESSMENT (quiz-driven) ---------------- */
function renderPracticeDay(content, day, data){
  const h1 = document.createElement("h1");
  h1.className = "page-title";
  h1.textContent = day.topic + " — " + day.tag;
  content.appendChild(h1);
  const sub = document.createElement("p");
  sub.className = "page-sub";
  sub.textContent = data.intro || "어제 배운 어휘를 다양한 문제로 확인하고, 짧은 글에 적용해 봅시다.";
  content.appendChild(sub);

  buildQuizFlow(content, day, data);
}

function renderQuizDay(content, day, data, completeMsg){
  const h1 = document.createElement("h1");
  h1.className = "page-title";
  h1.textContent = day.topic;
  content.appendChild(h1);
  const sub = document.createElement("p");
  sub.className = "page-sub";
  sub.textContent = data.intro || "";
  content.appendChild(sub);

  buildQuizFlow(content, day, data, completeMsg);
}

function buildQuizFlow(content, day, data, completeMsg){
  const state = { total: 0, correct: 0, checks: [] };
  renderExtras(content, day, data, "top");

  (data.sections || []).forEach((sec, si) => {
    const title = document.createElement("div");
    title.className = "section-title";
    title.innerHTML = `<span class="num">${si+1}</span> ${sec.title}`;
    content.appendChild(title);
    if(sec.desc){
      const d = document.createElement("div");
      d.className = "section-desc";
      d.textContent = sec.desc;
      content.appendChild(d);
    }

    const card = document.createElement("div");
    card.className = "card";

    if(sec.type === "passage"){
      const pb = document.createElement("div");
      pb.className = "passage-box";
      pb.innerHTML = sec.body;
      card.appendChild(pb);
    }

    (sec.items || []).forEach((item, ii) => {
      state.total++;
      card.appendChild(renderQuizItem(item, ii+1, state));
    });

    content.appendChild(card);
  });

  if(data.quote){
    content.appendChild(renderQuote(data.quote));
  }
  renderExtras(content, day, data, "bottom");

  const resultCard = document.createElement("div");
  resultCard.className = "card result-card";
  resultCard.style.display = "none";
  content.appendChild(resultCard);

  const row = document.createElement("div");
  row.className = "btn-row";
  const checkBtn = document.createElement("button");
  checkBtn.className = "btn btn-primary";
  checkBtn.textContent = "채점하기";
  checkBtn.addEventListener("click", () => {
    let correct = 0;
    state.checks.forEach(fn => { if(fn()) correct++; });
    const pct = Math.round((correct/state.total)*100);

    if(!markComplete(day.id, pct)) return;

    resultCard.style.display = "block";
    resultCard.innerHTML = `
      <div class="result-emoji">${pct>=80?"🎉":pct>=60?"👍":"💪"}</div>
      <div class="result-score">${correct} / ${state.total}</div>
      <div class="result-msg">${pct}점 · ${pct>=80?"완벽해요! 어휘를 확실히 익혔네요.":pct>=60?"잘했어요! 틀린 부분을 다시 살펴보세요.":"조금 더 복습이 필요해요. 어휘 익히기 페이지를 다시 볼까요?"}</div>`;
    resultCard.scrollIntoView({behavior:"smooth", block:"center"});
    checkBtn.textContent = "다시 채점";
    toast(completeMsg || "채점 완료!");
    appendNextAction(row, day.id);
  });
  row.appendChild(checkBtn);
  content.appendChild(row);
}

/* ---------------- 나의 계획 · 마음 한 줄 카드 (extras) ----------------
   점수와 상관없는 자기주도 활동 카드. 학생이 쓴 내용은 이 기기(localStorage)에만 저장되고
   선생님이나 서버로 전송되지 않는다.
   kind: plan(글 쓰는 칸) / money(숫자 칸) / check(한 가지 고르기) / mind(마음 한 줄 + 미션 + 한 줄 쓰기) */
function extraKey(dayId, x, sub){
  const s = (typeof getStudent === "function" && getStudent()) || {};
  return `moonhae15_x_${s.id || "anon"}_${dayId}_${x.id}${sub === undefined ? "" : "_" + sub}`;
}
function extraLoad(key){ try{ return dataStore().getItem(key) || ""; }catch(e){ return ""; } }
function extraSave(key, v){ try{ dataStore().setItem(key, v); }catch(e){} }

function renderExtras(content, day, data, place){
  (data.extras || [])
    .filter(x => (x.place || "bottom") === place)
    .forEach(x => content.appendChild(renderExtraCard(x, day)));
}

function extraInput(day, x, idx, f, numeric){
  const wrap = document.createElement("label");
  wrap.className = "extra-field";
  const lab = document.createElement("span");
  lab.className = "extra-label";
  lab.textContent = f.label;
  wrap.appendChild(lab);
  const row = document.createElement("span");
  row.className = "extra-input-row";
  const input = document.createElement("input");
  input.type = "text";
  input.maxLength = numeric ? 12 : 120;
  if(numeric) input.inputMode = "numeric";
  if(f.hint) input.placeholder = f.hint;
  const key = extraKey(day.id, x, idx);
  input.value = extraLoad(key);
  input.addEventListener("input", () => extraSave(key, input.value));
  row.appendChild(input);
  if(f.suffix){
    const suf = document.createElement("span");
    suf.className = "extra-suffix";
    suf.textContent = f.suffix;
    row.appendChild(suf);
  }
  wrap.appendChild(row);
  return wrap;
}

function renderExtraCard(x, day){
  const card = document.createElement("div");
  card.className = "card extra-card extra-" + x.kind;

  const title = document.createElement("div");
  title.className = "extra-title";
  title.textContent = x.title;
  card.appendChild(title);

  if(x.kind === "plan" || x.kind === "money"){
    const grid = document.createElement("div");
    grid.className = x.kind === "money" ? "extra-grid" : "extra-list";
    x.fields.forEach((f, i) => grid.appendChild(extraInput(day, x, i, f, x.kind === "money")));
    card.appendChild(grid);
  } else if(x.kind === "check"){
    const p = document.createElement("div");
    p.className = "extra-prompt";
    p.textContent = x.prompt;
    card.appendChild(p);
    const opts = document.createElement("div");
    opts.className = "extra-opts";
    const key = extraKey(day.id, x);
    const saved = extraLoad(key);
    x.options.forEach((o, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "extra-opt" + (saved === String(i) ? " selected" : "");
      b.textContent = o;
      b.addEventListener("click", () => {
        [...opts.children].forEach(c => c.classList.remove("selected"));
        b.classList.add("selected");
        extraSave(key, String(i));
      });
      opts.appendChild(b);
    });
    card.appendChild(opts);
  } else if(x.kind === "checklist"){
    const list = document.createElement("div");
    list.className = "extra-checks";
    x.items.forEach((label, i) => {
      const key = extraKey(day.id, x, i);
      const row = document.createElement("label");
      row.className = "extra-check-row";
      const box = document.createElement("input");
      box.type = "checkbox";
      box.checked = extraLoad(key) === "1";
      box.addEventListener("change", () => extraSave(key, box.checked ? "1" : "0"));
      const txt = document.createElement("span");
      txt.textContent = label;
      row.appendChild(box);
      row.appendChild(txt);
      list.appendChild(row);
    });
    card.appendChild(list);
  } else if(x.kind === "mind"){
    card.classList.add("extra-mind");
    const t = document.createElement("div");
    t.className = "extra-mind-text";
    t.textContent = x.text;
    card.appendChild(t);
    const m = document.createElement("div");
    m.className = "extra-mission";
    m.textContent = "🌱 작은 미션  " + x.mission;
    card.appendChild(m);
    if(x.write){
      card.appendChild(extraInput(day, x, 0, { label: "✍ " + x.write, hint: "여기에 한 줄 적어 보세요 (안 써도 괜찮아요)" }, false));
    }
  }

  if(x.kind !== "mind" || x.write){
    const note = document.createElement("div");
    note.className = "extra-note";
    note.textContent = "🔒 적은 내용은 이 기기에만 저장되고, 선생님께 전송되지 않아요.";
    card.appendChild(note);
  }
  return card;
}

function renderQuote(quote){
  const card = document.createElement("div");
  card.className = "card quote-card";
  card.innerHTML = `
    <div class="quote-label">💬 오늘의 명언</div>
    <div class="quote-text">“${quote.text}”</div>
    <div class="quote-author">— ${quote.author}</div>`;
  return card;
}

function renderQuizItem(item, num, state){
  const wrap = document.createElement("div");
  wrap.className = "quiz-item";

  const prompt = document.createElement("div");
  prompt.className = "quiz-prompt";
  prompt.innerHTML = `<span class="quiz-num">${num}</span>${item.prompt}`;
  wrap.appendChild(prompt);

  if(item.hint){
    const hint = document.createElement("div");
    hint.className = "quiz-hint";
    hint.textContent = "힌트: " + item.hint;
    wrap.appendChild(hint);
  }

  if(item.type === "mcq"){
    const optsWrap = document.createElement("div");
    optsWrap.className = "mcq-options";
    let selected = -1;
    const optEls = item.options.map((opt, oi) => {
      const o = document.createElement("div");
      o.className = "mcq-opt";
      o.innerHTML = `<span class="opt-mark"></span><span>${opt}</span>`;
      o.addEventListener("click", () => {
        selected = oi;
        optEls.forEach(e => e.classList.remove("selected"));
        o.classList.add("selected");
      });
      optsWrap.appendChild(o);
      return o;
    });
    wrap.appendChild(optsWrap);
    state.checks.push(() => {
      const ok = selected === item.answer;
      optEls.forEach((e,oi) => {
        e.classList.remove("selected");
        if(oi === item.answer) e.classList.add("correct");
        else if(oi === selected) e.classList.add("incorrect");
      });
      return ok;
    });
  } else if(item.type === "fill"){
    const row = document.createElement("div");
    row.className = "fill-row";
    const input = document.createElement("input");
    input.className = "fill-input";
    input.placeholder = "정답 입력";
    row.appendChild(input);
    const fb = document.createElement("span");
    fb.className = "fill-feedback";
    row.appendChild(fb);
    wrap.appendChild(row);
    const accepted = (item.accept || [item.answer]).map(s => s.trim());
    state.checks.push(() => {
      const val = input.value.trim();
      const ok = accepted.includes(val);
      input.classList.remove("correct","incorrect");
      input.classList.add(ok ? "correct" : "incorrect");
      fb.className = "fill-feedback " + (ok?"correct":"incorrect");
      fb.textContent = ok ? "정답이에요!" : `정답: ${item.answer}`;
      return ok;
    });
  }

  return wrap;
}

/* ---------------- init ---------------- */
function init(){
  initTheme();
  initAdminSettings();
  document.getElementById("winnersBtn").addEventListener("click", openWinnersModal);
  if(!sessionStorage.getItem("moonhae15_splash_shown")){
    renderSplash(() => {
      sessionStorage.setItem("moonhae15_splash_shown", "1");
      afterSplash();
    });
    return;
  }
  afterSplash();
}

function afterSplash(){
  if(!getStudent()){
    renderLogin();
    return;
  }
  startApp();
}

function startApp(){
  renderPreviewBar();
  PROGRESS = loadProgress();
  initMobileNav();
  renderProfileChip();
  renderSidebar();
  updateHeader();
  flushPending();
  window.addEventListener("hashchange", router);
  router();
  if(typeof checkLuckyNotice === "function") checkLuckyNotice();
}
document.addEventListener("DOMContentLoaded", init);
