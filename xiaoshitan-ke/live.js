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
  function dur(who, text) { var d = V[key(who, text)]; return d || Math.max(1.5, vtext(text).length / 4.2); }

  /* ---------- 声音 ---------- */
  var AC = null, ambEl = null, ambVol = 0.15, voiceOn = false, ambName = null, ambMuted = false;
  function playClip(src) {
    return new Promise(function (res) {
      var a = new Audio(src); a.volume = 1;
      var done = false, fin = function () { if (!done) { done = true; res(); } };
      a.onended = fin; a.onerror = function () { setTimeout(fin, 300); };
      cur.audio = a;
      a.play().catch(function () { setTimeout(fin, 300); });
    });
  }
  function speak(who, text) {
    var k = key(who, text);
    voiceOn = true; ambLevel();
    var p = V[k] ? playClip("voice/" + k + ".mp3") : new Promise(function (r) { setTimeout(r, dur(who, text) * 1000); });
    return p.then(function () { voiceOn = false; ambLevel(); });
  }
  function setAmb(name) {
    if (name === undefined || name === ambName) return;
    ambName = name;
    if (ambEl) { var old = ambEl; fade(old, 0, 800, function () { old.pause(); }); ambEl = null; }
    if (!name || name === "off" || !L.amb[name]) return;
    ambEl = new Audio(L.amb[name]); ambEl.loop = name !== "water"; ambEl.volume = 0; ambEl.play().catch(function () {});
    ambLevel();
  }
  function ambLevel() { if (ambEl) fade(ambEl, ambMuted ? 0 : (voiceOn ? ambVol * 0.4 : ambVol), 400); }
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
    else if (v.type === "cards") h = '<div class="pane cards' + (v.big ? " wide" : "") + '">' + v.cards.map(function (c) { return '<div class="card"><b>' + c[0] + "</b><i>" + c[1] + "</i></div>"; }).join("") + "</div>";
    else if (v.type === "text") h = '<div class="pane text' + (v.hl ? "" : " all") + '">' + L.paras.map(function (p, i) { return '<p class="' + (v.hl && v.hl.indexOf(i) >= 0 ? "on" : "") + (v.now === i ? " now" : "") + '">' + p + "</p>"; }).join("") + "</div>";
    else if (v.type === "quote") h = '<div class="pane quote">' + v.lines.map(function (x) { return "<div>" + esc(x) + "</div>"; }).join("") + "</div>";
    else if (v.type === "know") h = '<div class="pane"><div class="know"><b>' + esc(v.k) + "</b>" + v.lines.map(function (x) { return "<span>" + esc(x) + "</span>"; }).join("") + "</div></div>";
    else if (v.type === "img") h = '<div class="pane imgbox"><img src="' + L.img + v.img + '">' + (v.cap ? '<div class="cap">' + esc(v.cap) + "</div>" : "") + "</div>";
    else if (v.type === "wall") {
      var m = latestBy(v.qid), ks = Object.keys(m);
      h = '<div class="pane"><div class="qhead">' + esc(v.text) + '</div><div class="wall">' + ks.map(function (k) { return "<div>" + esc(m[k].txt || m[k].choice) + "</div>"; }).join("") + '</div><div class="count">已提交 ' + ks.length + " ／ " + Math.max(Object.keys(joined).length, ks.length) + "</div></div>";
    } else if (v.type === "dist") {
      var mm = latestBy(v.qid), st = stepOf(v.qid), opts = (st && st.stu && st.stu.opts) || [], cnt = {}, tot = 0;
      Object.keys(mm).forEach(function (k) { var c = mm[k].choice; cnt[c] = (cnt[c] || 0) + 1; tot++; });
      h = '<div class="pane"><div class="qhead">' + esc(v.text) + '</div><div class="dist">' + opts.map(function (o) {
        var n = cnt[o] || 0; return '<div class="bar"><span class="lb">' + esc(o) + '</span><span class="tr"><span class="fl" style="width:' + (tot ? n / tot * 100 : 0) + '%"></span></span><span class="n">' + n + "</span></div>";
      }).join("") + "</div>";
      if (v.quotes) h += '<div class="quotes">' + Object.keys(mm).filter(function (k) { return mm[k].txt; }).slice(0, 6).map(function (k) { return "<div>“" + esc(mm[k].txt) + "”</div>"; }).join("") + "</div>";
      h += '<div class="count">已提交 ' + tot + " ／ " + Math.max(Object.keys(joined).length, tot) + "</div></div>";
    } else if (v.type === "mood") h = "";
    else if (v.type === "list") h = '<div class="pane list">' + v.items.slice(0, v.n).map(function (x, i) { return "<div><b>" + (i + 1) + "</b>" + esc(x) + "</div>"; }).join("") + "</div>";
    else if (v.type === "path") h = '<div class="pane path">' + v.items.map(function (x, i) { return (i ? "<i>→</i>" : "") + "<div>" + esc(x) + "</div>"; }).join("") + "</div>";
    else if (v.type === "end") h = '<div class="pane end">下 课</div>';
    $("#stage").innerHTML = h;
  }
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
    if (!who || !text) { $("#sub").className = "empty"; return; }
    $("#sub").className = "";
    $("#sub").innerHTML = '<div class="nm">' + L.cast[who].name + '</div><div class="ln">' + esc(text) + "</div>";
  }

  /* ---------- 同步给学生 ---------- */
  var pushQ = null, lastState = {};
  function push(extra) {
    if (!sid) return;
    var st = steps[idx] || {};
    lastState = Object.assign({ i: idx, sec: st.sec, stu: curStu, turn: null, left: null, at: Date.now() }, extra || {});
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
    timer.iv = setInterval(upd, 100); upd();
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
    return new Promise(function (r) { cur.release = r; });
  }

  async function run(i) {
    if (i < 0 || i >= steps.length) return;
    var tk = ++cur.token; idx = i;
    if (cur.audio) { try { cur.audio.pause(); } catch (e) {} }
    stopTimer(); $("#invite").classList.remove("on"); $("#judge").classList.remove("on"); $("#tight").classList.remove("on");
    $("#ctrl").classList.remove("need"); $("#tip").classList.remove("on"); cur.release = null;
    var st = steps[i];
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
    if (st.vis) drawVis(st.vis);
    if (st.stu) curStu = st.stu;
    drawTop(); push();

    if (st.invite) {
      var name = pick(st.invite);
      showInvite(name, st);
      cast("hy"); sub("hy", L.sys.invitePre + name + L.sys.inviteSuf + st.say);
      push({ turn: name, turnPrompt: st.say, stu: curStu });
      await speak("hy", L.sys.invitePre + name + L.sys.inviteSuf); if (!alive(tk)) return;
      await speak("hy", st.say); if (!alive(tk)) return;
      ambMuted = true; ambLevel();
    } else if (st.say && !st.judge) {
      cast(st.who); sub(st.who, st.say);
      await speak(st.who, st.say); if (!alive(tk)) return;
    }
    if (st.read) {
      for (var r = 0; r < st.read.length; r++) {
        var p = st.read[r]; drawVis({ type: "text", hl: null, now: p });
        sub(null); cast(null);
        await playClip(L.narr + p + ".mp3"); if (!alive(tk)) return;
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
    if (st.timer) {
      await new Promise(function (r) { startTimer(st.timer.s, st.timer.tense, r); if (st.hold) { holdFor(st.tip).then(r); } else { cur.release = r; $("#ctrl").classList.remove("need"); } });
      if (!alive(tk)) return;
    } else if (st.wait) { await wait(st.wait * 1000); if (!alive(tk)) return; }
    else if (st.hold) { await holdFor(st.tip); if (!alive(tk)) return; }
    if (ambMuted) { ambMuted = false; ambLevel(); }
    await wait(450); if (!alive(tk)) return;
    next();
  }
  function showInvite(name, st) {
    $("#inviteName").textContent = name; $("#invite").classList.add("on");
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
  function prev() { if (idx > 0) { var j = idx - 1; while (j > 0 && !steps[j].say && !steps[j].read) j--; run(j); } }

  /* ---------- 助教控制 ---------- */
  function release() { if (cur.release) { var r = cur.release; cur.release = null; stopTimer(); r(); } else next(); }
  function bindCtrl() {
    $("#bNext").onclick = release;
    $("#bPrev").onclick = prev;
    $("#bAdd").onclick = function () { addTime(30); };
    $("#bPause").onclick = function () {
      if (!cur.audio) return;
      if (cur.audio.paused) { cur.audio.play(); $("#bPause").textContent = "暂停"; } else { cur.audio.pause(); $("#bPause").textContent = "接着说"; }
    };
    $("#bJump").onclick = function () {
      var s = prompt("跳到第几个环节？（1 进入 2 读 3 讲明 4 思辨 5 写 6 收束）"); var n = parseInt(s, 10) - 1;
      if (n >= 0 && n < L.secs.length) { for (var i = 0; i < steps.length; i++) if (steps[i].sec === n) { run(i); break; } }
    };
    document.addEventListener("keydown", function (e) {
      if (e.target.tagName === "INPUT") return;
      if (e.key === " " || e.key === "ArrowRight") { e.preventDefault(); release(); }
      if (e.key === "ArrowLeft") prev();
    });
  }

  /* ---------- 学生作答进来 ---------- */
  function onAns(a) {
    if (answers.some(function (x) { return x.id === a.id; })) return;
    answers.push(a);
    if (a.qid === "_join") { joined[a.student] = 1; drawJoin(); return; }
    if (vis && (vis.type === "wall" || vis.type === "dist") && vis.qid === a.qid) drawVis();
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
      function tryNext() { if (!list.length) return; el.src = list.shift(); }
      el.onerror = tryNext; tryNext();
    });
  }
  function init() {
    preload(); bindCtrl(); drawVis({ type: "title" }); setBg("xst-path.webp"); cast(null); sub(null); drawTop();
    if (S && S.ok()) {
      S.create(L.id, L.klass).then(function (id) {
        sid = id; drawJoin();
        S.onAnswer(id, onAns);
        setInterval(function () { S.answers(sid).then(function (all) { all.forEach(onAns); }); }, 5000);
        push();
      }).catch(function (e) { console.warn(e); drawJoin(); });
    } else drawJoin();
    $("#startBtn").onclick = function () {
      $("#start").style.display = "none";
      try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {}
      if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () {});
      t0 = Date.now(); run(0);
    };
  }
  window.addEventListener("load", init);
  window.LIVE_DEBUG = { run: run, shift: function (sec) { t0 -= sec * 1000; }, state: function () { return { idx: idx, sid: sid, joined: joined, answers: answers.length }; }, release: release };
})();
