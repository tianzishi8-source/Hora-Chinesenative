// 用法：node tools/build.js —— 把 tools/paras.json（课本原文，逐字核对过）填进 lesson-1.src.js，
// 按“课间休息”那一步切成两个课时：lesson-1.js（第1课时）、lesson-2.js（第2课时）。
const fs = require("fs"), path = require("path"), vm = require("vm");
const src = fs.readFileSync(path.join(__dirname, "../lesson-1.src.js"), "utf8");
const paras = JSON.parse(fs.readFileSync(path.join(__dirname, "paras.json"), "utf8"));
const code = src.replace("__PARAS__", JSON.stringify(paras));
const ctx = { window: {} }; vm.runInNewContext(code, ctx);
const L = ctx.window.LIVE_LESSON;
const sentSrc = code.slice(code.indexOf("window.LIVE_SENT"));
const cut = L.steps.findIndex(s => s.vis && s.vis.text === "课间休息");
if (cut < 0) throw new Error("找不到课间休息");
const split = L.steps[cut + 1].sec; // 第2课时从这个环节开始
const one = JSON.parse(JSON.stringify(L)), two = JSON.parse(JSON.stringify(L));
// 第1课时：到“课间休息”为止，这一步改成下课
one.steps = L.steps.slice(0, cut + 1).map(s => JSON.parse(JSON.stringify(s)));
const last = one.steps[one.steps.length - 1];
delete last.hold; delete last.tip;
last.say = "第一课时就到这里。下一课时，贾芸要去见全府最难对付的人：凤姐。下课！";
last.vis = { type: "end" };
last.stu = { type: "wait", prompt: "第一课时结束。下一课时：贾芸去见凤姐。" };
one.secs = L.secs.slice(0, split); one.total = 2400;
one.title = "贾芸谋差 · 第1课时"; one.liveTitle = "《贾芸谋差》第1课时";
// 第2课时：从“送礼见凤姐”开始，环节编号从 0 重排
two.steps = L.steps.slice(cut + 1).map(s => { const t = JSON.parse(JSON.stringify(s)); t.sec -= split; return t; });
two.steps[0].vis = two.steps[0].vis || { type: "title" };
two.steps[0].say = "上课！上一课时，贾芸手里有了倪二的银子。第二天一早，他做了什么？";
two.secs = L.secs.slice(split); two.total = 2400;
two.id = L.id + "-2"; two.title = "贾芸谋差 · 第2课时"; two.liveTitle = "《贾芸谋差》第2课时";
two.stuUrl = "jiayun-ke/xue.html?d=2"; two.startBg = "jy-giftbox.webp";
for (const [n, X] of [[1, one], [2, two]]) {
  fs.writeFileSync(path.join(__dirname, "../lesson-" + n + ".js"),
    "/* 由 tools/build.js 生成，不要直接改；改 lesson-1.src.js */\nwindow.LIVE_LESSON = " + JSON.stringify(X, null, 1) + ";\n" + sentSrc);
  console.log("lesson-" + n, X.steps.length, "steps", X.secs.map(s => s.name).join("/"));
}
