/* 학습 어휘(data/content/w*.js의 words)를 끝말잇기용 vocab.js 로 뽑아 낸다.
   사용: node games/word-chain/tools/build-vocab.js  (저장소 맨 위 폴더에서)
   학습 콘텐츠가 바뀌면 다시 실행하세요. */
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.resolve(__dirname, "../../..");
const dir = path.join(root, "data/content");
const sandbox = { window: {}, console };
sandbox.window.DAY_CONTENT = {};
vm.createContext(sandbox);
for (const f of fs.readdirSync(dir).filter(f => /^w\d+\.js$/.test(f)).sort()) {
  const code = fs.readFileSync(path.join(dir, f), "utf8");
  vm.runInContext(code + "\n;this.__dc = (typeof DAY_CONTENT!=='undefined'?DAY_CONTENT:window.DAY_CONTENT);", sandbox);
}
const dc = sandbox.__dc || sandbox.window.DAY_CONTENT;
const map = new Map();
for (const k of Object.keys(dc)) {
  const d = dc[k];
  for (const w of (d.words || [])) {
    const term = String(w.term || "").replace(/\s/g, "");
    if (!/^[가-힣]{2,7}$/.test(term)) continue;
    if (!map.has(term)) map.set(term, { w: term, d: String(w.definition || "").trim(), h: String(w.hanja || "") });
  }
}
const list = [...map.values()];
const out = "/* 자동 생성 — tools/build-vocab.js (학습 어휘 " + list.length + "개) */\nwindow.WC_VOCAB = " + JSON.stringify(list) + ";\n";
fs.writeFileSync(path.join(__dirname, "../vocab.js"), out);
console.log("vocab", list.length, "keys", Object.keys(dc).length);
