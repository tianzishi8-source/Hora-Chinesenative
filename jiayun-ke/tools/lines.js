// 列出要录的台词（编号算法和 live.js 一致）。用法：node tools/lines.js > lines.json
const fs = require("fs"), vm = require("vm"), path = require("path");
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../" + (process.argv[2] || "lesson-1.js")), "utf8"), ctx);
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../../ketang/roster.js"), "utf8"), ctx);
const L = ctx.window.LIVE_LESSON, ROSTER = ctx.window.PROJ_ROSTER[L.klass];
function vtext(t) {
  t = (t || "").replace(/（[^）]*）/g, "");
  (L.voiceFix || []).forEach(p => { t = t.split(p[0]).join(p[1]); });
  return t.replace(/[“”‘’「」《》]/g, "").replace(/——/g, "，").replace(/……/g, "，").replace(/\s+/g, "");
}
function hash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return ("0000000" + h.toString(16)).slice(-8); }
const out = [], seen = new Set();
function add(who, text, shown) {
  if (!text) return; const v = vtext(text), h = hash(who + "|" + v);
  if (seen.has(h)) return; seen.add(h); out.push({ who, text: v, shown: shown || text, hash: h });
}
// 屏幕字幕用 say，朗读用 v（有 v 时，编号按 say 算，录 v 的音）
function addStep(who, say, v) {
  const vv = vtext(v || say), h = hash(who + "|" + vtext(say));
  if (seen.has(h)) return; seen.add(h); out.push({ who, text: vv, shown: say, hash: h });
}
L.steps.forEach(st => {
  const alt = st.opt && st.opt.alt;
  [st, alt ? Object.assign({}, st, alt) : null].forEach(s => {
    if (!s) return;
    if (s.say) addStep(s.who || "hy", s.say, s.v);
    if (s.holdSay) add("hy", s.holdSay);
    if (s.judge) s.judge.opts.forEach(o => addStep(o.who || "hy", o.say));
    if (s.scene && s.scene.voice) s.scene.shots.forEach(x => add(s.scene.voice, x.line));
    if (s.vis && s.vis.type === "ask") s.vis.qs.forEach(q => { add("hy", "有同学问" + L.cast[q.who].name + "：" + q.q); q.a.forEach(t => add(q.who, t)); });
  });
});
ROSTER.forEach(n => add("hy", L.sys.invitePre + n + L.sys.inviteSuf));
add("hy", L.sys.tight); add("hy", L.sys.paperDone); add("hy", L.sys.holdRead);
(L.sys.prep || []).forEach(t => add("hy", t));
if (L.sys.pre) add("hy", L.sys.pre);
if (L.cheer) L.cheer.forEach(c => c.go.concat(c.chase, [c.lead]).forEach(t => add(c.who, t)));
if (L.sys.auto) Object.keys(L.sys.auto).forEach(k => add("hy", L.sys.auto[k]));
if (L.doubts) { add("hy", L.doubts.nobody); L.doubts.prepared.forEach(d => d.say.forEach(t => add("hy", t))); ROSTER.forEach(n => add("hy", L.doubts.peerPre + n + L.doubts.peerSuf)); }
// 原文朗读：袁枚的话，文件名 n0、n1……（live.js 用 narr＋段号）
L.paras.forEach((p, i) => { out.push({ who: "narr", text: vtext(p), shown: p, hash: "n" + i }); });
const long = out.filter(x => x.shown.length > 56 && !/^n\d$/.test(x.hash));
if (long.length) console.error("超过56字：", long.map(x => x.shown));
console.log(JSON.stringify(out, null, 1));
