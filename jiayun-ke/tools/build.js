// 用法：node tools/build.js —— 把 tools/paras.json（课本原文，逐字核对过）填进 lesson-1.src.js，生成 lesson-1.js
const fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../lesson-1.src.js"), "utf8");
const paras = JSON.parse(fs.readFileSync(path.join(__dirname, "paras.json"), "utf8"));
fs.writeFileSync(path.join(__dirname, "../lesson-1.js"), "/* 由 tools/build.js 生成，不要直接改；改 lesson-1.src.js */\n" + src.replace("__PARAS__", JSON.stringify(paras, null, 1)));
console.log("ok", paras.length);
