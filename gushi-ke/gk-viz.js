/* 古诗课 · 能拖能点的小画面（12-08 老师：赏析不要一下子给答案；比喻“把什么比作什么、哪里像”要能看见、动起来理解）。
 * 每个函数 (box, ready)：在 box 里画 SVG 和控件；学生动够了调用 ready()，下面的“写下你的发现”才能写。
 * 画面都是示意图，不是写实图。12-08 起图片用老师在 GPT 出的图（img/），见《出图提示词_古诗课研学》。 */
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
  // 12-08 老师出图后：画面里的东西都换成 GPT 画的图（img/ob-*.webp、img/gs-*.webp），代码只负责动
  function IM(name, at, parent) { at.href = "img/" + name + ".webp"; if (!at.preserveAspectRatio) at.preserveAspectRatio = "xMidYMid meet"; return S("image", at, parent); }
  function back(s, name, w, h) { return IM(name, { x: 0, y: 0, width: w, height: h, preserveAspectRatio: "xMidYMid slice" }, s); }
  function grp(parent, ox, oy) { return S("g", { style: "transform-box:fill-box;transform-origin:" + (ox || "center") + " " + (oy || "bottom") }, parent); }

  /* 天似穹庐，笼盖四野：把毡帐的圆顶放大，直到罩住整片草原 */
  V.dome = function (box, ready) {
    var s = svg(box, 600, 338), done = false, H = 181;
    back(s, "gs-grass", 600, 338);
    var herd = S("g", {}, s);
    [["ob-sheep", 92, 236, 34], ["ob-sheep", 128, 244, 30], ["ob-cow", 470, 232, 44], ["ob-sheep", 515, 246, 32]].forEach(function (a) { IM(a[0], { x: a[1], y: a[2], width: a[3], height: a[3] }, herd); });
    var dome = S("path", { fill: "#bfe0f5", "fill-opacity": 0, stroke: "#fff", "stroke-width": 3, "stroke-dasharray": "8 6", opacity: 0 }, s);
    var yg = S("g", {}, s), yurt = IM("ob-yurt", { x: 255, y: H - 2, width: 90, height: 67 }, yg);
    var lab = S("g", { opacity: 0 }, s);
    S("text", { x: 300, y: 70, "text-anchor": "middle", "font-size": 22, fill: "#1f3f56", stroke: "#fff", "stroke-width": 4, "paint-order": "stroke" }, lab).textContent = "天：像毡帐的圆顶";
    S("text", { x: 300, y: 318, "text-anchor": "middle", "font-size": 18, fill: "#24431a", stroke: "#fff", "stroke-width": 4, "paint-order": "stroke" }, lab).textContent = "四野：被天从四面罩住";
    S("path", { d: "M18 " + (H - 16) + " L6 " + H + " M582 " + (H - 16) + " L594 " + H, stroke: "#b0643a", "stroke-width": 4 }, lab);
    var cap = ctl(box, "<span class='vcap'>草原上有一顶穹庐（毡帐、蒙古包）。拖动滑块，把它的圆顶慢慢放大。</span>");
    slider(box, "放大圆顶", function (t, vv) {
      var rx = lerp(45, 300, t), ry = lerp(30, 172, t);
      dome.setAttribute("d", "M" + (300 - rx) + " " + H + " A" + rx + " " + ry + " 0 0 1 " + (300 + rx) + " " + H);
      dome.setAttribute("opacity", Math.min(1, t * 3)); dome.setAttribute("fill-opacity", lerp(0, .28, t));
      var k = lerp(1, 4.2, Math.min(1, t * 1.6)), w = 90 * k, h = 67 * k;
      yurt.setAttribute("x", 300 - w / 2); yurt.setAttribute("y", H + 20 - h); yurt.setAttribute("width", w); yurt.setAttribute("height", h);
      yurt.setAttribute("opacity", Math.max(0, 1 - t * 1.6));
      lab.setAttribute("opacity", t > .9 ? 1 : 0);
      vv.textContent = t > .9 ? "罩住了！" : "";
      cap.querySelector(".vcap").textContent = t > .9 ? "圆顶放大到边缘一直垂到地平线，四面都被罩住——天就像这样一顶巨大的“帐篷”。" : "草原上有一顶穹庐（毡帐、蒙古包）。拖动滑块，把它的圆顶慢慢放大。";
      if (t > .9 && !done) { done = true; ready(); }
    });
  };

  /* 风吹草低见牛羊：风越大，草伏得越低，藏着的牛羊露出来 */
  V.grass = function (box, ready) {
    var s = svg(box, 600, 300), done = false;
    back(s, "gs-grass", 600, 338);
    var an = S("g", {}, s), pos = [["ob-sheep", 40, 186, 46], ["ob-cow", 120, 178, 62], ["ob-sheep", 215, 190, 42], ["ob-sheep", 300, 184, 48], ["ob-cow", 380, 176, 62], ["ob-sheep", 470, 190, 42], ["ob-sheep", 535, 184, 46]];
    pos.forEach(function (p) { IM(p[0], { x: p[1], y: p[2], width: p[3], height: p[3] }, an); });
    var rows = [];
    [[300, 150], [300, 140], [300, 128], [300, 118]].forEach(function (r, i) {
      var g = grp(s, "left", "bottom");
      for (var x = -60 + i * 45; x < 660; x += 220) IM("ob-grass", { x: x, y: r[0] - r[1], width: 240, height: r[1], preserveAspectRatio: "none" }, g);
      rows.push(g);
    });
    var cap = ctl(box, "<span class='vcap'>草原上的草长得又高又密。拖动滑块，让风吹起来。</span>");
    slider(box, "风", function (t, vv) {
      rows.forEach(function (g, i) { g.style.transform = "skewX(" + (-t * (34 + i * 3)) + "deg) scaleY(" + (1 - t * (.5 - i * .03)) + ")"; });
      vv.textContent = t > 0 ? "露出来的牛羊：" + Math.round(t * pos.length) : "";
      if (t > .85) cap.querySelector(".vcap").textContent = "风一吹，草伏下去，原来藏在草里的牛羊一下子“现”了出来。";
      if (t > .85 && !done) { done = true; ready(); }
    });
  };

  /* 大漠孤烟直，长河落日圆：一横、一竖、一圆；可以把“直”“孤”“圆”换掉比一比（换掉的是改写，不是原诗） */
  V.desert = function (box, ready) {
    var s = svg(box, 600, 320), tries = {}, done = false;
    var df = S("defs", {}, s), gr = S("linearGradient", { id: "dsk", x1: 0, y1: 0, x2: 0, y2: 1 }, df); S("stop", { offset: 0, "stop-color": "#f0a865" }, gr); S("stop", { offset: 1, "stop-color": "#f7d9a8" }, gr);
    var gg = S("linearGradient", { id: "dgd", x1: 0, y1: 0, x2: 0, y2: 1 }, df); S("stop", { offset: 0, "stop-color": "#e2b277" }, gg); S("stop", { offset: 1, "stop-color": "#c48a4e" }, gg);
    S("rect", { x: 0, y: 0, width: 600, height: 320, fill: "url(#dsk)" }, s);
    var sun = IM("ob-sun", { x: 400, y: 140, width: 80, height: 80 }, s);
    var cloud = S("g", { opacity: 0 }, s); S("path", { d: "M370 182 q20 -26 50 -12 q20 -24 52 -6 q32 -6 34 22 q-70 16 -136 -4z", fill: "#f3e6d2" }, cloud); S("path", { d: "M384 168 q18 -18 40 -8 q16 -16 40 -2", stroke: "#fff", "stroke-width": 3, fill: "none", opacity: .6 }, cloud);
    S("rect", { x: 0, y: 205, width: 600, height: 115, fill: "url(#dgd)" }, s);
    S("rect", { x: 0, y: 226, width: 600, height: 14, fill: "#9fbccb" }, s); S("rect", { x: 418, y: 228, width: 44, height: 10, fill: "#f2a46a", opacity: .7 }, s);
    var smoke = S("g", {}, s);
    function drawSmoke(kind) {
      smoke.innerHTML = "";
      if (kind === "直") IM("ob-smoke-straight", { x: 138, y: 40, width: 18, height: 168, preserveAspectRatio: "none" }, smoke);
      if (kind === "斜") IM("ob-smoke-bent", { x: 136, y: 70, width: 170, height: 145 }, smoke);
      if (kind === "多") [70, 120, 170, 220, 270, 320].forEach(function (x, i) { IM("ob-smoke-bent", { x: x, y: 110 + (i % 3) * 10, width: 90, height: 100 }, smoke); });
    }
    var lines = S("g", { opacity: 0 }, s), L = { stroke: "#1f3f56", "stroke-width": 3, "stroke-dasharray": "10 6", fill: "none" };
    S("path", Object.assign({ d: "M10 206 L590 206" }, L), lines); S("path", Object.assign({ d: "M147 205 L147 40" }, L), lines); S("circle", Object.assign({ cx: 440, cy: 180, r: 46 }, L), lines);
    [["一横：大漠、长河", 470, 272], ["一竖：孤烟", 175, 70], ["一圆：落日", 440, 124]].forEach(function (t) { S("text", { x: t[1], y: t[2], "font-size": 17, fill: "#1f3f56", "text-anchor": "middle", stroke: "#fff", "stroke-width": 4, "paint-order": "stroke" }, lines).textContent = t[0]; });
    var verse = ctl(box, "<span class='vcap'></span>");
    var c = ctl(box, "<span class='vlab'>烟：</span><button data-s='直' class='on'>一缕，笔直</button><button data-s='斜'>被风吹斜</button><button data-s='多'>好几缕</button>　<span class='vlab'>日：</span><button data-u='圆' class='on'>圆圆的落日</button><button data-u='遮'>被云遮住</button>　<button data-l='1'>看线条</button>");
    var st = { s: "直", u: "圆" };
    function upd() {
      drawSmoke(st.s); cloud.setAttribute("opacity", st.u === "遮" ? 1 : 0); sun.setAttribute("opacity", st.u === "遮" ? .35 : 1);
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
    var s = svg(box, 600, 300), done = false;
    back(s, "gs-road", 600, 338);
    IM("ob-city", { x: 300, y: 168, width: 90, height: 56 }, s);
    var t1 = S("text", { x: 345, y: 160, "text-anchor": "middle", "font-size": 16, fill: "#4b3a2a", stroke: "#fff", "stroke-width": 4, "paint-order": "stroke" }, s); t1.textContent = "汉塞";
    S("text", { x: 70, y: 40, "font-size": 16, fill: "#4b3a2a", stroke: "#fff", "stroke-width": 4, "paint-order": "stroke" }, s).textContent = "汉地";
    S("text", { x: 520, y: 40, "font-size": 16, fill: "#4b3a2a", stroke: "#fff", "stroke-width": 4, "paint-order": "stroke" }, s).textContent = "胡天";
    var pg = S("g", { transform: "translate(60 250)" }, s), wheel = S("g", {}, pg);
    IM("ob-peng", { x: -26, y: -26, width: 52, height: 52 }, wheel);
    var geese = IM("ob-geese", { x: 0, y: 0, width: 110, height: 100, opacity: 0 }, s);
    var cap = ctl(box, "<span class='vcap'>这是一团蓬草。秋天，蓬草的根常常被风吹断。点“起风”。</span><button class='vgo'>起风</button>");
    cap.querySelector(".vgo").onclick = function () {
      this.disabled = true; var t0 = performance.now();
      (function f(now) {
        var t = Math.min(1, (now - t0) / 4500), x = 60 + t * 520, y = 250 - Math.abs(Math.sin(t * 9)) * 60 * (1 - t * .3) - t * 110;
        pg.setAttribute("transform", "translate(" + x + " " + y + ")"); wheel.setAttribute("transform", "rotate(" + t * 900 + ")");
        geese.setAttribute("opacity", t > .25 ? 1 : 0); geese.setAttribute("x", 100 + t * 330); geese.setAttribute("y", 110 - t * 30);
        if (t < 1) requestAnimationFrame(f);
        else { cap.querySelector(".vcap").textContent = "蓬草断了根，被风吹着，飘出汉塞，飘进胡天；它自己作不了主，也回不去。大雁也往胡天飞。"; if (!done) { done = true; ready(); } }
      })(t0);
    };
  };

  /* 一片孤城万仞山：山越高，城越显得小 */
  V.scale = function (box, ready) {
    var s = svg(box, 600, 320), done = false;
    var gr = S("linearGradient", { id: "ssk", x1: 0, y1: 0, x2: 0, y2: 1 }, S("defs", {}, s)); S("stop", { offset: 0, "stop-color": "#b9cfe0" }, gr); S("stop", { offset: 1, "stop-color": "#eef0ea" }, gr);
    S("rect", { x: 0, y: 0, width: 600, height: 320, fill: "url(#ssk)" }, s);
    var mts = [];
    [[-30, 1.0], [70, .82], [400, .9], [490, 1.05], [150, .62], [330, .66]].forEach(function (m) { mts.push({ el: IM("ob-mountain", { x: m[0], y: 0, width: 150, height: 10, preserveAspectRatio: "none" }, s), k: m[1] }); });
    S("rect", { x: 0, y: 280, width: 600, height: 40, fill: "#c7a77a" }, s);
    IM("ob-city", { x: 268, y: 248, width: 64, height: 40 }, s);
    S("text", { x: 300, y: 308, "text-anchor": "middle", "font-size": 15, fill: "#3a2a1a" }, s).textContent = "孤城";
    var ruler = S("text", { x: 585, y: 30, "text-anchor": "end", "font-size": 16, fill: "#3a3530", stroke: "#fff", "stroke-width": 4, "paint-order": "stroke" }, s);
    var cap = ctl(box, "<span class='vcap'>城的大小不会变。拖动滑块，把四周的山堆高。</span>");
    slider(box, "山的高度", function (t, vv) {
      var h = lerp(40, 275, t);
      mts.forEach(function (m) { var hh = h * m.k; m.el.setAttribute("height", hh); m.el.setAttribute("y", 284 - hh); });
      ruler.textContent = t > .85 ? "万仞（极高）" : ""; vv.textContent = "";
      if (t > .85) cap.querySelector(".vcap").textContent = "城还是那么大，可是被万仞高山一围，它显得多小、多孤零零啊。";
      if (t > .85 && !done) { done = true; ready(); }
    });
  };

  /* 春风不度玉门关：春风从东边吹来，到玉门关就停了 */
  V.wind = function (box, ready) {
    var s = svg(box, 600, 280), done = false;
    var gr = S("linearGradient", { id: "sp", x1: 1, y1: 0, x2: 0, y2: 0 }, S("defs", {}, s)); S("stop", { offset: 0, "stop-color": "#9cc96a" }, gr); S("stop", { offset: 1, "stop-color": "#c8dd9a" }, gr);
    S("rect", { x: 0, y: 0, width: 600, height: 280, fill: "#e6e1d4" }, s);
    S("rect", { x: 0, y: 215, width: 600, height: 65, fill: "#c4ad84" }, s);
    var green = S("rect", { x: 600, y: 215, width: 0, height: 65, fill: "url(#sp)" }, s);
    S("text", { x: 20, y: 30, "font-size": 15, fill: "#5a4a3a" }, s).textContent = "西 · 关外（孤城）";
    S("text", { x: 580, y: 30, "font-size": 15, fill: "#5a4a3a", "text-anchor": "end" }, s).textContent = "东 · 关内（往家乡去）";
    IM("ob-city", { x: 205, y: 160, width: 96, height: 60 }, s);
    S("text", { x: 253, y: 152, "text-anchor": "middle", "font-size": 15, fill: "#3a2a1a", stroke: "#fff", "stroke-width": 4, "paint-order": "stroke" }, s).textContent = "玉门关";
    var trees = [];
    [[30, 0], [120, 0], [350, 1], [440, 1], [520, 1]].forEach(function (p) {
      var g = S("g", {}, s);
      IM("ob-willow-bare", { x: p[0], y: 120, width: 96, height: 100 }, g);
      var gn = IM("ob-willow-green", { x: p[0], y: 120, width: 96, height: 100, opacity: 0 }, g);
      trees.push({ x: p[0] + 48, east: p[1], gn: gn });
    });
    var notes = S("text", { x: 60, y: 92, "font-size": 18, fill: "#6b5d4f", opacity: 0, stroke: "#fff", "stroke-width": 4, "paint-order": "stroke" }, s); notes.textContent = "♪ 羌笛：《折杨柳》";
    var cap = ctl(box, "<span class='vcap'>春天到了，春风从东边吹过来。点“春风吹来”。</span><button class='vgo'>春风吹来</button>");
    cap.querySelector(".vgo").onclick = function () {
      this.disabled = true; var t0 = performance.now();
      (function f(now) {
        var t = Math.min(1, (now - t0) / 3800), edge = lerp(600, 300, Math.min(1, t * 1.15));
        green.setAttribute("x", edge); green.setAttribute("width", 600 - edge);
        trees.forEach(function (tr) { if (tr.east) tr.gn.setAttribute("opacity", Math.max(0, Math.min(1, (600 - edge - (600 - tr.x)) / 60 + 1))); });
        notes.setAttribute("opacity", t > .8 ? 1 : 0);
        if (t < 1) requestAnimationFrame(f);
        else { cap.querySelector(".vcap").textContent = "春风吹到玉门关就停了：关内杨柳都绿了，关外的柳树还是光秃秃的。守城的人只听得到羌笛吹《折杨柳》。"; if (!done) { done = true; ready(); } }
      })(t0);
    };
  };

  /* 黄沙百战穿金甲：仗打得越多，铁甲磨得越破 */
  V.armor = function (box, ready) {
    var s = svg(box, 600, 300), r = rnd(11), done = false;
    back(s, "gs-snow", 600, 338);
    S("rect", { x: 0, y: 0, width: 600, height: 300, fill: "#e8d5ae", opacity: .35 }, s);
    var aNew = IM("ob-armor-new", { x: 225, y: 18, width: 150, height: 260 }, s), aOld = IM("ob-armor-worn", { x: 225, y: 18, width: 150, height: 260, opacity: 0 }, s);
    var sand = S("g", {}, s);
    for (var i = 0; i < 46; i++) S("circle", { cx: r() * 600, cy: r() * 300, r: 1 + r() * 2.2, fill: "#b8915a", class: "grain" }, sand);
    var cnt = S("text", { x: 300, y: 294, "text-anchor": "middle", "font-size": 18, fill: "#3a2a1a", stroke: "#fff", "stroke-width": 4, "paint-order": "stroke" }, s);
    var cap = ctl(box, "<span class='vcap'>这是一副金甲（金属的铠甲）。拖动滑块，看看打了很多仗以后它会怎样。</span>");
    slider(box, "打了多少仗", function (t, vv) {
      var n = Math.round(t * 100); cnt.textContent = n ? "已经打了 " + n + " 仗" : "";
      aOld.setAttribute("opacity", Math.min(1, t * 1.15)); aNew.setAttribute("opacity", Math.max(0, 1 - t * 1.15));
      sand.setAttribute("class", t > .1 ? "blow" : "");
      if (t > .95) cap.querySelector(".vcap").textContent = "百战之后，连金属的铠甲都被黄沙磨破了。“穿”，就是磨破。";
      if (t > .95 && !done) { done = true; ready(); }
    });
  };

  /* 孤城遥望玉门关：顺着守城人的目光 */
  V.gaze = function (box, ready) {
    var s = svg(box, 600, 300), done = false;
    back(s, "gs-snow", 600, 338);
    IM("ob-guard", { x: 150, y: 130, width: 40, height: 110 }, s);
    S("text", { x: 120, y: 290, "text-anchor": "middle", "font-size": 15, fill: "#3a2a1a", stroke: "#fff", "stroke-width": 4, "paint-order": "stroke" }, s).textContent = "孤城";
    IM("ob-city", { x: 420, y: 176, width: 34, height: 22 }, s);
    S("text", { x: 437, y: 170, "text-anchor": "middle", "font-size": 14, fill: "#3a2a1a", stroke: "#fff", "stroke-width": 4, "paint-order": "stroke" }, s).textContent = "玉门关";
    var home = S("g", { opacity: 0 }, s);
    S("text", { x: 560, y: 150, "text-anchor": "middle", "font-size": 15, fill: "#7a3a1a", stroke: "#fff", "stroke-width": 4, "paint-order": "stroke" }, home).textContent = "家乡 →";
    var l1 = S("path", { d: "M172 146 L432 186", stroke: "#f2c14e", "stroke-width": 3, "stroke-dasharray": "8 6", opacity: 0 }, s);
    var l2 = S("path", { d: "M454 184 L560 160", stroke: "#f2c14e", "stroke-width": 2.5, "stroke-dasharray": "3 6", opacity: 0 }, s);
    var cap = ctl(box, "<span class='vcap'>守城的人站在孤城上。点“顺着他的目光看”。</span><button class='vgo'>顺着他的目光看</button>");
    cap.querySelector(".vgo").onclick = function () {
      this.disabled = true;
      l1.setAttribute("opacity", 1); setTimeout(function () { l2.setAttribute("opacity", 1); home.setAttribute("opacity", 1); }, 1200);
      setTimeout(function () { cap.querySelector(".vcap").textContent = "他望的是玉门关；玉门关再往东，才是看不见的家乡。"; if (!done) { done = true; ready(); } }, 2200);
    };
  };

  window.GK_VIZ = V;
})();
