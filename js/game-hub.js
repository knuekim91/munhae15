/* ============================================================
   🎮 게임 허브 (사이드바 맨 위 "GAME" → #game)
   - 오늘 학습 회차를 완료한 학생에게만 게임이 열리고, 하루 사건 수(서버가 정함)까지 풀 수 있다.
   - 게임 상태·보상·참여 기록은 모두 서버(Apps Script "게임기록" 시트)가 정한다. 이 화면은 보여 주기만 한다.
   ============================================================ */

const GAME_LIST = [
  { id: "chat-detective", icon: "🕵️", name: "수상한 단톡방", desc: "단톡방 대화에서 서로 맞지 않는 말을 찾아 사건을 해결해요.", url: "games/chat-detective/index.html", unit: "사건" },
  { id: "word-chain", icon: '<span class="ico-ko">가나</span>', name: "끝말잇기", desc: "컴퓨터와 번갈아 낱말을 이어요. 배운 어휘로 이으면 뜻도 알려 줘요.", url: "games/word-chain/index.html", unit: "판" },
];

let GAME_STATUS_CACHE = null;    // 허브를 다시 열 때 깜빡임을 줄이기 위한 최근 상태
let GAME_RANK_CACHE = null;
let GAME_RANK_TAB = "school";   // 랭킹 탭: school(전교) / class(우리 반)

async function fetchGameStatus(){
  const url = endpointUrl();
  const st = getStudent();
  if(!url || !st) return { status: "local" };
  try{
    const q = `gameStatus=1&grade=${encodeURIComponent(st.grade)}&cls=${encodeURIComponent(st.cls)}&number=${encodeURIComponent(st.number)}&studentId=${encodeURIComponent(st.id)}`;
    const res = await fetch(`${url}?${q}`);
    if(!res.ok) return { status: "error", reason: "network" };
    const data = await res.json();
    // 서버(Code.gs)가 아직 게임을 모르는 옛 버전이면 상태 항목이 없다
    if(data && data.status === "ok" && typeof data.playsLeft !== "number") return { status: "error", reason: "server_old" };
    return data;
  }catch(e){
    return { status: "error", reason: "network" };
  }
}

async function fetchGameRanking(){
  const url = endpointUrl();
  const st = getStudent();
  if(!url || !st) return null;
  try{
    const q = `gameRanking=1&grade=${encodeURIComponent(st.grade)}&cls=${encodeURIComponent(st.cls)}&number=${encodeURIComponent(st.number)}&studentId=${encodeURIComponent(st.id)}`;
    const res = await fetch(`${url}?${q}`);
    if(!res.ok) return null;
    const d = await res.json();
    return (d && d.status === "ok") ? d : null;
  }catch(e){
    return null;
  }
}

function renderGameRoute(content){
  const h1 = document.createElement("h1");
  h1.className = "page-title";
  h1.textContent = "🎮 게임";
  content.appendChild(h1);
  const sub = document.createElement("p");
  sub.className = "page-sub";
  sub.textContent = "오늘 학습을 마친 친구에게 열리는 보너스 게임이에요. 게임마다 하루에 2판까지 할 수 있어요!";
  content.appendChild(sub);

  const box = document.createElement("div");
  box.id = "gameHubBody";
  content.appendChild(box);
  paintGameHub(box, GAME_STATUS_CACHE || { status: "loading" });
  fetchGameStatus().then(s => {
    GAME_STATUS_CACHE = s;
    const live = document.getElementById("gameHubBody");
    if(live) paintGameHub(live, s);
    if(s.status === "ok") fetchGameRanking().then(r => {
      GAME_RANK_CACHE = r;
      const again = document.getElementById("gameHubBody");
      if(again && r) paintGameHub(again, s);
    });
  });
}

function gameEsc(v){
  return String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** 게임 하나의 오늘 남은 판 수(서버가 게임별로 센다). 옛 서버라 게임별 숫자가 없으면 수상한 단톡방만 안다 */
function gameLeft(s, id){
  if(s && s.byGame && s.byGame[id]) return s.byGame[id];
  if(s && id === "chat-detective" && typeof s.playsLeft === "number") return { plays: s.plays, limit: s.limit, playsLeft: s.playsLeft };
  return null;
}

function paintGameHub(box, s){
  const reward = (s && s.reward) || [0, 0, 2, 5];
  let banner;
  let open = false;
  if(s.status === "loading"){
    banner = `<div class="card game-status"><div class="game-status-main">⏳ 오늘의 상태를 확인하고 있어요…</div></div>`;
  } else if(s.status === "local"){
    open = true;
    banner = `<div class="card game-status"><div class="game-status-main">🧪 시험 모드</div><p class="game-note">구글 시트에 연결되지 않아 기록과 보상 없이 연습만 할 수 있어요.</p></div>`;
  } else if(s.status === "error" && s.reason === "server_old"){
    banner = `<div class="card game-status"><div class="game-status-main">🛠️ 게임을 준비하고 있어요</div>
      <p class="game-note">곧 열려요! 조금만 기다려 주세요.</p></div>`;
  } else if(s.status !== "ok"){
    banner = `<div class="card game-status game-status-warn"><div class="game-status-main">😵 연결이 불안정해요</div>
      <p class="game-note">잠시 뒤에 다시 시도해 주세요.</p><button class="btn btn-ghost" id="gameRetryBtn" type="button">다시 확인</button></div>`;
  } else if(!s.learned){
    const next = (typeof firstAvailableDay === "function") ? firstAvailableDay() : "";
    banner = `<div class="card game-status game-status-lock"><div class="game-status-main">🔒 오늘 학습을 먼저 끝내면 열려요</div>
      <p class="game-note">오늘의 학습 회차를 완료하면 게임이 열려요. 15분이면 충분해요!</p>
      <a class="btn btn-primary" href="#${gameEsc(next)}">오늘 학습하러 가기</a></div>`;
  } else {
    const lefts = GAME_LIST.map(g => ({ g, l: gameLeft(s, g.id) })).filter(x => x.l);
    const anyLeft = lefts.some(x => x.l.playsLeft > 0);
    const line = lefts.map(x => `${x.g.icon} ${gameEsc(x.g.name)} <b>${x.l.playsLeft}</b>/${x.l.limit}${gameEsc(x.g.unit)}`).join(" · ");
    if(!anyLeft){
      banner = `<div class="card game-status"><div class="game-status-main">🌙 오늘의 게임을 모두 했어요</div>
        <p class="game-note">${line} · 내일 또 만나요!</p>${gameStatsLine(s)}</div>`;
    } else {
      open = true;
      banner = `<div class="card game-status game-status-open"><div class="game-status-main">✅ 게임이 열렸어요!</div>
        <p class="game-note">오늘 남은 판 — ${line}</p>${gameStatsLine(s)}</div>`;
    }
  }

  const rankCard = gameRankCard(GAME_RANK_CACHE);
  const cards = GAME_LIST.map(g => {
    const l = gameLeft(s, g.id);
    const gOpen = open && (s.status === "local" || (l && l.playsLeft > 0));
    const done = open && s.status !== "local" && l && l.playsLeft <= 0;
    return `
    <div class="card game-card${gOpen ? "" : " game-card-off"}">
      <div class="game-card-ico">${g.icon}</div>
      <div class="game-card-body">
        <div class="game-card-name">${gameEsc(g.name)}</div>
        <div class="game-card-desc">${gameEsc(g.desc)}</div>
      </div>
      ${gOpen ? `<a class="btn btn-primary game-go" href="${gameEsc(g.url)}">시작 ▶</a>` : (done ? `<span class="game-lock" title="오늘 완료">🌙</span>` : `<span class="game-lock">🔒</span>`)}
    </div>`;
  }).join("");

  box.innerHTML = `${banner}
    <div class="game-section-title">플레이할 게임</div>
    ${cards}
    ${rankCard}
    <div class="card game-rule">
      <div class="game-section-title" style="margin-top:0">보상과 규칙</div>
      <ul>
        <li><b>하트 점수는 1~5점</b>이에요. 실수·힌트 없이 풀면 <b>5점</b>, 실수 1번이나 힌트 1번마다 1점씩 줄어요(해결하면 최저 2점). 실패해도 참여한 판은 <b>1점</b>이고, 게임에 참여하지 않으면 <b>0점</b>이에요.</li>
        <li>마일리지: 사건마다 새 최고 점수일 때만 쌓여요 — 3점 <b>+${reward[3]}P</b>, 4점 <b>+${reward[4]}P</b>, 5점 <b>+${reward[5]}P</b>(점수가 올라가면 차액만). 같은 사건을 반복해도 더 쌓이지 않아요.</li>
        <li>랭킹 점수는 <b>사건마다 가장 높은 점수의 합</b>이에요. 날마다 새로 나오는 "오늘의 사건"을 그날 풀어야 점수가 늘어요. 점수가 같으면 공동 순위예요.</li>
        <li>해결하든 실패하든 사건(또는 한 판)을 끝내면 한 판으로 세요. 게임마다 하루에 ${s.limit || 2}판까지예요.</li>
        <li><b>끝말잇기</b>는 낱말 10개를 이으면 성공이에요. 오늘 하루가 하나의 사건이라서, 오늘 두 판 중 가장 높은 점수만 남아요. 날마다 새로 시작해서 그날 하면 점수가 늘어요.</li>
        <li>점수를 모을수록 칭호가 올라가요: 🔍 수습 → 🕶️ 주니어(12점) → 🕵️ 베테랑(40점) → 🏅 명탐정(100점)</li>
        <li>게임으로 번 마일리지도 학습 마일리지와 같은 곳에 합쳐져요. 위클리 행운아 추첨에는 영향이 없어요.</li>
      </ul>
    </div>`;
  const retry = document.getElementById("gameRetryBtn");
  if(retry) retry.addEventListener("click", () => { GAME_STATUS_CACHE = null; router(); });
}

function gameStatsLine(s){
  return `<div class="game-stats">
    <span class="game-chip">${gameEsc(s.title || "")}</span>
    <span class="game-chip">❤️ ${s.totalPoints || 0}점</span>
    <span class="game-chip">🪙 게임 ${s.mileage || 0}P</span>
  </div>`;
}

/** 랭킹 카드: 내 순위 + 전교/우리 반 상위 목록(이름은 서버 설정에 따라 가려서 나온다) */
function gameRankCard(r){
  if(!r) return "";
  const tab = GAME_RANK_TAB === "class" ? "class" : "school";
  const list = tab === "school" ? (r.top || []) : (r.classTop || []);
  const mine = r.test
    ? `<div class="game-rank-me">🧪 테스트 반이라 실제 랭킹에는 들어가지 않아요. 지금 <b>❤️ ${r.myPoints}점</b>이면 전교 ${r.schoolRank}위쯤이에요(참고).</div>`
    : r.myPlayed
    ? `<div class="game-rank-me">내 순위 <b>전교 ${r.schoolRank}위</b> / ${r.schoolTotal}명 · <b>우리 반 ${r.classRank}위</b> / ${r.classTotal}명 · ❤️ ${r.myPoints}점</div>`
    : `<div class="game-rank-me">아직 참여 기록이 없어 <b>0점</b>이에요. 오늘 한 판만 해도 1점부터 시작하고, 점수가 생기면 순위가 매겨져요!</div>`;
  const rows = list.length
    ? list.map(x => `<tr><td class="rk">${x.rank <= 3 ? ["🥇", "🥈", "🥉"][x.rank - 1] : x.rank}</td><td>${tab === "school" ? gameEsc(x.grade + "-" + x.cls) + " " : ""}${gameEsc(x.name)}${tab === "class" ? " <small>" + gameEsc(x.number) + "번</small>" : ""}</td><td class="pt">${x.points}점</td></tr>`).join("")
    : `<tr><td colspan="3" class="game-rank-empty">아직 랭킹이 없어요. 첫 번째 주인공이 되어 보세요!</td></tr>`;
  return `<div class="card game-rank">
    <div class="game-section-title" style="margin-top:0">🏆 랭킹 <span class="game-rank-sub">사건별 최고 점수의 합 · 같으면 공동 순위</span></div>
    ${mine}
    <div class="game-rank-tabs">
      <button type="button" class="game-rank-tab${tab === "school" ? " on" : ""}" data-tab="school">전교</button>
      <button type="button" class="game-rank-tab${tab === "class" ? " on" : ""}" data-tab="class">우리 반</button>
    </div>
    <table class="game-rank-table"><tbody>${rows}</tbody></table>
  </div>`;
}

document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest(".game-rank-tab");
  if(!b) return;
  GAME_RANK_TAB = b.dataset.tab;
  const box = document.getElementById("gameHubBody");
  if(box && GAME_STATUS_CACHE) paintGameHub(box, GAME_STATUS_CACHE);
});
