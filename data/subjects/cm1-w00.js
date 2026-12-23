/* ============================================================
   📐 교과 문해력 · 공통수학1 · 0주차 "첫걸음 어휘" (2022 개정 성취기준 기반)
   월~수: 개념어 6개 + 문제가 시키는 말 2개 / 목: 종합 점검 / 금: 복습
   ============================================================ */
var DAY_CONTENT = window.DAY_CONTENT || {};

Object.assign(DAY_CONTENT, {

/* ---------- 월: 다항식 ---------- */
"kg-cm1-w00d1": {
  intro: "수학 문제를 풀려면 먼저 '문제의 말'을 알아야 해요. 오늘은 다항식 단원에서 만나는 낱말 8개를 익혀 봅시다.",
  doneMsg: "잘했어요! 내일은 방정식과 부등식의 낱말을 배워요 🙌",
  words: [
    { term: "다항식", hanja: "多項式", hanjaMeaning: "많을 다 · 항목 항 · 법 식",
      definition: "한 개 또는 여러 개의 항의 합으로 이루어진 식.",
      example: "x² + 3x + 2는 항이 3개인 다항식이다.",
      note: "'항(項)'은 수와 문자의 곱으로 된 한 덩어리예요." },
    { term: "차수", hanja: "次數", hanjaMeaning: "차례 차 · 셈 수",
      definition: "항에서 문자가 곱해진 횟수. 다항식의 차수는 가장 높은 항의 차수를 말한다.",
      example: "다항식 x³ + 2x의 차수는 3이다." },
    { term: "계수", hanja: "係數", hanjaMeaning: "맬 계 · 셈 수",
      definition: "항에서 문자에 곱해진 수.",
      example: "5x²에서 x²의 계수는 5이다." },
    { term: "전개", hanja: "展開", hanjaMeaning: "펼 전 · 열 개",
      definition: "곱으로 된 식의 괄호를 풀어 하나의 다항식으로 나타냄.",
      example: "(x+1)(x+2)를 전개하면 x² + 3x + 2가 된다.",
      note: "일상에서는 '이야기가 전개되다(펼쳐지다)'처럼 써요." },
    { term: "항등식", hanja: "恒等式", hanjaMeaning: "늘 항 · 같을 등 · 법 식",
      definition: "문자에 어떤 값을 넣어도 항상 성립하는 등식.",
      example: "2(x+1) = 2x + 2는 항등식이다.",
      note: "여기의 '항(恒)'은 '늘'이라는 뜻. 다항식의 '항(項)'과 다른 글자예요." },
    { term: "인수분해", hanja: "因數分解", hanjaMeaning: "인할 인 · 셈 수 · 나눌 분 · 풀 해",
      definition: "하나의 다항식을 두 개 이상의 다항식의 곱으로 나타냄.",
      example: "x² + 3x + 2를 인수분해하면 (x+1)(x+2)이다.",
      note: "전개와 반대 방향이에요." },
    { term: "설명", hanja: "說明", hanjaMeaning: "말씀 설 · 밝을 명",
      definition: "어떤 일의 내용이나 이유를 상대가 잘 알 수 있게 밝혀 말함.",
      example: "나머지를 구한 과정을 설명해 보자.",
      note: "'설명하시오'는 답만 쓰지 말고 이유와 과정도 쓰라는 뜻이에요." },
    { term: "활용", hanja: "活用", hanjaMeaning: "살 활 · 쓸 용",
      definition: "충분히 잘 이용함.",
      example: "나머지정리를 활용하면 나눗셈을 하지 않고도 나머지를 구할 수 있다.",
      note: "'~을 활용하여'는 '그 방법을 써서'라는 뜻이에요." }
  ],
  checkpoints: [
    { options: ["다항식", "차수"],
      text: "x² + 4x + 1은 여러 항의 합으로 된 __BLANK__이고, 이 식의 __BLANK__는 2이다.",
      answers: [0, 1] },
    { options: ["계수", "전개"],
      text: "3(x + 2)를 __BLANK__하면 3x + 6이 되고, 이때 x의 __BLANK__는 3이다.",
      answers: [1, 0] },
    { options: ["항등식", "인수분해"],
      text: "x² − 1 = (x+1)(x−1)은 x에 어떤 값을 넣어도 성립하는 __BLANK__이다. 왼쪽 식을 오른쪽처럼 곱의 꼴로 바꾸는 것을 __BLANK__라고 한다.",
      answers: [0, 1] },
    { options: ["설명", "활용"],
      text: "인수정리를 __BLANK__해 문제를 푼 뒤, 왜 그렇게 되는지 친구에게 말로 __BLANK__해 주었다.",
      answers: [1, 0] }
  ],
  extras: [
    { id: "goal", kind: "plan", title: "🎯 이번 주 목표",
      fields: [ { label: "수학 문제를 읽을 때 가장 어려운 점은?", hint: "예: 무엇을 구하라는지 모르겠다" },
                { label: "이번 주에 해 보고 싶은 것", hint: "예: 낱말 뜻을 내 말로 말해 보기" } ] }
  ]
},

/* ---------- 화: 방정식과 부등식 ---------- */
"kg-cm1-w00d2": {
  intro: "방정식과 부등식 단원의 낱말이에요. '근'처럼 일상에서 쓰는 뜻과 다른 말을 눈여겨보세요.",
  doneMsg: "잘했어요! 내일은 경우의 수와 행렬의 낱말을 배워요 🙌",
  words: [
    { term: "미지수", hanja: "未知數", hanjaMeaning: "아닐 미 · 알 지 · 셈 수",
      definition: "방정식에서 값을 아직 모르는 수. 보통 x, y 같은 문자로 나타낸다.",
      example: "2x + 1 = 7에서 x는 미지수이다." },
    { term: "근", hanja: "根", hanjaMeaning: "뿌리 근",
      definition: "방정식을 참이 되게 하는 미지수의 값.",
      example: "x = 3은 방정식 x − 3 = 0의 근이다.",
      note: "'해(解)'라고도 해요. 나무의 '뿌리'와 같은 한자예요." },
    { term: "복소수", hanja: "複素數", hanjaMeaning: "겹칠 복 · 본디 소 · 셈 수",
      definition: "실수 a, b와 허수단위 i를 써서 a + bi의 꼴로 나타내는 수.",
      example: "3 + 2i는 실수부분이 3, 허수부분이 2인 복소수이다.",
      note: "허수단위 i는 제곱하면 −1이 되는 수예요." },
    { term: "부등식", hanja: "不等式", hanjaMeaning: "아닐 부 · 같을 등 · 법 식",
      definition: "부등호를 써서 두 수나 식의 크고 작음을 나타낸 식.",
      example: "2x + 1 > 5는 x에 대한 일차부등식이다.",
      note: "등식은 '=', 부등식은 '>, <, ≥, ≤'를 써요." },
    { term: "판별식", hanja: "判別式", hanjaMeaning: "판단할 판 · 나눌 별 · 법 식",
      definition: "실수 계수 이차방정식 ax² + bx + c = 0에서 b² − 4ac. 이 값의 부호로 근의 종류를 알 수 있다.",
      example: "판별식의 값이 0보다 크면 서로 다른 두 실근을 가진다." },
    { term: "판별", hanja: "判別", hanjaMeaning: "판단할 판 · 나눌 별",
      definition: "성질이나 종류를 따져서 구별함.",
      example: "근이 실근인지 허근인지 판별해 보자.",
      note: "'판별하시오'는 어느 종류인지 가려서 쓰라는 뜻이에요." },
    { term: "최댓값", hanja: "最大", hanjaMeaning: "가장 최 · 큰 대 (+ 값)",
      definition: "함숫값 가운데 가장 큰 값.",
      example: "y = −x² + 4의 최댓값은 4이다.",
      note: "반대말은 '최솟값'." },
    { term: "판단", hanja: "判斷", hanjaMeaning: "판단할 판 · 끊을 단",
      definition: "어떤 기준에 따라 따져 보고 결정을 내림.",
      example: "그래프를 보고 직선과 만나는지 판단해 보자." }
  ],
  checkpoints: [
    { options: ["미지수", "근"],
      text: "3x = 12에서 x는 __BLANK__이고, 이 방정식의 __BLANK__은 4이다.",
      answers: [0, 1] },
    { options: ["복소수", "부등식"],
      text: "2 + 3i는 실수부분과 허수부분이 있는 __BLANK__이고, 2x + 3 > 7은 크고 작음을 나타내는 __BLANK__이다.",
      answers: [0, 1] },
    { options: ["판별식", "판별"],
      text: "이차방정식의 __BLANK__을 계산하면, 근을 직접 구하지 않고도 실근인지 허근인지 __BLANK__할 수 있다.",
      answers: [0, 1] },
    { options: ["최댓값", "판단"],
      text: "y = −x² + 9의 __BLANK__은 9이다. 따라서 이 그래프는 직선 y = 10과 만나지 않는다고 __BLANK__할 수 있다.",
      answers: [0, 1] }
  ],
  confusable: {
    left:  { term: "방정식", hanja: "方程式", definition: "문자에 특정한 값을 넣을 때만 성립하는 등식.", example: "x + 1 = 3 (x = 2일 때만 참)" },
    right: { term: "항등식", hanja: "恒等式", definition: "문자에 어떤 값을 넣어도 성립하는 등식.", example: "x + x = 2x (언제나 참)" },
    tip: "'특정한 값에서만' 참이면 방정식, '언제나' 참이면 항등식!"
  }
},

/* ---------- 수: 경우의 수와 행렬 ---------- */
"kg-cm1-w00d3": {
  intro: "경우의 수와 행렬 단원의 낱말이에요. 순서가 중요한지, 줄이 가로인지 세로인지 잘 살펴보세요.",
  doneMsg: "잘했어요! 내일은 24개 낱말을 한꺼번에 점검해요 🙌",
  words: [
    { term: "법칙", hanja: "法則", hanjaMeaning: "법 법 · 법칙 칙",
      definition: "언제나 지켜지는 일정한 규칙.",
      example: "빵 또는 떡 중 하나를 고르는 경우의 수는 합의 법칙으로 구한다.",
      note: "겹치지 않는 '또는'이면 합의 법칙, '잇달아' 일어나면 곱의 법칙." },
    { term: "순열", hanja: "順列", hanjaMeaning: "순할 순 · 벌일 렬",
      definition: "서로 다른 것 가운데 몇 개를 뽑아 순서를 정해 한 줄로 늘어놓는 것.",
      example: "5명 중 회장과 부회장을 뽑는 경우의 수는 순열로 구한다." },
    { term: "조합", hanja: "組合", hanjaMeaning: "짤 조 · 합할 합",
      definition: "서로 다른 것 가운데 순서를 생각하지 않고 몇 개를 뽑는 것.",
      example: "5명 중 청소 당번 2명을 뽑는 경우의 수는 조합으로 구한다.",
      note: "'협동조합'의 조합은 모임을 뜻해요." },
    { term: "행렬", hanja: "行列", hanjaMeaning: "다닐 행 · 벌일 렬",
      definition: "수나 문자를 직사각형 모양으로 늘어놓고 괄호로 묶은 것.",
      example: "3일 동안의 빵과 우유 판매량을 행렬로 나타냈다.",
      note: "가로줄은 '행', 세로줄은 '열'이에요." },
    { term: "성분", hanja: "成分", hanjaMeaning: "이룰 성 · 나눌 분",
      definition: "행렬을 이루는 각각의 수나 문자.",
      example: "1행 2열의 성분은 첫째 가로줄, 둘째 세로줄에 있는 수이다.",
      note: "'식품 성분'처럼 '전체를 이루는 것'이라는 뜻이에요." },
    { term: "연산", hanja: "演算", hanjaMeaning: "펼 연 · 셈 산",
      definition: "일정한 규칙에 따라 계산함.",
      example: "행렬의 덧셈 연산은 같은 자리의 성분끼리 더한다." },
    { term: "표현", hanja: "表現", hanjaMeaning: "겉 표 · 나타날 현",
      definition: "생각이나 내용을 말, 식, 그림 따위로 나타냄.",
      example: "판매량을 표 대신 행렬로 표현해 보자." },
    { term: "수행", hanja: "遂行", hanjaMeaning: "이룰 수 · 다닐 행",
      definition: "일을 생각하거나 계획한 대로 해냄.",
      example: "두 행렬의 덧셈을 차례대로 수행해 보자.",
      note: "'수행평가'의 수행과 같은 말이에요." }
  ],
  checkpoints: [
    { options: ["법칙", "순열"],
      text: "셔츠 3벌과 바지 2벌을 짝지어 입는 방법은 곱의 __BLANK__으로 6가지이다. 4명 중 1등과 2등을 정하는 방법은 순서가 중요하므로 __BLANK__로 구한다.",
      answers: [0, 1] },
    { options: ["조합", "행렬"],
      text: "4명 중 대표 2명을 순서 없이 뽑는 것은 __BLANK__이다. 판매량을 가로줄과 세로줄에 맞춰 괄호로 묶은 것은 __BLANK__이다.",
      answers: [0, 1] },
    { options: ["성분", "연산"],
      text: "행렬에 들어 있는 수 하나하나를 __BLANK__이라 하고, 행렬끼리 더하고 곱하는 계산을 행렬의 __BLANK__이라 한다.",
      answers: [0, 1] },
    { options: ["표현", "수행"],
      text: "판매 기록을 행렬로 __BLANK__한 다음, 두 행렬의 덧셈을 __BLANK__했다.",
      answers: [0, 1] }
  ],
  confusable: {
    left:  { term: "순열", hanja: "順列", definition: "뽑고 순서까지 정한다.", example: "A-B와 B-A는 다른 경우" },
    right: { term: "조합", hanja: "組合", definition: "뽑기만 하고 순서는 생각하지 않는다.", example: "A-B와 B-A는 같은 경우" },
    tip: "자리(직책)가 다르면 순열, 뽑힌 사람만 중요하면 조합!"
  }
},

/* ---------- 목: 종합 점검 (낱말 8 + 지문 8) ---------- */
"kg-cm1-w00d4": {
  intro: "3일 동안 배운 낱말을 점검해요. 앞은 낱말 쓰기, 뒤는 수행평가 안내문 읽기입니다. 계산보다 '무엇을 하라는 말인지'에 집중하세요.",
  sections: [
    { title: "초성 힌트 — 뜻에 맞는 낱말을 쓰세요", type: "fill", items: [
      { type:"fill", prompt:"[ㄷㅎㅅ] 한 개 또는 여러 개의 항의 합으로 이루어진 식.", answer:"다항식", accept:["다항식"] },
      { type:"fill", prompt:"[ㄱㅅ] 항에서 문자에 곱해진 수.", answer:"계수", accept:["계수"] },
      { type:"fill", prompt:"[ㅎㄷㅅ] 문자에 어떤 값을 넣어도 항상 성립하는 등식.", answer:"항등식", accept:["항등식"] },
      { type:"fill", prompt:"[ㅇㅅㅂㅎ] 다항식을 다항식의 곱으로 나타냄.", answer:"인수분해", accept:["인수분해"] },
      { type:"fill", prompt:"[ㅁㅈㅅ] 방정식에서 값을 아직 모르는 수.", answer:"미지수", accept:["미지수"] },
      { type:"fill", prompt:"[ㅂㄷㅅ] 크고 작음을 부등호로 나타낸 식.", answer:"부등식", accept:["부등식"] },
      { type:"fill", prompt:"[ㅅㅇ] 뽑아서 순서를 정해 한 줄로 늘어놓는 것.", answer:"순열", accept:["순열"] },
      { type:"fill", prompt:"[ㅅㅂ] 행렬을 이루는 각각의 수나 문자.", answer:"성분", accept:["성분"] }
    ]},
    { title: "수행평가 안내문을 읽고 물음에 답하세요", type: "passage",
      body: "[1학년 수학 수행평가 안내]\n\n1. (x+2)(x+3)을 <b>전개</b>하고, 결과의 <b>차수</b>를 쓰시오.\n2. x² − 5x + 6을 <b>인수분해</b>하고, 그 과정을 <b>설명</b>하시오.\n3. <b>판별식</b>을 <b>활용</b>하여 x² + 2x + 5 = 0의 <b>근</b>을 <b>판별</b>하시오.\n4. 모둠원 5명 중 발표자 2명을 뽑는 경우의 수를 구하시오. (단, 순서는 생각하지 않는다.)\n5. 3일 동안의 빵·우유 판매량을 <b>행렬</b>로 <b>표현</b>하시오.",
      items: [
        { type:"mcq", prompt:"1번의 '전개하시오'가 시키는 일은?", options:["괄호를 풀어 하나의 다항식으로 쓰기","곱의 꼴로 묶기","x의 값 구하기","그래프 그리기"], answer:0 },
        { type:"mcq", prompt:"1번에서 전개한 결과 x² + 5x + 6의 차수는?", options:["1","2","5","6"], answer:1 },
        { type:"mcq", prompt:"2번의 '설명하시오'에 맞는 답은?", options:["답만 짧게 쓴다","문제를 다시 옮겨 쓴다","답을 구한 과정과 이유도 쓴다","다른 문제를 만든다"], answer:2 },
        { type:"mcq", prompt:"2번에서 인수분해한 결과는 어떤 모양이어야 하는가?", options:["(x−2)(x−3)처럼 곱의 꼴","x² − 5x + 6처럼 합의 꼴","x = 2처럼 값 하나","6처럼 수 하나"], answer:0 },
        { type:"mcq", prompt:"3번의 '근을 판별하시오'가 시키는 일은?", options:["근의 값을 모두 계산해 쓰기","근이 어떤 종류인지 가려서 쓰기","식을 전개하기","최댓값 구하기"], answer:1 },
        { type:"mcq", prompt:"4번은 무엇으로 구해야 하는가?", options:["순열","조합","전개","행렬"], answer:1 },
        { type:"mcq", prompt:"4번의 '순서는 생각하지 않는다'는 말의 뜻은?", options:["뽑힌 두 사람이 같으면 한 가지로 센다","먼저 뽑힌 사람이 더 중요하다","번호순으로만 뽑는다","두 번에 나누어 뽑는다"], answer:0 },
        { type:"mcq", prompt:"5번의 '행렬로 표현하시오'에 맞는 답은?", options:["수를 가로줄·세로줄에 맞춰 괄호로 묶는다","문장으로 길게 쓴다","꺾은선그래프를 그린다","합계만 쓴다"], answer:0 }
      ]
    }
  ]
},

/* ---------- 금: 복습 + 돌아보기 ---------- */
"kg-cm1-w00d5": {
  intro: "이번 주 낱말을 새 문장으로 마지막 점검해요. 이제 수학 문제의 말이 조금 덜 낯설 거예요.",
  sections: [
    { title: "뜻을 보고 낱말을 쓰세요", type: "fill", items: [
      { type:"fill", prompt:"항에서 문자가 곱해진 횟수.", answer:"차수", accept:["차수"] },
      { type:"fill", prompt:"곱으로 된 식의 괄호를 풀어 하나의 다항식으로 나타냄.", answer:"전개", accept:["전개"] },
      { type:"fill", prompt:"방정식을 참이 되게 하는 미지수의 값. (한 글자)", answer:"근", accept:["근","해"] },
      { type:"fill", prompt:"a + bi의 꼴로 나타내는 수.", answer:"복소수", accept:["복소수"] },
      { type:"fill", prompt:"이차방정식에서 b² − 4ac를 부르는 말.", answer:"판별식", accept:["판별식"] },
      { type:"fill", prompt:"순서를 생각하지 않고 몇 개를 뽑는 것.", answer:"조합", accept:["조합"] },
      { type:"fill", prompt:"수를 직사각형 모양으로 늘어놓고 괄호로 묶은 것.", answer:"행렬", accept:["행렬"] },
      { type:"fill", prompt:"언제나 지켜지는 일정한 규칙.", answer:"법칙", accept:["법칙"] }
    ]},
    { title: "문장을 읽고 알맞은 낱말을 고르세요", type: "choice", items: [
      { type:"mcq", prompt:"답만 쓰지 말고 풀이 과정을 (　)하시오.", options:["설명","판별"], answer:0 },
      { type:"mcq", prompt:"인수정리를 (　)하여 삼차식을 인수분해하였다.", options:["표현","활용"], answer:1 },
      { type:"mcq", prompt:"이 이차방정식의 근이 실근인지 허근인지 (　)하시오.", options:["판별","전개"], answer:0 },
      { type:"mcq", prompt:"그래프를 보고 두 도형이 만나는지 (　)하시오.", options:["연산","판단"], answer:1 },
      { type:"mcq", prompt:"행렬의 덧셈과 곱셈은 행렬의 (　)이다.", options:["연산","성분"], answer:0 },
      { type:"mcq", prompt:"실생활의 판매 상황을 행렬로 (　)해 보자.", options:["표현","판단"], answer:0 },
      { type:"mcq", prompt:"주어진 행렬의 곱셈을 (　)하시오.", options:["설명","수행"], answer:1 },
      { type:"mcq", prompt:"이차함수에서 가장 큰 함숫값을 (　)이라 한다.", options:["최댓값","판별식"], answer:0 }
    ]}
  ],
  quote: { text: "기하학에는 왕도가 없다.", author: "유클리드(전해지는 말)" },
  extras: [
    { id: "review", kind: "plan", title: "📝 돌아보기",
      fields: [ { label: "이번 주 가장 헷갈렸던 낱말", hint: "예: 순열과 조합" },
                { label: "내 말로 뜻을 써 보기", hint: "예: 순열은 순서까지 정하는 것" } ] }
  ]
}

});
