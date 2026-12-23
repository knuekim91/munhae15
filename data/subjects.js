/* ============================================================
   📐 교과 문해력 — 기본 34주 과정과 따로 여는 과목별 어휘 과정
   - 과목마다 grades(볼 수 있는 학년)를 정한다. 예: 공통수학1은 1학년만, 직무수학은 2학년만.
   - published:false 인 과목은 관리자 미리보기에서만 보인다(학생에게 열 때 true로 바꾼다).
   - 회차 ID는 "kg-과목ID-w주차d요일". 콘텐츠는 data/subjects/ 아래 파일에 둔다.
   - 새 과목: 아래 SUBJECTS에 한 항목을 더하고, 콘텐츠 파일을 만들어 index.html에 넣는다.
   ============================================================ */
const SUBJECT_PREFIX = "kg-";

const SUBJECTS = [
  { id: "cm1", name: "공통수학1", grades: ["1"], color: "#3d8bff", published: true,
    worksheet: "worksheets/subjects/공통수학1_0주차_활동지.pdf",
    weeks: [ { week: 0, title: "첫걸음 어휘" } ] },
  { id: "soc1", name: "통합사회1", grades: ["1"], color: "#2fa36b", published: false,
    worksheet: "worksheets/subjects/통합사회1_0주차_활동지.pdf",
    weeks: [ { week: 0, title: "첫걸음 어휘" } ] },
];

function buildSubjectWeeks(subject){
  return subject.weeks.map(w => {
    const wk = String(w.week).padStart(2, "0");
    const topic = `${subject.name} ${w.title}`;
    const days = DAY_ROLES_V2.map(role => ({
      id: `${SUBJECT_PREFIX}${subject.id}-w${wk}d${role.slot}`,
      week: w.week, slot: role.slot, type: role.type,
      unit: "", topic, subject: subject.id,
      label: `${w.week}. ${topic} — ${role.label}`,
      tag: role.tag,
    }));
    return { week: w.week, topic: { title: topic }, exam: null, days };
  });
}

/* 이 학생에게 보이는 과목 */
function subjectsForStudent(student){
  if(!student) return [];
  const preview = typeof isPreview === "function" && isPreview();
  return SUBJECTS.filter(s => s.grades.includes(String(student.grade)) && (s.published || preview));
}

function getSubject(id){ return SUBJECTS.find(s => s.id === id); }

/* 교과 회차면 과목 ID, 기본 과정이면 null */
function subjectIdOf(dayId){
  const m = /^kg-([a-z0-9]+)-w\d\dd\d$/.exec(String(dayId || ""));
  return m ? m[1] : null;
}

function findSubjectDay(dayId){
  const student = typeof getStudent === "function" ? getStudent() : null;
  for(const s of subjectsForStudent(student)){
    for(const wk of buildSubjectWeeks(s)){
      const d = wk.days.find(x => x.id === dayId);
      if(d) return d;
    }
  }
  return null;
}

/* 같은 과목 안에서 다음 회차 (없으면 null) */
function nextSubjectDayId(dayId){
  const s = getSubject(subjectIdOf(dayId));
  if(!s) return null;
  const ids = [];
  buildSubjectWeeks(s).forEach(wk => wk.days.forEach(d => {
    if(typeof DAY_CONTENT !== "undefined" && DAY_CONTENT[d.id]) ids.push(d.id);
  }));
  const i = ids.indexOf(dayId);
  return (i === -1 || i === ids.length - 1) ? null : ids[i + 1];
}
