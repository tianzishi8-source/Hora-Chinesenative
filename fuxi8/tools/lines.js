// 自学版（《夜雨寄北》引擎）录音清单：从课文配置收集所有固定台词，算出和引擎一样的文件名（人物|音色|台词 的哈希），
// 输出录音清单和页面用的 lesson-voice.js。改自 zuiweng/tools/lines.js，加了本引擎的 write、xstShang、note、askAuthor 和多篇课文（texts）。
// 用法（课文文件夹里）：node tools/lines.js lesson-xxx.js /tmp/items.json  →  python3 tools/record.py /tmp/items.json voice
const fs = require('fs'), vm = require('vm'), path = require('path');
const ctx = { window: {}, document: {} }; vm.createContext(ctx); vm.runInContext(fs.readFileSync(process.argv[2], 'utf8'), ctx);
const L = ctx.window.LESSON, C = L.cast, lead = C.lead, coach = C.coach || C.lead;
const people = Object.assign({}, C.people);
for (const w in people) { const p = people[w]; if (p.voicesBy) people[w] = Object.assign({}, p, { voices: [].concat(...Object.values(p.voicesBy)) }); }
function vhash(w, v, t) { let h = 0x811c9dc5; const s = w + "|" + v + "|" + t; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, "0"); }
const lines = [];
const BUDDY = ["清弦", "长歌"];
function add(w, t) {
  if (!t || w === "me" || !people[w]) return;
  if (/\{buddy/.test(t)) { BUDDY.forEach(n => add(w, t.replace(/\{buddy(?:\|[^}]*)?\}/g, n))); return; }
  t = String(t).replace(/\{([\w.]+)\|([^}]*)\}/g, (m, p, fb) => fb);
  if (/\{/.test(t)) return;   // 带名字、带作答的台词，没法预录
  lines.push([w, t]);
}
const TEXTS = { main: L.paras }; Object.entries(L.texts || {}).forEach(([k, v]) => { TEXTS[k] = v.paras; });
const REVEAL1 = "参考答案有几份，写法不一样。先对照，看看自己写到了哪几点；再选一份，完整地抄到课本上。";
const REVEAL0 = "对照参考答案，看看自己写到了哪几点。再把参考答案完整地抄到课本上。";
const PXT = g => { const a = g.days[0], b = g.days[g.days.length - 1]; return "第" + (a === b ? a : a + "–" + b) + "天练习"; };
const pxSteps = L.practice ? (L.practice.core || []).concat(Object.values(L.practice.variants || {})).concat(
  [{ t: "say", text: "下面是你自己错过的题。先把原题再做一次，再做一道相似的新题。" }, { t: "say", text: "这一组练习做完了。" }],
  (L.practice.groups || []).flatMap(g => { const w = g.days.length > 1 ? "两" : "一"; return [{ t: "say", text: "这是" + PXT(g) + "。先做基础检测，人人都要做；再做你在这" + w + "天错过的题，每道后面跟一道相似的新题。" }, { t: "say", text: "这" + w + "天你没有错过的题。基础检测做完，这一组练习就完成了。" }]; })) : [];
const days = L.days.map(d => ({ d, steps: d.beats.flatMap(b => b.steps) })).concat([{ d: {}, steps: pxSteps }]);
for (const { d, steps } of days) {
  let cur = d.text || "main";
  add(d.endWho || lead, d.end);
  for (const s of steps) {
    const w = s.who || lead, fb = s.feedbackWho || lead;
    switch (s.t) {
      case "text": cur = s.id; break;
      case "say": add(w, s.text); break;
      case "mc": add(w, s.ask); (s.options || []).forEach(o => add(o.who || fb, o.reply)); break;
      case "write": add(s.who || "lsy", (TEXTS[cur] || [])[s.line]); break;
      case "askAuthor": (s.questions || []).forEach(q => q.a.forEach(l => add(s.who, l))); break;
      case "xstShang": add(s.who || lead, s.revealSay || ((s.refs || []).length > 1 ? REVEAL1 : REVEAL0)); add(s.who || lead, s.short || "再多写一两句：说说你的理由，最好用上原文里的词。"); break;
      case "note": add(s.who || lead, s.text); break;
    }
  }
}
for (const w in C.people) { const p = C.people[w]; if (p.sample && w !== "me") add(w, p.sample); }
Object.entries(C.hello || {}).forEach(([w, t]) => add(w, t));
const sub = L.voiceSub || [];
function fix(t) { let o = t; sub.forEach(([a, b]) => { o = o.split(a).join(b); }); return o !== t ? o : null; }
const items = [], keys = {}, seen = new Set();
for (const [w, t] of lines) {
  for (const v of (people[w].voices || [])) {
    const id = vhash(w, v.id, t); if (seen.has(id)) continue; seen.add(id); keys[id] = 1;
    const say = fix(t);
    items.push(Object.assign({ id, engine: "edge", voice: v.tts, rate: v.rate || "+0%", pitch: v.pitch || "+0Hz", text: t }, say ? { say } : {}));
  }
}
// 范读：每篇诗（narration.prefix＋第几句）
const narr = [["main", L.narration]].concat(Object.entries(L.texts || {}).map(([k, v]) => [k, v.narration]));
narr.forEach(([k, n]) => { if (!n) return; (TEXTS[k] || []).forEach((p, i) => { const say = fix(p); items.push(Object.assign({ id: n.prefix.replace(/^voice\//, "") + i, engine: "edge", voice: n.voice.tts, rate: n.voice.rate || "+0%", pitch: n.voice.pitch || "+0Hz", text: p }, say ? { say } : {})); }); });
fs.writeFileSync(process.argv[3], JSON.stringify(items, null, 1));
fs.writeFileSync(path.join(path.dirname(process.argv[2]), 'lesson-voice.js'), '/* 自动生成（tools/lines.js）：预录台词清单（文件名＝人物|音色|台词 的哈希） */\nwindow.LESSON_VOICE={dir:"voice/",keys:' + JSON.stringify(keys) + '};\n');
const long = lines.filter(([w, t]) => t.length > 56 && !/^参考/.test(t));
console.log('lines', lines.length, 'clips', items.length, 'fixed', items.filter(i => i.say).length, long.length ? '超过56字 ' + long.length : '');
