/* 古诗课 · 能拖能点的小画面（12-08 老师：赏析不要一下子给答案；比喻“把什么比作什么、哪里像”要能看见、动起来理解）。
 * 每个函数 (box, ready)：在 box 里画 SVG 和控件；学生动够了调用 ready()，下面的“写下你的发现”才能写。
 * 画面都是示意图，不是写实图。 */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  function S(tag, at, parent) { var e = document.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]); if (parent) parent.appendChild(e); return e; }
  function svg(box, w, h) { var s = S("svg", { viewBox: "0 0 " + w + " " + h, class: "viz" }); box.appendChild(s); return s; }
  function ctl(box, html) { var d = document.createElement("div"); d.className = "vctl"; d.innerHTML = html; box.appendChild(d); return d; }
  function slider(box, label, onv) {
    var d = ctl(box, "<label>" + label + "</label><input type='range' min='0' max='100' value='0'><b class='vv'></b>");
    var r = d.querySelector("input"); r.oninput = function () { onv(+r.value / 100, d.querySelector(".vv")); }; onv(0, d.querySelector(".vv")); return r;
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function mix(c1, c2, t) { var a = c1.match(/\w\w/g).map(function (x) { return parseInt(x, 16); }), b = c2.match(/\w\w/g).map(function (x) { return parseInt(x, 16); }); return "#" + a.map(function (v, i) { return ("0" + Math.round(lerp(v, b[i], t)).toString(16)).slice(-2); }).join(""); }
  function rnd(seed) { return function () { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }; }
  function sheep(g, x, y, cow) {
    if (cow) { S("ellipse", { cx: x, cy: y, rx: 13, ry: 8, fill: "#7a4a2a" }, g); S("rect", { x: x + 9, y: y - 9, width: 8, height: 7, rx: 2, fill: "#5e381f" }, g); S("rect", { x: x - 10, y: y + 5, width: 3, height: 8, fill: "#5e381f" }, g); S("rect", { x: x + 6, y: y + 5, width: 3, height: 8, fill: "#5e381f" }, g); return; }
    S("ellipse", { cx: x, cy: y, rx: 11, ry: 7, fill: "#f6f2ea", stroke: "#cfc6b4" }, g); S("circle", { cx: x + 11, cy: y - 3, r: 4, fill: "#3a3530" }, g);
    S("rect", { x: x - 7, y: y + 5, width: 2.5, height: 7, fill: "#3a3530" }, g); S("rect", { x: x + 5, y: y + 5, width: 2.5, height: 7, fill: "#3a3530" }, g);
  }
  function person(g, x, y, s) { s = s || 1; S("circle", { cx: x, cy: y - 17 * s, r: 3.2 * s, fill: "#3a3530" }, g); S("path", { d: "M" + x + " " + (y - 14 * s) + " l0 " + 9 * s + " M" + x + " " + (y - 5 * s) + " l-3 " + 5 * s + " M" + x + " " + (y - 5 * s) + " l3 " + 5 * s + " M" + (x - 4 * s) + " " + (y - 11 * s) + " l8 0", stroke: "#3a3530", "stroke-width": 1.6 * s, fill: "none" }, g); }

  var V = {};

  /* 天似穹庐，笼盖四野：把毡帐的圆顶放大，直到罩住整片草原 */
  V.dome = function (box, ready) {
    var s = svg(box, 600, 340), done = false;
    S("rect", { x: 0, y: 0, width: 600, height: 340, fill: "#f3efe6" }, s);
    var sky = S("path", { fill: "#9cc3dc", opacity: 0 }, s);
    S("path", { d: "M0 250 Q80 236 160 246 T330 242 T600 248 L600 250 L0 250Z", fill: "#7f8fa0", opacity: .5 }, s);
    S("rect", { x: 0, y: 250, width: 600, height: 90, fill: "#7fa65a" }, s);
    var herd = S("g", {}, s); [[120, 262], [140, 268], [470, 264], [492, 270], [510, 262]].forEach(function (p, i) { sheep(herd, p[0], p[1], i === 1); });
    person(s, 205, 262, 1);
    var walls = S("rect", { x: 272, y: 222, width: 56, height: 28, fill: "#efe6d2", stroke: "#b8a888" }, s);
    var door = S("rect", { x: 294, y: 232, width: 12, height: 18, fill: "#b0643a" }, s);
    var roof = S("path", { fill: "#f7f1e3", stroke: "#b8a888", "stroke-width": 2 }, s);
    var lab = S("g", { opacity: 0 }, s);
    S("text", { x: 300, y: 90, "text-anchor": "middle", "font-size": 22, fill: "#2b4a5e" }, lab).textContent = "天：像毡帐的圆顶";
    S("path", { d: "M22 236 L8 250 M578 236 L592 250", stroke: "#b0643a", "stroke-width": 3 }, lab);
    S("text", { x: 300, y: 300, "text-anchor": "middle", "font-size": 18, fill: "#2f4a20" }, lab).textContent = "四野：被天从四面罩住";
    var cap = ctl(box, "<span class='vcap'>这是一顶穹庐（毡帐、蒙古包）。拖动滑块，把它的圆顶慢慢放大。</span>");
    slider(box, "放大圆顶", function (t, vv) {
      var rx = lerp(28, 300, t), ry = lerp(20, 236, t), by = lerp(222, 250, t);
      roof.setAttribute("d", "M" + (300 - rx) + " " + by + " A" + rx + " " + ry + " 0 0 1 " + (300 + rx) + " " + by + " Z");
      roof.setAttribute("fill", mix("f7f1e3", "9cc3dc", Math.min(1, t * 1.3))); roof.setAttribute("opacity", lerp(1, .85, t));
      walls.setAttribute("opacity", Math.max(0, 1 - t * 3)); door.setAttribute("opacity", Math.max(0, 1 - t * 3));
      lab.setAttribute("opacity", t > .9 ? 1 : 0);
      vv.textContent = t > .9 ? "罩住了！" : "";
      cap.querySelector(".vcap").textContent = t > .9 ? "圆顶的边一直垂到地平线，四面都被罩住。站在草原上，人就在这顶巨大的“帐篷”里。" : "这是一顶穹庐（毡帐、蒙古包）。拖动滑块，把它的圆顶慢慢放大。";
      if (t > .9 && !done) { done = true; ready(); }
    });
  };

  /* 风吹草低见牛羊：风越大，草伏得越低，藏着的牛羊露出来 */
  V.grass = function (box, ready) {
    var s = svg(box, 600, 300), r = rnd(7), done = false;
    S("rect", { x: 0, y: 0, width: 600, height: 300, fill: "#cfe2ee" }, s);
    S("rect", { x: 0, y: 200, width: 600, height: 100, fill: "#8fb46a" }, s);
    var an = S("g", {}, s), pos = [[70, 232, 0], [150, 238, 1], [235, 228, 0], [320, 236, 0], [400, 232, 1], [470, 238, 0], [545, 230, 0]];
    pos.forEach(function (p) { sheep(an, p[0], p[1], p[2]); });
    var blades = [], G = S("g", {}, s);
    for (var i = 0; i < 260; i++) {
      var x = r() * 620 - 10, h = 70 + r() * 45, c = mix("4f7a33", "8bb05a", r());
      var b = S("path", { d: "M" + x + " 300 q" + (r() * 8 - 4) + " " + (-h / 2) + " " + (r() * 6 - 3) + " " + (-h) + " l5 0 q" + (r() * 4) + " " + (h / 2) + " 4 " + h + "Z", fill: c }, G);
      b._x = x; blades.push(b);
    }
    var cap = ctl(box, "<span class='vcap'>草原上的草长得又高又密。拖动滑块，让风吹起来。</span>");
    slider(box, "风", function (t, vv) {
      blades.forEach(function (b, k) { var a = t * (44 + (k % 7) * 3); b.setAttribute("transform", "rotate(" + a + ") scale(1 " + (1 - t * .3) + ")"); b.setAttribute("transform-origin", b._x + " 300"); });
      var n = Math.round(t * pos.length);
      vv.textContent = t > 0 ? "露出来的牛羊：" + n : "";
      G.setAttribute("class", t > .15 ? "sway" : "");
      if (t > .85) cap.querySelector(".vcap").textContent = "风一吹，草伏下去，原来藏在草里的牛羊一下子“现”了出来。";
      if (t > .85 && !done) { done = true; ready(); }
    });
  };

  /* 大漠孤烟直，长河落日圆：一横、一竖、一圆；可以把“直”“孤”“圆”换掉比一比（换掉的是改写，不是原诗） */
  V.desert = function (box, ready) {
    var s = svg(box, 600, 320), tries = {}, done = false;
    var gr = S("linearGradient", { id: "dsk", x1: 0, y1: 0, x2: 0, y2: 1 }, S("defs", {}, s)); S("stop", { offset: 0, "stop-color": "#e9b77a" }, gr); S("stop", { offset: 1, "stop-color": "#f4dcb0" }, gr);
    S("rect", { x: 0, y: 0, width: 600, height: 320, fill: "url(#dsk)" }, s);
    var sun = S("circle", { cx: 440, cy: 178, r: 32, fill: "#e0623a" }, s);
    var cloud = S("path", { d: "M380 175 q20 -22 45 -10 q18 -20 45 -4 q28 -6 30 18 q-60 14 -120 -4z", fill: "#f1e3cc", opacity: 0 }, s);
    S("rect", { x: 0, y: 205, width: 600, height: 115, fill: "#d5a466" }, s);
    S("rect", { x: 0, y: 228, width: 600, height: 12, fill: "#8fb0c0" }, s);
    var smoke = S("g", {}, s);
    function drawSmoke(kind) {
      smoke.innerHTML = "";
      if (kind === "直") S("path", { d: "M150 205 L150 40", stroke: "#6b5d4f", "stroke-width": 5, "stroke-linecap": "round" }, smoke);
      if (kind === "斜") S("path", { d: "M150 205 Q170 140 230 100 T330 60", stroke: "#6b5d4f", "stroke-width": 5, fill: "none", "stroke-linecap": "round" }, smoke);
      if (kind === "多") [90, 130, 160, 200, 250, 300].forEach(function (x, i) { S("path", { d: "M" + x + " 205 q" + (i % 2 ? 8 : -8) + " -40 " + (i % 2 ? -4 : 6) + " -" + (70 + i * 8), stroke: "#6b5d4f", "stroke-width": 3, fill: "none", opacity: .8 }, smoke); });
    }
    var lines = S("g", { opacity: 0 }, s);
    S("path", { d: "M10 206 L590 206", stroke: "#2b4a5e", "stroke-width": 3, "stroke-dasharray": "10 6" }, lines);
    S("path", { d: "M160 205 L160 40", stroke: "#2b4a5e", "stroke-width": 3, "stroke-dasharray": "10 6" }, lines);
    S("circle", { cx: 440, cy: 178, r: 40, stroke: "#2b4a5e", "stroke-width": 3, fill: "none", "stroke-dasharray": "10 6" }, lines);
    [["一横：大漠、长河", 470, 262], ["一竖：孤烟", 178, 70], ["一圆：落日", 440, 128]].forEach(function (t) { S("text", { x: t[1], y: t[2], "font-size": 17, fill: "#2b4a5e", "text-anchor": "middle" }, lines).textContent = t[0]; });
    var verse = ctl(box, "<span class='vcap'></span>");
    var c = ctl(box, "<span class='vlab'>烟：</span><button data-s='直' class='on'>一缕，笔直</button><button data-s='斜'>被风吹斜</button><button data-s='多'>好几缕</button>　<span class='vlab'>日：</span><button data-u='圆' class='on'>圆圆的落日</button><button data-u='遮'>被云遮住</button>　<button data-l='1'>看线条</button>");
    var st = { s: "直", u: "圆" };
    function upd() {
      drawSmoke(st.s); cloud.setAttribute("opacity", st.u === "遮" ? 1 : 0); sun.setAttribute("opacity", st.u === "遮" ? .5 : 1);
      var orig = st.s === "直" && st.u === "圆";
      verse.querySelector(".vcap").innerHTML = orig ? "原诗：<b>大漠孤烟直，长河落日圆。</b>" : "（这是改过的画面，不是原诗。）比一比：和“孤烟直”“落日圆”的感觉一样吗？";
      if (Object.keys(tries).length >= 3 && !done) { done = true; ready(); }
    }
    Array.prototype.forEach.call(c.querySelectorAll("button"), function (b) {
      b.onclick = function () {
        if (b.dataset.l) { var on = lines.getAttribute("opacity") === "1"; lines.setAttribute("opacity", on ? 0 : 1); b.classList.toggle("on", !on); tries.l = 1; upd(); return; }
        var k = b.dataset.s ? "s" : "u"; st[k] = b.dataset[k]; tries[k + st[k]] = 1;
        Array.prototype.forEach.call(c.querySelectorAll("button[data-" + k + "]"), function (x) { x.classList.toggle("on", x === b); }); upd();
      };
    });
    upd();
  };

  /* 征蓬出汉塞，归雁入胡天：断了根的蓬草被风吹走 */
  V.peng = function (box, ready) {
    var s = svg(box, 600, 260), done = false;
    S("rect", { x: 0, y: 0, width: 600, height: 260, fill: "#efd9b4" }, s);
    S("rect", { x: 0, y: 210, width: 600, height: 50, fill: "#c99d63" }, s);
    S("rect", { x: 330, y: 150, width: 26, height: 60, fill: "#8a6a48" }, s); S("rect", { x: 322, y: 144, width: 42, height: 10, fill: "#6e5236" }, s);
    S("text", { x: 343, y: 136, "text-anchor": "middle", "font-size": 15, fill: "#4b3a2a" }, s).textContent = "汉塞";
    S("text", { x: 120, y: 40, "font-size": 15, fill: "#6b5d4f" }, s).textContent = "汉地";
    S("text", { x: 500, y: 40, "font-size": 15, fill: "#6b5d4f" }, s).textContent = "胡天";
    S("path", { d: "M60 210 l0 -14 M56 210 l4 -10 M64 210 l-3 -9", stroke: "#7a5a3a", "stroke-width": 2 }, s);
    var pg = S("g", { transform: "translate(60 196)" }, s), wheel = S("g", {}, pg);
    S("circle", { r: 14, fill: "none", stroke: "#8a6a3a", "stroke-width": 2 }, wheel);
    for (var i = 0; i < 6; i++) S("path", { d: "M" + (Math.cos(i) * 13) + " " + (Math.sin(i) * 13) + " L" + (Math.cos(i + 2.5) * 13) + " " + (Math.sin(i + 2.5) * 13), stroke: "#8a6a3a", "stroke-width": 1.5 }, wheel);
    var geese = S("g", { opacity: 0 }, s);
    [[0, 0], [-16, 8], [-32, 16], [-16, -8], [-32, -16]].forEach(function (p) { S("path", { d: "M" + p[0] + " " + p[1] + " l-8 -4 M" + p[0] + " " + p[1] + " l-8 4", stroke: "#3a3530", "stroke-width": 2 }, geese); });
    var cap = ctl(box, "<span class='vcap'>这是一棵蓬草。秋天，蓬草的根常常被风吹断。点“起风”。</span><button class='vgo'>起风</button>");
    cap.querySelector(".vgo").onclick = function () {
      this.disabled = true; var t0 = performance.now();
      (function f(now) {
        var t = Math.min(1, (now - t0) / 4200), x = 60 + t * 520, y = 196 - Math.abs(Math.sin(t * 9)) * 50 * (1 - t * .3) - t * 70;
        pg.setAttribute("transform", "translate(" + x + " " + y + ")"); wheel.setAttribute("transform", "rotate(" + t * 900 + ")");
        geese.setAttribute("opacity", t > .3 ? 1 : 0); geese.setAttribute("transform", "translate(" + (180 + t * 380) + " " + (70 - t * 30) + ")");
        if (t < 1) requestAnimationFrame(f);
        else { cap.querySelector(".vcap").textContent = "蓬草断了根，被风吹着，飘出汉塞，飘进胡天；它自己作不了主，也回不去。大雁也往胡天飞。"; if (!done) { done = true; ready(); } }
      })(t0);
    };
  };

  /* 一片孤城万仞山：山越高，城越显得小 */
  V.scale = function (box, ready) {
    var s = svg(box, 600, 320), done = false;
    S("rect", { x: 0, y: 0, width: 600, height: 320, fill: "#dfe3e6" }, s);
    var mts = S("g", {}, s);
    S("rect", { x: 0, y: 280, width: 600, height: 40, fill: "#a58a63" }, s);
    var city = S("g", {}, s);
    S("rect", { x: 272, y: 262, width: 56, height: 20, fill: "#c9a46a", stroke: "#7a5a3a" }, city);
    for (var i = 0; i < 7; i++) S("rect", { x: 272 + i * 8, y: 257, width: 5, height: 5, fill: "#c9a46a", stroke: "#7a5a3a" }, city);
    S("text", { x: 300, y: 304, "text-anchor": "middle", "font-size": 15, fill: "#3a2a1a" }, s).textContent = "孤城";
    var ruler = S("text", { x: 560, y: 40, "text-anchor": "end", "font-size": 16, fill: "#3a3530" }, s);
    var cap = ctl(box, "<span class='vcap'>城的大小不会变。拖动滑块，把四周的山堆高。</span>");
    slider(box, "山的高度", function (t, vv) {
      var h = lerp(30, 270, t); mts.innerHTML = "";
      [[40, 1.0], [140, .8], [440, .9], [540, 1.05], [210, .6], [380, .65]].forEach(function (m) { var hh = h * m[1]; S("path", { d: "M" + (m[0] - 90) + " 282 L" + m[0] + " " + (282 - hh) + " L" + (m[0] + 90) + " 282Z", fill: mix("8a8e94", "5c6168", m[1] - .6), opacity: .95 }, mts); if (t > .6) S("path", { d: "M" + (m[0] - 14) + " " + (282 - hh + 24) + " L" + m[0] + " " + (282 - hh) + " L" + (m[0] + 14) + " " + (282 - hh + 24) + "Z", fill: "#f4f4f4" }, mts); });
      ruler.textContent = t > .85 ? "万仞（极高）" : "";
      vv.textContent = "";
      if (t > .85) cap.querySelector(".vcap").textContent = "城还是那么大，可是被万仞高山一围，它显得多小、多孤零零啊。";
      if (t > .85 && !done) { done = true; ready(); }
    });
  };

  /* 春风不度玉门关：春风从东边吹来，到玉门关就停了 */
  V.wind = function (box, ready) {
    var s = svg(box, 600, 260), done = false;
    var gr = S("linearGradient", { id: "sp", x1: 1, y1: 0, x2: 0, y2: 0 }, S("defs", {}, s)); S("stop", { offset: 0, "stop-color": "#9cc96a" }, gr); S("stop", { offset: 1, "stop-color": "#c8dd9a" }, gr);
    S("rect", { x: 0, y: 0, width: 600, height: 260, fill: "#e4dccb" }, s);
    S("rect", { x: 0, y: 200, width: 600, height: 60, fill: "#bfa77e" }, s);
    var green = S("rect", { x: 600, y: 200, width: 0, height: 60, fill: "url(#sp)" }, s);
    S("text", { x: 70, y: 36, "font-size": 15, fill: "#5a4a3a" }, s).textContent = "西 · 关外（孤城）";
    S("text", { x: 520, y: 36, "font-size": 15, fill: "#5a4a3a", "text-anchor": "end" }, s).textContent = "东 · 中原（家乡）";
    S("rect", { x: 228, y: 130, width: 36, height: 72, fill: "#8a6a48" }, s); S("rect", { x: 222, y: 124, width: 48, height: 10, fill: "#6e5236" }, s);
    S("text", { x: 246, y: 116, "text-anchor": "middle", "font-size": 15, fill: "#3a2a1a" }, s).textContent = "玉门关";
    var trees = [];
    [[80, 0], [150, 0], [380, 1], [470, 1], [550, 1]].forEach(function (p) {
      var g = S("g", {}, s); S("path", { d: "M" + p[0] + " 202 l0 -50 M" + p[0] + " 165 q-16 10 -22 32 M" + p[0] + " 160 q16 10 22 32 M" + p[0] + " 155 q-8 18 -10 40 M" + p[0] + " 155 q8 18 10 40", stroke: "#6b5236", "stroke-width": 2, fill: "none" }, g);
      var lv = S("g", { opacity: 0 }, g); for (var k = 0; k < 14; k++) S("ellipse", { cx: p[0] + (k % 5 - 2) * 7, cy: 168 + Math.floor(k / 5) * 9, rx: 2.5, ry: 6, fill: "#6fae4a" }, lv);
      trees.push({ x: p[0], east: p[1], lv: lv });
    });
    var notes = S("text", { x: 60, y: 120, "font-size": 20, fill: "#6b5d4f", opacity: 0 }, s); notes.textContent = "♪ 《折杨柳》";
    var cap = ctl(box, "<span class='vcap'>春天到了，春风从东边吹过来。点“春风吹来”。</span><button class='vgo'>春风吹来</button>");
    cap.querySelector(".vgo").onclick = function () {
      this.disabled = true; var t0 = performance.now();
      (function f(now) {
        var t = Math.min(1, (now - t0) / 3800), edge = lerp(600, 266, Math.min(1, t * 1.15));
        green.setAttribute("x", edge); green.setAttribute("width", 600 - edge);
        trees.forEach(function (tr) { if (tr.east && tr.x > edge) tr.lv.setAttribute("opacity", 1); });
        notes.setAttribute("opacity", t > .8 ? 1 : 0);
        if (t < 1) requestAnimationFrame(f);
        else { cap.querySelector(".vcap").textContent = "春风吹到玉门关就停了：关内杨柳都绿了，关外的柳树还是光秃秃的。守城的人只听得到羌笛吹《折杨柳》。"; if (!done) { done = true; ready(); } }
      })(t0);
    };
  };

  /* 黄沙百战穿金甲：仗打得越多，铁甲磨得越破 */
  V.armor = function (box, ready) {
    var s = svg(box, 600, 300), r = rnd(11), done = false;
    S("rect", { x: 0, y: 0, width: 600, height: 300, fill: "#e8d5ae" }, s);
    var sand = S("g", {}, s);
    for (var i = 0; i < 40; i++) S("circle", { cx: r() * 600, cy: r() * 300, r: 1 + r() * 2, fill: "#b8915a", class: "grain" }, sand);
    var A = S("g", { transform: "translate(230 40)" }, s);
    S("path", { d: "M20 0 L120 0 L140 40 L130 220 L10 220 L0 40Z", fill: "#7d7f82" }, A);
    var plates = [];
    for (var y = 0; y < 8; y++) for (var x = 0; x < 6; x++) { var p = S("rect", { x: 12 + x * 20, y: 20 + y * 24, width: 18, height: 20, rx: 3, fill: "#b9bcbf", stroke: "#6b6e71" }, A); p._th = r(); plates.push(p); }
    var cnt = S("text", { x: 300, y: 290, "text-anchor": "middle", "font-size": 18, fill: "#3a2a1a" }, s);
    var cap = ctl(box, "<span class='vcap'>这是一副金甲（金属的铠甲）。拖动滑块，看看打了很多仗以后它会怎样。</span>");
    slider(box, "打了多少仗", function (t, vv) {
      var n = Math.round(t * 100); cnt.textContent = n ? "已经打了 " + n + " 仗" : "";
      plates.forEach(function (p) { var hole = t > p._th * .9 + .05; p.setAttribute("fill", hole ? "#3a3530" : mix("b9bcbf", "8a7a5a", t)); p.setAttribute("opacity", hole ? .85 : 1); });
      sand.setAttribute("class", t > .1 ? "blow" : "");
      if (t > .95) cap.querySelector(".vcap").textContent = "百战之后，连金属的铠甲都被黄沙磨破了。“穿”，就是磨破。";
      if (t > .95 && !done) { done = true; ready(); }
    });
  };

  /* 孤城遥望玉门关：顺着守城人的目光 */
  V.gaze = function (box, ready) {
    var s = svg(box, 600, 240), done = false;
    S("rect", { x: 0, y: 0, width: 600, height: 240, fill: "#dfe2e4" }, s);
    S("path", { d: "M0 120 L60 60 L120 110 L180 50 L250 120 L330 70 L420 120 L520 80 L600 120 L600 180 L0 180Z", fill: "#c5c9cc" }, s);
    S("rect", { x: 0, y: 180, width: 600, height: 60, fill: "#b39a72" }, s);
    S("rect", { x: 40, y: 150, width: 60, height: 32, fill: "#c9a46a", stroke: "#7a5a3a" }, s); person(s, 82, 150, 1.1);
    S("text", { x: 70, y: 205, "text-anchor": "middle", "font-size": 14, fill: "#3a2a1a" }, s).textContent = "孤城";
    S("rect", { x: 330, y: 160, width: 16, height: 22, fill: "#8a6a48" }, s);
    S("text", { x: 338, y: 205, "text-anchor": "middle", "font-size": 14, fill: "#3a2a1a" }, s).textContent = "玉门关";
    var home = S("g", { opacity: .15 }, s); S("path", { d: "M540 182 l0 -18 l14 -10 l14 10 l0 18z", fill: "#a0522d" }, home);
    S("text", { x: 554, y: 205, "text-anchor": "middle", "font-size": 14, fill: "#3a2a1a" }, home).textContent = "家乡";
    var l1 = S("path", { d: "M86 132 L338 160", stroke: "#b0643a", "stroke-width": 2.5, "stroke-dasharray": "8 6", opacity: 0 }, s);
    var l2 = S("path", { d: "M346 160 L548 166", stroke: "#b0643a", "stroke-width": 2, "stroke-dasharray": "3 6", opacity: 0 }, s);
    var cap = ctl(box, "<span class='vcap'>守城的人站在孤城上。点“顺着他的目光看”。</span><button class='vgo'>顺着他的目光看</button>");
    cap.querySelector(".vgo").onclick = function () {
      this.disabled = true;
      l1.setAttribute("opacity", 1); setTimeout(function () { l2.setAttribute("opacity", 1); home.setAttribute("opacity", .6); }, 1200);
      setTimeout(function () { cap.querySelector(".vcap").textContent = "他望的是玉门关；玉门关再往东，才是看不见的家乡。"; if (!done) { done = true; ready(); } }, 2200);
    };
  };

  window.GK_VIZ = V;
})();
