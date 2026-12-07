/* 课堂版投屏引擎（AI 主讲＋助教老师＋学生设备同步）。课件写在 lesson.js（window.LIVE_LESSON）。 */
(function () {
  var L = window.LIVE_LESSON, V = window.LIVE_VOICE || {}, S = window.LIVE_SYNC;
  var ROSTER = (window.PROJ_ROSTER || {})[L.klass] || [];
  var $ = function (s) { return document.querySelector(s); };
  var steps = L.steps;

  /* ---------- 读音与录音编号（和 tools/lines.js 一致） ---------- */
  function vtext(t) {
    t = (t || "").replace(/（[^）]*）/g, "");
    (L.voiceFix || []).forEach(function (p) { t = t.split(p[0]).join(p[1]); });
    return t.replace(/[“”‘’「」《》]/g, "").replace(/——/g, "，").replace(/……/g, "，").replace(/\s+/g, "");
  }
  function hash(s) { var h = 0x811c9dc5; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return ("0000000" + h.toString(16)).slice(-8); }
  function key(who, text) { return hash(who + "|" + vtext(text)); }
  function dur(who, text) { var d = V[key(who, text)]; return (d || Math.max(1.5, vtext(text).length / 4.2)) / ((typeof SET !== "undefined" && SET.rate) || 1); }

  /* ---------- 声音 ---------- */
  var SET = { vol: 1.8, rate: 1.0, amb: 0.15, pvVoice: false, auto: true };
  try { Object.assign(SET, JSON.parse(localStorage.getItem("hora-live-set") || "{}")); } catch (e) {}
  function saveSet() { try { localStorage.setItem("hora-live-set", JSON.stringify(SET)); } catch (e) {} }
  var AC = null, master = null, ambEl = null, voiceOn = false, ambName = null, ambMuted = false, PREVIEW = false;
  function audioOut() {
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      if (AC.state === "suspended") AC.resume();
      if (!master) {
        master = AC.createGain(); var comp = AC.createDynamicsCompressor();
        comp.threshold.value = -14; comp.knee.value = 8; comp.ratio.value = 6; comp.attack.value = 0.004; comp.release.value = 0.2;
        master.connect(comp); comp.connect(AC.destination);
      }
      master.gain.value = SET.vol;
      return master;
    } catch (e) { return null; }
  }
  function playClip(src, rate) {
    return new Promise(function (res) {
      var a = new Audio(src); a.volume = 1;
      a.playbackRate = rate || 1; a.preservesPitch = true; a.mozPreservesPitch = true; a.webkitPreservesPitch = true;
      var out = audioOut();
      var node = null;
      if (out) { try { node = AC.createMediaElementSource(a); node.connect(out); } catch (e) {} }
      var done = false, fin = function () { if (!done) { done = true; try { node && node.disconnect(); } catch (e) {} res(); } };
      a.onended = fin; a.onerror = function () { setTimeout(fin, 300); };
      cur.audio = a;
      a.play().catch(function () { setTimeout(fin, 300); });
    });
  }
  var flapIv = null;
  function flap(who, on) {   // 说话时张嘴、闭嘴交替
    clearInterval(flapIv); flapIv = null;
    var c = L.cast[who], el = document.querySelector("#c-" + who + " img");
    if (!c || !c.talk || !el || !el.dataset.base) return;
    if (!on) { el.src = el.dataset.base; return; }
    var open = false;
    flapIv = setInterval(function () { open = !open && Math.random() > 0.15; el.src = open ? c.talk : el.dataset.base; }, 150);
  }
  function speak(who, text) {
    var k = key(who, text);
    voiceOn = true; ambLevel(); flap(who, true);
    var p = V[k] ? playClip("voice/" + k + ".mp3", SET.rate) : new Promise(function (r) { setTimeout(r, dur(who, text) * 1000 / SET.rate); });
    return p.then(function () { voiceOn = false; ambLevel(); flap(who, false); });
  }
  function setAmb(name) {
    if (name === undefined || name === ambName) return;
    ambName = name;
    if (ambEl) { var old = ambEl; fade(old, 0, 800, function () { old.pause(); }); ambEl = null; }
    if (!name || name === "off" || !L.amb[name]) return;
    ambEl = new Audio(L.amb[name]); ambEl.loop = name !== "water"; ambEl.volume = 0; ambEl.play().catch(function () {});
    ambLevel();
  }
  function ambLevel() { if (ambEl) fade(ambEl, ambMuted ? 0 : (voiceOn ? SET.amb * 0.4 : SET.amb), 400); }
  function fade(a, to, ms, cb) {
    var from = a.volume, t0 = Date.now();
    clearInterval(a._f);
    a._f = setInterval(function () { var k = Math.min(1, (Date.now() - t0) / ms); a.volume = Math.max(0, Math.min(1, from + (to - from) * k)); if (k >= 1) { clearInterval(a._f); cb && cb(); } }, 50);
  }
  function tick(hot) {
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      var o = AC.createOscillator(), g = AC.createGain();
      o.frequency.value = hot ? 1180 : 880; o.type = "sine";
      g.gain.setValueAtTime(hot ? 0.12 : 0.06, AC.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + 0.08);
      o.connect(g); g.connect(AC.destination); o.start(); o.stop(AC.currentTime + 0.09);
    } catch (e) {}
  }
  function chime() {
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      [660, 990].forEach(function (f, i) {
        var o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + i * 0.18;
        o.frequency.value = f; g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
        o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + 0.62);
      });
    } catch (e) {}
  }

  /* ---------- 课堂状态 ---------- */
  var PKEY = "hora-live-progress-" + L.id;
  var sid = null, answers = [], joined = {}, invited = {}, skipped = {}, decided = {}, mood = [];
  var t0 = null, idx = -1, cur = { token: 0 }, paused = false;
  var lastDiff = {};
  function now() { return t0 ? (Date.now() - t0) / 1000 : 0; }
  function mmss(s) { var neg = s < 0; s = Math.abs(Math.round(s)); return (neg ? "-" : "") + Math.floor(s / 60) + ":" + ("0" + s % 60).slice(-2); }
  var secEnd = []; (function () { var a = 0; L.secs.forEach(function (x) { a += x.s; secEnd.push(a); }); })();

  function latestBy(qid) {   // 每人最后一次作答
    var m = {};
    answers.forEach(function (a) { if (a.qid === qid) m[a.student] = a; });
    return m;
  }

  /* ---------- 顶栏 ---------- */
  function drawTop() {
    var sec = idx >= 0 ? steps[idx].sec : 0;
    $("#prog").innerHTML = L.secs.map(function (x, i) { return '<span class="' + (i < sec ? "done" : i === sec ? "on" : "") + '">' + x.name + "</span>"; }).join("");
    $("#clock").innerHTML = "已上 <b>" + mmss(now()) + "</b> ／ " + mmss(L.total);
    var left = secEnd[sec] - now();
    $("#seccd").className = left < 0 ? "over" : "";
    $("#seccd").innerHTML = (left < 0 ? "本环节超时 <b>" + mmss(-left) + "</b>" : "本环节还剩 <b>" + mmss(left) + "</b>");
  }
  setInterval(function () { if (t0) drawTop(); }, 500);

  /* ---------- 画面 ---------- */
  var bgOn = 1;
  function setBg(img) {
    if (!img) return;
    var a = $("#bg"), b = $("#bg2"), show = bgOn === 1 ? b : a, hide = bgOn === 1 ? a : b;
    show.style.backgroundImage = "url(" + L.img + img + ")"; show.style.opacity = 1; hide.style.opacity = 0; bgOn = bgOn === 1 ? 2 : 1;
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var vis = null;
  function drawVis(v) {
    if (v) vis = v;
    v = vis; if (!v) return;
    document.body.classList.toggle("dark", v.type === "dark");
    $("#mood").classList.toggle("wide", v.type === "mood");
    var h = "";
    if (v.type === "title") h = '<div class="pane title">' + L.title + "<small>唐 · " + L.author + "</small></div>";
    else if (v.type === "big") h = '<div class="pane big' + (v.core ? " core" : "") + '">' + esc(v.text) + (v.small ? '<span class="sm">' + esc(v.small) + "</span>" : "") + "</div>";
    else if (v.type === "cards") h = '<div class="pane cards' + (v.big ? " wide" : "") + '">' + v.cards.map(function (c, k) { return '<div class="card' + (v.on === k ? (v.bad ? " on bad" : " on") : "") + '"><b>' + c[0] + "</b><i>" + c[1] + "</i></div>"; }).join("") + "</div>";
    else if (v.type === "text") h = '<div class="pane text' + (v.hl ? "" : " all") + '">' + L.paras.map(function (p, i) { return '<p class="' + (v.hl && v.hl.indexOf(i) >= 0 ? "on" : "") + (v.now === i ? " now" : "") + '">' + p + "</p>"; }).join("") + "</div>";
    else if (v.type === "quote") h = '<div class="pane quote">' + v.lines.map(function (x) { return "<div>" + esc(x) + "</div>"; }).join("") + "</div>";
    else if (v.type === "know") h = '<div class="pane"><div class="know"><b>' + esc(v.k) + "</b>" + v.lines.map(function (x) { return "<span>" + esc(x) + "</span>"; }).join("") + "</div></div>";
    else if (v.type === "img") h = '<div class="pane imgbox"><img src="' + L.img + v.img + '">' + (v.cap ? '<div class="cap">' + esc(v.cap) + "</div>" : "") + "</div>";
    else if (v.type === "wall") {
      var m = latestBy(v.qid), ks = Object.keys(m);
      h = '<div class="pane board"><div class="qhead">' + esc(v.text) + '</div><div class="wall">' + ks.map(function (k) { return "<div>" + esc(m[k].txt || m[k].choice) + "</div>"; }).join("") + '</div><div class="count">已提交 ' + ks.length + " ／ " + Math.max(Object.keys(joined).length, ks.length) + "</div></div>";
    } else if (v.type === "dist") {
      var mm = latestBy(v.qid), st = stepOf(v.qid), opts = (st && st.stu && st.stu.opts) || [], cnt = {}, tot = 0;
      Object.keys(mm).forEach(function (k) { var c = mm[k].choice; cnt[c] = (cnt[c] || 0) + 1; tot++; });
      h = '<div class="pane board"><div class="qhead">' + esc(v.text) + '</div><div class="dist">' + opts.map(function (o) {
        var n = cnt[o] || 0; return '<div class="bar"><span class="lb">' + esc(o) + '</span><span class="tr"><span class="fl" style="width:' + (tot ? n / tot * 100 : 0) + '%"></span></span><span class="n">' + n + "</span></div>";
      }).join("") + "</div>";
      if (v.quotes) h += '<div class="quotes">' + Object.keys(mm).filter(function (k) { return mm[k].txt; }).slice(0, 6).map(function (k) { return "<div>“" + esc(mm[k].txt) + "”</div>"; }).join("") + "</div>";
      h += '<div class="count">已提交 ' + tot + " ／ " + Math.max(Object.keys(joined).length, tot) + "</div></div>";
    } else if (v.type === "mood") h = "";
    else if (v.type === "list") h = '<div class="pane list">' + v.items.slice(0, v.n).map(function (x, i) { return "<div><b>" + (i + 1) + "</b>" + esc(x) + "</div>"; }).join("") + "</div>";
    else if (v.type === "path") h = '<div class="pane path">' + v.items.map(function (x, i) { return (i ? "<i>→</i>" : "") + "<div>" + esc(x) + "</div>"; }).join("") + "</div>";
    else if (v.type === "end") h = '<div class="pane end">下 课</div>';
    $("#stage").innerHTML = h;
    document.body.classList.toggle("textv", v.type === "text");
    var pane = $("#stage .text");
    if (pane) { var fs = 2.4, sg = $("#stage"); pane.style.fontSize = fs + "vw"; while ((pane.scrollHeight > sg.clientHeight || pane.scrollWidth > sg.clientWidth + 2) && fs > 1.1) { fs -= 0.05; pane.style.fontSize = fs + "vw"; } }
    fitStage();
  }
  // 12-07：中间这一栏的高度＝顶栏下沿到对话框上沿；内容放不下就整体缩小，不压对话框
  function fitStage() {
    var sg = $("#stage"), sb = $("#sub"); if (!sg) return;
    var vh = window.innerHeight / 100, top = 8.5 * vh;
    var bottom = (sb && sb.className !== "empty" && sb.offsetHeight) ? sb.getBoundingClientRect().top - 1.4 * vh : window.innerHeight - 3 * vh;
    sg.style.height = Math.max(20 * vh, bottom - top) + "px";
    var pane = $("#stage .text");
    if (pane) { var fs = 2.4; pane.style.fontSize = "2.4vw"; while ((pane.scrollHeight > sg.clientHeight || pane.scrollWidth > sg.clientWidth + 2) && fs > 1.0) { fs -= 0.05; pane.style.fontSize = fs + "vw"; } }
    Array.prototype.forEach.call(sg.children, function (c) {
      c.style.scale = ""; c.style.maxHeight = "none"; var need = Math.max(c.offsetHeight, c.scrollHeight), w = c.offsetWidth, k = Math.min(1, (sg.clientHeight - 4) / need, (sg.clientWidth + 2) / w);
      if (k < 0.999) { c.style.transformOrigin = "center center"; c.style.scale = Math.max(0.45, k).toFixed(3); }   // 用 scale 属性，不和入场动画的 transform 打架
    });
  }
  window.addEventListener("resize", fitStage);
  function stepOf(qid) { for (var i = 0; i < steps.length; i++) if (steps[i].stu && steps[i].stu.qid === qid) return steps[i]; return null; }
  function drawMood() {
    if (!mood.length) { $("#mood").innerHTML = ""; return; }
    $("#mood").innerHTML = '<div class="hd">他的心情</div>' + mood.map(function (m) { return '<div class="' + (/凄|寒/.test(m) ? "cold" : "") + '">' + m + "</div>"; }).join("");
  }
  function cast(who) {
    ["hy", "qx", "cg"].forEach(function (w) {
      var el = $("#c-" + w); if (!el) return;
      el.className = "who " + (w === who ? "talk" : (w === "hy" ? "idle" : (who === "qx" || who === "cg" ? "gone" : "gone")));
    });
  }
  function sub(who, text) {
    if (!who || !text) { $("#sub").className = "empty"; fitStage(); return; }
    $("#sub").className = "";
    $("#sub").innerHTML = '<div class="nm">' + L.cast[who].name + '</div><div class="ln">' + esc(text) + "</div>";
    fitStage();
  }

  /* ---------- 同步给学生 ---------- */
  var pushQ = null, lastState = {};
  var liveOn = false, endedOn = false;   // 投屏点了课前阅读／课前准备／开始上课才算“正在上课”，弦歌首页据此把学生推进课堂
  function goLive() { if (!PREVIEW) { liveOn = true; push(); } }
  function push(extra) {
    if (!sid) return;
    var st = steps[idx] || {};
    lastState = Object.assign({ live: liveOn, ended: endedOn, title: L.liveTitle || L.title, stuUrl: L.stuUrl || "", i: idx, sec: st.sec, stu: curStu, turn: null, left: null, at: Date.now() }, extra || {});
    clearTimeout(pushQ);
    pushQ = setTimeout(function () { S.setState(sid, idx, lastState); }, 60);
  }
  var curStu = { type: "wait", prompt: "等待上课。" };

  /* ---------- 选人 ---------- */
  function pool() { var j = Object.keys(joined); return j.length ? j : ROSTER.slice(); }
  function pick(inv) {
    var cand = pool().filter(function (n) { return !invited[n]; });
    if (!cand.length) { invited = {}; cand = pool(); }
    if (inv.from) {
      var m = latestBy(inv.from), a = cand.filter(function (n) { return m[n]; });
      if (a.length) cand = a;
    }
    if (inv.diff) {
      var md = latestBy(inv.diff), prev = lastDiff[inv.diff];
      var b = cand.filter(function (n) { return md[n] && (!prev || md[n].choice !== prev); });
      if (b.length) cand = b; else { var c = cand.filter(function (n) { return md[n]; }); if (c.length) cand = c; }
    }
    var name = cand[Math.floor(Math.random() * cand.length)];
    invited[name] = 1;
    if (inv.diff) { var x = latestBy(inv.diff)[name]; if (x) lastDiff[inv.diff] = x.choice; }
    return name;
  }

  /* ---------- 计时 ---------- */
  var timer = null;
  function startTimer(s, tense, onEnd) {
    stopTimer();
    var end = Date.now() + s * 1000, total = s, el = tense ? $("#tense") : $("#ntimer"), lastSec = -1;
    el.classList.add("on");
    var C = 2 * Math.PI * 47;
    if (tense) { var c = $("#tense circle"); c.style.strokeDasharray = C; }
    timer = { end: end, tense: tense, onEnd: onEnd, el: el };
    push({ left: s, timerTense: !!tense });
    function upd() {
      var left = Math.max(0, (timer.end - Date.now()) / 1000), sec = Math.ceil(left);
      if (tense) {
        $("#tense b").textContent = sec; $("#tense").classList.toggle("hot", sec <= 10);
        $("#tense circle").style.strokeDashoffset = C * (1 - left / total);
        if (sec !== lastSec && sec > 0) { tick(sec <= 10); if (sec <= 10) setTimeout(function () { tick(true); }, 480); }
      } else el.textContent = "⏱ " + mmss(left);
      lastSec = sec;
      if (left <= 0) { var cb = timer.onEnd; stopTimer(); chime(); cb && cb(); }
    }
    timer.iv = setInterval(upd, 250); upd();
  }
  function stopTimer() { if (timer) { clearInterval(timer.iv); timer.el.classList.remove("on", "hot"); $("#tense").classList.remove("hot"); timer = null; } }
  function addTime(s) { if (timer) { timer.end += s * 1000; push({ left: Math.round((timer.end - Date.now()) / 1000), timerTense: timer.tense }); } }

  /* ---------- 时间管理：可跳过的步骤 ---------- */
  function est(st) {
    var d = 0.6;
    if (st.say) d += dur(st.who || "hy", st.say);
    if (st.invite) d += 2.5;
    if (st.timer) d += st.timer.s;
    if (st.wait) d += st.wait;
    if (st.read) d += st.read.length * 14;
    if (st.scene) d += 18;
    if (st.judge) d += 12;
    return d;
  }
  function projected(from) { var s = now(); for (var i = from; i < steps.length; i++) { var o = steps[i].opt; if (o && (skipped[o.key])) continue; s += est(steps[i]); } return s; }
  function askSkip(st) {
    return new Promise(function (res) {
      var d = $("#tight"); $("#tightName").textContent = "建议留到课后：" + st.opt.name;
      d.classList.add("on"); var left = 10, done = false;
      function fin(skip) { if (done) return; done = true; clearInterval(iv); d.classList.remove("on"); res(skip); }
      $("#tightGo").onclick = function () { fin(false); }; $("#tightSkip").onclick = function () { fin(true); };
      var iv = setInterval(function () { left--; $("#tightCd").textContent = left + " 秒后按建议跳过"; if (left <= 0) fin(true); }, 1000);
      $("#tightCd").textContent = "10 秒后按建议跳过";
      speak("hy", L.sys.tight);
    });
  }
  function judge(st) {
    return new Promise(function (res) {
      var d = $("#judge"); $("#judgeQ").textContent = st.say;
      $("#judgeBt").innerHTML = st.judge.opts.map(function (o, i) { return '<button data-i="' + i + '">' + esc(o.label) + "</button>"; }).join("");
      d.classList.add("on");
      Array.prototype.forEach.call($("#judgeBt").querySelectorAll("button"), function (b) {
        b.onclick = function () { d.classList.remove("on"); res(st.judge.opts[+b.dataset.i]); };
      });
    });
  }

  /* ---------- 运行一步 ---------- */
  function wait(ms, tk) { return new Promise(function (r) { setTimeout(function () { r(); }, ms); }); }
  function alive(tk) { return tk === cur.token; }
  function holdFor(tip) {
    $("#ctrl").classList.add("need");
    if (tip) { $("#tip").textContent = "助教老师：" + tip; $("#tip").classList.add("on"); }
    $("#waitBar").classList.add("on");
    return new Promise(function (r) { cur.release = function () { $("#waitBar").classList.remove("on"); r(); }; });
  }

  async function run(i) {
    if (i < 0 || i >= steps.length) return;
    if (PREVIEW) return pv(i);
    var tk = ++cur.token; idx = i;
    if (cur.audio) { try { cur.audio.pause(); } catch (e) {} }
    stopTimer(); $("#invite").classList.remove("on"); $("#judge").classList.remove("on"); $("#tight").classList.remove("on");
    $("#ctrl").classList.remove("need"); $("#tip").classList.remove("on"); cur.release = null;
    document.body.classList.remove("scene", "sdim"); $("#cap").innerHTML = ""; $("#waitBar").classList.remove("on");
    var st = steps[i];
    try { localStorage.setItem(PKEY, JSON.stringify({ idx: i, t0: t0, at: Date.now(), inv: Object.keys(invited) })); } catch (e) {}
    // 可跳过的步骤：按实际用时判断
    if (st.opt) {
      if (skipped[st.opt.key]) { return next(); }
      if (!decided[st.opt.key]) {
        decided[st.opt.key] = 1;
        if (projected(i) > L.total + 20) {
          var sk = await askSkip(st); if (!alive(tk)) return;
          if (sk) {
            if (st.opt.alt) st = Object.assign({}, st, st.opt.alt);
            else { skipped[st.opt.key] = 1; return next(); }
          }
        }
      }
    }
    if (st.bg) setBg(st.bg);
    if (st.amb !== undefined) setAmb(st.amb);
    if (st.mood) { mood.push(st.mood); drawMood(); }
    if (st.vis && st.vis.type === "end") endedOn = true;
    if (st.vis) drawVis(st.vis);
    if (st.stu) curStu = st.stu;
    drawTop(); push();

    if (st.invite) {
      var name = pick(st.invite);
      showInvite(name, st);
      cast("hy"); sub("hy", L.sys.invitePre + name + L.sys.inviteSuf + st.say);
      push({ turn: name, turnPrompt: st.say + (st.timer ? "（限时 " + st.timer.s + " 秒）" : ""), stu: curStu });
      await speak("hy", L.sys.invitePre + name + L.sys.inviteSuf); if (!alive(tk)) return;
      await speak("hy", st.say); if (!alive(tk)) return;
      ambMuted = true; ambLevel();
    } else if (st.say && !st.judge) {
      cast(st.who); sub(st.who, st.say);
      await speak(st.who, st.say); if (!alive(tk)) return;
    }
    if (st.scene) { await playScene(st.scene, tk); if (!alive(tk)) return; }
    if (st.read) {
      for (var r = 0; r < st.read.length; r++) {
        var p = st.read[r]; drawVis({ type: "text", hl: null, now: p });
        sub(null); cast(null);
        await playClip(L.narr + p + ".mp3", 1); if (!alive(tk)) return;
      }
      drawVis({ type: "text", hl: null });
    }
    if (st.judge) {
      cast("hy"); sub("hy", st.say);
      var jp = judge(st);
      await speak("hy", st.say); if (!alive(tk)) return;
      var o = await jp; if (!alive(tk)) return;
      sub("hy", o.say); await speak("hy", o.say); if (!alive(tk)) return;
    }
    // 等全班读：先由主讲老师请助教老师读完点继续
    if (st.hold && SET.auto) { await speak("hy", L.sys.holdRead); if (!alive(tk)) return; }
    if (st.timer) {
      var how = await new Promise(function (r) {
        startTimer(st.timer.s, st.timer.tense, function () { r("time"); });
        if (st.hold) holdFor(st.tip).then(function () { r("click"); });
        else { cur.release = function () { r("click"); }; $("#ctrl").classList.remove("need"); }
      });
      if (!alive(tk)) return;
      // 写在书上、纸上的任务：时间到不自动往下，请助教老师看过再点继续
      if (st.paper && how === "time") {
        if (SET.auto) { sub("hy", L.sys.paperDone); cast("hy"); await speak("hy", L.sys.paperDone); if (!alive(tk)) return; }
        await holdFor("大家都完成了，点“继续”。"); if (!alive(tk)) return;
      }
      if (st.hold && how === "time") { await holdFor(st.tip); if (!alive(tk)) return; }
    } else if (st.wait) { await wait(st.wait * 1000); if (!alive(tk)) return; }
    else if (st.hold) { await holdFor(st.tip); if (!alive(tk)) return; }
    // 关掉自动播放时：每一步都等助教老师点继续
    if (!SET.auto) { await holdFor("点“继续”进入下一步。"); if (!alive(tk)) return; }
    if (ambMuted) { ambMuted = false; ambLevel(); }
    await wait(450); if (!alive(tk)) return;
    next();
  }
  function inviteInfo(st) {
    var act = /朗读|读一读/.test(st.say) ? "朗读" : "发言";
    var n = st.invite.of > 1 ? "（第 " + st.invite.k + "／" + st.invite.of + " 位）" : "";
    return act + n + (st.timer ? "　限时 " + st.timer.s + " 秒" : "");
  }
  function sceneShot(sc, k) {
    var sh = sc.shots[k]; setBg(sh.img);
    $("#cap").innerHTML = '<div class="ln">' + esc(sh.line) + "</div>";
  }
  async function playScene(sc, tk) {
    document.body.classList.add("scene"); document.body.classList.toggle("sdim", !!sc.dim);
    cast(null); sub(null); $("#stage").innerHTML = ""; vis = null;
    if (sc.amb) setAmb(sc.amb);
    var lens = sc.shots.map(function (x) { return x.line.length; }), tot = lens.reduce(function (a, b) { return a + b; }, 0), acc = 0;
    var cuts = lens.map(function (l) { var c = acc / tot; acc += l; return c; }), shown = -1;
    sceneShot(sc, 0); shown = 0;
    var p = playClip(L.narr + sc.para + ".mp3", 1), a = cur.audio;
    var iv = setInterval(function () {
      if (!a || !a.duration) return;
      var f = a.currentTime / a.duration, k = 0;
      for (var j = 0; j < cuts.length; j++) if (f >= cuts[j] - 0.02) k = j;
      if (k !== shown) { shown = k; sceneShot(sc, k); }
    }, 200);
    await p; clearInterval(iv);
    await wait(1200);
    document.body.classList.remove("scene", "sdim"); $("#cap").innerHTML = "";
  }
  function showInvite(name, st) {
    $("#inviteName").textContent = name; $("#inviteInfo").textContent = inviteInfo(st); $("#invite").classList.add("on");
    $("#reroll").onclick = function () { delete invited[name]; var n2 = pick(st.invite); run2invite(n2, st); };
  }
  async function run2invite(name, st) {   // 换一位：只重念名字
    var tk = cur.token;
    $("#inviteName").textContent = name;
    push({ turn: name, turnPrompt: st.say, stu: curStu });
    sub("hy", L.sys.invitePre + name + L.sys.inviteSuf + st.say);
    await speak("hy", L.sys.invitePre + name + L.sys.inviteSuf);
    if (!alive(tk)) return;
    if (timer) { timer.end = Date.now() + st.timer.s * 1000; push({ turn: name, turnPrompt: st.say, left: st.timer.s, timerTense: timer.tense }); }
  }
  function next() { if (idx < steps.length - 1) run(idx + 1); }
  function prev() { if (PREVIEW) { if (idx > 0) pv(idx - 1); return; } if (idx > 0) { var j = idx - 1; while (j > 0 && !steps[j].say && !steps[j].read) j--; run(j); } }

  /* ---------- 助教控制 ---------- */
  function release() { if (PREVIEW) { if (idx < steps.length - 1) pv(idx + 1); return; } if (cur.release) { var r = cur.release; cur.release = null; stopTimer(); r(); } else next(); }
  function bindCtrl() {
    $("#bNext").onclick = release;
    $("#bPrev").onclick = prev;
    $("#bAdd").onclick = function () { addTime(30); };
    $("#bPause").onclick = function () {
      if (!cur.audio) return;
      if (cur.audio.paused) { cur.audio.play(); $("#bPause").textContent = "暂停"; } else { cur.audio.pause(); $("#bPause").textContent = "接着说"; }
    };
    function fullToggle() {
      if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
      else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () {});
    }
    $("#bFull").onclick = fullToggle; $("#startFull").onclick = fullToggle;
    document.addEventListener("fullscreenchange", function () { var t = document.fullscreenElement ? "退出全屏" : "全屏"; $("#bFull").textContent = t; $("#startFull").textContent = t; });
    $("#bJump").onclick = function () {
      $("#jumpBt").innerHTML = L.secs.map(function (x, n) { return '<button data-n="' + n + '">' + (n + 1) + " " + x.name + "</button>"; }).join("") + '<button class="alt" data-n="-1">取消</button>';
      $("#jumpDlg").classList.add("on");
      Array.prototype.forEach.call($("#jumpBt").querySelectorAll("button"), function (b) {
        b.onclick = function () {
          $("#jumpDlg").classList.remove("on"); var n = +b.dataset.n; if (n < 0) return;
          for (var i = 0; i < steps.length; i++) if (steps[i].sec === n) { if (PREVIEW) pv(i); else run(i); break; }
        };
      });
    };
    document.addEventListener("keydown", function (e) {
      if (e.target.tagName === "INPUT") return;
      if (e.key === " " || e.key === "ArrowRight") { e.preventDefault(); release(); }
      if (e.key === "ArrowLeft") prev();
    });
  }

  /* ---------- 设置：音量、语速、背景音 ---------- */
  function bindSet() {
    var d = $("#setDlg");
    function show() {
      $("#sAuto").checked = SET.auto !== false;
      $("#sVol").value = Math.round(SET.vol * 100); $("#sRate").value = Math.round(SET.rate * 100); $("#sAmb").value = Math.round(SET.amb * 100); $("#sPv").checked = !!SET.pvVoice;
      lab(); d.classList.add("on");
    }
    function lab() { $("#lVol").textContent = $("#sVol").value + "%"; $("#lRate").textContent = ($("#sRate").value / 100).toFixed(2) + " 倍"; $("#lAmb").textContent = $("#sAmb").value + "%"; }
    ["sVol", "sRate", "sAmb"].forEach(function (id) { $("#" + id).oninput = function () {
      SET.vol = $("#sVol").value / 100; SET.rate = $("#sRate").value / 100; SET.amb = $("#sAmb").value / 100;
      if (master) master.gain.value = SET.vol; if (cur.audio) cur.audio.playbackRate = SET.rate; ambLevel(); lab(); saveSet();
    }; });
    $("#sPv").onchange = function () { SET.pvVoice = $("#sPv").checked; saveSet(); };
    $("#sAuto").onchange = function () { SET.auto = $("#sAuto").checked; saveSet(); };
    $("#sTry").onclick = function () { speak("hy", steps[0].say); };
    $("#sClose").onclick = function () { d.classList.remove("on"); };
    $("#bSet").onclick = show; $("#startSet").onclick = show;
  }

  /* ---------- 预览审课：不计时，逐步快速看每个画面 ---------- */
  var pvTimes = [];
  function pvSamples() {
    var smp = L.samples || {}, rows = [], id = 1;
    Object.keys(smp).forEach(function (q) {
      smp[q].forEach(function (x, j) {
        var nm = ROSTER[j % ROSTER.length] || ("同学" + j);
        rows.push(Array.isArray(x) ? { id: id++, qid: q, student: nm, choice: x[0], txt: x[1] } : { id: id++, qid: q, student: nm, choice: x, txt: x });
      });
    });
    return rows;
  }
  function pvLast(i, f) { for (var j = i; j >= 0; j--) { var v = f(steps[j]); if (v !== undefined && v !== null) return v; } return null; }
  function pv(i) {
    idx = i; var st = steps[i]; cur.token++;
    if (cur.audio) { try { cur.audio.pause(); } catch (e) {} }
    stopTimer(); ["#invite", "#judge", "#tight"].forEach(function (s) { $(s).classList.remove("on"); }); $("#tip").classList.remove("on");
    setBg(pvLast(i, function (s) { return s.bg; }) || "xst-path.webp");
    mood = []; for (var j = 0; j <= i; j++) if (steps[j].mood) mood.push(steps[j].mood); drawMood();
    var v = pvLast(i, function (s) { return s.read ? { type: "text", hl: null } : (s.scene ? { type: "none" } : s.vis); }) || { type: "title" };
    drawVis(v);
    document.body.classList.remove("scene", "sdim"); $("#cap").innerHTML = "";
    if (st.scene) {
      document.body.classList.add("scene"); document.body.classList.toggle("sdim", !!st.scene.dim);
      $("#cap").innerHTML = st.scene.shots.map(function (x) { return '<div class="ln">' + esc(x.line) + "</div>"; }).join("");
      setBg(st.scene.shots[0].img);
    }
    curStu = pvLast(i, function (s) { return s.stu; }) || { type: "wait" };
    var who = st.invite || st.judge ? "hy" : st.who;
    cast(st.scene ? null : (who || null));
    if (st.invite) {
      var name = ROSTER[i % ROSTER.length];
      showInvite(name, st); sub("hy", L.sys.invitePre + name + L.sys.inviteSuf + st.say);
    } else if (st.say) sub(st.who, st.say); else sub(null);
    if (st.judge) {
      $("#judgeQ").textContent = st.say;
      $("#judgeBt").innerHTML = st.judge.opts.map(function (o) { return '<button title="' + esc(o.say) + '">' + esc(o.label) + "</button>"; }).join("");
      Array.prototype.forEach.call($("#judgeBt").querySelectorAll("button"), function (b, k) { b.onclick = function () { sub("hy", st.judge.opts[k].say); }; });
      $("#judge").classList.add("on");
    }
    if (st.timer) {
      var el = st.timer.tense ? $("#tense") : $("#ntimer"); el.classList.add("on");
      if (st.timer.tense) $("#tense b").textContent = st.timer.s; else el.textContent = "⏱ " + mmss(st.timer.s);
    }
    if (st.tip) { $("#tip").textContent = "助教老师：" + st.tip; $("#tip").classList.add("on"); }
    if (st.opt) { $("#tip").textContent = "可跳过：" + st.opt.name + "（时间紧时系统会建议跳过）"; $("#tip").classList.add("on"); }
    // 顶栏：按计划时间
    var sec = st.sec;
    $("#prog").innerHTML = L.secs.map(function (x, k) { return '<span class="' + (k < sec ? "done" : k === sec ? "on" : "") + '">' + x.name + "</span>"; }).join("");
    $("#clock").innerHTML = "预览　第 <b>" + (i + 1) + "</b> ／ " + steps.length + " 步　约 " + mmss(pvTimes[i]);
    $("#seccd").innerHTML = "本环节计划 <b>" + mmss(L.secs[sec].s) + "</b>";
    // 目录高亮、学生设备
    Array.prototype.forEach.call(document.querySelectorAll("#pvList div"), function (d, k) { d.classList.toggle("on", k === i); if (k === i) d.scrollIntoView({ block: "nearest" }); });
    var u = curStu;
    $("#pvStu").innerHTML = "<b>学生设备：</b>" + ({ wait: "看投屏", read: "读原文", input: "输入", choice: "点选", choicetext: "点选＋输入", timer: "倒计时（写、画、说在纸上或口头）", path: "去自学版按钮" }[u.type] || u.type) +
      (u.prompt ? "<br>" + esc(u.prompt) : "") + (u.opts ? "<br>选项：" + u.opts.map(esc).join("／") : "") + (u.frame ? "<br>句框：" + esc(u.frame) : "") +
      (st.invite ? "<br><i>被点到的同学设备上：轮到你了</i>" : "");
    if (SET.pvVoice) {
      if (st.invite) speak("hy", L.sys.invitePre + ROSTER[i % ROSTER.length] + L.sys.inviteSuf).then(function () { if (idx === i) speak("hy", st.say); });
      else if (st.say) speak(st.who || "hy", st.say);
      else if (st.scene) playClip(L.narr + st.scene.para + ".mp3", 1);
    }
  }
  function startPreview() {
    PREVIEW = true; answers = pvSamples();
    var t = 0; pvTimes = steps.map(function (s) { var a = t; t += est(s); return a; });
    $("#start").style.display = "none"; $("#pv").classList.add("on"); document.body.classList.add("preview");
    $("#pvList").innerHTML = steps.map(function (s, k) {
      var tag = (s.invite ? "【点名】" : "") + (s.judge ? "【判断】" : "") + (s.timer && s.timer.tense ? "【限时" + s.timer.s + "秒】" : "") + (s.opt ? "【可跳过】" : "") + (s.read ? "【范读】" : "");
      var w = s.say ? (L.cast[s.invite || s.judge ? "hy" : (s.who || "hy")].name + "：" + s.say) : (s.read ? "范读全文" : s.scene ? "【情景】第" + (s.scene.para + 1) + "段：画面＋原文朗读＋环境音" : "（画面）");
      return '<div data-i="' + k + '"><em>' + (k + 1) + "　" + L.secs[s.sec].name + "</em>" + tag + esc(w) + "</div>";
    }).join("");
    Array.prototype.forEach.call(document.querySelectorAll("#pvList div"), function (d) { d.onclick = function () { pv(+d.dataset.i); }; });
    $("#pvHide").onclick = function () { $("#pv").classList.toggle("min"); };
    try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {}
    pv(0);
  }

  /* ---------- 学生作答进来 ---------- */
  function onAns(a) {
    if (PREVIEW) return;
    if (answers.some(function (x) { return x.id === a.id; })) return;
    answers.push(a);
    if (a.qid === "_join") { joined[a.student] = 1; drawJoin(); return; }
    if (vis && (vis.type === "wall" || vis.type === "dist") && vis.qid === a.qid) drawVis();
    var st = steps[idx];
    if (timer && st && st.stu && st.stu.qid === a.qid && !st.invite) {
      var n = Object.keys(joined).length, got = Object.keys(latestBy(a.qid)).length;
      if (n > 0 && got >= n && timer.end - Date.now() > 4000) { timer.end = Date.now() + 3000; push({ left: 3, timerTense: timer.tense }); }
    }
  }
  function drawJoin() {
    var n = Object.keys(joined).length;
    $("#join").textContent = (sid ? "课堂已连接" : "未连接") + " · 已进入 " + n + "／" + ROSTER.length;
    $("#join").className = sid ? "" : "bad";
    $("#startNames").innerHTML = ROSTER.map(function (r) { return '<span class="' + (joined[r] ? "in" : "") + '">' + r + "</span>"; }).join("");
    $("#startCount").textContent = "学生已进入 " + n + "／" + ROSTER.length;
  }

  /* ---------- 开始 ---------- */
  function preload() {
    ["hy", "qx", "cg"].forEach(function (w) {
      var el = $("#c-" + w + " img"), list = L.cast[w].img.slice();
      function tryNext() { if (!list.length) return; var u = list.shift(); el.src = u; el.dataset.base = u.indexOf("ancient") >= 0 ? u : ""; }
      el.onerror = tryNext; el.onload = function () { el.onerror = null; el.onload = null; }; tryNext();
      if (L.cast[w].talk) { var pre = new Image(); pre.src = L.cast[w].talk; }
    });
  }
  function init() {
    preload(); bindCtrl(); bindSet(); $("#pvBtn").onclick = startPreview; drawVis({ type: "title" }); setBg("xst-path.webp"); cast(null); sub(null); drawTop();
    if (S && S.ok()) {
      S.create(L.id, L.klass).then(function (id) {
        sid = id; drawJoin();
        S.onAnswer(id, onAns);
        setInterval(function () { S.answers(sid).then(function (all) { all.forEach(onAns); }); }, 5000);
        push();
      }).catch(function (e) { console.warn(e); drawJoin(); });
    } else drawJoin();
    $("#prepBtn").onclick = async function () { goLive();
      audioOut(); $("#prepBtn").style.display = "none"; $("#prepBox").style.display = "";
      var end = Date.now() + 180000;
      var iv = setInterval(function () { var l = Math.max(0, (end - Date.now()) / 1000); $("#prepCd").textContent = mmss(l); if (l <= 0) { clearInterval(iv); $("#prepCd").textContent = "准备好了，可以开始上课"; } }, 500);
      for (var k = 0; k < L.sys.prep.length; k++) { await speak("hy", L.sys.prep[k]); await wait(600); }
    };
    $("#startBtn").onclick = function () { goLive();
      $("#start").style.display = "none";
      audioOut();
      t0 = Date.now(); run(0);
    };
    var sv = null; try { sv = JSON.parse(localStorage.getItem(PKEY) || "null"); } catch (e) {}
    if (sv && Date.now() - sv.at < 3 * 3600 * 1000 && sv.idx > 0) {
      var b = $("#resumeBtn"); b.style.display = "";
      b.textContent = "接着上：第 " + (sv.idx + 1) + " 步（" + L.secs[steps[sv.idx].sec].name + "）";
      b.onclick = function () {
        $("#start").style.display = "none"; audioOut(); goLive();
        t0 = sv.t0; mood = []; for (var j = 0; j < sv.idx; j++) if (steps[j].mood) mood.push(steps[j].mood); drawMood();
        (sv.inv || []).forEach(function (n) { invited[n] = 1; });
        run(sv.idx);
      };
    }
  }
  window.addEventListener("load", init);
  window.LIVE_DEBUG = { run: run, shift: function (sec) { t0 -= sec * 1000; }, state: function () { return { idx: idx, sid: sid, joined: joined, answers: answers.length }; }, release: release };
})();
