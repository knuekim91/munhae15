/* ===========================================================
   문해력 15분 — 커리큘럼 스켈레톤 (2차 개정)
   34주 = 32주(1년, 1학기 16주+2학기 16주) + 기말시험 이후 보충 2주(33·34주차, AI 주제) x 주 1주제 x 5일
   8·16·24·32주차는 중간/기말시험 기간. 33·34주차는 시험 없는 보충 주차
   =========================================================== */

const UNITS = [
  { id: "u1", name: "생존 문해력",         color: "#ef6c5c" },
  { id: "u2", name: "학과 연계 직무 어휘",  color: "#f2a541" },
  { id: "u3", name: "교과 독해 주제 어휘",  color: "#3d8bff" },
  { id: "u4", name: "표현력 생활 어휘",     color: "#2fb380" },
  { id: "u5", name: "심화 어휘·맞춤법",     color: "#8b6bd8" },
  { id: "u6", name: "독해 전략 어휘",       color: "#e0567a" },
  { id: "u7", name: "디지털·안전 문해력",   color: "#2aa7a1" },
  { id: "u8", name: "AI·디지털 시민",       color: "#5b6cf0" },
];

/* 34개 주제 = 34주, 1주 1주제 */
const TOPICS = [
  { unit: "u1", title: "공문서·행정 문서 읽기" },
  { unit: "u1", title: "금융·경제 생활" },
  { unit: "u1", title: "소비자·계약(약관) 읽기" },
  { unit: "u1", title: "미디어 리터러시" },
  { unit: "u1", title: "진로·취업 준비" },
  { unit: "u2", title: "경영·마케팅" },
  { unit: "u2", title: "보건·의료행정" },
  { unit: "u2", title: "디자인·영상 콘텐츠" },
  { unit: "u3", title: "사회" },
  { unit: "u3", title: "정치" },
  { unit: "u3", title: "법률" },
  { unit: "u3", title: "역사" },
  { unit: "u3", title: "과학·기술" },
  { unit: "u3", title: "환경" },
  { unit: "u3", title: "예술" },
  { unit: "u3", title: "문화" },
  { unit: "u4", title: "대상을 가리키는 말" },
  { unit: "u4", title: "시간·장소를 나타내는 말" },
  { unit: "u4", title: "감정·상태를 나타내는 말" },
  { unit: "u4", title: "성격·태도를 나타내는 말" },
  { unit: "u4", title: "행동을 나타내는 말" },
  { unit: "u4", title: "뜻을 명확히 하는 말" },
  { unit: "u5", title: "헷갈리기 쉬운 말·맞춤법" },
  { unit: "u5", title: "한자성어 (1)" },
  { unit: "u5", title: "한자성어 (2)" },
  { unit: "u5", title: "글의 논리를 잇는 말" },
  { unit: "u6", title: "문학 감상 기초 어휘" },
  { unit: "u6", title: "비문학 글 구조 어휘" },
  { unit: "u6", title: "통계·도표 읽기 어휘" },
  { unit: "u7", title: "개인정보·저작권 어휘" },
  { unit: "u7", title: "안전수칙·경고문 읽기" },
  { unit: "u7", title: "SNS·온라인 소통 언어" },
  { unit: "u8", title: "인공지능(AI) 용어" },
  { unit: "u8", title: "AI와 미래 일자리" },
];

/* 시험 문항·정답은 공개 저장소가 아니라 구글 시트("시험문항")에 있다.
   id는 시트의 시험ID이며, 시험이 열리는 시각은 시트의 "시험설정" 탭에서 정한다. */
const EXAM_WEEKS = {
  8:  { id: "mid1",   label: "중간시험", term: "1학기" },
  16: { id: "final1", label: "기말시험", term: "1학기" },
  24: { id: "mid2",   label: "중간시험", term: "2학기" },
  32: { id: "final2", label: "기말시험", term: "2학기" },
};

/* 사이드바 상단 "정기고사" 메뉴용 목록 */
const EXAM_LIST = Object.keys(EXAM_WEEKS)
  .map(Number)
  .sort((a, b) => a - b)
  .map(week => ({ week, ...EXAM_WEEKS[week] }));

const DAY_ROLES = [
  { slot: 1, type: "learn",    tag: "학습①",  label: "어휘 학습① (단어 1~6 · 확인문제 1~3)" },
  { slot: 2, type: "learn",    tag: "학습②",  label: "어휘 학습② (단어 7~12 · 확인문제 4~6 · 헷갈리는 어휘)" },
  { slot: 3, type: "practice", tag: "확인①",  label: "확인 문제① (초성·글자카드·문장선택)" },
  { slot: 4, type: "practice", tag: "확인②",  label: "확인 문제② + 읽기 적용 (밑줄뜻·안내문 지문)" },
  { slot: 5, type: "review",   tag: "복습",    label: "주간 종합복습 + 오늘의 명언" },
];

/* ---- 새 형식 주차 (2주차부터 순차 적용) ----
   하루 어휘 8개 x 3일(24개) → 4일차 종합점검(어휘 50% + 문장 지문 50%) → 5일차 새 문장 복습·돌아보기.
   1주차는 아직 기존 형식(6개 x 2일 + 확인 2일)이다. 새 주차를 늘릴 때는 이 목록에 주차 번호만 추가한다. */
const NEW_FORMAT_WEEKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34];

const DAY_ROLES_V2 = [
  { slot: 1, type: "learn",    tag: "학습①",   label: "어휘 학습① (단어 8개 · 확인문제 4개 · 이번 주 목표)" },
  { slot: 2, type: "learn",    tag: "학습②",   label: "어휘 학습② (단어 8개 · 확인문제 4개 · 헷갈리는 어휘)" },
  { slot: 3, type: "learn",    tag: "학습③",   label: "어휘 학습③ (단어 8개 · 확인문제 4개 · 중간 점검)" },
  { slot: 4, type: "practice", tag: "종합점검", label: "종합 점검 (어휘 단위 50% · 문장 지문 50%)" },
  { slot: 5, type: "review",   tag: "복습",     label: "주간 복습 (새 문장) + 돌아보기·다음 주 계획" },
];

/* ---- 커리큘럼 자동 생성 ---- */
function buildCurriculum() {
  const weeks = [];
  const term1 = { id: "term1", name: "1학기", weeks: [1, 16] };
  const term2 = { id: "term2", name: "2학기", weeks: [17, 34] };

  for (let w = 1; w <= 34; w++) {
    const topic = TOPICS[w - 1];
    const wk = String(w).padStart(2, "0");
    const roles = NEW_FORMAT_WEEKS.includes(w) ? DAY_ROLES_V2 : DAY_ROLES;
    const days = roles.map(role => ({
      id: `w${wk}d${role.slot}`,
      week: w, slot: role.slot, type: role.type,
      unit: topic.unit, topic: topic.title, topicNumber: w,
      label: `${w}. ${topic.title} — ${role.label}`,
      tag: role.tag,
    }));

    weeks.push({
      week: w,
      term: w <= 16 ? "1학기" : "2학기",
      topic,
      exam: EXAM_WEEKS[w] || null,
      days,
    });
  }
  return weeks;
}

const CURRICULUM = buildCurriculum();

function getUnit(id) {
  return UNITS.find(u => u.id === id);
}

function findDay(dayId) {
  for (const wk of CURRICULUM) {
    const d = wk.days.find(x => x.id === dayId);
    if (d) return d;
  }
  return typeof findSubjectDay === "function" ? findSubjectDay(dayId) : null; // 교과 문해력 회차
}

/* 콘텐츠가 있는 회차만 순서대로 나열한 id 목록 */
function contentDayIds() {
  const ids = [];
  CURRICULUM.forEach(wk => wk.days.forEach(d => {
    if (typeof DAY_CONTENT !== "undefined" && DAY_CONTENT[d.id]) ids.push(d.id);
  }));
  return ids;
}

/* 로그인 시 이어서 학습할 회차: 완료하지 않은 첫 회차 (모두 완료했다면 마지막 회차) */
function firstAvailableDay() {
  const ids = contentDayIds();
  const done = (typeof PROGRESS !== "undefined" && PROGRESS.completed) || {};
  const next = ids.find(id => !done[id]);
  return next || ids[ids.length - 1] || CURRICULUM[0].days[0].id;
}

/* 특정 회차 다음으로 콘텐츠가 있는 회차의 id (없으면 null) */
function nextDayId(dayId) {
  const ids = contentDayIds();
  const idx = ids.indexOf(dayId);
  if (idx === -1 || idx === ids.length - 1) return null;
  return ids[idx + 1];
}
