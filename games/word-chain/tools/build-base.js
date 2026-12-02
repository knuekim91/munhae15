/* 컴퓨터가 쓸 낱말 목록(words-base.js)을 만든다.
   - base-candidates.txt 의 후보와 학습 어휘(vocab.js)를 우리말샘 API로 한 번 더 걸러서
     "표준 일반어 명사"만 남긴다(방언·북한어·옛말·구·속담 제외).
   사용: OPENDICT_KEY=인증키 node games/word-chain/tools/build-base.js  (저장소 맨 위 폴더에서)
   인증키는 파일에 저장하지 않는다. 결과는 .cache-dict.json 에 쌓아 두어 다시 돌릴 때 호출을 줄인다. */
const fs = require("fs"), path = require("path");
const KEY = process.env.OPENDICT_KEY;
if (!KEY) { console.error("OPENDICT_KEY 환경변수가 필요합니다."); process.exit(1); }
const here = __dirname;
const cachePath = path.join(here, ".cache-dict.json");
let cache = {};
try { cache = JSON.parse(fs.readFileSync(cachePath, "utf8")); } catch (e) {}

async function check(w) {
  if (cache[w] !== undefined) return cache[w];
  const u = `https://opendict.korean.go.kr/api/search?key=${KEY}&q=${encodeURIComponent(w)}&req_type=json&num=30&part=word&sort=dict&advanced=y&method=exact&type1=word`;
  for (let a = 0; a < 3; a++) {
    try {
      const r = await fetch(u); const t = await r.text(); const j = JSON.parse(t);
      const items = (j.channel && j.channel.item) || [];
      const ok = items.some(i => {
        const s = Array.isArray(i.sense) ? i.sense[0] : i.sense;
        return String(i.word).replace(/[-^ ]/g, "") === w && s && s.pos === "명사" && s.type === "일반어";
      });
      cache[w] = ok ? 1 : 0;
      return cache[w];
    } catch (e) { await new Promise(r => setTimeout(r, 400 * (a + 1))); }
  }
  return 0;
}
async function pool(items, n, fn) {
  let i = 0; const out = new Array(items.length);
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } }));
  return out;
}

(async () => {
  const cand = fs.readFileSync(path.join(here, "base-candidates.txt"), "utf8").split("\n").filter(l => !/^\s*#/.test(l)).join(" ").split(/\s+/)
    .filter(w => /^[가-힣]{2,6}$/.test(w));
  const baseSet = [...new Set(cand)];
  const vocabSrc = fs.readFileSync(path.join(here, "../vocab.js"), "utf8");
  const vocab = JSON.parse(vocabSrc.slice(vocabSrc.indexOf("[")).replace(/;\s*$/, ""));
  const all = [...new Set([...baseSet, ...vocab.map(v => v.w)])];
  console.log("검사할 낱말", all.length);
  let done = 0;
  await pool(all, 6, async w => { await check(w); if (++done % 200 === 0) { console.log(done); fs.writeFileSync(cachePath, JSON.stringify(cache)); } });
  fs.writeFileSync(cachePath, JSON.stringify(cache));
  const base = baseSet.filter(w => cache[w] === 1).sort();
  const vocabOk = vocab.filter(v => cache[v.w] === 1);
  fs.writeFileSync(path.join(here, "../words-base.js"),
    "/* 자동 생성 — tools/build-base.js (우리말샘으로 걸러 낸 일반 명사 " + base.length + "개) */\nwindow.WC_BASE = " + JSON.stringify(base.join(" ")) + ".split(\" \");\n");
  fs.writeFileSync(path.join(here, "../vocab.js"),
    "/* 자동 생성 — tools/build-vocab.js + build-base.js (학습 어휘 중 표준 일반어 명사 " + vocabOk.length + "개) */\nwindow.WC_VOCAB = " + JSON.stringify(vocabOk) + ";\n");
  const dropped = baseSet.filter(w => cache[w] !== 1);
  console.log("기본 낱말", base.length, "/ 후보", baseSet.length, "· 학습 어휘", vocabOk.length, "/", vocab.length);
  console.log("탈락 예시:", dropped.slice(0, 60).join(" "));
})();
