// 古诗课：列出要录的台词（编号算法和 gk-stu.js 一致）。用法：node tools/lines.js > /tmp/gk-lines.json（两节一起）
const fs = require("fs"), vm = require("vm"), path = require("path");
function vtext(t) { return (t || "").replace(/（[^）]*）/g, "").replace(/[“”‘’「」《》]/g, "").replace(/——/g, "，").replace(/……/g, "，").replace(/\s+/g, ""); }
function hash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return ("0000000" + h.toString(16)).slice(-8); }
const out = [], seen = new Set();
function add(who, text) { if (!text) return; const v = vtext(text), h = hash(who + "|" + v); if (seen.has(h)) return; seen.add(h); out.push({ who, text: v, shown: text, hash: h }); }
["lesson-1.js", "lesson-2.js"].forEach(f => {
  const ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", f), "utf8"), ctx);
  ctx.window.GK_LESSON.steps.forEach(s => {
    if (s.t === "say") add(s.who || "hy", s.text);
    else if (s.t === "end") add("hy", s.text);
    else if (s.say) add(s.who || "hy", s.say);
  });
});
process.stdout.write(JSON.stringify(out, null, 1));
