// 生成 lesson-2.js：原文从 lesson-1.js 复制（一字不改），台词在 lesson-2.src.js。用法：node tools/build-2.js
const fs = require("fs"), vm = require("vm"), path = require("path");
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../lesson-1.js"), "utf8"), ctx);
const src = fs.readFileSync(path.join(__dirname, "../lesson-2.src.js"), "utf8");
if (src.split("__PARAS__").length !== 2) throw new Error("lesson-2.src.js 里要有且只有一处 __PARAS__");
fs.writeFileSync(path.join(__dirname, "../lesson-2.js"), src.replace("__PARAS__", JSON.stringify(ctx.window.LIVE_LESSON.paras)).replace("改台词请改 lesson-2.src.js", "（本文件由 tools/build-2.js 生成，不要直接改）改台词请改 lesson-2.src.js"));
console.log("lesson-2.js 已生成，", ctx.window.LIVE_LESSON.paras.length, "段");
