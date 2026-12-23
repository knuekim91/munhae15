/**
 * 문해력 15분 — 학습 기록 수집용 Apps Script
 * 이 파일을 구글 스프레드시트의 확장 프로그램 > Apps Script 에 붙여넣고
 * "웹 앱"으로 배포하세요. 자세한 절차는 저장소 README.md 참고.
 */

var SHEET_NAME = "기록";
// 📐 교과 문해력(일자ID "kg-…")은 따로 쌓는다. 진도율·행운아·게임 열림은 기본 "기록"만 본다.
var SUBJECT_SHEET_NAME = "교과기록";
var HEADER = ["기록시각(KST)", "학번코드", "학년", "반", "번호", "이름", "주차", "일자ID", "영역", "주제", "유형", "점수", "마일리지"];

var WINNER_SHEET_NAME = "위클리행운아";
var WINNER_LEGACY_SHEET_NAME = "행운의7명";   // 예전 이름의 탭이 있으면 이름만 바꿔서 기록을 이어 쓴다
var WINNER_HEADER = ["추첨일", "학번코드", "학년", "반", "번호", "이름"];
var DAILY_START = "08:30:00";    // 이 시각 이후에 완료해야 그날 인정
var DAILY_CUTOFF = "08:45:00";   // 이 시각까지 완료해야 그날 인정

var ACCESS_LOG_SHEET_NAME = "접속로그";
var ACCESS_LOG_HEADER = ["기록시각(KST)", "학번코드", "학년", "반", "번호", "이름"];

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var result;
    switch (data.action) {
      case "login": result = handleLogin_(data); break;
      case "setPassword": result = handleSetPassword_(data); break;
      case "adminStatus": result = handleAdminStatus_(data); break;
      case "adminReset": result = handleAdminReset_(data); break;
      case "adminTeachers": result = handleAdminTeachers_(data); break;
      case "masterDashboard": result = handleMasterDashboard_(data); break;
      case "masterPeriodStats": result = handleMasterPeriodStats_(data); break;
      case "masterLucky": result = handleMasterLucky_(data); break;
      case "masterGame": result = handleMasterGame_(data); break;
      case "gameResult": result = handleGameResult_(data); break;
      case "examStart": result = handleExamStart_(data); break;
      case "examSave": result = handleExamSave_(data); break;
      case "examSubmit": result = handleExamSubmit_(data); break;
      case "examResult": result = handleExamResult_(data); break;
      default:
        appendRow_(data);
        result = { status: "ok" };
    }
    return ContentService.createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: "error", message: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet(e) {
  if (e.parameter && e.parameter.dailySummary) {
    return ContentService.createTextOutput(JSON.stringify({ status: "ok", summary: getDailyAccessSummary_() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
  if (e.parameter && e.parameter.examStatus) {
    return ContentService.createTextOutput(JSON.stringify({ status: "ok", exams: getExamStatusList_(), serverNow: Date.now() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
  if (e.parameter && e.parameter.gameRanking) {
    return ContentService.createTextOutput(JSON.stringify(handleGameRanking_(e.parameter)))
      .setMimeType(ContentService.MimeType.JSON);
  }
  if (e.parameter && e.parameter.gameStatus) {
    return ContentService.createTextOutput(JSON.stringify(handleGameStatus_(e.parameter)))
      .setMimeType(ContentService.MimeType.JSON);
  }
  if (e.parameter && e.parameter.wordCheck) {
    return ContentService.createTextOutput(JSON.stringify(handleWordCheck_(e.parameter)))
      .setMimeType(ContentService.MimeType.JSON);
  }
  if (e.parameter && e.parameter.luckyNotice) {
    return ContentService.createTextOutput(JSON.stringify({ status: "ok", notice: getLuckyNotice_(e.parameter.studentId) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
  var studentId = e.parameter && e.parameter.studentId;
  if (studentId) {
    return ContentService.createTextOutput(JSON.stringify({ status: "ok", records: getHistory_(studentId) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
  if (e.parameter && e.parameter.winners) {
    return ContentService.createTextOutput(JSON.stringify({ status: "ok", winners: getLatestWinners_() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
  if (e.parameter && e.parameter.rosterLookup) {
    var name = findRosterName_(e.parameter.grade, e.parameter.cls, e.parameter.number);
    return ContentService.createTextOutput(JSON.stringify({ status: "ok", name: name }))
      .setMimeType(ContentService.MimeType.JSON);
  }
  return ContentService.createTextOutput(JSON.stringify({ status: "ok", message: "문해력 15분 기록 API" }))
    .setMimeType(ContentService.MimeType.JSON);
}

/** 특정 학생(학번코드)의 점수가 있는 기록만 시간순으로 반환 */
function getHistory_(studentId) {
  var values = getSheet_().getDataRange().getValues().concat(getSubjectRows_());
  var records = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var rowStudentId = String(row[1]);
    var score = row[11];
    if (rowStudentId !== String(studentId)) continue;
    if (score === "" || score === null || isNaN(Number(score))) continue;
    records.push({
      timestamp: row[0],
      week: row[6],
      dayId: row[7],
      unit: row[8],
      topic: row[9],
      type: row[10],
      score: Number(score),
      mileage: (row[12] === "" || row[12] === undefined) ? null : Number(row[12])
    });
  }
  records.sort(function (a, b) { return new Date(a.timestamp) - new Date(b.timestamp); });
  return records;
}

function getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADER);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/** "교과기록" 탭 (없으면 만든다) */
function getSubjectSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SUBJECT_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SUBJECT_SHEET_NAME);
    sheet.appendRow(HEADER);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/** 교과기록의 데이터 줄(머리글 제외). 탭이 아직 없으면 빈 배열 */
function getSubjectRows_() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SUBJECT_SHEET_NAME);
  return sheet ? sheet.getDataRange().getValues().slice(1) : [];
}

function appendRow_(data) {
  var sheet = /^kg-/.test(String(data.dayId || "")) ? getSubjectSheet_() : getSheet_();
  var kstTime = data.timestamp
    ? Utilities.formatDate(new Date(data.timestamp), "Asia/Seoul", "yyyy-MM-dd HH:mm:ss")
    : Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm:ss");

  sheet.appendRow([
    kstTime,
    data.studentId || "",
    data.grade || "",
    data.cls || "",
    data.number || "",
    data.name || "",
    data.week || "",
    data.dayId || "",
    data.unit || "",
    data.topic || "",
    typeLabel_(data.type),
    data.score === "" || data.score === undefined ? "" : data.score,
    data.mileage === "" || data.mileage === undefined ? "" : data.mileage
  ]);
}

function typeLabel_(type) {
  var map = { learn: "익히기", practice: "확인·적용", review: "주간복습", assessment: "형성평가" };
  return map[type] || type || "";
}

/* =========================================================================
   금요일 "위클리 행운아" 추첨 (반마다 1명)
   자격: 이번 주(월~금) 매일 08:30~08:45 사이에 학습을 완료한 학생
   ========================================================================= */

function getWinnerSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(WINNER_SHEET_NAME);
  if (!sheet) {
    var legacy = ss.getSheetByName(WINNER_LEGACY_SHEET_NAME);
    if (legacy) { legacy.setName(WINNER_SHEET_NAME); sheet = legacy; }
  }
  if (!sheet) {
    sheet = ss.insertSheet(WINNER_SHEET_NAME);
    sheet.appendRow(WINNER_HEADER);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/** 오늘이 포함된 주의 월~금 날짜(yyyy-MM-dd, KST)를 배열로 반환 */
function getWeekDatesKST_() {
  var dow = Number(Utilities.formatDate(new Date(), "Asia/Seoul", "u")); // 1(월)~7(일)
  var out = [];
  for (var i = 0; i < 5; i++) {
    var offset = (i + 1) - dow; // 월=1 ... 금=5
    var d = new Date();
    d.setDate(d.getDate() + offset);
    out.push(Utilities.formatDate(d, "Asia/Seoul", "yyyy-MM-dd"));
  }
  return out;
}

/** 시트가 타임스탬프 문자열을 날짜형으로 자동 변환해 버리는 경우까지 안전하게 처리 */
function tsToDateAndTime_(v) {
  if (Object.prototype.toString.call(v) === "[object Date]") {
    return {
      date: Utilities.formatDate(v, "Asia/Seoul", "yyyy-MM-dd"),
      time: Utilities.formatDate(v, "Asia/Seoul", "HH:mm:ss")
    };
  }
  var s = String(v);
  return { date: s.slice(0, 10), time: s.slice(11, 19) };
}

function shuffle_(arr) {
  for (var i = arr.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
  }
  return arr;
}

/** 명렬에 있는 (테스트 반을 뺀) 학급 목록 [{grade, cls}] — 학년·반 순 */
function getRosterClassList_() {
  var values = getRosterSheet_().getDataRange().getValues();
  var seen = {};
  var out = [];
  for (var i = 1; i < values.length; i++) {
    var g = Number(values[i][0]), c = Number(values[i][1]);
    if (!g || !c || EXAM_STAT_EXCLUDE_CLASSES.indexOf(c) >= 0) continue;
    var key = g + "-" + c;
    if (seen[key]) continue;
    seen[key] = true;
    out.push({ grade: g, cls: c });
  }
  return out.sort(function (a, b) { return a.grade - b.grade || a.cls - b.cls; });
}

/**
 * 매주 금요일 아침에 실행되도록 트리거로 연결하는 함수.
 * 위클리 행운아: 그 주(월~금) 5일을 모두 08:30~08:45 안에 완료한 학생 중 "반마다 1명"을 무작위로 뽑는다.
 * 자격자가 없는 반은 이름 칸에 X를 적어 둔다. 테스트 반은 뽑지 않는다.
 */
function pickWeeklyWinners() {
  var todayStr = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd");
  var wsheet = getWinnerSheet_();

  // 이미 오늘 자로 추첨을 했다면 중복 실행 방지
  var existing = wsheet.getDataRange().getValues();
  for (var i = 1; i < existing.length; i++) {
    if (tsToDateAndTime_(existing[i][0]).date === todayStr) return;
  }

  var weekDates = getWeekDatesKST_(); // [월,화,수,목,금]
  var sheet = getSheet_();
  var values = sheet.getDataRange().getValues();

  var map = {}; // studentId -> {grade,cls,number,name,days:{date:true}}
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    var dt = tsToDateAndTime_(row[0]);
    var date = dt.date;
    var time = normTime_(dt.time);
    if (weekDates.indexOf(date) === -1) continue;
    if (time < DAILY_START || time > DAILY_CUTOFF) continue;

    var sid = String(row[1]);
    if (!map[sid]) {
      map[sid] = { grade: Number(row[2]), cls: Number(row[3]), number: row[4], name: row[5], days: {} };
    }
    map[sid].days[date] = true;
  }

  var poolByClass = {}; // "학년-반" -> [자격자]
  for (var sid2 in map) {
    var rec = map[sid2];
    var completedAll = weekDates.every(function (d) { return rec.days[d]; });
    if (!completedAll) continue;
    if (EXAM_STAT_EXCLUDE_CLASSES.indexOf(rec.cls) >= 0) continue;
    var key = rec.grade + "-" + rec.cls;
    if (!poolByClass[key]) poolByClass[key] = [];
    poolByClass[key].push({ studentId: sid2, grade: rec.grade, cls: rec.cls, number: rec.number, name: rec.name });
  }

  getRosterClassList_().forEach(function (c) {
    var pool = poolByClass[c.grade + "-" + c.cls];
    if (pool && pool.length) {
      var w = shuffle_(pool)[0];
      wsheet.appendRow([todayStr, w.studentId, w.grade, w.cls, w.number, w.name]);
    } else {
      wsheet.appendRow([todayStr, "", c.grade, c.cls, "", "X"]);
    }
  });
}

/** 가장 최근 추첨일의 당첨자 목록 반환 */
function getLatestWinners_() {
  var wsheet = getWinnerSheet_();
  var values = wsheet.getDataRange().getValues();
  if (values.length <= 1) return { date: null, list: [] };

  var latestDate = values[values.length - 1][0];
  var list = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    if (String(row[0]) !== String(latestDate)) continue;
    if (!row[1]) continue; // "대상자 없음" 플레이스홀더 행 제외
    list.push({ studentId: row[1], grade: row[2], cls: row[3], number: row[4], name: row[5] });
  }
  return { date: latestDate, list: list };
}

/**
 * ⚙️ 최초 1회만 실행하세요.
 * Apps Script 편집기에서 이 함수를 선택하고 ▶ 실행 버튼을 누르면
 * 매주 금요일 오전 8시대(대략 8:50 전후)에 pickWeeklyWinners가 자동 실행되도록 예약됩니다.
 */
function installWeeklyTrigger() {
  var triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(function (t) {
    if (t.getHandlerFunction() === "pickWeeklyWinners") ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger("pickWeeklyWinners")
    .timeBased()
    .onWeekDay(ScriptApp.WeekDay.FRIDAY)
    .atHour(8)
    .nearMinute(50)
    .create();
}

/* =========================================================================
   명렬 대조 + 비밀번호 로그인
   - "명렬" 시트(학년,반,번호,이름)에 없는 학번은 로그인할 수 없습니다.
   - 최초 로그인 기본 비밀번호는 2026이며, 최초 1회 반드시 새 비밀번호로
     바꾸도록 강제합니다. 비밀번호는 원문이 아니라 해시로만 저장됩니다.
   ========================================================================= */

var ROSTER_SHEET_NAME = "명렬";
var ROSTER_HEADER = ["학년", "반", "번호", "이름"];
var ACCOUNT_SHEET_NAME = "계정";
var ACCOUNT_HEADER = ["학번코드", "비밀번호해시", "비밀번호설정됨", "최근로그인"];
var DEFAULT_PASSWORD = "2026";
var TEACHER_ROSTER_SHEET_NAME = "교사";

function studentId_(grade, cls, number) {
  return String(grade) + String(cls) + ("0" + String(number)).slice(-2);
}

/** SHA-256(학번코드:비밀번호) 16진 문자열. 원문 비밀번호는 저장하지 않습니다. */
function hashPassword_(studentId, password) {
  var raw = studentId + ":" + password;
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, raw, Utilities.Charset.UTF_8);
  return digest.map(function (b) { return ("0" + ((b + 256) % 256).toString(16)).slice(-2); }).join("");
}

/**
 * 관리자(담임) 비밀번호는 시트/코드가 아니라 "스크립트 속성"에만 저장합니다.
 * Apps Script 편집기 좌측 톱니바퀴(프로젝트 설정) → 스크립트 속성 → 속성 추가
 *   속성: ADMIN_PASSWORD   값: (원하는 관리자 비밀번호)
 * 이 파일(gas/Code.gs)은 공개 저장소에 올라가므로 여기에 실제 비밀번호를
 * 절대 적지 마세요.
 */
function checkAdminPassword_(password) {
  if (authLocked_("admin")) return false;
  var props = PropertiesService.getScriptProperties();
  var stored = props.getProperty("ADMIN_PASSWORD");
  var master = props.getProperty("MASTER_PASSWORD");
  var p = String(password === undefined || password === null ? "" : password);
  var ok = (!!stored && p === stored) || (!!master && p === master);
  if (ok) authOk_("admin"); else authFailed_("admin");
  return ok;
}

function getRosterSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(ROSTER_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(ROSTER_SHEET_NAME);
    sheet.appendRow(ROSTER_HEADER);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function getAccountSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(ACCOUNT_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(ACCOUNT_SHEET_NAME);
    sheet.appendRow(ACCOUNT_HEADER);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/** "교사" 시트(이름, 부서/학년, 직책, 구분, 담임학급): 없으면 null. 수동으로 관리하는 시트. */
function getTeacherRosterSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(TEACHER_ROSTER_SHEET_NAME);
}

/** "2-1" 형식의 담임학급 문자열을 {grade, cls}로 분해한다. 형식이 아니면 null. */
function parseHomeroomClass_(value) {
  var m = /^\s*(\d+)\s*-\s*(\d+)\s*$/.exec(String(value == null ? "" : value));
  if (!m) return null;
  return { grade: Number(m[1]), cls: Number(m[2]) };
}

/**
 * 담임학급이 채워진 선생님 목록을 반환한다(관리자 비밀번호로 인증, 관리자 설정 화면의
 * "학급 선택" 드롭다운용). "교사" 시트의 "담임학급(예: 2-1)" 칸을 채워야 목록에 나타난다.
 */
function handleAdminTeachers_(data) {
  if (!checkAdminPassword_(data.adminPassword)) {
    return { status: "error", reason: "admin_auth" };
  }
  var sheet = getTeacherRosterSheet_();
  if (!sheet) return { status: "ok", list: [] };

  var values = sheet.getDataRange().getValues();
  var list = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var name = row[0];
    var homeroom = parseHomeroomClass_(row[4]);
    if (!name || !homeroom) continue;
    list.push({ grade: homeroom.grade, cls: homeroom.cls, teacher: name });
  }
  return { status: "ok", list: list };
}

/** 명렬에서 학년+반+번호로 이름을 찾는다. 명렬에 없으면 null. */
function findRosterName_(grade, cls, number) {
  var sheet = getRosterSheet_();
  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    if (String(row[0]) === String(grade) && String(row[1]) === String(cls) && Number(row[2]) === Number(number)) {
      return row[3] || "";
    }
  }
  return null;
}

/** 계정 시트에서 학번코드의 행 번호(1-based)를 찾는다. 없으면 -1. */
function findAccountRow_(sheet, studentId) {
  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(studentId)) return i + 1;
  }
  return -1;
}

function handleLogin_(data) {
  var grade = data.grade, cls = data.cls, number = data.number;
  var password = data.password || "";
  var id = studentId_(grade, cls, number);

  var name = findRosterName_(grade, cls, number);
  if (name === null) {
    return { status: "error", reason: "roster" };
  }

  var sheet = getAccountSheet_();
  var rowIdx = findAccountRow_(sheet, id);

  if (rowIdx === -1) {
    // 이 학생의 첫 로그인 시도: 기본 비밀번호(2026) 계정을 새로 만든다.
    sheet.appendRow([id, hashPassword_(id, DEFAULT_PASSWORD), false, ""]);
    rowIdx = sheet.getLastRow();
  }

  var row = sheet.getRange(rowIdx, 1, 1, 4).getValues()[0];
  var storedHash = row[1];
  var mustSetPassword = !row[2];

  if (hashPassword_(id, password) !== storedHash) {
    return { status: "error", reason: "password" };
  }

  sheet.getRange(rowIdx, 4).setValue(Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm:ss"));
  logAccess_(id, grade, cls, number, name);
  return { status: "ok", studentId: id, name: name, mustSetPassword: mustSetPassword };
}

/** "접속로그" 시트: 없으면 만든다. 로그인에 성공할 때마다 한 줄씩 쌓인다(최근로그인과 달리 전체 이력 보존). */
function getAccessLogSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(ACCESS_LOG_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(ACCESS_LOG_SHEET_NAME);
    sheet.appendRow(ACCESS_LOG_HEADER);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function logAccess_(id, grade, cls, number, name) {
  var kstTime = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm:ss");
  getAccessLogSheet_().appendRow([kstTime, id, grade, cls, number, name]);
}

/**
 * 특정 날짜(기본: 오늘, KST, yyyy-MM-dd)의 접속 기록 요약을 구한다.
 * byGrade: 그날 학년별 순 접속 학생 수. byClass: 학년 -> {반: 순 접속 학생 수} (명렬에 있는 반은 0명도 포함,
 * 테스트 반은 접속이 있을 때만 포함). cumulativeUniqueCount: 누적(전체 기간) 순 접속 학생 수.
 */
function getDailyAccessSummary_(dateStr) {
  var targetDate = dateStr || Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd");
  var values = getAccessLogSheet_().getDataRange().getValues();
  var uniqueIds = {};
  var total = 0;
  var byGrade = {};
  var byClass = {};
  var allUniqueIds = {};
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var sid = String(row[1]);
    allUniqueIds[sid] = true;

    var dt = tsToDateAndTime_(row[0]);
    if (dt.date !== targetDate) continue;
    total++;
    uniqueIds[sid] = true;

    var grade = String(row[2]);
    var cls = String(Number(row[3]));
    if (!byGrade[grade]) byGrade[grade] = {};
    byGrade[grade][sid] = true;
    if (!byClass[grade]) byClass[grade] = {};
    if (!byClass[grade][cls]) byClass[grade][cls] = {};
    byClass[grade][cls][sid] = true;
  }
  var byGradeCounts = {};
  for (var g in byGrade) byGradeCounts[g] = Object.keys(byGrade[g]).length;

  var rosterClasses = getRosterClassesByGrade_();
  var byClassCounts = {};
  [1, 2, 3].forEach(function (gr) {
    var key = String(gr);
    var classes = {};
    rosterClasses[gr].forEach(function (c) { classes[String(c)] = true; });
    Object.keys(byClass[key] || {}).forEach(function (c) { classes[c] = true; });
    var out = {};
    Object.keys(classes).map(Number).sort(function (a, b) { return a - b; }).forEach(function (c) {
      out[String(c)] = byClass[key] && byClass[key][String(c)] ? Object.keys(byClass[key][String(c)]).length : 0;
    });
    byClassCounts[key] = out;
  });

  return {
    date: targetDate,
    uniqueCount: Object.keys(uniqueIds).length,
    totalCount: total,
    byGrade: byGradeCounts,
    byClass: byClassCounts,
    cumulativeUniqueCount: Object.keys(allUniqueIds).length
  };
}

function handleSetPassword_(data) {
  var studentId = data.studentId;
  var oldPassword = data.oldPassword || "";
  var newPassword = data.newPassword || "";

  if (!newPassword || newPassword.length < 4) {
    return { status: "error", reason: "too_short" };
  }

  var sheet = getAccountSheet_();
  var rowIdx = findAccountRow_(sheet, studentId);
  if (rowIdx === -1) return { status: "error", reason: "not_found" };

  var storedHash = sheet.getRange(rowIdx, 2).getValue();
  if (hashPassword_(studentId, oldPassword) !== storedHash) {
    return { status: "error", reason: "password" };
  }

  sheet.getRange(rowIdx, 2).setValue(hashPassword_(studentId, newPassword));
  sheet.getRange(rowIdx, 3).setValue(true);
  return { status: "ok" };
}

/** 담임(관리자)이 학생의 비밀번호를 기본값(2026)으로 되돌린다. */
function handleAdminReset_(data) {
  if (!checkAdminPassword_(data.adminPassword)) {
    return { status: "error", reason: "admin_auth" };
  }
  var name = findRosterName_(data.grade, data.cls, data.number);
  if (name === null) return { status: "error", reason: "roster" };

  var id = studentId_(data.grade, data.cls, data.number);
  var sheet = getAccountSheet_();
  var rowIdx = findAccountRow_(sheet, id);
  if (rowIdx === -1) {
    sheet.appendRow([id, hashPassword_(id, DEFAULT_PASSWORD), false, ""]);
  } else {
    sheet.getRange(rowIdx, 2).setValue(hashPassword_(id, DEFAULT_PASSWORD));
    sheet.getRange(rowIdx, 3).setValue(false);
  }
  return { status: "ok", name: name };
}

/** 담임(관리자)이 반별 비밀번호 설정 현황을 한눈에 조회한다. */
function handleAdminStatus_(data) {
  if (!checkAdminPassword_(data.adminPassword)) {
    return { status: "error", reason: "admin_auth" };
  }
  var rosterValues = getRosterSheet_().getDataRange().getValues();
  var accountValues = getAccountSheet_().getDataRange().getValues();

  var accountMap = {};
  for (var i = 1; i < accountValues.length; i++) {
    accountMap[String(accountValues[i][0])] = { set: !!accountValues[i][2], lastLogin: accountValues[i][3] };
  }

  var mileageMap = getMileageTotals_();
  var completedMap = getCompletedDayCounts_();
  var totalDays = getSchoolwideDayCount_();
  var gameMap = getGameSummary_(kstToday_()).byStudent;
  var gameRank = getGameRanking_().byId;

  var list = [];
  for (var r = 1; r < rosterValues.length; r++) {
    var row = rosterValues[r];
    var grade = row[0], cls = row[1], number = row[2], name = row[3];
    if (data.grade && String(grade) !== String(data.grade)) continue;
    if (data.cls && String(cls) !== String(data.cls)) continue;
    var id = studentId_(grade, cls, number);
    var acc = accountMap[id] || { set: false, lastLogin: "" };
    var completedDays = completedMap[id] || 0;
    var gm = gameMap[id];
    var gPoints = gm ? gamePointSum_(gm.best) : 0;
    var gr = gameRank[id];
    list.push({
      grade: grade, cls: cls, number: number, name: name,
      passwordSet: acc.set,
      lastLogin: acc.lastLogin,
      mileage: (mileageMap[id] || 0) + (gm ? gm.mileage : 0),
      gameMileage: gm ? gm.mileage : 0,
      gamePlays: gm ? gm.plays : 0,
      gameDays: gm ? Object.keys(gm.days).length : 0,
      gamePoints: gPoints,
      gameRank: gr ? gr.rank : null,
      gameClassRank: gr ? gr.classRank : null,
      gameToday: gm ? gm.todayPlays : 0,
      gameTitle: gameTitle_(gPoints),
      completedDays: completedDays,
      totalDays: totalDays,
      progressRate: totalDays ? Math.round((completedDays / totalDays) * 100) : 0
    });
  }
  var lucky = (data.grade && data.cls) ? getClassLucky_(Number(data.grade), Number(data.cls)) : null;
  return { status: "ok", list: list, lucky: lucky };
}

/** 학번코드별 누적 마일리지 합계 (기록 + 교과기록 시트의 "마일리지" 열) */
function getMileageTotals_() {
  var values = getSheet_().getDataRange().getValues().concat(getSubjectRows_());
  var totals = {};
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var m = Number(row[12]);
    if (!m) continue;
    var sid = String(row[1]);
    totals[sid] = (totals[sid] || 0) + m;
  }
  return totals;
}

/**
 * 진도율 계산용 헬퍼. "완료"는 해당 일자ID에 점수가 기록된 것으로 본다.
 * 분모(totalDays)는 학교 전체에서 지금까지 등장한 고유 일자ID 개수로,
 * 커리큘럼 중 실제로 진행된 지점을 자동으로 따라간다.
 */
function getCompletedDayCounts_() {
  var values = getSheet_().getDataRange().getValues();
  var perStudent = {};
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var score = row[11];
    if (score === "" || score === null || isNaN(Number(score))) continue;
    var sid = String(row[1]);
    if (!perStudent[sid]) perStudent[sid] = {};
    perStudent[sid][row[7]] = true;
  }
  var counts = {};
  for (var sid2 in perStudent) counts[sid2] = Object.keys(perStudent[sid2]).length;
  return counts;
}

/** 점수가 기록된 고유 일자ID 개수(학교 전체 기준). */
function getSchoolwideDayCount_() {
  var values = getSheet_().getDataRange().getValues();
  var seen = {};
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var score = row[11];
    if (score === "" || score === null || isNaN(Number(score))) continue;
    seen[row[7]] = true;
  }
  return Object.keys(seen).length;
}


/* =========================================================================
   정기시험(중간·기말시험) — 태블릿/휴대폰 응시
   - 문항·정답·해설은 구글 시트("시험문항" 탭)에만 있고 공개 저장소에는 올리지 않습니다.
   - "시험설정" 탭의 시작~종료 시각 사이에만 문항(정답 제외)을 내려줍니다.
   - 채점은 모두 이 서버에서 합니다. 학생·시험당 1회 제출(제출 전에는 몇 번이든 고칠 수 있음).
   - 객관식·단답형은 자동 채점, 서술형은 핵심어 규칙으로 1차 채점 후 애매하면 "확인필요".
   최초 1회 편집기에서 시험준비() 함수를 실행해 시트와 비밀 키를 만들어 두세요.
   ========================================================================= */

var EXAM_CONFIG_SHEET_NAME = "시험설정";
var EXAM_CONFIG_HEADER = ["시험ID", "시험이름", "시작(KST)", "종료(KST)", "공개범위"];
var EXAM_ITEM_SHEET_NAME = "시험문항";
var EXAM_ITEM_HEADER = ["시험ID", "번호", "유형", "제시", "문제", "지문", "보기1", "보기2", "보기3", "보기4", "보기5", "정답", "배점", "해설", "모범답안"];
var EXAM_RESULT_SHEET_NAME = "시험응시";
var EXAM_RESULT_HEADER = ["시험ID", "학번코드", "학년", "반", "번호", "이름", "상태", "제출시각", "객관식점수", "단답점수", "서술점수(자동)", "서술상태", "서술점수(교사확정)", "총점", "서술답안", "답안JSON", "서술점수(최종)"];
var EXAM_SUBMIT_GRACE_MS = 120 * 1000;
var EXAM_DRAFT_TTL_SEC = 21600;
var EXAM_ITEM_CACHE_SEC = 300;
var EXAM_ESSAY_MIN_LEN = 10;
var EXAM_CIRCLE = ["①", "②", "③", "④", "⑤"];

function 시험준비() {
  getExamConfigSheet_();
  getExamItemSheet_();
  getExamResultSheet_();
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty("EXAM_SECRET")) {
    props.setProperty("EXAM_SECRET", Utilities.getUuid() + Utilities.getUuid());
  }
}

/** 시험 종료 후 실행: 제출 버튼을 누르지 못한 학생의 임시저장 답안을 채점해 "자동제출"로 기록한다. */
function 시험마감처리() {
  var list = getExamStatusList_(true);
  for (var i = 0; i < list.length; i++) {
    if (list[i].state === "closed") finalizeExamDrafts_(list[i].id);
  }
}

function getExamConfigSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(EXAM_CONFIG_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(EXAM_CONFIG_SHEET_NAME);
    sheet.appendRow(EXAM_CONFIG_HEADER);
    sheet.setFrozenRows(1);
    sheet.getRange(2, 3, 50, 2).setNumberFormat("@");
    sheet.appendRow(["mid1", "1학기 중간시험", "", "", "전체"]);
    sheet.appendRow(["final1", "1학기 기말시험", "", "", "전체"]);
    sheet.appendRow(["mid2", "2학기 중간시험", "", "", "전체"]);
    sheet.appendRow(["final2", "2학기 기말시험", "", "", "전체"]);
  }
  return sheet;
}

function getExamItemSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(EXAM_ITEM_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(EXAM_ITEM_SHEET_NAME);
    sheet.appendRow(EXAM_ITEM_HEADER);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function getExamResultSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(EXAM_RESULT_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(EXAM_RESULT_SHEET_NAME);
    sheet.appendRow(EXAM_RESULT_HEADER);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/** "2026-10-20 08:30"(KST) 문자열 또는 날짜 셀을 epoch ms로. 비었거나 형식이 틀리면 null. */
function examTimeToMs_(v) {
  if (v === "" || v === null || v === undefined) return null;
  if (Object.prototype.toString.call(v) === "[object Date]") return v.getTime();
  var m = /^\s*(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/.exec(String(v));
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] || 0) - 9, Number(m[5] || 0));
}

function getExamConfig_(examId) {
  var values = getExamConfigSheet_().getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) !== String(examId)) continue;
    return {
      id: String(values[i][0]),
      name: String(values[i][1] || ""),
      startMs: examTimeToMs_(values[i][2]),
      endMs: examTimeToMs_(values[i][3]),
      scope: String(values[i][4] || "전체") === "점수" ? "점수" : "전체"
    };
  }
  return null;
}

/** before(예정·미설정) / open(응시 가능) / closed(종료) */
function examState_(cfg, nowMs) {
  if (!cfg || cfg.startMs === null || cfg.endMs === null) return "before";
  if (nowMs < cfg.startMs) return "before";
  if (nowMs > cfg.endMs) return "closed";
  return "open";
}

function getExamStatusList_(skipCache) {
  var cache = CacheService.getScriptCache();
  if (!skipCache) {
    var hit = cache.get("examstatus");
    if (hit) return JSON.parse(hit);
  }
  var values = getExamConfigSheet_().getDataRange().getValues();
  var now = Date.now();
  var list = [];
  for (var i = 1; i < values.length; i++) {
    if (!values[i][0]) continue;
    var cfg = getExamConfig_(values[i][0]);
    list.push({ id: cfg.id, name: cfg.name, state: examState_(cfg, now), startMs: cfg.startMs, endMs: cfg.endMs });
  }
  cache.put("examstatus", JSON.stringify(list), 30);
  return list;
}

function sha256Hex_(raw) {
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, raw, Utilities.Charset.UTF_8);
  return digest.map(function (b) { return ("0" + ((b + 256) % 256).toString(16)).slice(-2); }).join("");
}

/** 비밀번호를 한 번 확인한 학생에게만 내주는 응시 토큰(시험별·학생별). 서버에 따로 저장하지 않는다. */
function examToken_(examId, studentId) {
  var secret = PropertiesService.getScriptProperties().getProperty("EXAM_SECRET");
  if (!secret) throw new Error("시험준비()를 먼저 실행하세요.");
  return sha256Hex_(secret + ":" + examId + ":" + studentId);
}

function examTokenOk_(data) {
  var sid = String(data.studentId || "");
  return !!sid && !!data.token && String(data.token) === examToken_(String(data.examId), sid);
}

/** 비밀번호(최초 입장) 또는 토큰(이어하기)으로 본인 확인. */
function examAuth_(data) {
  var sid = String(data.studentId || "");
  if (!/^\d{4}$/.test(sid)) return { ok: false, reason: "auth" };
  if (data.password !== undefined && data.password !== null && data.password !== "") {
    var sheet = getAccountSheet_();
    var rowIdx = findAccountRow_(sheet, sid);
    if (rowIdx === -1) return { ok: false, reason: "auth" };
    var storedHash = String(sheet.getRange(rowIdx, 2).getValue());
    if (hashPassword_(sid, String(data.password)) !== storedHash) return { ok: false, reason: "password" };
    return { ok: true, id: sid };
  }
  if (examTokenOk_(data)) return { ok: true, id: sid };
  return { ok: false, reason: "auth" };
}

function examStudentInfo_(sid) {
  var grade = sid.charAt(0), cls = sid.charAt(1), number = Number(sid.slice(2));
  var name = findRosterName_(grade, cls, number);
  return { id: sid, grade: grade, cls: cls, number: number, name: name === null ? "" : name };
}

function loadExamItems_(examId) {
  var cache = CacheService.getScriptCache();
  var key = "examitems:" + examId;
  var hit = cache.get(key);
  if (hit) return JSON.parse(hit);

  var values = getExamItemSheet_().getDataRange().getValues();
  var items = [];
  for (var i = 1; i < values.length; i++) {
    var r = values[i];
    if (String(r[0]) !== String(examId) || r[1] === "") continue;
    var options = [];
    for (var c = 6; c <= 10; c++) {
      if (r[c] !== "" && r[c] !== null && r[c] !== undefined) options.push(String(r[c]));
    }
    items.push({
      no: Number(r[1]),
      type: String(r[2]),
      shown: String(r[3] || ""),
      stem: String(r[4] || ""),
      passage: String(r[5] || ""),
      options: options,
      answer: r[11],
      points: Number(r[12]) || 1,
      explanation: String(r[13] || ""),
      model: String(r[14] || "")
    });
  }
  items.sort(function (a, b) { return a.no - b.no; });
  cache.put(key, JSON.stringify(items), EXAM_ITEM_CACHE_SEC);
  return items;
}

/** 학생에게 내려주는 문항(정답·해설·모범답안 제외). */
function publicExamItems_(items) {
  return items.map(function (it) {
    return { no: it.no, type: it.type, shown: it.shown, stem: it.stem, passage: it.passage, options: it.options, points: it.points };
  });
}

/* ---------- 채점 ---------- */

/** 공백·문장부호를 없애고 소문자로 맞춘다(띄어쓰기·마침표 차이로 틀리지 않게). */
function normAnswer_(s) {
  var t = String(s === null || s === undefined ? "" : s);
  if (typeof t.normalize === "function") t = t.normalize("NFC");
  return t.toLowerCase().replace(/[\s.,;:!?'"‘’“”()\[\]{}<>~\-_\/·ㆍ]/g, "");
}

/**
 * 서술형 모범 규칙: 핵심어 그룹을 ";"로, 한 그룹의 유의어를 "|"로 적는다.
 *   예) "서명|기한|늦;반려|접수되지|돌려"  → 두 그룹에서 각각 하나 이상 들어 있으면 만점
 * 그룹 중 일부만 충족하면 비율만큼 부분 점수(0.5점 단위)를 주고 "확인필요"로 표시한다.
 */
function gradeEssay_(item, raw) {
  var text = normAnswer_(raw);
  if (!text) return { score: 0, status: "확정", hit: 0, total: 0 };
  var groups = String(item.answer).split(";").map(function (g) {
    return g.split("|").map(normAnswer_).filter(function (x) { return x; });
  }).filter(function (g) { return g.length; });
  var total = groups.length;
  var hit = 0;
  groups.forEach(function (g) {
    for (var i = 0; i < g.length; i++) {
      if (text.indexOf(g[i]) >= 0) { hit++; return; }
    }
  });
  var score = total ? Math.round(item.points * (hit / total) * 2) / 2 : 0;
  var confirmed = total > 0 && hit === total && text.length >= EXAM_ESSAY_MIN_LEN;
  return { score: score, status: confirmed ? "확정" : "확인필요", hit: hit, total: total };
}

function gradeExam_(items, answers) {
  var per = [];
  var objective = 0, shortSum = 0, essayAuto = 0, max = 0;
  var essayStatus = "확정";
  items.forEach(function (it) {
    var raw = answers ? answers[String(it.no)] : undefined;
    var r = { no: it.no, type: it.type, points: it.points, got: 0, correct: false, status: "확정", studentAnswer: raw === undefined || raw === null ? "" : raw };
    max += it.points;
    if (it.type === "객관식") {
      r.correct = Number(raw) === Number(it.answer);
      r.got = r.correct ? it.points : 0;
      objective += r.got;
    } else if (it.type === "단답형") {
      var accepted = String(it.answer).split("|").map(normAnswer_).filter(function (x) { return x; });
      var s = normAnswer_(raw);
      r.correct = !!s && accepted.indexOf(s) >= 0;
      r.got = r.correct ? it.points : 0;
      shortSum += r.got;
    } else if (it.type === "서술형") {
      var g = gradeEssay_(it, raw);
      r.got = g.score;
      r.status = g.status;
      r.correct = g.status === "확정" ? g.score >= it.points : null;
      essayAuto += g.score;
      if (g.status !== "확정") essayStatus = "확인필요";
    }
    per.push(r);
  });
  return { per: per, objective: objective, short: shortSum, essayAuto: essayAuto, essayStatus: essayStatus, max: max };
}

function sanitizeExamAnswers_(raw, items) {
  var out = {};
  if (!raw || typeof raw !== "object") return out;
  items.forEach(function (it) {
    var v = raw[String(it.no)];
    if (v === undefined || v === null || v === "") return;
    if (it.type === "객관식") {
      var n = Math.floor(Number(v));
      if (n >= 1 && n <= it.options.length) out[String(it.no)] = n;
    } else {
      var limit = it.type === "서술형" ? 600 : 60;
      out[String(it.no)] = String(v).slice(0, limit);
    }
  });
  return out;
}

function examAnswerText_(it) {
  if (it.type === "객관식") {
    var idx = Number(it.answer) - 1;
    return (EXAM_CIRCLE[idx] || "") + " " + (it.options[idx] || "");
  }
  if (it.type === "단답형") return String(it.answer).split("|").join(" / ");
  return it.model;
}

/** 채점 결과를 학생에게 보여줄 형태로 만든다. 공개범위가 "점수"면 문항별 상세는 제외한다. */
function buildExamResult_(cfg, items, answers, saved) {
  var g = gradeExam_(items, answers);
  var teacherEssay = saved && saved.teacherEssay !== null && saved.teacherEssay !== undefined ? saved.teacherEssay : null;
  var essayScore = teacherEssay !== null ? teacherEssay : g.essayAuto;
  var essayPending = teacherEssay === null && g.essayStatus !== "확정";
  var out = {
    status: "ok",
    phase: "result",
    exam: { id: cfg.id, name: cfg.name },
    score: g.objective + g.short + essayScore,
    max: g.max,
    parts: { objective: g.objective, short: g.short, essay: essayScore },
    essayPending: essayPending,
    submittedAt: saved ? saved.submittedAt : "",
    submitStatus: saved ? saved.status : "",
    detail: null
  };
  if (cfg.scope !== "점수") {
    out.detail = items.map(function (it, i) {
      var r = g.per[i];
      var got = (it.type === "서술형" && teacherEssay !== null) ? teacherEssay : r.got;
      return {
        no: it.no, type: it.type, shown: it.shown, stem: it.stem, passage: it.passage, options: it.options,
        points: it.points, got: got,
        correct: (it.type === "서술형") ? (essayPending ? null : got >= it.points) : r.correct,
        studentAnswer: r.studentAnswer,
        answerText: examAnswerText_(it),
        explanation: it.explanation
      };
    });
  }
  return out;
}

/* ---------- 응시 기록 ---------- */

function formatKst_(v) {
  if (Object.prototype.toString.call(v) === "[object Date]") return Utilities.formatDate(v, "Asia/Seoul", "yyyy-MM-dd HH:mm:ss");
  return String(v);
}

function safeJsonParse_(s) {
  try { return JSON.parse(String(s)); } catch (e) { return {}; }
}

function findExamResult_(sheet, examId, sid) {
  var last = sheet.getLastRow();
  if (last < 2) return null;
  var keys = sheet.getRange(2, 1, last - 1, 2).getValues();
  for (var i = 0; i < keys.length; i++) {
    if (String(keys[i][0]) === String(examId) && String(keys[i][1]) === String(sid)) {
      var rowIdx = i + 2;
      var row = sheet.getRange(rowIdx, 1, 1, EXAM_RESULT_HEADER.length).getValues()[0];
      var t = row[12];
      return {
        rowIdx: rowIdx,
        status: String(row[6]),
        submittedAt: formatKst_(row[7]),
        teacherEssay: (t === "" || t === null || t === undefined || isNaN(Number(t))) ? null : Number(t),
        answers: safeJsonParse_(row[15])
      };
    }
  }
  return null;
}

function draftKey_(examId, sid) { return "examdraft:" + examId + ":" + sid; }

function readExamDraft_(examId, sid) {
  var hit = CacheService.getScriptCache().get(draftKey_(examId, sid));
  return hit ? JSON.parse(hit) : null;
}

/** 채점해서 "시험응시" 시트에 한 줄 기록한다(이미 제출했다면 그 결과를 그대로 돌려준다). */
function recordExamSubmission_(cfg, items, student, rawAnswers, submitStatus) {
  var answers = sanitizeExamAnswers_(rawAnswers, items);
  var g = gradeExam_(items, answers);
  var essayText = "";
  items.forEach(function (it) { if (it.type === "서술형" && answers[String(it.no)]) essayText = answers[String(it.no)]; });

  var lock = LockService.getScriptLock();
  try { lock.waitLock(25000); } catch (e) { return { status: "error", reason: "busy" }; }
  try {
    var rs = getExamResultSheet_();
    var existing = findExamResult_(rs, cfg.id, student.id);
    if (existing) return buildExamResult_(cfg, items, existing.answers, existing);

    var now = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm:ss");
    rs.appendRow([
      cfg.id, student.id, student.grade, student.cls, student.number, student.name,
      submitStatus, now, g.objective, g.short, g.essayAuto, g.essayStatus, "", "",
      essayText, JSON.stringify(answers)
    ]);
    var r = rs.getLastRow();
    rs.getRange(r, 14).setFormula("=I" + r + "+J" + r + "+IF(M" + r + "<>\"\",M" + r + ",K" + r + ")");
    rs.getRange(r, 17).setFormula("=IF(M" + r + "<>\"\",M" + r + ",K" + r + ")");
    CacheService.getScriptCache().remove(draftKey_(cfg.id, student.id));
    return buildExamResult_(cfg, items, answers, { status: submitStatus, submittedAt: now, teacherEssay: null });
  } finally {
    lock.releaseLock();
  }
}

/* ---------- API 처리기 ---------- */

function handleExamStart_(data) {
  var cfg = getExamConfig_(data.examId);
  if (!cfg) return { status: "error", reason: "no_exam" };
  var auth = examAuth_(data);
  if (!auth.ok) return { status: "error", reason: auth.reason };

  var items = loadExamItems_(cfg.id);
  if (!items.length) return { status: "error", reason: "no_items" };

  var token = examToken_(cfg.id, auth.id);
  var existing = findExamResult_(getExamResultSheet_(), cfg.id, auth.id);
  if (existing) {
    var res = buildExamResult_(cfg, items, existing.answers, existing);
    res.token = token;
    return res;
  }

  var now = Date.now();
  var state = examState_(cfg, now);
  if (state === "before") return { status: "error", reason: "not_open", startMs: cfg.startMs };

  var draft = readExamDraft_(cfg.id, auth.id);
  if (state === "closed") {
    if (!draft) return { status: "error", reason: "closed" };
    var auto = recordExamSubmission_(cfg, items, examStudentInfo_(auth.id), draft.answers, "자동제출");
    if (auto.status === "ok") auto.token = token;
    return auto;
  }

  return {
    status: "ok", phase: "exam", token: token,
    exam: { id: cfg.id, name: cfg.name, startMs: cfg.startMs, endMs: cfg.endMs },
    serverNow: now,
    items: publicExamItems_(items),
    draft: draft
  };
}

function handleExamSave_(data) {
  if (!examTokenOk_(data)) return { status: "error", reason: "auth" };
  var payload = JSON.stringify({ answers: data.answers || {}, savedAt: Date.now() });
  if (payload.length > 90000) return { status: "error", reason: "too_large" };
  CacheService.getScriptCache().put(draftKey_(String(data.examId), String(data.studentId)), payload, EXAM_DRAFT_TTL_SEC);
  return { status: "ok", savedAt: Date.now() };
}

function handleExamSubmit_(data) {
  var cfg = getExamConfig_(data.examId);
  if (!cfg) return { status: "error", reason: "no_exam" };
  if (!examTokenOk_(data)) return { status: "error", reason: "auth" };
  var sid = String(data.studentId);

  var items = loadExamItems_(cfg.id);
  if (!items.length) return { status: "error", reason: "no_items" };

  var existing = findExamResult_(getExamResultSheet_(), cfg.id, sid);
  if (existing) return buildExamResult_(cfg, items, existing.answers, existing);

  var now = Date.now();
  var withinWindow = cfg.startMs !== null && cfg.endMs !== null && now >= cfg.startMs && now <= cfg.endMs + EXAM_SUBMIT_GRACE_MS;
  if (!withinWindow) return { status: "error", reason: "closed" };

  return recordExamSubmission_(cfg, items, examStudentInfo_(sid), data.answers, "제출");
}

function handleExamResult_(data) {
  var cfg = getExamConfig_(data.examId);
  if (!cfg) return { status: "error", reason: "no_exam" };
  if (!examTokenOk_(data)) return { status: "error", reason: "auth" };
  var existing = findExamResult_(getExamResultSheet_(), cfg.id, String(data.studentId));
  if (!existing) return { status: "error", reason: "not_submitted" };
  return buildExamResult_(cfg, loadExamItems_(cfg.id), existing.answers, existing);
}

/** 종료된 시험의 임시저장 답안을 일괄 채점·기록한다. */
function finalizeExamDrafts_(examId) {
  var cfg = getExamConfig_(examId);
  var items = loadExamItems_(examId);
  if (!cfg || !items.length) return;

  var rs = getExamResultSheet_();
  var done = {};
  var last = rs.getLastRow();
  if (last >= 2) {
    var keys = rs.getRange(2, 1, last - 1, 2).getValues();
    for (var i = 0; i < keys.length; i++) {
      if (String(keys[i][0]) === String(examId)) done[String(keys[i][1])] = true;
    }
  }

  var roster = getRosterSheet_().getDataRange().getValues();
  var pending = [];
  for (var r = 1; r < roster.length; r++) {
    var id = studentId_(roster[r][0], roster[r][1], roster[r][2]);
    if (!done[id]) pending.push(id);
  }

  var cache = CacheService.getScriptCache();
  for (var start = 0; start < pending.length; start += 100) {
    var batch = pending.slice(start, start + 100);
    var keyList = batch.map(function (id) { return draftKey_(examId, id); });
    var found = cache.getAll(keyList);
    batch.forEach(function (id) {
      var raw = found[draftKey_(examId, id)];
      if (!raw) return;
      recordExamSubmission_(cfg, items, examStudentInfo_(id), JSON.parse(raw).answers, "자동제출");
    });
  }
}

/* =========================================================================
   반별 성적 통계 — 시험마다 탭 하나("통계_1학기중간" 등), 학년별(1~3학년) 표
   - 모든 칸이 시트 수식이라서, "시험응시" 탭의 점수(예: 서술점수(교사확정))를 고치면 자동으로 다시 계산됩니다.
   - 평균은 "재적 인원(명렬 기준)"으로 나눕니다. 미응시자는 0점으로 들어가므로 미응시자가 적은 반이 유리합니다.
   - 석차는 학년 안에서 평균이 높은 순서(동점이면 같은 석차)입니다.
   편집기에서 시험통계시트만들기()를 실행하면 만들어집니다(명렬이 바뀌었을 때 다시 실행해도 됩니다).
   ========================================================================= */

var EXAM_STAT_TAB_NAMES = { mid1: "통계_1학기중간", final1: "통계_1학기기말", mid2: "통계_2학기중간", final2: "통계_2학기기말" };
var EXAM_STAT_EXCLUDE_CLASSES = [9];   // 테스트 반(예: 1학년 9반)은 시험 반별 통계 표에서만 뺀다(접속 인원 집계에는 포함)
var EXAM_STAT_HEADER = ["반", "재적", "응시", "미응시", "객관식", "단답형", "서술형", "총점", "평균(재적 기준)", "석차", "응시자 평균(참고)", "서술 확인필요(건)"];

function 시험통계시트만들기() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureExamResultFinalColumn_();
  var classes = getRosterClassesByGrade_();
  var cfg = getExamConfigSheet_().getDataRange().getValues();
  for (var i = 1; i < cfg.length; i++) {
    if (!cfg[i][0]) continue;
    buildExamStatSheet_(ss, String(cfg[i][0]), String(cfg[i][1] || cfg[i][0]), classes);
  }
}

/** 이미 만들어진 "시험응시" 탭에도 17번째 열(서술점수(최종))을 채워 넣는다. */
function ensureExamResultFinalColumn_() {
  var sheet = getExamResultSheet_();
  sheet.getRange(1, 17).setValue("서술점수(최종)");
  var last = sheet.getLastRow();
  if (last < 2) return;
  var formulas = [];
  for (var r = 2; r <= last; r++) formulas.push(["=IF(M" + r + "<>\"\",M" + r + ",K" + r + ")"]);
  sheet.getRange(2, 17, last - 1, 1).setFormulas(formulas);
}

/** 명렬에서 학년별로 실제 있는 반 번호 목록을 구한다(테스트 반 제외). 명렬이 비어 있으면 1~8반으로 가정. */
function getRosterClassesByGrade_() {
  var values = getRosterSheet_().getDataRange().getValues();
  var seen = { 1: {}, 2: {}, 3: {} };
  for (var i = 1; i < values.length; i++) {
    var g = Number(values[i][0]), c = Number(values[i][1]);
    if (seen[g] && c >= 1 && EXAM_STAT_EXCLUDE_CLASSES.indexOf(c) < 0) seen[g][c] = true;
  }
  var out = {};
  [1, 2, 3].forEach(function (g) {
    var list = Object.keys(seen[g]).map(Number).sort(function (a, b) { return a - b; });
    if (!list.length) list = [1, 2, 3, 4, 5, 6, 7, 8];
    out[g] = list;
  });
  return out;
}

function buildExamStatSheet_(ss, examId, examName, classesByGrade) {
  var tab = EXAM_STAT_TAB_NAMES[examId] || ("통계_" + examId);
  var sheet = ss.getSheetByName(tab) || ss.insertSheet(tab);
  sheet.clear();

  var cols = EXAM_STAT_HEADER.length;
  var rows = [];
  var titleRows = [], headerRows = [], totalRows = [], avgRanges = [];
  function pad(arr) { while (arr.length < cols) arr.push(""); return arr; }

  rows.push(pad([examName + " 반별 성적 통계"]));
  rows.push(pad(["시험ID", examId, "", "평균은 재적 인원(명렬 기준)으로 나눕니다. 미응시자는 0점이라 미응시자가 적은 반이 유리해요. 서술형은 교사확정 점수가 있으면 그 점수, 없으면 자동 채점 점수예요."]));
  rows.push(pad([]));

  var X = "'시험응시'!", R = "'명렬'!";
  [1, 2, 3].forEach(function (g) {
    var list = classesByGrade[g];
    rows.push(pad([g + "학년"]));
    titleRows.push(rows.length);
    rows.push(EXAM_STAT_HEADER.slice());
    headerRows.push(rows.length);

    var first = rows.length + 1;
    var last = first + list.length - 1;
    list.forEach(function (c) {
      var r = rows.length + 1;
      var crit = X + "$A:$A,$B$2," + X + "$C:$C," + g + "," + X + "$D:$D," + c;
      rows.push([
        c + "반",
        "=COUNTIFS(" + R + "$A:$A," + g + "," + R + "$B:$B," + c + ")",
        "=COUNTIFS(" + crit + ")",
        "=B" + r + "-C" + r,
        "=SUMIFS(" + X + "$I:$I," + crit + ")",
        "=SUMIFS(" + X + "$J:$J," + crit + ")",
        "=SUMIFS(" + X + "$Q:$Q," + crit + ")",
        "=E" + r + "+F" + r + "+G" + r,
        "=IF(B" + r + "=0,\"\",H" + r + "/B" + r + ")",
        "=IF(I" + r + "=\"\",\"\",RANK(I" + r + ",I$" + first + ":I$" + last + "))",
        "=IF(C" + r + "=0,\"\",H" + r + "/C" + r + ")",
        "=COUNTIFS(" + crit + "," + X + "$L:$L,\"확인필요\"," + X + "$M:$M,\"\")"
      ]);
    });

    var t = rows.length + 1;
    var total = ["학년 전체"];
    ["B", "C", "D", "E", "F", "G", "H"].forEach(function (col) {
      total.push("=SUM(" + col + first + ":" + col + last + ")");
    });
    total.push("=IF(B" + t + "=0,\"\",H" + t + "/B" + t + ")");
    total.push("");
    total.push("=IF(C" + t + "=0,\"\",H" + t + "/C" + t + ")");
    total.push("=SUM(L" + first + ":L" + last + ")");
    rows.push(total);
    totalRows.push(t);
    avgRanges.push([first, t]);
    rows.push(pad([]));
  });

  sheet.getRange(1, 1, rows.length, cols).setValues(rows);

  // 보기 좋게 꾸미기
  sheet.getRange(1, 1).setFontSize(15).setFontWeight("bold");
  sheet.getRange(2, 4).setFontColor("#6b6f85");
  titleRows.forEach(function (r) { sheet.getRange(r, 1).setFontSize(13).setFontWeight("bold"); });
  headerRows.forEach(function (r) {
    sheet.getRange(r, 1, 1, cols).setBackground("#e8eaff").setFontWeight("bold").setHorizontalAlignment("center");
  });
  totalRows.forEach(function (r) {
    sheet.getRange(r, 1, 1, cols).setBackground("#f5f6fb").setFontWeight("bold");
  });
  avgRanges.forEach(function (rg) {
    var n = rg[1] - rg[0] + 1;
    sheet.getRange(rg[0], 9, n, 1).setNumberFormat("0.00");
    sheet.getRange(rg[0], 11, n, 1).setNumberFormat("0.00");
    sheet.getRange(rg[0], 2, n, cols - 1).setHorizontalAlignment("center");
  });
  sheet.setColumnWidth(1, 90);
  for (var c = 2; c <= cols; c++) sheet.setColumnWidth(c, 96);
  sheet.setFrozenRows(2);
}


/* =========================================================================
   마스터(admin) 권한 — 전교 출결 대시보드
   - 마스터 ID는 스크립트 속성 MASTER_ID(없으면 "admin"), 비밀번호는 MASTER_PASSWORD 속성에만 저장합니다.
     (이 파일은 공개 저장소에 올라가므로 비밀번호를 여기에 적지 마세요.)
   - 마스터 비밀번호는 기존 "관리자 설정"(학생 비밀번호 초기화 등)에서도 관리자 비밀번호로 통한다.
   - 비밀번호를 5번 틀리면 10분 동안 잠겨 무차별 대입을 막는다(마스터와 일반 관리자는 따로 센다).
   - "출결"은 그날 학습을 완료(기록 시트에 완료 기록이 남음)했는지로 본다. 접속만 하고 완료하지 않은 학생은
     "접속만", 접속도 완료도 없으면 "미접속"으로 구분한다.
   ========================================================================= */

var AUTH_FAIL_LIMIT = 5;
var AUTH_LOCK_SEC = 600;
var MASTER_ID_DEFAULT = "admin";

function authLocked_(scope) {
  return Number(CacheService.getScriptCache().get("authfail:" + scope) || 0) >= AUTH_FAIL_LIMIT;
}
function authFailed_(scope) {
  var cache = CacheService.getScriptCache();
  var n = Number(cache.get("authfail:" + scope) || 0) + 1;
  cache.put("authfail:" + scope, String(n), AUTH_LOCK_SEC);
}
function authOk_(scope) {
  CacheService.getScriptCache().remove("authfail:" + scope);
}

function checkMaster_(data) {
  var props = PropertiesService.getScriptProperties();
  var pw = props.getProperty("MASTER_PASSWORD");
  if (!pw) return { ok: false, reason: "not_configured" };
  if (authLocked_("master")) return { ok: false, reason: "locked" };
  var id = String(props.getProperty("MASTER_ID") || MASTER_ID_DEFAULT).trim().toLowerCase();
  var gotId = String(data.masterId === undefined || data.masterId === null ? "" : data.masterId).trim().toLowerCase();
  var gotPw = String(data.masterPassword === undefined || data.masterPassword === null ? "" : data.masterPassword);
  if (gotId === id && gotPw === pw) {
    authOk_("master");
    return { ok: true };
  }
  authFailed_("master");
  return { ok: false, reason: "auth" };
}

function ymdToUtcMs_(s) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}
function utcMsToYmd_(ms) {
  var d = new Date(ms);
  return d.getUTCFullYear() + "-" + ("0" + (d.getUTCMonth() + 1)).slice(-2) + "-" + ("0" + d.getUTCDate()).slice(-2);
}
/** 해당 날짜가 속한 주의 월~금(yyyy-MM-dd) 5일 */
function weekDatesOf_(ymd) {
  var ms = ymdToUtcMs_(ymd);
  var monday = ms - ((new Date(ms).getUTCDay() + 6) % 7) * 86400000;
  var out = [];
  for (var i = 0; i < 5; i++) out.push(utcMsToYmd_(monday + i * 86400000));
  return out;
}

function normTime_(t) {
  var s = String(t || "");
  return s.length < 8 ? "0" + s : s;
}

function handleMasterDashboard_(data) {
  var auth = checkMaster_(data);
  if (!auth.ok) return { status: "error", reason: auth.reason };

  var today = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd");
  var target = /^\d{4}-\d{2}-\d{2}$/.test(String(data.date || "")) ? String(data.date) : today;
  var week = weekDatesOf_(target);
  var weekSet = {};
  week.forEach(function (d) { weekSet[d] = true; });

  var rosterValues = getRosterSheet_().getDataRange().getValues();
  var info = {};
  var ids = [];
  for (var r = 1; r < rosterValues.length; r++) {
    var g = Number(rosterValues[r][0]), c = Number(rosterValues[r][1]), n = Number(rosterValues[r][2]);
    if (!g || !c || !n) continue;
    var id = studentId_(g, c, n);
    if (info[id]) continue;
    info[id] = { grade: g, cls: c, number: n, name: String(rosterValues[r][3] || ""),
                 accessDays: {}, doneDays: {}, timeDays: {}, lastAccess: "", lastDone: "" };
    ids.push(id);
  }

  var alog = getAccessLogSheet_();
  var aLast = alog.getLastRow();
  if (aLast >= 2) {
    var av = alog.getRange(2, 1, aLast - 1, 2).getValues();
    for (var i = 0; i < av.length; i++) {
      var st = info[String(av[i][1])];
      if (!st) continue;
      var d = tsToDateAndTime_(av[i][0]).date;
      if (d > target) continue;
      if (d > st.lastAccess) st.lastAccess = d;
      if (weekSet[d]) st.accessDays[d] = true;
    }
  }

  var rec = getSheet_();
  var rLast = rec.getLastRow();
  if (rLast >= 2) {
    var rv = rec.getRange(2, 1, rLast - 1, 2).getValues();
    for (var j = 0; j < rv.length; j++) {
      var st2 = info[String(rv[j][1])];
      if (!st2) continue;
      var dt = tsToDateAndTime_(rv[j][0]);
      if (dt.date > target) continue;
      if (dt.date > st2.lastDone) st2.lastDone = dt.date;
      if (weekSet[dt.date]) {
        st2.doneDays[dt.date] = true;
        var t = normTime_(dt.time);
        if (t >= DAILY_START && t <= DAILY_CUTOFF) st2.timeDays[dt.date] = true;
      }
    }
  }

  var targetMs = ymdToUtcMs_(target);
  var students = [];
  var classMap = {};
  var school = { enrolled: 0, done: 0, access: 0, none: 0 };
  var grades = {
    "1": { enrolled: 0, done: 0, access: 0, none: 0 },
    "2": { enrolled: 0, done: 0, access: 0, none: 0 },
    "3": { enrolled: 0, done: 0, access: 0, none: 0 }
  };

  ids.forEach(function (sid) {
    var s = info[sid];
    var status = s.doneDays[target] ? "done" : (s.accessDays[target] ? "access" : "none");
    var lastActive = s.lastDone > s.lastAccess ? s.lastDone : s.lastAccess;
    var missDays = lastActive ? Math.max(0, Math.round((targetMs - ymdToUtcMs_(lastActive)) / 86400000)) : null;
    var codes = week.map(function (wd) {
      if (wd > target) return "F";
      if (s.timeDays[wd]) return "T";
      if (s.doneDays[wd]) return "D";
      if (s.accessDays[wd]) return "A";
      return "N";
    });
    var lucky = codes.filter(function (x) { return x === "T"; }).length;
    var isTest = EXAM_STAT_EXCLUDE_CLASSES.indexOf(s.cls) >= 0;

    students.push({ grade: s.grade, cls: s.cls, number: s.number, name: s.name, status: status,
                    lastActive: lastActive, lastDone: s.lastDone, missDays: missDays, week: codes, lucky: lucky, test: isTest });

    var key = s.grade + "-" + s.cls;
    if (!classMap[key]) classMap[key] = { grade: s.grade, cls: s.cls, test: isTest, enrolled: 0, done: 0, access: 0, none: 0 };
    classMap[key].enrolled++;
    classMap[key][status]++;
    if (!isTest) {
      school.enrolled++;
      school[status]++;
      var gk = String(s.grade);
      if (grades[gk]) { grades[gk].enrolled++; grades[gk][status]++; }
    }
  });

  students.sort(function (a, b) { return a.grade - b.grade || a.cls - b.cls || a.number - b.number; });
  var classes = Object.keys(classMap).map(function (k) { return classMap[k]; })
    .sort(function (a, b) { return a.grade - b.grade || a.cls - b.cls; });

  return { status: "ok", date: target, today: today, weekDates: week, school: school, grades: grades, classes: classes, students: students };
}


/* =========================================================================
   월별 · 학기별 출결 통계 (마스터 전용)
   - "운영일" = 평일(월~금) 중 테스트 반을 뺀 학생이 OPERATING_DAY_MIN_STUDENTS명 이상 접속한 날.
     휴일·방학처럼 아무도 쓰지 않은 날은 저절로 빠지므로 달력을 따로 넣지 않아도 된다.
   - 학생별 "완료일" = 운영일 중 그 학생이 학습을 완료한 날 수, "접속일" = 완료 또는 접속한 날 수.
   - 완료율 = (재적 학생들의 완료일 합) ÷ (재적 × 운영일), 접속률도 같은 방식이다.
   - 학기 기간은 시트 "학기설정" 탭(학기, 시작일, 종료일)에서 고친다. 처음 만들 때 넣는 날짜는 예시이니 학교 일정에 맞게 바꾸세요.
   ========================================================================= */

var SEMESTER_SHEET_NAME = "학기설정";
var SEMESTER_HEADER = ["학기", "시작일", "종료일"];
var OPERATING_DAY_MIN_STUDENTS = 3;

function getSemesterSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SEMESTER_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SEMESTER_SHEET_NAME);
    sheet.appendRow(SEMESTER_HEADER);
    sheet.setFrozenRows(1);
    sheet.getRange(2, 2, 20, 2).setNumberFormat("@");
    sheet.appendRow(["1학기", "2026-08-29", "2026-12-31"]);
    sheet.appendRow(["2학기", "2027-01-01", "2027-07-31"]);
  }
  return sheet;
}

function readSemesters_() {
  var values = getSemesterSheet_().getDataRange().getValues();
  var out = [];
  for (var i = 1; i < values.length; i++) {
    var name = String(values[i][0] || "").trim();
    if (!name) continue;
    var start = values[i][1] === "" ? "" : tsToDateAndTime_(values[i][1]).date;
    var end = values[i][2] === "" ? "" : tsToDateAndTime_(values[i][2]).date;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end) || start > end) continue;
    out.push({ name: name, start: start, end: end });
  }
  return out;
}

function pct1_(num, den) {
  return den ? Math.round((num / den) * 1000) / 10 : null;
}

/** 운영일 목록(opDays)과 학생별 완료/접속 기록으로 학교·학년·반 통계를 만든다. */
function periodStats_(opDays, students, done, access) {
  var n = opDays.length;
  var classMap = {};
  students.forEach(function (s) {
    var dd = 0, aa = 0;
    for (var i = 0; i < n; i++) {
      var d = opDays[i];
      if (done[d] && done[d][s.id]) { dd++; aa++; }
      else if (access[d] && access[d][s.id]) aa++;
    }
    var key = s.grade + "-" + s.cls;
    var c = classMap[key];
    if (!c) c = classMap[key] = { grade: s.grade, cls: s.cls, test: s.test, enrolled: 0, sumDone: 0, sumAccess: 0, zero: 0, good80: 0 };
    c.enrolled++;
    c.sumDone += dd;
    c.sumAccess += aa;
    if (n > 0 && dd === 0) c.zero++;
    if (n > 0 && dd >= 0.8 * n) c.good80++;
  });

  function finish(c) {
    return { enrolled: c.enrolled, sumDone: c.sumDone, sumAccess: c.sumAccess, zero: c.zero, good80: c.good80,
             doneRate: n ? pct1_(c.sumDone, c.enrolled * n) : null,
             accessRate: n ? pct1_(c.sumAccess, c.enrolled * n) : null,
             avgDone: c.enrolled ? Math.round((c.sumDone / c.enrolled) * 10) / 10 : 0 };
  }
  var classes = Object.keys(classMap).map(function (k) {
    var c = classMap[k];
    var f = finish(c); f.grade = c.grade; f.cls = c.cls; f.test = c.test;
    return f;
  }).sort(function (a, b) { return a.grade - b.grade || a.cls - b.cls; });

  var zeroAgg = function () { return { enrolled: 0, sumDone: 0, sumAccess: 0, zero: 0, good80: 0 }; };
  var school = zeroAgg();
  var grades = { "1": zeroAgg(), "2": zeroAgg(), "3": zeroAgg() };
  Object.keys(classMap).forEach(function (k) {
    var c = classMap[k];
    if (c.test) return;
    [school, grades[String(c.grade)]].forEach(function (t) {
      if (!t) return;
      t.enrolled += c.enrolled; t.sumDone += c.sumDone; t.sumAccess += c.sumAccess; t.zero += c.zero; t.good80 += c.good80;
    });
  });
  var gOut = {};
  Object.keys(grades).forEach(function (g) { gOut[g] = finish(grades[g]); });
  return { opDays: n, school: finish(school), grades: gOut, classes: classes };
}

function handleMasterPeriodStats_(data) {
  var auth = checkMaster_(data);
  if (!auth.ok) return { status: "error", reason: auth.reason };

  var today = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd");
  var rosterValues = getRosterSheet_().getDataRange().getValues();
  var students = [];
  var info = {};
  for (var r = 1; r < rosterValues.length; r++) {
    var g = Number(rosterValues[r][0]), c = Number(rosterValues[r][1]), nn = Number(rosterValues[r][2]);
    if (!g || !c || !nn) continue;
    var id = studentId_(g, c, nn);
    if (info[id]) continue;
    info[id] = { id: id, grade: g, cls: c, test: EXAM_STAT_EXCLUDE_CLASSES.indexOf(c) >= 0 };
    students.push(info[id]);
  }

  var done = {}, access = {}, activeNonTest = {};
  function mark(map, sid, d) {
    if (!map[d]) map[d] = {};
    map[d][sid] = true;
    if (!info[sid].test) {
      if (!activeNonTest[d]) activeNonTest[d] = {};
      activeNonTest[d][sid] = true;
    }
  }
  var alog = getAccessLogSheet_();
  var aLast = alog.getLastRow();
  if (aLast >= 2) {
    var av = alog.getRange(2, 1, aLast - 1, 2).getValues();
    for (var i = 0; i < av.length; i++) {
      var sid = String(av[i][1]);
      if (!info[sid]) continue;
      var d = tsToDateAndTime_(av[i][0]).date;
      if (d > today) continue;
      mark(access, sid, d);
    }
  }
  var rec = getSheet_();
  var rLast = rec.getLastRow();
  if (rLast >= 2) {
    var rv = rec.getRange(2, 1, rLast - 1, 2).getValues();
    for (var j = 0; j < rv.length; j++) {
      var sid2 = String(rv[j][1]);
      if (!info[sid2]) continue;
      var d2 = tsToDateAndTime_(rv[j][0]).date;
      if (d2 > today) continue;
      mark(done, sid2, d2);
    }
  }

  var opDays = Object.keys(activeNonTest).filter(function (d) {
    var dow = new Date(ymdToUtcMs_(d)).getUTCDay();
    return dow >= 1 && dow <= 5 && Object.keys(activeNonTest[d]).length >= OPERATING_DAY_MIN_STUDENTS;
  }).sort();

  var monthKeys = [];
  opDays.forEach(function (d) { var m = d.slice(0, 7); if (monthKeys.indexOf(m) < 0) monthKeys.push(m); });
  var months = monthKeys.map(function (m) {
    var days = opDays.filter(function (d) { return d.slice(0, 7) === m; });
    var st = periodStats_(days, students, done, access);
    st.key = m;
    st.label = m.slice(0, 4) + "년 " + Number(m.slice(5)) + "월";
    st.short = Number(m.slice(5)) + "월";
    return st;
  });

  var semesters = readSemesters_().map(function (s) {
    var days = opDays.filter(function (d) { return d >= s.start && d <= s.end; });
    var st = periodStats_(days, students, done, access);
    st.key = s.name;
    st.label = s.name + " (" + s.start + " ~ " + s.end + ")";
    st.short = s.name;
    st.start = s.start;
    st.end = s.end;
    return st;
  });

  return { status: "ok", today: today, minStudents: OPERATING_DAY_MIN_STUDENTS, months: months, semesters: semesters };
}


/* =========================================================================
   위클리 행운아 — 마스터 화면용 (주차별·반별 당첨자 표)
   - 시트 "위클리행운아"에 쌓인 추첨 기록(추첨일마다 반당 한 줄, 자격자가 없으면 이름 칸이 X)을 돌려준다.
   - 같은 학생이 여러 번 뽑히면 count에 누적 당첨 횟수가 들어간다(화면에서 2회부터 "이름(N회)"로 표시).
   - 주차 이름은 추첨일(금요일) 기준으로 "11월 1주차"처럼 붙인다(그 달의 첫 금요일이 1주차).
   ========================================================================= */
function weekLabelOf_(ymd) {
  var m = Number(ymd.slice(5, 7));
  var d = Number(ymd.slice(8, 10));
  return m + "월 " + (Math.floor((d - 1) / 7) + 1) + "주차";
}

/** 시트의 추첨 기록을 주차별로 읽는다. draws[i].cells["학년-반"] = null(자격자 없음) | {studentId,name,number,count} | undefined(그 반은 기록 없음) */
function readLuckyDraws_() {
  var values = getWinnerSheet_().getDataRange().getValues();
  var byDate = {};
  var dates = [];
  var classSeen = {};
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var date = tsToDateAndTime_(row[0]).date;
    var g = Number(row[2]), c = Number(row[3]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !g || !c) continue;   // 예전 방식의 "대상자 없음" 줄 등은 건너뜀
    if (!byDate[date]) { byDate[date] = {}; dates.push(date); }
    var sid = String(row[1] || "");
    byDate[date][g + "-" + c] = sid ? { studentId: sid, name: String(row[5] || ""), number: Number(row[4]) || 0 } : null;
    classSeen[g + "-" + c] = { grade: g, cls: c };
  }
  dates.sort();

  var counts = {};
  var draws = dates.map(function (date) {
    var cells = byDate[date];
    Object.keys(cells).forEach(function (k) {
      var w = cells[k];
      if (!w) return;
      counts[w.studentId] = (counts[w.studentId] || 0) + 1;
      w.count = counts[w.studentId];
    });
    return { date: date, label: weekLabelOf_(date), cells: cells };
  });

  getRosterClassList_().forEach(function (c) { classSeen[c.grade + "-" + c.cls] = c; });
  var classes = { "1": [], "2": [], "3": [] };
  Object.keys(classSeen).map(function (k) { return classSeen[k]; })
    .sort(function (a, b) { return a.grade - b.grade || a.cls - b.cls; })
    .forEach(function (c) { if (classes[String(c.grade)]) classes[String(c.grade)].push(c.cls); });
  return { draws: draws, classes: classes };
}

function handleMasterLucky_(data) {
  var auth = checkMaster_(data);
  if (!auth.ok) return { status: "error", reason: auth.reason };
  var r = readLuckyDraws_();
  return { status: "ok", classes: r.classes, draws: r.draws };
}

/** 그 주(월~금) 중 08:30~08:45 안에 학습을 완료한 날 수(0~5) */
function countInTimeDays_(studentId, weekDates) {
  var sheet = getSheet_();
  var last = sheet.getLastRow();
  if (last < 2) return 0;
  var vals = sheet.getRange(2, 1, last - 1, 2).getValues();
  var days = {};
  for (var i = 0; i < vals.length; i++) {
    if (String(vals[i][1]) !== String(studentId)) continue;
    var dt = tsToDateAndTime_(vals[i][0]);
    if (weekDates.indexOf(dt.date) < 0) continue;
    var t = normTime_(dt.time);
    if (t >= DAILY_START && t <= DAILY_CUTOFF) days[dt.date] = true;
  }
  return Object.keys(days).length;
}

/**
 * 학생 앱 알림용: 가장 최근 추첨에서 "우리 반" 결과와 내 상태.
 * isWinner(행운아 본인) / 대상자였지만 미당첨(myDays=5) / 미대상자(myDays<5) / 우리 반 자격자 없음(noWinner)
 * 우리 반 당첨자 이름은 🎉 당첨자 목록에도 공개되는 정보이고, myDays는 본인 값만 돌려준다.
 */
function getLuckyNotice_(studentId) {
  var sid = String(studentId || "");
  if (!/^\d{4}$/.test(sid)) return { draw: null };
  var grade = Number(sid.charAt(0)), cls = Number(sid.charAt(1));
  var draws = readLuckyDraws_().draws;
  if (!draws.length) return { draw: null };
  var last = draws[draws.length - 1];
  var cell = last.cells[grade + "-" + cls];
  var draw = { date: last.date, label: last.label };
  if (cell === undefined) return { draw: draw, noRecord: true };
  return {
    draw: draw, grade: grade, cls: cls,
    isWinner: !!cell && cell.studentId === sid,
    winner: cell ? { name: cell.name, number: cell.number, count: cell.count } : null,
    noWinner: cell === null,
    myDays: countInTimeDays_(sid, weekDatesOf_(last.date))
  };
}

/** 담임용 관리자 화면: 우리 반의 가장 최근 행운아와 최근 5주 이력 */
function getClassLucky_(grade, cls) {
  var draws = readLuckyDraws_().draws;
  var key = grade + "-" + cls;
  var hist = [];
  draws.forEach(function (d) {
    if (d.cells[key] === undefined) return;
    var w = d.cells[key];
    hist.push({ label: d.label, date: d.date, name: w ? w.name : null, number: w ? w.number : 0, count: w ? w.count : 0 });
  });
  if (!hist.length) return null;
  return { latest: hist[hist.length - 1], history: hist.slice(-5).reverse() };
}


/* =========================================================================
   게임(수상한 단톡방 등) — 하루 사건 수 제한 · 하트 점수(1~5점) · 마일리지 보상 · 랭킹 · 참여 현황
   - 학습 회차를 오늘 완료한 학생만 게임을 할 수 있고(서버가 "기록" 시트로 확인),
     하루에 GAME_DAILY_LIMIT 사건까지 풀 수 있습니다(해결하든 실패하든 1판으로 셉니다).
   - 한 판의 점수는 1~5점(하트 점수): 실패 1점(참여 점수), 해결하면 5점에서 실수 1번마다 -1, 힌트 사용 -1(최저 2점).
     게임에 참여하지 않은 학생은 0점입니다.
   - 랭킹 점수 = 사건마다 "가장 높은 점수"의 합계입니다. 같은 사건을 반복해서 점수를 늘릴 수 없고,
     날마다 새로 나오는 "오늘의 사건"은 그날 풀어야 점수가 늘어납니다. 점수가 같으면 공동 순위입니다.
   - 마일리지 보상은 서버가 계산합니다. 사건마다 "새 최고 점수"를 달성했을 때만 차액을 줍니다.
   - 기록은 "게임기록" 시트(없으면 자동 생성)에 한 판마다 한 줄씩 쌓입니다.
   - 학습 기록("기록" 시트)에는 섞지 않습니다. 진도율·출결·위클리 행운아에 영향을 주지 않기 위해서입니다.
   ========================================================================= */

var GAME_SHEET_NAME = "게임기록";
var GAME_HEADER = ["기록시각(KST)", "학번코드", "학년", "반", "번호", "이름", "게임", "사건ID", "결과", "점수", "실수", "힌트", "마일리지", "플레이ID"];
var GAME_DAILY_LIMIT = 2;                          // 게임 하나당 하루에 할 수 있는 판 수(게임마다 따로 센다)
var GAME_POINT_MILEAGE = [0, 0, 0, 2, 3, 5];       // 사건(판) 하나에서 최고 점수가 0~5점일 때의 누적 보상(P). 새 최고 점수일 때 차액만 지급
var GAME_IDS = ["chat-detective", "word-chain"];   // word-chain(끝말잇기)은 하루에 한 "사건"(wc-날짜)이며, 그날 두 판 중 가장 높은 점수가 남는다
var GAME_TITLES = [[0, "🔍 수습 탐정"], [12, "🕶️ 주니어 탐정"], [40, "🕵️ 베테랑 탐정"], [100, "🏅 명탐정"]];   // [누적 점수, 칭호]
var GAME_RANK_MASK_NAMES = true;                   // true: 랭킹에 이름을 가려서(김○은) 보여 준다
var GAME_RANK_CACHE_MS = 120 * 1000;               // 랭킹은 2분마다 다시 계산한다
var GAME_RANK_TOP = 10;

function gameTitle_(points) {
  var t = GAME_TITLES[0][1];
  for (var i = 0; i < GAME_TITLES.length; i++) if (points >= GAME_TITLES[i][0]) t = GAME_TITLES[i][1];
  return t;
}

function getGameSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(GAME_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(GAME_SHEET_NAME);
    sheet.appendRow(GAME_HEADER);
    sheet.setFrozenRows(1);
  } else if (String(sheet.getRange(1, 10, 1, 1).getValue()) === "별") {
    // 예전 버전(별 0~3개)으로 만든 시트를 1~5점으로 한 번만 바꿔 준다: 0→1, 1→2, 2→4, 3→5
    var last = sheet.getLastRow();
    if (last >= 2) {
      var vals = sheet.getRange(2, 10, last - 1, 1).getValues();
      var map = [1, 2, 4, 5];
      for (var i = 0; i < vals.length; i++) vals[i][0] = map[Number(vals[i][0]) || 0] || 1;
      sheet.getRange(2, 10, last - 1, 1).setValues(vals);
    }
    sheet.getRange(1, 10, 1, 1).setValue("점수");
  }
  return sheet;
}

function kstToday_() {
  return Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd");
}

/** 학년·반·번호(+선택적 학번코드)로 명렬에 있는 학생인지 확인. 없거나 학번코드가 맞지 않으면 null */
function gameStudent_(p) {
  var g = Number(p.grade), c = Number(p.cls), n = Number(p.number);
  if (!g || !c || !n) return null;
  var id = studentId_(g, c, n);
  if (p.studentId !== undefined && p.studentId !== null && String(p.studentId) !== id) return null;
  var name = findRosterName_(g, c, n);
  if (name === null) return null;
  return { id: id, grade: g, cls: c, number: n, name: String(name || "") };
}

/** 이 학생이 오늘(KST) 학습 회차를 하나라도 완료했는가("기록" 시트에 오늘 줄이 있는가) */
function gameLearnedToday_(sid, today) {
  var cache = CacheService.getScriptCache();
  var key = "gl:" + sid + ":" + today;
  if (cache.get(key)) return true;
  var sheet = getSheet_();
  var last = sheet.getLastRow();
  if (last < 2) return false;
  var v = sheet.getRange(2, 1, last - 1, 2).getValues();
  var yesterdayMs = ymdToUtcMs_(today) - 86400000;
  for (var i = v.length - 1; i >= 0; i--) {
    var d = tsToDateAndTime_(v[i][0]).date;
    if (d.length === 10 && ymdToUtcMs_(d) < yesterdayMs - 86400000) break;   // 시각이 조금 어긋난 줄이 있어도 놓치지 않게 이틀 전까지만 거슬러 본다
    if (String(v[i][1]) === sid && d === today) { cache.put(key, "1", 21600); return true; }
  }
  return false;
}

/** 학생 한 명의 게임 상태: 오늘 푼 판 수, 사건별 최고 점수, 게임으로 번 마일리지 */
function getGameState_(sid, today) {
  var cache = CacheService.getScriptCache();
  var key = "gs:" + sid;
  var raw = cache.get(key);
  if (raw) {
    var cached = safeJsonParse_(raw);
    if (cached && cached.date === today && cached.gp) return cached;      // gp(게임별 판 수)가 없는 옛 캐시는 버리고 다시 센다
  }
  var st = { date: today, plays: 0, gp: {}, best: {}, mileage: 0 };
  var sheet = getGameSheet_();
  var last = sheet.getLastRow();
  if (last >= 2) {
    var v = sheet.getRange(2, 1, last - 1, GAME_HEADER.length).getValues();
    for (var i = 0; i < v.length; i++) {
      if (String(v[i][1]) !== sid) continue;
      if (tsToDateAndTime_(v[i][0]).date === today) {
        st.plays++;
        var gid = String(v[i][6] || "chat-detective");
        st.gp[gid] = (st.gp[gid] || 0) + 1;
      }
      var cid = String(v[i][7]);
      var pts = Number(v[i][9]) || 0;
      if (pts > (st.best[cid] || 0)) st.best[cid] = pts;
      st.mileage += Number(v[i][12]) || 0;
    }
  }
  cache.put(key, JSON.stringify(st), 21600);
  return st;
}

function gamePointSum_(best) {
  var n = 0;
  for (var k in best) n += Number(best[k]) || 0;
  return n;
}

/** 랭킹에 쓰는 이름: 가림 설정이면 김나은 → 김○은, 김나 → 김○ */
function gameRankName_(name) {
  name = String(name || "");
  if (!GAME_RANK_MASK_NAMES || name.length < 2) return name;
  if (name.length === 2) return name.charAt(0) + "○";
  return name.charAt(0) + new Array(name.length - 1).join("○") + name.charAt(name.length - 1);
}

/**
 * 전교 랭킹(누적 점수). 테스트 반은 빼고, 점수가 같으면 공동 순위(1,1,3 …).
 * 게임에 참여하지 않은 학생은 0점이며, 순위는 "참여한 학생 수 + 1"위(공동)로 계산한다.
 * 계산 비용을 줄이려고 2분 동안 결과를 재사용한다.
 */
function getGameRanking_() {
  var cache = CacheService.getScriptCache();
  var raw = cache.get("game:rank");
  if (raw) {
    var c = safeJsonParse_(raw);
    if (c && c.t && Date.now() - c.t < GAME_RANK_CACHE_MS) return c.data;
  }
  var sum = getGameSummary_("").byStudent;
  var rosterValues = getRosterSheet_().getDataRange().getValues();
  var people = [], seen = {};
  for (var r = 1; r < rosterValues.length; r++) {
    var g = Number(rosterValues[r][0]), cl = Number(rosterValues[r][1]), n = Number(rosterValues[r][2]);
    if (!g || !cl || !n) continue;
    if (EXAM_STAT_EXCLUDE_CLASSES.indexOf(cl) >= 0) continue;
    var id = studentId_(g, cl, n);
    if (seen[id]) continue;
    seen[id] = true;
    var s = sum[id];
    people.push({ id: id, grade: g, cls: cl, number: n, name: String(rosterValues[r][3] || ""), points: s ? gamePointSum_(s.best) : 0, plays: s ? s.plays : 0 });
  }
  var rankOf = function (list) {          // 공동 순위: 나보다 점수가 높은 사람 수 + 1 (0점·미참여는 순위 없음 = 0)
    var by = {};
    list.forEach(function (p) {
      if (p.points <= 0) { by[p.id] = 0; return; }
      var higher = 0;
      list.forEach(function (q) { if (q.points > p.points) higher++; });
      by[p.id] = higher + 1;
    });
    return by;
  };
  var schoolRank = rankOf(people);
  var classes = {};
  people.forEach(function (p) { var k = p.grade + "-" + p.cls; (classes[k] = classes[k] || []).push(p); });
  var classRank = {}, classTotal = {};
  Object.keys(classes).forEach(function (k) {
    var rk = rankOf(classes[k]);
    classes[k].forEach(function (p) { classRank[p.id] = rk[p.id]; classTotal[p.id] = classes[k].length; });
  });
  var rows = people.map(function (p) {
    return { id: p.id, grade: p.grade, cls: p.cls, number: p.number, name: p.name, points: p.points, plays: p.plays,
             rank: schoolRank[p.id], classRank: classRank[p.id], classTotal: classTotal[p.id] };
  });
  var byId = {};
  rows.forEach(function (p) { byId[p.id] = p; });
  var ranked = rows.filter(function (p) { return p.points > 0; });
  var topSort = function (a, b) { return a.rank - b.rank || a.grade - b.grade || a.cls - b.cls || a.number - b.number; };
  var data = {
    total: rows.length, players: ranked.length, byId: byId,
    top: ranked.slice().sort(topSort).filter(function (p) { return p.rank <= GAME_RANK_TOP; })
      .map(function (p) { return { rank: p.rank, grade: p.grade, cls: p.cls, name: gameRankName_(p.name), points: p.points }; }),
    classTop: {}
  };
  Object.keys(classes).forEach(function (k) {
    data.classTop[k] = ranked.filter(function (p) { return p.grade + "-" + p.cls === k; })
      .sort(function (a, b) { return a.classRank - b.classRank || a.number - b.number; })
      .filter(function (p) { return p.classRank <= GAME_RANK_TOP; })
      .map(function (p) { return { rank: p.classRank, number: p.number, name: gameRankName_(p.name), points: p.points }; });
  });
  cache.put("game:rank", JSON.stringify({ t: Date.now(), data: data }), 300);
  return data;
}

/** 게임 하나(game)의 오늘 판 수·남은 판 수와, 모든 게임의 판 수(byGame)를 함께 돌려준다 */
function gameStatusOf_(student, today, st, learned, game) {
  game = GAME_IDS.indexOf(game) >= 0 ? game : GAME_IDS[0];
  var total = gamePointSum_(st.best);
  var byGame = {};
  GAME_IDS.forEach(function (id) {
    var n = (st.gp && st.gp[id]) || 0;
    byGame[id] = { plays: n, limit: GAME_DAILY_LIMIT, playsLeft: Math.max(0, GAME_DAILY_LIMIT - n) };
  });
  return {
    status: "ok", date: today, name: student.name, learned: !!learned, game: game,
    plays: byGame[game].plays, limit: GAME_DAILY_LIMIT, playsLeft: byGame[game].playsLeft, byGame: byGame,
    best: st.best, totalPoints: total, title: gameTitle_(total), mileage: st.mileage,
    reward: GAME_POINT_MILEAGE
  };
}

function handleGameStatus_(p) {
  var student = gameStudent_(p);
  if (!student) return { status: "error", reason: "student" };
  var today = kstToday_();
  return gameStatusOf_(student, today, getGameState_(student.id, today), gameLearnedToday_(student.id, today), String(p.game || ""));
}

/** 내 순위와 전교·우리 반 상위 랭킹 */
function handleGameRanking_(p) {
  var student = gameStudent_(p);
  if (!student) return { status: "error", reason: "student" };
  var rk = getGameRanking_();
  var today = kstToday_();
  var st = getGameState_(student.id, today);                     // 내 점수는 가장 최근 값(랭킹 표는 최대 2분 늦을 수 있음)
  var myPoints = gamePointSum_(st.best);
  var me = rk.byId[student.id];
  var isTest = !me;                       // 테스트 반(순위 제외 반) 학생: 실제 순위에는 들어가지 않는다
  if (isTest) {                           // 시험 삼아 해 보는 용도로, "이 점수라면 몇 위인지"만 참고로 알려 준다
    var higher = 0;
    Object.keys(rk.byId).forEach(function (k) { if (rk.byId[k].points > myPoints) higher++; });
    me = { rank: myPoints > 0 ? higher + 1 : 0, classRank: 0, classTotal: 0 };
  }
  var key = student.grade + "-" + student.cls;
  return {
    status: "ok", date: today, myPoints: myPoints, myPlayed: myPoints > 0, title: gameTitle_(myPoints), test: isTest,
    schoolRank: me.rank, schoolTotal: rk.total, schoolPlayers: rk.players,
    classRank: me.classRank, classTotal: me.classTotal,
    top: rk.top, classTop: rk.classTop[key] || [], maskNames: GAME_RANK_MASK_NAMES
  };
}

function handleGameResult_(data) {
  var student = gameStudent_(data);
  if (!student) return { status: "error", reason: "student" };
  var game = String(data.game || "chat-detective");
  if (GAME_IDS.indexOf(game) < 0) return { status: "error", reason: "game" };
  var caseId = String(data.caseId || "");
  if (!/^[a-z0-9\-]{1,30}$/i.test(caseId)) return { status: "error", reason: "case" };
  // 끝말잇기는 하루에 한 "사건"이다. 판 번호(caseId)를 서버가 오늘 날짜로만 받아서, 지난 날짜로 점수를 쌓는 일을 막는다
  if (game === "word-chain" && caseId !== "wc-" + kstToday_().replace(/-/g, "")) return { status: "error", reason: "case" };
  var points = Number(data.points);
  if (points !== 1 && points !== 2 && points !== 3 && points !== 4 && points !== 5) return { status: "error", reason: "points" };
  var lost = Number(data.lost);
  lost = isNaN(lost) ? 0 : Math.max(0, Math.min(3, Math.floor(lost)));
  var playId = String(data.playId || "").replace(/[^a-zA-Z0-9\-]/g, "").slice(0, 40);

  var cache = CacheService.getScriptCache();
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (playId) {
      var dup = cache.get("gp:" + playId);
      if (dup) return safeJsonParse_(dup);             // 같은 판을 두 번 보내도 한 번만 기록
    }
    var today = kstToday_();
    if (!gameLearnedToday_(student.id, today)) return { status: "error", reason: "not_learned" };
    var st = getGameState_(student.id, today);
    var gamePlays = (st.gp && st.gp[game]) || 0;
    if (gamePlays >= GAME_DAILY_LIMIT) return { status: "error", reason: "limit", plays: gamePlays, limit: GAME_DAILY_LIMIT };

    var prev = st.best[caseId] || 0;
    var newBest = Math.max(prev, points);
    var reward = GAME_POINT_MILEAGE[newBest] - GAME_POINT_MILEAGE[prev];
    if (/^daily-/.test(caseId) && caseId !== "daily-" + today.replace(/-/g, "")) reward = 0;   // 지난 날의 '오늘의 사건'은 보상 없음

    var stamp = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm:ss");
    getGameSheet_().appendRow([stamp, student.id, student.grade, student.cls, student.number, student.name,
      game, caseId, points > 1 ? "해결" : "실패", points, lost, data.hint ? "Y" : "", reward, playId]);
    st.plays++;
    if (!st.gp) st.gp = {};
    st.gp[game] = gamePlays + 1;
    st.best[caseId] = newBest;
    st.mileage += reward;
    cache.put("gs:" + student.id, JSON.stringify(st), 21600);

    var res = gameStatusOf_(student, today, st, true, game);
    res.gained = reward;
    res.newBest = newBest > prev;
    res.points = points;
    if (playId) cache.put("gp:" + playId, JSON.stringify(res), 21600);
    return res;
  } finally {
    lock.releaseLock();
  }
}

/* -------------------------------------------------------------------------
   끝말잇기 낱말 확인 — 국립국어원 우리말샘 오픈 API(인증키: 스크립트 속성 OPENDICT_KEY)
   - 학생이 쓴 낱말이 "표준 일반어 명사"인지 확인한다(방언·북한어·옛말·구·속담은 제외).
   - 결과는 6시간 캐시에 담아 같은 낱말은 다시 묻지 않는다. 학생 한 명이 하루에 물을 수 있는 횟수도 제한한다.
   - 인증키는 서버에만 있고 학생 화면에는 나가지 않는다.
   ------------------------------------------------------------------------- */
var WORD_CHECK_DAILY_PER_STUDENT = 300;

function handleWordCheck_(p) {
  var student = gameStudent_(p);
  if (!student) return { status: "error", reason: "student" };
  var word = String(p.word || "").replace(/\s/g, "");
  if (!/^[가-힣]{2,7}$/.test(word)) return { status: "ok", valid: false };
  var cache = CacheService.getScriptCache();
  var ck = "wc:" + word;
  var hit = cache.get(ck);
  if (hit) return safeJsonParse_(hit) || { status: "error", reason: "network" };

  var key = PropertiesService.getScriptProperties().getProperty("OPENDICT_KEY");
  if (!key) return { status: "error", reason: "nokey" };
  var qk = "wcq:" + student.id + ":" + kstToday_();
  var used = Number(cache.get(qk) || 0);
  if (used >= WORD_CHECK_DAILY_PER_STUDENT) return { status: "error", reason: "quota" };
  cache.put(qk, String(used + 1), 86400);

  var url = "https://opendict.korean.go.kr/api/search?key=" + encodeURIComponent(key) + "&q=" + encodeURIComponent(word) +
    "&req_type=json&num=30&part=word&sort=dict&advanced=y&method=exact&type1=word";
  var res;
  try {
    var resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    if (resp.getResponseCode() !== 200) return { status: "error", reason: "network" };
    res = JSON.parse(resp.getContentText());
  } catch (err) {
    return { status: "error", reason: "network" };
  }
  var items = (res && res.channel && res.channel.item) || [];
  if (!Array.isArray(items)) items = [items];
  var valid = false, def = "";
  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    var s = Array.isArray(it.sense) ? it.sense[0] : it.sense;
    if (!s) continue;
    if (String(it.word).replace(/[-^ ]/g, "") !== word) continue;
    if (s.pos !== "명사" || s.type !== "일반어") continue;
    if (!valid) { valid = true; def = String(s.definition || "").slice(0, 90); }
  }
  var out = { status: "ok", valid: valid, def: def };
  cache.put(ck, JSON.stringify(out), 21600);
  return out;
}

/** 편집기에서 한 번 실행: 외부 연결 권한을 허용하고, 사전 연결이 되는지 확인한다(실행 로그에 결과가 나온다) */
function testOpendict_() {
  var key = PropertiesService.getScriptProperties().getProperty("OPENDICT_KEY");
  if (!key) { Logger.log("OPENDICT_KEY 스크립트 속성이 없습니다."); return; }
  var url = "https://opendict.korean.go.kr/api/search?key=" + encodeURIComponent(key) + "&q=" + encodeURIComponent("사과") +
    "&req_type=json&num=10&part=word&advanced=y&method=exact&type1=word";
  var resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  var body = resp.getContentText();
  var ok = /"word"\s*:\s*"사과"/.test(body);
  Logger.log("응답 코드 " + resp.getResponseCode() + " · '사과' 조회: " + (ok ? "성공 ✅" : "실패 ❌ " + body.slice(0, 200)));
}

/** 게임기록 전체를 한 번 읽어 학생별·사건별로 집계 (관리자·마스터 화면용) */
function getGameSummary_(today) {
  var byStudent = {}, byCase = {};
  var sheet = getGameSheet_();
  var last = sheet.getLastRow();
  if (last < 2) return { byStudent: byStudent, byCase: byCase };
  var v = sheet.getRange(2, 1, last - 1, GAME_HEADER.length).getValues();
  for (var i = 0; i < v.length; i++) {
    var sid = String(v[i][1]);
    var date = tsToDateAndTime_(v[i][0]).date;
    var cid = String(v[i][7]);
    var pts = Number(v[i][9]) || 0;
    var s = byStudent[sid];
    if (!s) s = byStudent[sid] = { plays: 0, days: {}, best: {}, mileage: 0, last: "", todayPlays: 0 };
    s.plays++;
    s.days[date] = true;
    if (pts > (s.best[cid] || 0)) s.best[cid] = pts;
    s.mileage += Number(v[i][12]) || 0;
    if (date > s.last) s.last = date;
    if (date === today) s.todayPlays++;
    var c = byCase[cid];
    if (!c) c = byCase[cid] = { plays: 0, solved: 0, perfect: 0, pointSum: 0 };
    c.plays++;
    if (pts > 1) c.solved++;
    if (pts === 5) c.perfect++;
    c.pointSum += pts;
  }
  return { byStudent: byStudent, byCase: byCase };
}

/** 마스터: 전교 게임 참여 현황 (오늘 참여, 누적, 반별, 학생별(점수·순위), 사건별 난이도) */
function handleMasterGame_(data) {
  var auth = checkMaster_(data);
  if (!auth.ok) return { status: "error", reason: auth.reason };
  var today = kstToday_();
  var target = /^\d{4}-\d{2}-\d{2}$/.test(String(data.date || "")) ? String(data.date) : today;
  var sum = getGameSummary_(target);
  var rk = getGameRanking_();
  var rosterValues = getRosterSheet_().getDataRange().getValues();
  var students = [], classMap = {};
  var seen = {};
  for (var r = 1; r < rosterValues.length; r++) {
    var g = Number(rosterValues[r][0]), c = Number(rosterValues[r][1]), n = Number(rosterValues[r][2]);
    if (!g || !c || !n) continue;
    var id = studentId_(g, c, n);
    if (seen[id]) continue;
    seen[id] = true;
    var s = sum.byStudent[id];
    var points = s ? gamePointSum_(s.best) : 0;
    var isTest = EXAM_STAT_EXCLUDE_CLASSES.indexOf(c) >= 0;
    var rr = rk.byId[id];
    students.push({
      grade: g, cls: c, number: n, name: String(rosterValues[r][3] || ""), test: isTest,
      plays: s ? s.plays : 0, days: s ? Object.keys(s.days).length : 0, points: points,
      rank: rr ? rr.rank : null, classRank: rr ? rr.classRank : null,
      title: gameTitle_(points), todayPlays: s ? s.todayPlays : 0, last: s ? s.last : "", mileage: s ? s.mileage : 0
    });
    var key = g + "-" + c;
    var cm = classMap[key];
    if (!cm) cm = classMap[key] = { grade: g, cls: c, test: isTest, enrolled: 0, players: 0, todayPlayers: 0, plays: 0, todayPlays: 0, points: 0 };
    cm.enrolled++;
    if (s) { cm.players++; cm.plays += s.plays; cm.points += points; }
    if (s && s.todayPlays > 0) { cm.todayPlayers++; cm.todayPlays += s.todayPlays; }
  }
  students.sort(function (a, b) { return a.grade - b.grade || a.cls - b.cls || a.number - b.number; });
  var classes = Object.keys(classMap).map(function (k) { return classMap[k]; })
    .sort(function (a, b) { return a.grade - b.grade || a.cls - b.cls; });
  var school = { enrolled: 0, players: 0, todayPlayers: 0, plays: 0, todayPlays: 0, points: 0 };
  classes.forEach(function (cm) {
    if (cm.test) return;
    school.enrolled += cm.enrolled; school.players += cm.players; school.todayPlayers += cm.todayPlayers;
    school.plays += cm.plays; school.todayPlays += cm.todayPlays; school.points += cm.points;
  });
  var cases = Object.keys(sum.byCase).map(function (k) {
    var c2 = sum.byCase[k];
    return { caseId: k, plays: c2.plays, solved: c2.solved, perfect: c2.perfect, avgPoints: c2.plays ? Math.round((c2.pointSum / c2.plays) * 10) / 10 : 0 };
  }).sort(function (a, b) { return b.plays - a.plays; });
  return { status: "ok", date: target, today: today, limit: GAME_DAILY_LIMIT, school: school, classes: classes, students: students, cases: cases };
}
