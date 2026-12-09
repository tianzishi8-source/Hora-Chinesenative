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
  /* 12-09 老师：字幕出来了声音还没出。录音事先下载到内存里，轮到时立刻能放。
     每走一步，先下载后面几步要用的；空闲时把整节课的录音都下载好。 */
  var CLIP = {}, clipQ = [], clipBusy = 0;
  function clipUrl(k) { return CLIP[k] || ("voice/" + k + ".mp3" + (window.LIVE_VOICE_V ? "?v=" + window.LIVE_VOICE_V : "")); }
  function clipPump() {
    while (clipBusy < 4 && clipQ.length) {
      var k = clipQ.shift(); if (CLIP[k] || CLIP[k] === 0) continue;
      CLIP[k] = 0; clipBusy++;
      (function (k) {
        fetch("voice/" + k + ".mp3" + (window.LIVE_VOICE_V ? "?v=" + window.LIVE_VOICE_V : "")).then(function (r) { if (!r.ok) throw 0; return r.blob(); })
          .then(function (b) { CLIP[k] = URL.createObjectURL(b); }, function () { delete CLIP[k]; })
          .then(function () { clipBusy--; clipPump(); });
      })(k);
    }
  }
  function stepKeys(st) {
    var ks = [];
    if (!st) return ks;
    if (st.say && !st.invite) ks.push(key(st.judge ? "hy" : (st.who || "hy"), st.say));
    if (st.invite && st.say) ks.push(key("hy", st.say));
    if (st.judge) st.judge.opts.forEach(function (o) { ks.push(key(o.who || "hy", o.say)); });
    if (st.scene && st.scene.voice) st.scene.shots.forEach(function (x) { ks.push(key(st.scene.voice, x.line)); });
    return ks.filter(function (k) { return V[k]; });
  }
  function clipAhead(i, n) {
    var front = [];
    for (var j = i; j < Math.min(steps.length, i + n); j++) front = front.concat(stepKeys(steps[j]));
    clipQ = front.concat(clipQ); clipPump();
  }
  function clipAll() { steps.forEach(function (st) { clipQ = clipQ.concat(stepKeys(st)); }); clipPump(); }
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
    if (!c || !el || !el.dataset.base || !el.dataset.talk) return;
    if (!on) { el.src = el.dataset.base; return; }
    var open = false;
    flapIv = setInterval(function () { open = !open && Math.random() > 0.15; el.src = open ? el.dataset.talk : el.dataset.base; }, 150);
  }
  function speak(who, text) {
    var k = key(who, text);
    voiceOn = true; ambLevel(); flap(who, true);
    var p = V[k] ? playClip(clipUrl(k), SET.rate) : new Promise(function (r) { setTimeout(r, dur(who, text) * 1000 / SET.rate); });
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
  var team = {}, score = [0, 0], lastTeam = -1, lastInvited = null, TKEY = "hora-live-teams-" + L.klass + (L.teamPreset ? "-v2" : "");
  var TEAMN = L.teamNames || ["甲队", "乙队"], paper = {}, bonusDone = {};
  function initTeams() {
    var sv = null; try { sv = JSON.parse(localStorage.getItem(TKEY) || "null"); } catch (e) {}
    ROSTER.forEach(function (n, i) { team[n] = sv && sv[n] !== undefined ? sv[n] : (L.teamPreset && L.teamPreset[n] !== undefined ? L.teamPreset[n] : i % 2); });
  }
  function saveTeams() { try { localStorage.setItem(TKEY, JSON.stringify(team)); } catch (e) {} }
  function drawScore() {
    if (!L.teams) return;
    $("#score").innerHTML = '<span class="t0">' + TEAMN[0] + " <b>" + score[0] + '</b></span><span class="vs">:</span><span class="t1"><b>' + score[1] + "</b> " + TEAMN[1] + "</span>";
  }
  function ding() { try { if (!AC) return; var o = AC.createOscillator(), g = AC.createGain(); o.type = "triangle"; o.frequency.setValueAtTime(880, AC.currentTime); o.frequency.setValueAtTime(1320, AC.currentTime + 0.09); g.gain.setValueAtTime(0.25, AC.currentTime); g.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + 0.45); o.connect(g); g.connect(master || AC.destination); o.start(); o.stop(AC.currentTime + 0.5); } catch (e) {} }
  function toast(t) { var el = $("#toast"); if (!el) return; el.textContent = t; el.classList.remove("on"); void el.offsetWidth; el.classList.add("on"); }
  function addScore(t, n) { if (t === 0 || t === 1) { score[t] += n; if (n > 0) ding(); drawScore(); push(); var el = $("#score .t" + t); if (el) { el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); } } }
  var sid = null, answers = [], joined = {}, invited = {}, skipped = {}, decided = {}, mood = [];
  var t0 = null, idx = -1, cur = { token: 0 }, paused = false;
  var lastDiff = {};
  function now() { return t0 ? (Date.now() - t0) / 1000 : 0; }
  function mmss(s) { var neg = s < 0; s = Math.abs(Math.round(s)); return (neg ? "-" : "") + Math.floor(s / 60) + ":" + ("0" + s % 60).slice(-2); }
  var secEnd = []; (function () { var a = 0; L.secs.forEach(function (x) { a += x.s; secEnd.push(a); }); })();

  function latestBy(qid) {   // 每人最后一次作答
    var m = {};
    var num = function (x) { var n = +String(x.id).replace(/^p/, ""); return isNaN(n) ? 0 : n; };
    answers.forEach(function (a) { if (a.qid === qid && (!m[a.student] || num(a) >= num(m[a.student]))) m[a.student] = a; });
    return m;
  }

  /* ---------- 顶栏 ---------- */
  function drawTop() {
    var sec = idx >= 0 ? steps[idx].sec : 0;
    $("#prog").innerHTML = L.secs.map(function (x, i) { return '<span class="' + (i < sec ? "done" : i === sec ? "on" : "") + '">' + x.name + "</span>"; }).join("");
    $("#clock").innerHTML = (TRIAL ? '<span class="trialtag">试课 · 不推送学生</span>' : "") + "已上 <b>" + mmss(now()) + "</b> ／ " + mmss(L.total);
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
    // 12-07：同一步里因为新答案刷新，只换内容，不重播出场动画（答案墙不闪）
    var st0 = $("#stage"); if (st0) st0.classList.toggle("noanim", !v);
    if (v) vis = v;
    v = vis; if (!v) return;
    document.body.classList.toggle("dark", v.type === "dark");
    $("#mood").classList.toggle("wide", v.type === "mood");
    var h = "";
    if (v.type === "title") h = '<div class="pane title">' + L.title + "<small>" + (L.era || "唐") + " · " + L.author + "</small></div>";
    else if (v.type === "big") h = '<div class="pane big' + (v.core ? " core" : "") + '">' + esc(v.text) + (v.small ? '<span class="sm">' + esc(v.small) + "</span>" : "") + "</div>";
    else if (v.type === "cards") h = '<div class="pane cards' + (v.big ? " wide" : "") + '">' + v.cards.map(function (c, k) { return '<div class="card' + (v.on === k ? (v.bad ? " on bad" : " on") : "") + '"><b>' + c[0] + "</b><i>" + c[1] + "</i></div>"; }).join("") + "</div>";
    else if (v.type === "text") h = '<div class="pane text' + (v.hl ? "" : " all") + '">' + L.paras.map(function (p, i) { return '<p class="' + (v.hl && v.hl.indexOf(i) >= 0 ? "on" : "") + (v.now === i ? " now" : "") + '">' + p + "</p>"; }).join("") + "</div>";
    else if (v.type === "quote") h = '<div class="pane quote">' + v.lines.map(function (x) { return "<div>" + esc(x) + "</div>"; }).join("") + "</div>";
    else if (v.type === "know") h = '<div class="pane"><div class="know' + (v.compact ? " compact" : "") + '"><b>' + esc(v.k) + "</b>" + v.lines.map(function (x) { return "<span>" + esc(x) + "</span>"; }).join("") + "</div></div>";
    else if (v.type === "img") h = '<div class="pane imgbox"><img src="' + L.img + v.img + '">' + (v.cap ? '<div class="cap">' + esc(v.cap) + "</div>" : "") + "</div>";
    else if (v.type === "wall") {
      var m = latestBy(v.qid), ks = Object.keys(m);
      if (v.byTeam && L.teams) {
        h = '<div class="pane board"><div class="qhead">' + esc(v.text) + '</div><div class="teamwall">' + [0, 1].map(function (t) {
          return '<div class="tw t' + t + '"><h4>' + TEAMN[t] + "</h4>" + ks.filter(function (k) { return (team[k] ? 1 : 0) === t; }).map(function (k) { return "<p>" + esc(m[k].txt || m[k].choice) + "</p>"; }).join("") + "</div>"; }).join("") +
          '</div><div class="count">' + teamCount(v.qid, ks.length) + "</div></div>";
        $("#stage").innerHTML = h; fitBoard(); return;
      }
      h = '<div class="pane board"><div class="qhead">' + esc(v.text) + (v.copy ? '<small class="cphint">点一条可以复制</small>' : "") + '</div><div class="wall' + (v.copy ? " cp" : "") + '">' + ks.map(function (k) { return "<div>" + esc(m[k].txt || m[k].choice) + "</div>"; }).join("") + '</div><div class="count">' + teamCount(v.qid, ks.length) + "</div></div>";
    } else if (v.type === "dist") {
      var mm = latestBy(v.qid), st = stepOf(v.qid), opts = (st && st.stu && st.stu.opts) || [], cnt = {}, tot = 0, c0 = {};
      Object.keys(mm).forEach(function (k) { var c = mm[k].choice; cnt[c] = (cnt[c] || 0) + 1; tot++; });
      if (v.cmp) { var m0 = latestBy(v.cmp); Object.keys(m0).forEach(function (k) { c0[m0[k].choice] = (c0[m0[k].choice] || 0) + 1; }); }
      h = '<div class="pane board"><div class="qhead">' + esc(v.text) + '</div><div class="dist' + (v.ans || opts.some(function (o) { return o.length > 8; }) ? " quiz" : "") + '">' + opts.map(function (o) {
        var n = cnt[o] || 0; return '<div class="bar' + (v.ans ? (o === v.ans ? " ans" : " no") : "") + '"><span class="lb">' + esc(o) + '</span><span class="tr"><span class="fl" style="width:' + (tot ? n / tot * 100 : 0) + '%"></span></span><span class="n">' + n + (v.ans && o === v.ans ? " ✓" : "") + "</span>" + (v.cmp ? '<span class="was">开头 ' + (c0[o] || 0) + "</span>" : "") + "</div>";
      }).join("") + "</div>";
      if (v.quotes) h += '<div class="quotes">' + Object.keys(mm).filter(function (k) { return mm[k].txt; }).slice(0, 6).map(function (k) { return "<div>“" + esc(mm[k].txt) + "”</div>"; }).join("") + "</div>";
      h += '<div class="count">' + teamCount(v.qid, tot) + "</div></div>";
    } else if (v.type === "mood") h = "";
    else if (v.type === "doubts") {
      var rk = doubtRank(v.qid), tot2 = Object.keys(latestBy(v.qid)).length;
      h = '<div class="pane board"><div class="qhead">' + esc(v.text) + '</div><div class="drank">' + (rk.length ? rk.slice(0, 3).map(function (r) {
        return '<div><span class="dn">' + r.n + '人</span><span class="dp">第' + (r.s.p + 1) + '段</span>' + esc(r.s.text) + "</div>"; }).join("") : '<div class="dz">等大家点……</div>') +
        '</div><div class="count">' + teamCount(v.qid, tot2) + "</div></div>";
    }
    else if (v.type === "roles") h = '<div class="pane board roles">' + v.lines.map(function (x) { return '<div class="r ' + (x[0] === "德拉" ? "rg" : x[0] === "旁白" ? "rn" : "rb") + '"><b>' + esc(x[0]) + "</b>" + esc(x[1]) + "</div>"; }).join("") + "</div>";
    else if (v.type === "score") h = '<div class="pane board scorebig"><div><span>' + TEAMN[0] + "</span><b>" + score[0] + '</b></div><i>:</i><div><b>' + score[1] + "</b><span>" + TEAMN[1] + "</span></div></div>";
    else if (v.type === "chain") {   // 论证链：一格一格，箭头连起来；有 qid 时下方列出全班排出的顺序
      var its = v.items.slice(0, v.n || v.items.length), cnt = {};
      if (v.qid) { var mm0 = latestBy(v.qid); Object.keys(mm0).forEach(function (n) { var t = String(mm0[n].txt || "").toUpperCase().replace(/[^A-D]/g, ""); if (t) cnt[t] = (cnt[t] || 0) + 1; }); }
      h = '<div class="pane board chain"><div class="qhead">' + esc(v.text) + '</div><div class="chn">' + its.map(function (x, i) { return (i && !v.shuffled ? "<i>↓</i>" : "") + "<div>" + esc(x) + "</div>"; }).join("") + "</div>" +
        (v.qid ? '<div class="chcnt">' + (Object.keys(cnt).length ? Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }).map(function (k) { return "<span><b>" + k + "</b>×" + cnt[k] + "</span>"; }).join("") : "<span>等大家写……</span>") + "</div>" : "") + "</div>";
    }
    else if (v.type === "two") {   // 左右两栏对照；有 qid 时栏头显示选这一栏的人数
      var c2 = [0, 0];
      if (v.qid) { var mm2 = latestBy(v.qid), st2 = stepOf(v.qid), op2 = (st2 && st2.stu && st2.stu.opts) || []; Object.keys(mm2).forEach(function (n) { var k2 = op2.indexOf(mm2[n].choice); if (k2 === 0 || k2 === 1) c2[k2]++; }); }
      var col = function (arr, k) { return '<div class="tw"><b>' + esc(arr[0]) + (v.qid ? '<em>' + c2[k] + ' 人</em>' : "") + "</b>" + arr.slice(1).map(function (x) { return "<span>" + esc(x) + "</span>"; }).join("") + "</div>"; };
      h = '<div class="pane board two"><div class="qhead">' + esc(v.text) + '</div><div class="twr">' + col(v.left, 0) + '<i>⇄</i>' + col(v.right, 1) + "</div></div>";
    }
    else if (v.type === "list") h = '<div class="pane list">' + (v.text ? '<div class="lhead">' + esc(v.text) + "</div>" : "") + v.items.slice(0, v.n).map(function (x, i) { return "<div><b>" + (i + 1) + "</b>" + esc(x) + "</div>"; }).join("") + "</div>";
    else if (v.type === "path") h = '<div class="pane path">' + v.items.map(function (x, i) { return (i ? "<i>→</i>" : "") + "<div>" + esc(x) + "</div>"; }).join("") + "</div>";
    else if (v.type === "end") h = '<div class="pane end">下 课</div>';
    else if (v.type === "note") h = '<div class="pane"><div class="note"><b>✎ ' + esc(v.k || "写到课本上") + "</b>" + v.lines.map(function (x) { return "<span>" + esc(x) + "</span>"; }).join("") + "</div></div>";
    else if (v.type === "ask") h = '<div class="pane board askb"><div class="qhead">' + esc(v.text) + '</div><div class="askq">' + v.qs.map(function (q, k) {
      return '<button type="button" data-k="' + k + '" class="' + (askDone[k] ? "done" : "") + '"><span class="fc" style="background-image:url(' + esc(L.cast[q.who].face || L.cast[q.who].img[0]) + ')">' + esc(L.cast[q.who].name.slice(0, 1)) + '</span><span><i>问' + esc(L.cast[q.who].name) + "</i>" + esc(q.q) + (q.from ? "<em>" + esc(q.from) + "</em>" : "") + "</span></button>"; }).join("") + "</div></div>";
    else if (v.type === "stars") h = '<div class="pane board starsb"><div class="qhead">' + esc(v.text) + '</div><div class="starl">' + (stars.length ? stars.map(function (x) { return "<div><b>" + esc(x.name) + "</b>" + esc(x.why) + "</div>"; }).join("") : "<div>今天，大家都开口了。</div>") + "</div></div>";
    $("#stage").innerHTML = h;
    if (v.type === "ask") Array.prototype.forEach.call(document.querySelectorAll("#stage .askq button"), function (b) { b.onclick = function () { playAsk(v, +b.dataset.k, b); }; });
    document.body.classList.toggle("textv", v.type === "text");
    document.body.classList.toggle("askon", v.type === "ask");
    var pane = $("#stage .text");
    if (pane) { var fs = 2.4, sg = $("#stage"); pane.style.fontSize = fs + "vw"; while ((pane.scrollHeight > sg.clientHeight || pane.scrollWidth > sg.clientWidth + 2) && fs > 1.1) { fs -= 0.05; pane.style.fontSize = fs + "vw"; } }
    fitBoard(); fitStage();
  }
  // 12-07：中间这一栏的高度＝顶栏下沿到对话框上沿；内容放不下就整体缩小，不压对话框
  function fitStage() {
    var sg = $("#stage"), sb = $("#sub"); if (!sg) return;
    var vh = window.innerHeight / 100, top = 8.5 * vh;
    var bottom = (sb && sb.className !== "empty" && sb.offsetHeight) ? sb.getBoundingClientRect().top - 1.4 * vh : window.innerHeight - 3 * vh;
    sg.style.height = Math.max(20 * vh, bottom - top) + "px";
    var pane = $("#stage .text");
    if (pane) { var fs = parseFloat(pane.style.fontSize) || 2.4; pane.style.fontSize = "2.4vw"; fs = 2.4; while ((pane.scrollHeight > sg.clientHeight || pane.scrollWidth > sg.clientWidth + 2) && fs > 1.0) { fs -= 0.05; pane.style.fontSize = fs + "vw"; } }
    Array.prototype.forEach.call(sg.children, function (c) {
      c.style.scale = ""; c.style.maxHeight = "none"; var need = Math.max(c.offsetHeight, c.scrollHeight), w = c.offsetWidth, k = Math.min(1, (sg.clientHeight - 4) / need, (sg.clientWidth + 2) / w);
      if (k < 0.999) { c.style.transformOrigin = "center center"; c.style.scale = Math.max(0.45, k).toFixed(3); }   // 用 scale 属性，不和入场动画的 transform 打架
    });
  }
  window.addEventListener("resize", fitStage);
  // 答案墙、疑问榜：整块放不下时整体缩小
  function fitBoard() { fitStage(); }   // 12-07：统一交给 fitStage（居中缩放，不越过顶栏和对话框）
  var SENT = window.LIVE_SENT ? window.LIVE_SENT(L, 0, L.paras.length - 1) : [];
  var SENTBY = {}; SENT.forEach(function (x) { SENTBY[x.id] = x; });
  function doubtRank(qid) {
    var m = latestBy(qid), c = {}, who = {};
    Object.keys(m).forEach(function (n) { String(m[n].txt || "").split(",").forEach(function (id) { if (SENTBY[id]) { c[id] = (c[id] || 0) + 1; (who[id] = who[id] || []).push(n); } }); });
    return Object.keys(c).map(function (id) { return { id: id, n: c[id], s: SENTBY[id], who: who[id] }; }).sort(function (a, b) { return b.n - a.n || (a.s.p - b.s.p); });
  }
  function teamCount(qid, tot) {
    if (L.hideCount) { var ce = $("#cnt"); if (ce) ce.textContent = "已交 " + tot + "／" + Math.max(Object.keys(joined).length, tot); return ""; }
    if (!L.teams) return "已提交 " + tot + " ／ " + Math.max(Object.keys(joined).length, tot);
    var m = latestBy(qid), c = [0, 0], n = [0, 0];
    Object.keys(joined).forEach(function (k) { var t = team[k] ? 1 : 0; n[t]++; if (m[k]) c[t]++; });
    return '<span class="tc0">' + TEAMN[0] + " " + c[0] + "／" + n[0] + '</span>　<span class="tc1">' + TEAMN[1] + " " + c[1] + "／" + n[1] + "</span>";
  }
  document.addEventListener("click", function (e) {
    var d = e.target.closest && e.target.closest("#stage .wall.cp > div"); if (!d) return;
    var t = d.textContent; try { navigator.clipboard.writeText(t).then(function () { toast("已复制：" + t.slice(0, 16)); }, function () { toast("复制不了，请手动输入"); }); } catch (x) { toast("复制不了，请手动输入"); }
  });
  function stepOf(qid) { for (var i = 0; i < steps.length; i++) if (steps[i].stu && steps[i].stu.qid === qid) return steps[i]; return null; }
  function drawMood() {
    if (!mood.length) { $("#mood").innerHTML = ""; return; }
    $("#mood").innerHTML = '<div class="hd">他的心情</div>' + mood.map(function (m) { return '<div class="' + (/凄|寒/.test(m) ? "cold" : "") + '">' + m + "</div>"; }).join("");
  }
  function cast(who) {
    Object.keys(L.cast).forEach(function (w) {
      var el = $("#c-" + w); if (!el) return;
      // hostHide（情景课）：主讲不说话时退出画面，让故事里的人占住舞台
      el.className = "who " + (w === who ? "talk" : (w === "hy" && !L.hostHide ? "idle" : "gone"));
    });
  }
  /* 问人物：在课件里点问题卡，人物用自己的声音回答（回答事先写好、录好） */
  var askDone = {}, askBusy = false, stars = [];
  async function playAsk(v, k, btn) {
    if (askBusy) return; askBusy = true;
    var q = v.qs[k], tk = cur.token;
    Array.prototype.forEach.call(document.querySelectorAll("#stage .askq button"), function (b) { b.classList.toggle("now", b === btn); });
    $("#stage").classList.add("asking");
    cast(null); sub("hy", "有同学问" + L.cast[q.who].name + "：" + q.q);
    for (var i = 0; i < q.a.length; i++) {
      cast(q.who); sub(q.who, q.a[i]);
      if (PREVIEW && !SET.pvVoice) await wait(900); else await speak(q.who, q.a[i]);
      if (tk !== cur.token) break;
      await wait(350);
    }
    askDone[k] = 1; askBusy = false; $("#stage").classList.remove("asking");
    if (btn) { btn.classList.remove("now"); btn.classList.add("done"); }
    if (tk === cur.token) { cast(null); sub(null); }
  }
  function showStar(name, why) {
    stars.push({ name: name, why: why });
    var el = $("#star"); if (!el) return;
    el.innerHTML = "<small>好答案</small><b>" + esc(name) + "</b><span>" + esc(why) + "</span>";
    el.classList.remove("on"); void el.offsetWidth; el.classList.add("on"); chime();
  }
  function sub(who, text, tag) {
    if (!who || !text) { $("#sub").className = "empty"; fitStage(); return; }
    $("#sub").className = "";
    // 12-09：人物“想象”的台词、心里话，名字后面标出来（书里没有，课堂上替人物想的）
    var tg = tag ? '<span class="imag">' + esc(tag === true ? "想象" : tag) + "</span>" : "";
    $("#sub").innerHTML = '<div class="nm">' + L.cast[who].name + tg + '</div><div class="ln">' + esc(text) + "</div>";
    fitStage();
  }

  /* ---------- 同步给学生 ---------- */
  var pushQ = null, lastState = {};
  var liveOn = false, endedOn = false;   // 投屏点了课前阅读／课前准备／开始上课才算“正在上课”，弦歌首页据此把学生推进课堂
  var TRIAL = false;   // 试课：照常走完全课，但不推送给学生（弦歌不会弹“老师开始上课了”）
  function goLive() { if (!PREVIEW && !TRIAL) { liveOn = true; push(); } var x = $("#startExit"); if (x) x.style.display = ""; }
  // 退出：结束这节课堂（学生那边不再被推进课堂），回到开始页
  function exitLesson() {
    var msg = TRIAL || PREVIEW || !liveOn ? "退出，回到开始页？" : "结束这节课并退出？\n学生那边会停止推送；下次打开可以“接着上”。";
    if (!window.confirm(msg)) return;
    cur.token++; stopTimer(); try { cur.audio && cur.audio.pause(); } catch (e) {}
    var was = liveOn; liveOn = false; endedOn = true;
    var done = function () { location.href = location.pathname; };
    if (sid && was) { clearTimeout(pushQ); lastState = Object.assign({}, lastState, { live: false, ended: true, at: Date.now() }); S.setState(sid, idx, lastState).then(done, done); setTimeout(done, 2500); }
    else done();
  }
  function push(extra) {
    if (!sid) return;
    var st = steps[idx] || {};
    lastState = Object.assign({ live: liveOn, ended: endedOn, title: L.liveTitle || L.title, stuUrl: L.stuUrl || "", i: idx, sec: st.sec, stu: curStu, turn: null, left: null, at: Date.now(), teams: L.teams ? team : null, score: score }, extra || {});
    clearTimeout(pushQ);
    pushQ = setTimeout(function () { S.setState(sid, idx, lastState); }, 60);
  }
  var curStu = { type: "wait", prompt: "等待上课。" };

  /* ---------- 选人 ---------- */
  var MAXSPEAK = 2, absent = {}, curAsk = null;
  // 本节开口次数最少的人里随机选一位
  function fewest(c) { var lo = Math.min.apply(null, c.map(function (n) { return invited[n] || 0; })); var f = c.filter(function (n) { return (invited[n] || 0) === lo; }); return f[Math.floor(Math.random() * f.length)]; }
  function pool() { var j = Object.keys(joined); Object.keys(paper).forEach(function (n) { if (j.indexOf(n) < 0) j.push(n); }); return j.length ? j : ROSTER.slice(); }
  function pick(inv) {
    var cand = pool().filter(function (n) { return (invited[n] || 0) < MAXSPEAK && !absent[n]; });
    if (!cand.length) cand = pool().filter(function (n) { return !absent[n]; });
    if (!cand.length) cand = pool();
    if (inv.from) {
      var m = latestBy(inv.from), a = cand.filter(function (n) { return m[n]; });
      if (a.length) cand = a;
    }
    if (inv.diff) {
      var md = latestBy(inv.diff), prev = lastDiff[inv.diff];
      var b = cand.filter(function (n) { return md[n] && (!prev || md[n].choice !== prev); });
      if (b.length) cand = b; else { var c = cand.filter(function (n) { return md[n]; }); if (c.length) cand = c; }
    }
    if (inv.team === "alt" && L.teams) {
      var want = lastTeam === 0 ? 1 : 0, ct = cand.filter(function (n) { return team[n] === want; });
      if (!ct.length) { ct = pool().filter(function (n) { return team[n] === want; }); }
      if (ct.length) cand = ct;
    }
    var name = fewest(cand);
    invited[name] = (invited[name] || 0) + 1; lastInvited = name; if (team[name] !== undefined) lastTeam = team[name];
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
  /* 系统先看被点名同学写在设备上的答案，给出建议（12-06 老师：助教要边听边判、还要熟悉原文，太难）。
     判断规则写在课件里：opts[].when = { choice: 选项, quote: true（能在原文里找到这句）, kw: [[任一词], [任一词]…]（每组至少出现一个）}。
     第一个条件全满足的选项就是建议；助教可以点别的；15 秒不点就按建议。 */
  var PLAIN = null;
  function inText(txt, rg) {
    if (!txt) return false;
    if (!rg && checkQuote(txt) === "ok") return true;
    var PL = rg ? L.paras.slice(rg[0], rg[1] + 1).join("|").replace(/[\s“”"'‘’「」：:，,。.、！？!?；;（）()…—\-]/g, "") : (PLAIN = PLAIN || L.paras.join("|").replace(/[\s“”"'‘’「」：:，,。.、！？!?；;（）()…—\-]/g, ""));
    var q = String(txt).replace(/第?\s*\d+\s*段?/g, "").replace(/[\s“”"'‘’「」：:，,。.、！？!?；;（）()…—\-＿_]/g, "");
    for (var i = 0; i + 5 <= q.length; i++) if (PL.indexOf(q.substr(i, 5)) >= 0) return true;
    return false;
  }
  function suggestOf(J, a) {
    if (!a) return -1;
    var t = String(a.txt || ""), c = a.choice || "";
    for (var i = 0; i < J.opts.length; i++) {
      var w = J.opts[i].when; if (!w) continue;
      if (w.choice && c !== w.choice) continue;
      if (w.quote && !inText(t, w.paras)) continue;
      // explain：只看引号外、段号外学生自己写的话（至少 4 个字），关键词也只在这里找
      var tt = w.explain ? t.replace(/[“"「][^”"」]*[”"」]/g, "").replace(/第?\s*\d+\s*段/g, "").replace(/[\s：:，,。.、！？!?；;＿_]/g, "") : t;
      if (w.explain && tt.length < 4) continue;
      if (w.kw && !w.kw.every(function (g) { return g.some(function (k) { return tt.indexOf(k) >= 0; }); })) continue;
      return i;
    }
    for (var j = 0; j < J.opts.length; j++) if (J.opts[j].fallback) return j;
    return -1;
  }
  function judge(st) {
    return new Promise(function (res) {
      var J = st.judge, d = $("#judge"); $("#judgeQ").textContent = st.say;
      var a = J.qid && lastInvited ? latestBy(J.qid)[lastInvited] : null, sg = suggestOf(J, a);
      var info = $("#judgeInfo"); if (!info) { info = document.createElement("div"); info.id = "judgeInfo"; d.insertBefore(info, $("#judgeBt")); }
      info.innerHTML = J.qid ? (a ? '<div class="ja"><b>' + esc(lastInvited) + " 写的：</b>" + (a.choice ? "【" + esc(a.choice) + "】" : "") + esc(a.txt || "") + "</div>" : '<div class="ja none">这位同学没有在设备上交答案，请按他说的判断。</div>') + (J.ref ? '<div class="jr">参考：' + esc(J.ref) + "</div>" : "") : "";
      $("#judgeBt").innerHTML = J.opts.map(function (o, i) { return '<button data-i="' + i + '" class="' + (i === sg ? "sug" : "alt") + '">' + (i === sg ? "✓ 系统建议：" : "") + esc(o.label) + "</button>"; }).join("");
      var cdEl = $("#judgeCd"); if (!cdEl) { cdEl = document.createElement("div"); cdEl.id = "judgeCd"; cdEl.className = "cd"; d.appendChild(cdEl); }
      cdEl.textContent = "";
      d.classList.add("on");
      var done = false, iv = null;
      function fin(i) { if (done) return; done = true; clearInterval(iv); d.classList.remove("on"); res(J.opts[i]); }
      Array.prototype.forEach.call($("#judgeBt").querySelectorAll("button"), function (b) { b.onclick = function () { fin(+b.dataset.i); }; });
      if (sg >= 0 && !PREVIEW) { var left = 15; cdEl.textContent = left + " 秒后按系统建议"; iv = setInterval(function () { left--; cdEl.textContent = left + " 秒后按系统建议"; if (left <= 0) fin(sg); }, 1000); }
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

  function setAsk(st) {
    curAsk = st.ask || null;
    if ($("#askBig")) { if (st.ask) { $("#askBig").textContent = "打开“问一问” · " + (st.ask === "teller" ? "问讲故事的人" : "问德拉"); $("#askBig").classList.add("on"); } else $("#askBig").classList.remove("on"); }
    if ($("#bAsk")) $("#bAsk").classList.toggle("glow", !!st.ask);
  }
  async function run(i) {
    if (i < 0 || i >= steps.length) return;
    if (PREVIEW) return pv(i);
    var tk = ++cur.token; idx = i;
    try { clipAhead(i, 6); if (!clipAll.done) { clipAll.done = 1; setTimeout(clipAll, 2500); } } catch (e) {}
    if (cur.audio) { try { cur.audio.pause(); } catch (e) {} }
    stopTimer(); $("#invite").classList.remove("on"); $("#judge").classList.remove("on"); $("#tight").classList.remove("on");
    $("#ctrl").classList.remove("need"); $("#tip").classList.remove("on"); cur.release = null;
    document.body.classList.remove("scene", "sdim"); $("#cap").innerHTML = ""; $("#waitBar").classList.remove("on");
    var st = steps[i]; setAsk(st);
    if (st.ifStars && !stars.length) return next();
    if (!TRIAL) try { localStorage.setItem(PKEY, JSON.stringify({ idx: i, t0: t0, at: Date.now(), inv: invited })); } catch (e) {}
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
      cast(st.who); sub(st.who, st.say, st.imag);
      await speak(st.who, st.say); if (!alive(tk)) return;
    }
    if (st.scene) { await playScene(st.scene, tk); if (!alive(tk)) return; }
    if (st.doubtsTalk) { await talkDoubts(st.doubtsTalk, tk); if (!alive(tk)) return; }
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
      if (st.judge.auto) { await autoCheck(st.judge.auto, tk); if (!alive(tk)) return; }
      var jp = judge(st);
      await speak("hy", st.say); if (!alive(tk)) return;
      var o = await jp; if (!alive(tk)) return;
      var before = score[0] - score[1], tm = lastInvited && team[lastInvited] !== undefined ? (team[lastInvited] ? 1 : 0) : -1;
      if (o.pts && tm >= 0) addScore(tm, o.pts);
      if (o.star && lastInvited) showStar(lastInvited, o.star);
      var ow = o.who || "hy"; cast(ow); sub(ow, o.say, o.imag); await speak(ow, o.say); if (!alive(tk)) return;
      if (L.cheer && tm >= 0 && (o.pts || st.judge.auto)) { await cheer(tm, before, tk); if (!alive(tk)) return; }
    }
    // 等全班读：先由主讲老师请助教老师读完点继续
    if (st.hold && SET.auto && st.holdSay !== false) { var hs = st.holdSay || L.sys.holdRead; sub("hy", hs); await speak("hy", hs); if (!alive(tk)) return; }
    if (st.timer) {
      var how = await new Promise(function (r) {
        startTimer(st.timer.s, st.timer.tense, function () { r("time"); });
        // 课前已经全交了（如阅读单），就不必等满
        if (st.stu && st.stu.qid && !st.invite) { var nj = Object.keys(joined).length, gj = Object.keys(latestBy(st.stu.qid)).length; if (nj > 0 && gj >= nj && timer) { timer.end = Math.min(timer.end, Date.now() + 5000); } }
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
    if (sc.brief) {
      for (var bq = 0; bq < sc.shots.length; bq++) {
        sceneShot(sc, bq);
        // voice：情景字幕由这个人物朗读（12-06 老师：只有字幕不读出来很奇怪）
        if (sc.voice) { await speak(sc.voice, sc.shots[bq].line); if (!alive(tk)) return; await wait(500); }
        else await wait(Math.max(3500, sc.shots[bq].line.length * 230));
        if (!alive(tk)) return;
      }
      await wait(600);
      document.body.classList.remove("scene", "sdim"); $("#cap").innerHTML = "";
      return;
    }
    if (sc.paras) {
      for (var pp = sc.paras[0]; pp <= sc.paras[1]; pp++) {
        for (var q = 0; q < sc.shots.length; q++) if (sc.shots[q].para === pp) sceneShot(sc, q);
        await playClip(L.narr + pp + ".mp3", 1); if (!alive(tk)) return;
      }
      await wait(1000);
      document.body.classList.remove("scene", "sdim"); $("#cap").innerHTML = "";
      return;
    }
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
  // 自动核对：被点名同学在设备上写的段号和原文，对不对得上课文（段号前后差一段也算）
  function checkQuote(txt) {
    if (!txt) return "none";
    var body = String(txt).split("思路")[0], m = body.match(/(\d+)\s*段/) || body.match(/第\s*(\d+)/) || body.match(/^\s*(\d+)/);
    if (!m) return "no";
    var k = +m[1] - 1, q = body.replace(/第?\s*\d+\s*段?/g, "").replace(/[\s“”"'‘’「」：:，,。.、！？!?；;（）()…—\-＿_]/g, "");
    if (q.length < 3) return "no";
    var paras = [k - 1, k, k + 1].filter(function (i) { return i >= 0 && i < L.paras.length; }).map(function (i) { return L.paras[i].replace(/[\s“”"'‘’「」：:，,。.、！？!?；;（）()…—\-]/g, ""); }).join("|");
    var n = q.length >= 4 ? 4 : 3;
    for (var i = 0; i + n <= q.length; i++) if (paras.indexOf(q.substr(i, n)) >= 0) return "ok";
    return "no";
  }
  async function autoCheck(qid, tk) {
    var a = lastInvited ? latestBy(qid)[lastInvited] : null, r = checkQuote(a && a.txt), A = L.sys.auto;
    if (r === "ok" && team[lastInvited] !== undefined) addScore(team[lastInvited], 1);
    var line = A[r]; cast("hy"); sub("hy", line); await speak("hy", line);
  }
  var cheerN = [0, 0];
  async function cheer(tm, before, tk) {
    var C = L.cheer[tm], w = C.who, after = score[0] - score[1], line;
    if ((before <= 0 && after > 0 && tm === 0) || (before >= 0 && after < 0 && tm === 1)) line = C.lead;
    else if (score[tm] - (tm ? score[0] : score[1]) < 0) line = C.chase[cheerN[tm]++ % C.chase.length];
    else line = C.go[cheerN[tm]++ % C.go.length];
    cast(w); sub(w, line); await speak(w, line);
  }
  async function talkDoubts(dt, tk) {
    var D = L.doubts, rk = doubtRank(dt.qid).slice(0, dt.n);
    curStu = { type: "wait", prompt: "看投屏：全班疑问最多的句子。" }; push();
    if (!rk.length) { cast("hy"); sub("hy", D.nobody); await speak("hy", D.nobody); return; }
    for (var i = 0; i < rk.length; i++) {
      var r = rk[i], prep = null;
      D.prepared.forEach(function (d) { if (!prep && r.s.text.indexOf(d.match) >= 0) prep = d; });
      drawVis({ type: "quote", lines: ["第" + (r.s.p + 1) + "段：" + r.s.text] });
      $("#invite").classList.remove("on");
      if (prep) {
        for (var k = 0; k < prep.say.length; k++) { cast("hy"); sub("hy", prep.say[k]); await speak("hy", prep.say[k]); if (!alive(tk)) return; }
        await wait(600);
      } else {
        var cand = pool().filter(function (n) { return r.who.indexOf(n) < 0 && (invited[n] || 0) < MAXSPEAK && !absent[n]; });
        if (!cand.length) cand = pool().filter(function (n) { return r.who.indexOf(n) < 0; });
        if (!cand.length) cand = pool();
        var name = fewest(cand); invited[name] = (invited[name] || 0) + 1; lastInvited = name; if (team[name] !== undefined) lastTeam = team[name];
        var fake = { say: "说说你怎么读懂这一句的。", invite: { k: 1, of: 1 }, timer: { s: 40 } };
        showInvite(name, fake); cast("hy"); sub("hy", D.peerPre + name + D.peerSuf);
        push({ turn: name, turnPrompt: "说说你怎么读懂这一句的（限时 40 秒）：" + r.s.text });
        await speak("hy", D.peerPre + name + D.peerSuf); if (!alive(tk)) return;
        await new Promise(function (res) { startTimer(40, true, res); cur.release = res; }); if (!alive(tk)) return;
        $("#invite").classList.remove("on");
      }
    }
  }
  function showInvite(name, st) {
    $("#inviteName").textContent = name; $("#inviteInfo").textContent = inviteInfo(st); $("#invite").classList.add("on");
    $("#reroll").onclick = function () { invited[name] = Math.max(0, (invited[name] || 1) - 1); absent[name] = 1; var n2 = pick(st.invite); run2invite(n2, st); };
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
    if ($("#bExit")) $("#bExit").onclick = exitLesson;
    if ($("#startExit")) $("#startExit").onclick = exitLesson;
    $("#bPrev").onclick = prev;
    $("#bAdd").onclick = function () { addTime(30); };
    // 问一问：在新标签页打开（同一个标签页重复使用），#della／#teller 直接选好人物
    var ASKURL = "https://claude.ai/artifact/5n1fVCwweMUvfbR1aH6mgJ";
    function openAsk(who) { var w = window.open(ASKURL + (who ? "#" + who : ""), "hora-wenwen"); if (!w) toast("浏览器拦住了新标签页：请允许弹出窗口，或手动打开“问一问”"); }
    if ($("#bAsk")) $("#bAsk").onclick = function () { openAsk(curAsk); };
    if ($("#askBig")) $("#askBig").onclick = function () { openAsk(curAsk); };
    if ($("#bS0")) { $("#bS0").onclick = function () { addScore(0, 1); }; $("#bS1").onclick = function () { addScore(1, 1); }; }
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
    setBg(pvLast(i, function (s) { return s.bg; }) || L.startBg || "xst-path.webp");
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
    } else if (st.say) sub(st.who, st.say, st.imag); else sub(null);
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
    if (st.doubtsTalk) { cast("hy"); sub("hy", "（按全班统计，讲疑问最多的前 " + st.doubtsTalk.n + " 句：备好讲解的由主讲讲，没备的请一位没圈这句的同学讲）"); }
    if (st.tip) { $("#tip").textContent = "助教老师：" + st.tip; $("#tip").classList.add("on"); }
    setAsk(st);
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
      else if (st.scene) playClip(L.narr + (st.scene.paras ? st.scene.paras[0] : st.scene.para) + ".mp3", 1);
    }
  }
  function startPreview() {
    PREVIEW = true; answers = pvSamples();
    var t = 0; pvTimes = steps.map(function (s) { var a = t; t += est(s); return a; });
    $("#start").style.display = "none"; $("#pv").classList.add("on"); document.body.classList.add("preview");
    $("#pvList").innerHTML = steps.map(function (s, k) {
      var tag = (s.invite ? "【点名】" : "") + (s.judge ? "【判断】" : "") + (s.timer && s.timer.tense ? "【限时" + s.timer.s + "秒】" : "") + (s.opt ? "【可跳过】" : "") + (s.read ? "【范读】" : "");
      var w = s.say ? (L.cast[s.invite || s.judge ? "hy" : (s.who || "hy")].name + "：" + s.say) : (s.read ? "范读全文" : s.doubtsTalk ? "【讲疑问】按全班统计讲前 " + s.doubtsTalk.n + " 句" : s.scene ? "【情景】第" + ((s.scene.paras ? s.scene.paras[0] : s.scene.para) + 1) + "段：画面＋原文朗读＋环境音" : "（画面）");
      return '<div data-i="' + k + '"><em>' + (k + 1) + "　" + L.secs[s.sec].name + "</em>" + tag + esc(w) + "</div>";
    }).join("");
    Array.prototype.forEach.call(document.querySelectorAll("#pvList div"), function (d) { d.onclick = function () { pv(+d.dataset.i); }; });
    $("#pvHide").onclick = function () { $("#pv").classList.toggle("min"); };
    try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {}
    pv(0);
  }

  /* ---------- 学生作答进来 ---------- */
  /* 12-09：数据库里选项最多存 20 个字，长选项学生端只交前 20 个字；这里按题目的选项还原成完整的一项 */
  function fullChoice(a) {
    if (!a || !a.choice) return a;
    var st = stepOf(a.qid), op = (st && st.stu && st.stu.opts) || [];
    if (op.indexOf(a.choice) >= 0) return a;
    for (var i = 0; i < op.length; i++) if (op[i].slice(0, 20) === a.choice) return Object.assign({}, a, { choice: op[i] });
    return a;
  }
  function onAns(a) {
    if (PREVIEW) return;
    a = fullChoice(a);
    if (answers.some(function (x) { return x.id === a.id; })) return;
    answers.push(a);
    if (a.qid === "_join") { joined[a.student] = 1; drawJoin(); return; }
    if (a.qid === "rd1" || a.qid === "dq") drawPre();
    if (vis && (vis.type === "wall" || vis.type === "dist" || vis.type === "doubts" || vis.type === "chain" || vis.type === "two") && vis.qid === a.qid) drawVis();
    var st = steps[idx];
    if (L.teams && st && st.stu && st.stu.qid === a.qid && !st.invite && !bonusDone[a.qid]) {
      var mm = latestBy(a.qid), t = team[a.student] ? 1 : 0, all = Object.keys(joined).filter(function (k) { return (team[k] ? 1 : 0) === t; });
      if (all.length && all.every(function (k) { return mm[k]; })) { bonusDone[a.qid] = 1; addScore(t, 1); toast(TEAMN[t] + "全队先交齐，加 1 分！"); }
    }
    if (timer && st && st.stu && st.stu.qid === a.qid && !st.invite) {
      var n = Object.keys(joined).length, got = Object.keys(latestBy(a.qid)).length;
      if (n > 0 && got >= n && timer.end - Date.now() > 4000) { timer.end = Date.now() + 3000; push({ left: 3, timerTense: timer.tense }); }
    }
  }
  function drawPre() {
    var el = $("#preCnt"); if (!el) return;
    var n = Math.max(Object.keys(joined).length, 1);
    el.textContent = "阅读单已交 " + Object.keys(latestBy("rd1")).length + "／" + n + "　·　疑问已点 " + Object.keys(latestBy("dq")).length + "／" + n;
  }
  function drawJoin() {
    var n = Object.keys(joined).length;
    $("#join").textContent = (sid ? "课堂已连接" : "未连接") + " · 已进入 " + n + "／" + ROSTER.length;
    $("#join").className = sid ? "" : "bad";
    $("#startNames").innerHTML = ROSTER.map(function (r) { return '<span data-n="' + r + '" class="' + (joined[r] ? "in" : "") + (L.teams ? " tm" + team[r] : "") + '">' + r + (L.teams ? "<i>" + TEAMN[team[r] ? 1 : 0] + "</i>" : "") + '<u class="' + (paper[r] ? "on" : "") + '" title="没有设备，在纸上作答，也会被点名">' + (joined[r] ? "" : paper[r] ? "纸上作答" : "没设备？") + "</u></span>"; }).join("");
    Array.prototype.forEach.call(document.querySelectorAll("#startNames span"), function (sp) {
      sp.onclick = function (e) { var n = sp.dataset.n; if (e.target.tagName === "U") { if (paper[n]) delete paper[n]; else paper[n] = 1; drawJoin(); return; } if (!L.teams) return; team[n] = team[n] ? 0 : 1; saveTeams(); drawJoin(); drawScore(); push(); };
    });
    $("#startCount").textContent = "学生已进入 " + n + "／" + ROSTER.length;
  }

  /* ---------- 开始 ---------- */
  function preload() {
    Object.keys(L.cast).forEach(function (w) {
      var el = $("#c-" + w + " img"); if (!el) return;
      var list = L.cast[w].img.slice();
      var cw = L.cast[w];
      // talks：和 img 一一对应的张嘴图（哪张立绘载入成功，就用哪张的张嘴图）；只写 talk 时所有立绘共用
      function tryNext() {
        if (!list.length) { el.style.visibility = "hidden"; return; }
        var k = cw.img.length - list.length, u = list.shift(), t = cw.talks ? cw.talks[k] : cw.talk;
        el.src = u; el.dataset.base = t ? u : ""; el.dataset.talk = t || "";
        if (t) { var pre = new Image(); pre.onerror = function () { if (el.dataset.talk === t) { el.dataset.talk = ""; el.dataset.base = ""; } }; pre.src = t; }
      }
      el.onerror = tryNext; el.onload = function () { el.onerror = null; el.onload = null; }; tryNext();
    });
  }
  function init() {
    initTeams(); drawScore();
    preload(); try { clipAhead(0, 8); } catch (e) {} bindCtrl(); bindSet(); $("#pvBtn").onclick = startPreview; drawVis({ type: "title" }); setBg(L.startBg || L.startBg || "xst-path.webp"); cast(null); sub(null); drawTop();
    if (S && S.ok()) {
      S.create(L.id, L.klass).then(function (id) {
        sid = id; drawJoin();
        S.onAnswer(id, onAns);
        // 课前作业（学生在家做的阅读单）也读进来，排在课堂作答前面
        var preLoad = function () { S.answers("pre-" + L.id).then(function (all) { all.forEach(function (x) { onAns(Object.assign({}, x, { id: "p" + x.id })); }); }).catch(function () {}); };
        preLoad();
        setInterval(function () { S.answers(sid).then(function (all) { all.forEach(onAns); }); }, 5000);
        setInterval(preLoad, 20000);
        push();
      }).catch(function (e) { console.warn(e); drawJoin(); });
    } else drawJoin();
    if (L.preread && $("#preBtn")) {
      $("#preBtn").style.display = "";
      $("#preBtn").onclick = async function () { goLive();
        audioOut(); $("#preBtn").style.display = "none"; $("#preBox").style.display = "";
        var end = Date.now() + L.preread.min * 60000;
        $("#preTip").textContent = L.preread.tip;
        $("#preMore").onclick = function () { end += 300000; }; $("#preLess").onclick = function () { end = Math.max(Date.now(), end - 300000); };
        curStu = L.preread.sheet ? { type: "sheet", prompt: L.preread.tip, paras: L.preread.paras } : { type: "read", prompt: L.preread.tip, paras: L.preread.paras }; push(); drawPre();
        var iv = setInterval(function () { var l = Math.max(0, (end - Date.now()) / 1000); $("#preCd").textContent = mmss(l); if (l <= 0) { clearInterval(iv); $("#preCd").textContent = "阅读时间到"; chime(); } }, 500);
        await speak("hy", L.sys.pre);
      };
    }
    $("#prepBtn").onclick = async function () { goLive();
      audioOut(); $("#prepBtn").style.display = "none"; $("#prepBox").style.display = "";
      var end = Date.now() + 180000;
      var iv = setInterval(function () { var l = Math.max(0, (end - Date.now()) / 1000); $("#prepCd").textContent = mmss(l); if (l <= 0) { clearInterval(iv); $("#prepCd").textContent = "准备好了，可以开始上课"; } }, 500);
      for (var k = 0; k < L.sys.prep.length; k++) { await speak("hy", L.sys.prep[k]); await wait(600); }
    };
    if ($("#trialBtn")) $("#trialBtn").onclick = function () {
      TRIAL = true; document.body.classList.add("trial");
      $("#start").style.display = "none"; audioOut();
      t0 = Date.now(); run(0);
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
        if (Array.isArray(sv.inv)) sv.inv.forEach(function (n) { invited[n] = 1; }); else if (sv.inv) invited = sv.inv;
        run(sv.idx);
      };
    }
  }
  window.addEventListener("load", init);
  window.LIVE_DEBUG = { run: run, shift: function (sec) { t0 -= sec * 1000; }, state: function () { return { idx: idx, sid: sid, joined: joined, answers: answers.length }; }, release: release, ans: function (a) { onAns(a); }, inv: function () { return invited; } };
})();
