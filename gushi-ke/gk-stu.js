/* 古诗课 · 学生页：各走各的，遇“小组关”停下等组员。
 * 步骤类型（lesson-*.js 的 steps）：
 *   say  {who:"hy|cg|qx", text, bg}            人物说一句
 *   poem {p}                                    读诗：点虚线词看注释，“听范读”（戴耳机）
 *   mc   {id,q,opts,a,ex}                       单选：错一次再想，错两次亮答案（同自学引擎）
 *   write{id,q,min,ph}                          自己写一两句（有字数下限），交上去，小组关里给组员看
 *   fill {id,items:[{pre,ans,post}],quiz}       默写填空
 *   gate {id,q,see:[写的题 id],min,tip}         小组关：到 2 人（或老师放行）开讨论；一人点“我来执笔”写、交给大屏；随时可以继续
 *   explore {id,viz,lead,q,min,ref,checks}      能拖能点的画面（gk-viz.js），动够了才能写发现；写完出参考说法，自己勾对照
 *   note {how,what}                             抄笔记到课本
 *   end  {text}
 * 数据都写进 live_answers：@pos（走到第几步）、@at:小组关、各题 id、G:小组关（本组答案，student＝组名，choice＝执笔人）。 */
(function () {
  "use strict";
  var L = window.GK_LESSON, S = window.LIVE_SYNC, ROSTER = (window.PROJ_ROSTER || {})[L.klass] || [];
  var PREVIEW = /[?&]preview=1/.test(location.search);
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function el(html) { var d = document.createElement("div"); d.innerHTML = html; return d.firstElementChild; }
  function norm(s) { return String(s || "").replace(/[\s，。、；：！？,.;:!?“”"'‘’（）()《》—…·]/g, ""); }
  function clen(s) { return norm(s).length; }
  /* 12-08 老师：“充分应用伴学……让伴学穿着运动装，大家一起去户外玩，在户外学这首诗。现在每个界面就是弹出题目。”
   * 改成户外舞台：背景是景，长歌（左）、清弦（右）穿运动装站在两边，底下是对话框；题目放在中间的小本子里，伴学一边说话一边带着做。
   * 12-08 老师：运动装像校服，不合适 → 换成日常便装（长歌蓝外套、清弦黄外套，都背着包，像出门研学）。
   * 说话时只叠一层“说话的嘴”（*_daily_face_talk），身体不换图，不会闪。伴学不揭晓答案、不评对错。 */
  var WHO = {
    hy: { name: "徽音老师", img: "../chars/teacher_outfit_outdoor.webp?v=3", talk: "../chars/teacher_outdoor_talk.webp?v=3", blink: "../chars/teacher_outdoor_blink.webp?v=2", side: "l" },
    cg: { name: "长歌", img: "../chars/changge_outfit_outdoor.webp?v=3", talk: "../chars/changge_outdoor_talk.webp?v=3", blink: "../chars/changge_outdoor_blink.webp?v=2", side: "r" },
    qx: { name: "清弦", img: "../chars/qingxian_outfit_outdoor.webp?v=4", talk: "../chars/qingxian_outdoor_talk.webp?v=3", blink: "../chars/qingxian_outdoor_blink.webp?v=2", side: "r" }
  };
  /* 12-08 老师：
   *  - 换户外装（GPT 出图，头部没动；新图上叠回了原来的脸，说话、眨眼仍用 *_daily_face_* 表情图）。
   *  - “大部分时候人物在画面中可以是半身，像麦琪的礼物一样……合适的时候可以全身”：默认半身；步骤写 full:true 时全身。
   *  - 徽音老师站左边；右边站长歌或清弦（谁刚说话站谁）。
   *  - “现在没有配音”：台词都录了音（voice/，Edge 声音同课堂版），顶栏可以静音。 */
  var FIG = {}, talkT = null, VO = window.LIVE_VOICE || {}, VV = window.LIVE_VOICE_V || "1", aud = null, rightWho = "cg";
  var MUTE = false; try { MUTE = localStorage.getItem("gk-mute") === "1"; } catch (e) {}
  function vtext(t) { return (t || "").replace(/（[^）]*）/g, "").replace(/[“”‘’「」《》]/g, "").replace(/——/g, "，").replace(/……/g, "，").replace(/\s+/g, ""); }
  function hash(s) { var h = 0x811c9dc5; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return ("0000000" + h.toString(16)).slice(-8); }
  function stageInit() {
    var st = $("#stage"); if (!st || st.dataset.ok) return; st.dataset.ok = 1;
    ["hy", "cg", "qx"].forEach(function (k) {
      var w = WHO[k], f = el("<div class='fig " + w.side + (k === "qx" ? " gone" : "") + "'><img class='b' src='" + w.img + "' alt=''><img class='t' src='" + w.talk + "' alt=''><img class='k' src='" + w.blink + "' alt=''></div>");
      st.appendChild(f); FIG[k] = f;
    });
    setInterval(function () { Object.keys(FIG).forEach(function (k) { if (Math.random() < .5) { FIG[k].classList.add("blink"); setTimeout(function () { FIG[k].classList.remove("blink"); }, 160); } }); }, 3200);
  }
  function stopVoice() { if (aud) { aud.pause(); aud = null; } clearTimeout(talkT); Object.keys(FIG).forEach(function (k) { FIG[k].classList.remove("talk"); }); }
  function speak(who, text, navFn, full) {
    stageInit(); stopVoice();
    document.body.classList.toggle("full", !!full);
    var d = $("#dlg"), w = WHO[who];
    if (who === "cg" || who === "qx") rightWho = who;
    FIG.cg.classList.toggle("gone", rightWho !== "cg"); FIG.qx.classList.toggle("gone", rightWho !== "qx");
    Object.keys(FIG).forEach(function (k) { FIG[k].classList.toggle("on", k === who); FIG[k].classList.toggle("dim", !!who && k !== who); });
    if (!who || !text) { d.className = "off"; d.innerHTML = ""; document.documentElement.style.setProperty("--dh", "0px"); return; }
    d.className = "";
    d.innerHTML = "<div class='dt'><div class='nm'>" + w.name + "</div><div class='tx'>" + esc(text) + "</div></div><div class='row nav'></div>";
    var f = FIG[who], key = hash(who + "|" + vtext(text));
    if (f) f.classList.add("talk");
    if (VO[key] && !MUTE && !PREVIEW_SILENT) {
      aud = new Audio("voice/" + key + ".mp3?v=" + VV);
      aud.onended = function () { if (f) f.classList.remove("talk"); };
      aud.play().catch(function () { talkT = setTimeout(function () { if (f) f.classList.remove("talk"); }, Math.min(7000, 260 * text.length)); });
    } else if (f) talkT = setTimeout(function () { f.classList.remove("talk"); }, Math.min(7000, 260 * text.length));
    if (navFn) navFn($(".nav", d)); else $(".nav", d).remove();
    setTimeout(function () { document.documentElement.style.setProperty("--dh", (d.className === "off" ? 0 : d.offsetHeight + window.innerHeight * .02) + "px"); }, 0);
  }
  var PREVIEW_SILENT = false;
  function muteBtn() { var b = el("<button class='chip mute'>" + (MUTE ? "🔇<span class='lb'> 已静音</span>" : "🔊<span class='lb'> 有声</span>") + "</button>"); b.onclick = function () { MUTE = !MUTE; try { localStorage.setItem("gk-mute", MUTE ? "1" : "0"); } catch (e) {} if (MUTE) stopVoice(); head(); }; return b; }


  var KEY = "gk-me-" + L.klass, me = null, sid = null, sess = null, rows = [], idx = 0, mine = {}, view = null;
  var HS = null; try { HS = JSON.parse(sessionStorage.getItem("hora-session") || "null"); } catch (e) {}
  var NMAP = (window.HORA_NAME_MAP || {})[HS && HS.cls] || {};
  try { me = (HS && NMAP[HS.name]) || localStorage.getItem(KEY); } catch (e) {}
  if (me && ROSTER.length && ROSTER.indexOf(me) < 0) me = null;

  // ---------- 数据 ----------
  function send(qid, choice, txt) {
    var row = { session: sid, qid: qid, student: (qid.indexOf("G:") === 0 ? (myGroup() || me) : me), choice: choice == null ? null : String(choice), txt: txt == null ? null : String(txt), id: "local" + Date.now() };
    if (PREVIEW || !sid) { rows.push(row); onRow(row); return Promise.resolve(); }
    return S.submit(sid, qid, row.student, row.choice, row.txt).catch(function () { toast("网络不稳，没交上，再点一次"); throw 0; });
  }
  function store() { try { localStorage.setItem("gk-st-" + sid + "-" + me, JSON.stringify({ idx: idx, mine: mine })); } catch (e) {} acctLater(); }
  /* 12-09 老师：“学生的作答也需要存在他们的账号里，老师都能看见的。”
   * 签到过的学生（首页签到，有 hora-session），每次作答、翻页后几秒，把这节课的全部作答存进他的账号（和自学版同一张表，“作答”页一人一行；
   * “摘要”一栏是能直接读的文字：每题题目＋他写的，小组关附上本组交到大屏的答案）。试课不存。 */
  var SITE = window.HORA_SITE || {}, acctT = null, acctBusy = false, acctAgain = false;
  function acctLater() { if (PREVIEW || !HS || !HS.pin || !SITE.sheetUrl) return; clearTimeout(acctT); acctT = setTimeout(acctSave, 3000); }
  function acctText() {
    var out = [], g = myGroup();
    L.steps.forEach(function (st, i) {
      var m = st.id && mine[st.id], lab = st.label || st.id || "";
      if (st.t === "mc" && m) out.push("【" + lab + "】" + (m.ok ? "对" : "错") + (m.t > 1 ? "（试了" + m.t + "次）" : ""));
      else if ((st.t === "explore" || st.t === "write") && m && m.t) out.push("【" + lab + "】" + m.t);
      else if (st.t === "fill" && m) out.push("【" + lab + "】对了 " + m.r + "/" + st.items.length + (m.r < st.items.length ? "　写的：" + (m.got || []).join(" | ") : ""));
      else if (st.t === "gate" && g) { var gr = rows.filter(function (r) { return r.qid === "G:" + st.id && r.student === g; }).pop(); if (gr && gr.txt) out.push("【" + lab + "·" + g + "（" + gr.choice + "执笔）】" + gr.txt); }
    });
    return out.join("\n");
  }
  function acctSave() {
    if (acctBusy) { acctAgain = true; return; }
    acctBusy = true;
    var body = JSON.stringify({ action: "save", lesson: L.id, lessonTitle: L.title + "（古诗课）", cls: HS.cls, name: HS.name, pin: HS.pin,
      payload: { kind: "gushi-ke", sid: sid, idx: idx, mine: mine }, summary: acctText(), progress: "做到第 " + (idx + 1) + "/" + L.steps.length + " 步" + (mine.__done ? "，走完了" : "") });
    fetch(SITE.sheetUrl, { method: "POST", body: body, keepalive: body.length < 60000 }).catch(function () {}).then(function () { acctBusy = false; if (acctAgain) { acctAgain = false; acctSave(); } });
  }
  addEventListener("pagehide", function () { if (acctT) { clearTimeout(acctT); acctT = null; acctSave(); } });
  function restore0() { try { var x = JSON.parse(localStorage.getItem("gk-st-" + sid + "-" + me) || "null"); if (x) { idx = x.idx || 0; mine = x.mine || {}; skipped = mine.__skip || []; } } catch (e) {} }
  setInterval(function () { pull(); }, 20000);
  function groups() { return (sess && sess.state && sess.state.groups) || {}; }
  function restore() { restore0(); if (Object.keys(mine).length) acctLater(); }
  function myGroup() { var g = groups(); for (var k in g) if ((g[k] || []).indexOf(me) >= 0) return k; return null; }
  function members() { var g = myGroup(); return g ? groups()[g] : [me]; }
  function released(gid) { var r = sess && sess.state && sess.state.release; return !!(r && r[gid + "|" + myGroup()]); }
  function arrived(gid) { var s = {}; if (L.steps[idx] && L.steps[idx].id === gid) s[me] = 1; rows.forEach(function (r) { if (r.qid === "@at:" + gid) s[r.student] = 1; }); return s; }
  /* 12-07 老师：“组员进度不一致还非得等，难处理”。改为：
   *  - 组里到了 2 人（不满 2 人的组按全员）就开讨论，不用等齐；老师仍可“放行”。
   *  - 已经开讨论（或有组员在关口等了 2 分钟以上），没到的同学顶上出现提示，点一下直接去小组关；跳过的题记下来，最后一页可以回去补。
   *  - 本组答案交了以后，后到的同学还能在上面补充、再交一次。 */
  function needN() { return Math.min(2, members().length); }
  function gateOpen(gid) { var a = arrived(gid), n = members().filter(function (x) { return a[x]; }).length; return released(gid) || n >= needN(); }
  function waitedLong(gid) { var t = Date.now(); return rows.some(function (r) { return r.qid === "@at:" + gid && r.student !== me && members().indexOf(r.student) >= 0 && r.created_at && t - Date.parse(r.created_at) > 120000; }); }
  function groupAns(gid) { var g = myGroup() || me, x = null; rows.forEach(function (r) { if (r.qid === "G:" + gid && r.student === g) x = r; }); return x; }

  function toast(t) { var d = el("<div style='position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#2f2a24;color:#fff;padding:10px 18px;border-radius:99px;z-index:30;font-family:sans-serif'>" + esc(t) + "</div>"); document.body.appendChild(d); setTimeout(function () { d.remove(); }, 2600); }

  // ---------- 进课堂 ----------
  function pickName() {
    $("#m").innerHTML = "<div class='card'><div class='q'>选你自己的名字：</div><div class='names'>" + ROSTER.map(function (n) { return "<button>" + esc(n) + "</button>"; }).join("") + "</div></div>";
    Array.prototype.forEach.call(document.querySelectorAll(".names button"), function (b) {
      b.onclick = function () { me = b.textContent; try { localStorage.setItem(KEY, me); } catch (e) {} join(); };
    });
  }
  function join() {
    head();
    if (PREVIEW) { sid = "preview"; sess = { state: { groups: {} } }; mine = {}; idx = 0; var s0 = (location.search.match(/[?&]s=(\d+)/) || [])[1]; go(s0 ? +s0 : 0); return; }
    $("#m").innerHTML = "<div class='wait'>等老师开始上课……<br><small>老师在大屏上点“开始上课”以后，这里会自动进入。</small></div>";
    var tries = 0;
    (function look() {
      S.latestLive(L.id).then(function (row) {
        if (!row) { if (++tries < 400) setTimeout(look, 4000); return; }
        sess = row; sid = row.id; restore();
        S.onSession(sid, function (n) { sess = n; head(); pull(); if (view && view.refresh) view.refresh(); if (n.state && n.state.ended) toast("老师宣布下课了"); });
        S.onAnswer(sid, function (r) { rows.push(r); onRow(r); });
        S.answers(sid).then(function (all) {
          rows = all || [];
          rows.forEach(function (r) { if (r.student === me && r.qid === "@pos") { var n = parseInt(r.choice, 10); if (n > idx) idx = n; } });
          go(Math.min(idx, L.steps.length - 1));
        });
      }).catch(function () { setTimeout(look, 5000); });
    })();
  }
  var skipped = [];
  function pull() {
    var bn = $("#pull"); if (!bn || PREVIEW || !sid) return;
    var cur = L.steps[idx], show = null;
    for (var i = idx + 1; i < L.steps.length; i++) { var g = L.steps[i]; if (g.t !== "gate") continue; if (gateOpen(g.id) || waitedLong(g.id)) show = { i: i, g: g }; break; }
    if (!show || (cur && cur.t === "gate")) { bn.style.display = "none"; return; }
    bn.style.display = "flex";
    bn.innerHTML = "<span>你们组" + (gateOpen(show.g.id) ? "已经在讨论「" : "有人在「") + esc(show.g.label) + (gateOpen(show.g.id) ? "」了" : "」等你") + "。没做完的题，过后可以回来补。</span><button>去小组关 ▸</button>";
    $("button", bn).onclick = function () {
      for (var k = idx; k < show.i; k++) { var s = L.steps[k]; if (/^(mc|write|fill)$/.test(s.t) && !mine[s.id] && skipped.indexOf(k) < 0) skipped.push(k); }
      mine.__skip = skipped; go(show.i);
    };
  }
  function onRow(r) {
    if (r.qid.indexOf("@at:") === 0 || r.qid.indexOf("G:") === 0) pull(); if (view && view.refresh && (r.qid.indexOf("@at:") === 0 || r.qid.indexOf("G:") === 0 || (view.see && view.see.indexOf(r.qid) >= 0))) view.refresh(); }
  function head() {
    var g = sess && myGroup();
    $("#top").innerHTML = "<span class='t'>" + esc(L.title) + "</span>" + (PREVIEW ? "<span class='chip' style='background:#e8b45a;color:#2f2a24'>试课</span>" : "") +
      "<span class='grow'></span>" + (me ? "<span class='chip'>" + esc(me) + (g ? " · " + esc(g) : "") + "</span>" : "") +
      "<span class='bar'><i style='width:" + Math.round(100 * idx / (L.steps.length - 1)) + "%'></i></span>";
    $("#top").insertBefore(muteBtn(), $("#top .bar"));
    if (!PREVIEW && me) { var xb = el("<button class='chip mute'>离开课堂</button>"); xb.onclick = function () { if (!confirm("离开课堂？你的进度已经保存，下次从首页再点进这节课，会接着刚才那一步做。")) return; stopVoice(); store(); location.href = "../index.html"; }; $("#top").insertBefore(xb, $("#top .bar")); }
    if (PREVIEW) { var qb = el("<button class='chip mute'>退出试课</button>"); qb.onclick = function () { stopVoice(); try { window.close(); } catch (e) {} setTimeout(function () { if (history.length > 1) history.back(); else location.href = "index.html"; }, 150); }; $("#top").insertBefore(qb, $("#top .bar")); }
  }

  // ---------- 走步 ----------
  var lastBg = null;
  function setBg(st) {
    var p = st.bg || st.p, bg = p && L.poems[p] ? L.poems[p].bg : (p && /^gs-/.test(p) ? "img/" + p + ".webp" : null);
    if (!bg) bg = lastBg; if (!bg) { var k = Object.keys(L.poems)[0]; bg = L.poems[k].bg; }
    lastBg = bg; $("#bg").style.backgroundImage = "url('" + bg + "')";
  }
  function go(i) {
    stopAudio(); if (FIG.hy) stopVoice();
    idx = Math.max(0, Math.min(i, L.steps.length - 1)); store(); head();
    var st = L.steps[idx]; setBg(st); view = null;
    if (!PREVIEW && sid) S.submit(sid, "@pos", me, idx + ":" + Date.now(), st.label || st.t).catch(function () {});   // 带时间：连着点很快时，大屏按时间取最新的一条
    var m = $("#m"); m.innerHTML = ""; m.className = st.t === "say" ? "empty" : "";
    if (st.t !== "say") speak(st.who || null, st.say || null, null, st.full);
    (R[st.t] || R.say)(st, m);
    $("#m").scrollTop = 0; pull();
  }
  function nextBtn(box, label, enabled) {
    var b = el("<button class='go'>" + (label || "继续 ▸") + "</button>"); b.disabled = enabled === false;
    b.onclick = function () { go(idx + 1); }; box.appendChild(b); return b;
  }
  function backBtn(box) { if (idx === 0) return; var b = el("<button class='go sec' style='margin-right:10px'>◂ 上一步</button>"); b.onclick = function () { go(idx - 1); }; box.insertBefore(b, box.firstChild); }

  var audio = null;
  function stopAudio() { if (audio) { audio.pause(); audio = null; } }
  function playSeq(list, btn) {
    if (audio) { stopAudio(); btn.textContent = "🎧 听范读"; return; }
    var k = 0; btn.textContent = "■ 停";
    (function one() { if (k >= list.length) { audio = null; btn.textContent = "🎧 听范读"; return; } audio = new Audio(list[k++]); audio.onended = one; audio.play().catch(function () { audio = null; btn.textContent = "🎧 听范读"; }); })();
  }

  var R = {};
  R.say = function (st, m) {
    speak(st.who || "hy", st.text, function (nav) { backBtn(nav); nextBtn(nav); }, st.full);
    if (st.note) m.appendChild(el("<div class='scene-note'>" + esc(st.note) + "</div>"));
  };
  R.poem = function (st, m) {
    var P = L.poems[st.p], keys = Object.keys(P.gloss).sort(function (a, b) { return b.length - a.length; }), used = {};
    var lines = P.lines.map(function (ln) {
      var parts = [{ s: ln }];
      keys.forEach(function (k) {
        if (used[k]) return;
        for (var i = 0; i < parts.length; i++) {
          if (parts[i].k) continue; var j = parts[i].s.indexOf(k); if (j < 0) continue;
          var a = parts[i].s.slice(0, j), b = parts[i].s.slice(j + k.length);
          parts.splice(i, 1, { s: a }, { s: k, k: k }, { s: b }); used[k] = 1; break;
        }
      });
      return "<div class='ln'>" + parts.map(function (p) { return p.k ? "<span class='g' data-k='" + esc(p.k) + "'>" + esc(p.s) + "</span>" : esc(p.s); }).join("") + "</div>";
    }).join("");
    var c = el("<div class='card poem'><div class='lab'>" + esc(st.label || "") + "</div><h2>" + esc(P.title) + "</h2><div class='au'>" + esc(P.author) + "</div>" + lines +
      "<div class='gl'></div><div class='src'>" + esc(P.source) + "</div>" + (st.tip ? "<div class='tip'>" + esc(st.tip) + "</div>" : "") +
      "<div class='row nav' style='justify-content:center'><button class='go sec au2'>🎧 听范读</button></div></div>");
    m.appendChild(c);
    Array.prototype.forEach.call(c.querySelectorAll(".g"), function (s) { s.onclick = function () { $(".gl", c).textContent = s.dataset.k + "：" + P.gloss[s.dataset.k]; }; });
    $(".au2", c).onclick = function () { playSeq(P.audio, this); };
    var nav = $(".nav", c); backBtn(nav); nextBtn(nav);
  };
  R.mc = function (st, m) {
    var c = el("<div class='card'><div class='lab'>" + esc(st.label || "选一选") + "</div><div class='q'>" + esc(st.q) + "</div><div class='opts'></div><div class='fb'></div><div class='row nav'></div></div>");
    m.appendChild(c);
    var box = $(".opts", c), tries = 0, done = !!mine[st.id], nb;
    st.opts.forEach(function (o, i) {
      var b = el("<button>" + "ABCD"[i] + "．" + esc(o) + "</button>"); box.appendChild(b);
      b.onclick = function () {
        if (done) return; tries++;
        if (i === st.a) { b.className = "ok"; finish(true); }
        else if (tries < 2) { b.className = "no"; b.disabled = true; $(".fb", c).innerHTML = "<div class='ex' style='border-color:#b23a2a;background:#fbeeec'>再想想，回到诗里看看。</div>"; }
        else { b.className = "no"; box.children[st.a].className = "ok"; finish(false); }
      };
    });
    function finish(ok) {
      done = true; mine[st.id] = { ok: ok, t: tries }; store();
      Array.prototype.forEach.call(box.children, function (x) { x.disabled = true; });
      $(".fb", c).innerHTML = "<div class='ex'>" + (ok ? "对。" : "正确答案是 " + "ABCD"[st.a] + "。") + esc(st.ex) + "</div>";
      send(st.id, ok ? "对" : "错", "试了 " + tries + " 次").catch(function () {});
      nb.disabled = false;
    }
    var nav = $(".nav", c); backBtn(nav); nb = nextBtn(nav, null, done);
    if (done) { box.children[st.a].className = "ok"; Array.prototype.forEach.call(box.children, function (x) { x.disabled = true; }); $(".fb", c).innerHTML = "<div class='ex'>" + esc(st.ex) + "</div>"; }
  };
  function writer(c, key, min, ph, prev) {
    var ta = $("textarea", c), cnt = $(".cnt", c);
    var dk = "gk-dr-" + sid + "-" + me + "-" + key;
    try { ta.value = localStorage.getItem(dk) || prev || ""; } catch (e) { ta.value = prev || ""; }
    ta.placeholder = ph || "";
    function upd() { var n = clen(ta.value); cnt.textContent = "已写 " + n + " 字" + (n < min ? "（至少 " + min + " 字）" : ""); cnt.className = "cnt" + (n < min ? " short" : ""); try { localStorage.setItem(dk, ta.value); } catch (e) {} return n >= min; }
    ta.oninput = function () { var ok = upd(); c.dispatchEvent(new CustomEvent("len", { detail: ok })); };
    upd(); return ta;
  }
  R.write = function (st, m) {
    var c = el("<div class='card'><div class='lab'>" + esc(st.label || "写一写") + "</div><div class='q'>" + esc(st.q) + "</div><textarea></textarea><div class='row'><span class='cnt'></span><span style='flex:1'></span><button class='go sub'>交上去</button></div><div class='fb'></div><div class='row nav'></div></div>");
    m.appendChild(c);
    var ta = writer(c, st.id, st.min, st.ph, mine[st.id] && mine[st.id].t), sub = $(".sub", c), nav = $(".nav", c), nb;
    function can() { sub.disabled = clen(ta.value) < st.min; }
    c.addEventListener("len", can); can();
    sub.onclick = function () {
      var t = ta.value.trim(); sub.disabled = true;
      send(st.id, null, t).then(function () { mine[st.id] = { t: t }; store(); $(".fb", c).innerHTML = "<div class='ex'>交好了。到小组关的时候，组员能看到你写的这一句。</div>"; nb.disabled = false; sub.textContent = "改了再交"; can(); }).catch(function () { can(); });
    };
    backBtn(nav); nb = nextBtn(nav, null, !!mine[st.id]);
    if (mine[st.id]) sub.textContent = "改了再交";
  };
  function fillBox(items, onDone, quiz, prev) {
    var c = el("<div></div>");
    items.forEach(function (it, k) {
      var w = Math.max(3, it.ans.length) * 1.15 + 1;
      c.appendChild(el("<div class='fl'>" + esc(it.pre || "") + "<input data-k='" + k + "' style='width:" + w + "em' autocomplete='off'>" + esc(it.post || "") + "<span class='rt'></span></div>"));
    });
    var bt = el("<div class='row'><button class='go chk'>检查</button></div>"); c.appendChild(bt);
    var ins = c.querySelectorAll("input");
    if (prev) prev.forEach(function (v, k) { if (ins[k]) ins[k].value = v; });
    $(".chk", c).onclick = function () {
      var right = 0, got = [];
      items.forEach(function (it, k) {
        var v = ins[k].value, ok = norm(v) === norm(it.ans), rt = ins[k].parentNode.querySelector(".rt");
        got.push(v); if (ok) right++;
        rt.className = "rt " + (ok ? "ok" : "no"); rt.textContent = ok ? "✓" : "✗ " + it.ans;
        ins[k].disabled = true;
      });
      this.remove(); onDone(right, got);
    };
    return c;
  }
  // 12-08 老师：“默写小测直接让默写太难了，应该先给原文，然后试着默写。”——先看原文（可以小声背几遍），再遮住默。
  function poemsOf(items) {
    var out = [];
    Object.keys(L.poems).forEach(function (k) { var t = L.poems[k].lines.join(""); if (items.some(function (it) { return t.indexOf(it.ans) >= 0; })) out.push(L.poems[k]); });
    return out;
  }
  R.fill = function (st, m) {
    var c = el("<div class='card'><div class='lab'>" + esc(st.label || "默写") + "</div><div class='q'></div><div class='fbx'></div><div class='fb'></div><div class='row nav'></div></div>");
    m.appendChild(c);
    var nav = $(".nav", c), nb;
    function look() {
      $(".q", c).textContent = "先看原文，小声背两三遍。背熟了点“遮住原文，开始默”。" + (st.quiz ? "小测只能检查一次。" : "");
      $(".fb", c).innerHTML = "";
      var box = $(".fbx", c); box.innerHTML = "";
      poemsOf(st.items).forEach(function (P) {
        box.appendChild(el("<div class='orig'><div class='ot'>《" + esc(P.title) + "》</div>" + P.lines.map(function (l) { return "<div>" + esc(l) + "</div>"; }).join("") + "</div>"));
      });
      var go1 = el("<div class='row'><button class='go'>遮住原文，开始默 ▸</button></div>"); box.appendChild(go1);
      $("button", go1).onclick = mount;
    }
    function mount() {
      $(".q", c).textContent = st.quiz ? "原文遮住了。填出下面的句子，只能检查一次。" : "原文遮住了。把空填上，再点“检查”。错字要算错。";
      $(".fbx", c).innerHTML = "";
      $(".fbx", c).appendChild(fillBox(st.items, function (right, got) {
        mine[st.id] = { r: right, got: got }; store();
        send(st.id, right + "/" + st.items.length, got.join(" | ")).catch(function () {});
        $(".fb", c).innerHTML = "<div class='ex'>对了 " + right + " / " + st.items.length + "。" + (right < st.items.length ? "把错的那句在本子上写三遍。" : "全对！") + "</div>";
        if (!st.quiz && right < st.items.length) { var again = el("<button class='go sec' style='margin-top:10px'>再看一遍原文，再默</button>"); again.onclick = look; $(".fb", c).appendChild(again); }
        nb.disabled = false;
      }, st.quiz));
      if (!st.quiz) { var peek = el("<div class='row'><button class='go sec'>想不起来，回去看原文</button></div>"); $("button", peek).onclick = look; $(".fbx", c).appendChild(peek); }
    }
    backBtn(nav); nb = nextBtn(nav, null, !!mine[st.id]);
    if (st.quiz && mine[st.id]) { $(".q", c).textContent = ""; $(".fbx", c).innerHTML = "<div class='ex'>你已经做过了：对了 " + mine[st.id].r + " / " + st.items.length + "。</div>"; }
    else look();
  };
  // 等组员时的默写小练：从已经读过的诗里随机挖空
  function drillLine() {
    var ps = []; for (var i = 0; i <= idx; i++) { var s = L.steps[i]; if (s.t === "poem" && ps.indexOf(s.p) < 0) ps.push(s.p); }
    if (!ps.length) ps = Object.keys(L.poems);
    var P = L.poems[ps[Math.floor(Math.random() * ps.length)]];
    // 只在同一联里挖空：前半句以“，”结尾，和后半句配成一对，挖掉其中一半
    var cl = P.lines.join("").match(/[^，。]+[，。]/g) || [], pairs = [];
    for (var k = 0; k + 1 < cl.length; k++) if (/，$/.test(cl[k])) pairs.push([cl[k].slice(0, -1), cl[k + 1].slice(0, -1), cl[k + 1].slice(-1)]);
    var pr = pairs[Math.floor(Math.random() * pairs.length)], front = Math.random() < .5;
    var item = front ? { ans: pr[0], post: "，" + pr[1] + pr[2] } : { pre: pr[0] + "，", ans: pr[1], post: pr[2] };
    return { title: P.title, item: item };
  }
  // 小组关（12-08 老师：“看不懂逻辑，而且没有继续”）——分四步写清楚：①等组员 ②一起看题讨论 ③一人执笔交给大屏 ④继续
  function penOf(gid) { var x = null; rows.forEach(function (r) { if (r.qid === "@pen:" + gid && members().indexOf(r.student) >= 0) x = r.student; }); return x; }
  R.gate = function (st, m) {
    var gid = st.id;
    if (!PREVIEW && sid && !rows.some(function (r) { return r.qid === "@at:" + gid && r.student === me; })) send("@at:" + gid, null, null).catch(function () {});
    var c = el("<div class='card gate'><div class='ghd'><h3>" + esc(st.label) + "：小组讨论</h3><ol class='gsteps'><li>等组员</li><li>看题、讨论</li><li>一人执笔，交给大屏</li><li>继续往下走</li></ol></div><div class='mates'></div><div class='body'></div><div class='row nav'></div></div>");
    m.appendChild(c);
    var body = $(".body", c), shown = null, nb;
    view = { see: st.see || [], refresh: draw };
    var nav = $(".nav", c); backBtn(nav);
    nb = el("<button class='go'>继续 ▸</button>"); nav.appendChild(nb);
    nb.onclick = function () { if (!groupAns(gid) && !confirm("你们组还没把答案交给大屏。确定先往下走吗？")) return; go(idx + 1); };
    function isOpen() { return PREVIEW ? !!c._pv : gateOpen(gid); }
    function stage() { if (!isOpen()) return 1; if (groupAns(gid)) return 4; return penOf(gid) ? 3 : 2; }
    function draw() {
      var mem = members(), a = arrived(gid), sg = stage();
      $(".mates", c).innerHTML = (myGroup() ? "<b>" + esc(myGroup()) + "</b>" : "") + mem.map(function (n) { return "<span class='" + (a[n] ? "in" : "") + "'>" + (a[n] ? "✓ " : "… ") + esc(n) + "</span>"; }).join("");
      Array.prototype.forEach.call(c.querySelectorAll(".gsteps li"), function (li, i) { li.className = i + 1 < sg ? "done" : i + 1 === sg ? "now" : ""; });
      var key = sg === 1 ? "wait" : "open";
      if (key !== shown) { shown = key; body.innerHTML = ""; if (key === "wait") waitView(); else openView(); }
      if (key === "open") { peers(); penArea(); }
    }
    function waitView() {
      body.appendChild(el("<div class='q'>先停在这里。组里再到一个人，讨论就开始（没到的组员会收到提示）。等的时候练一练默写：</div>"));
      if (PREVIEW) { var pv = el("<button class='go sec'>（试课）假装组员到了，打开讨论</button>"); pv.onclick = function () { c._pv = 1; draw(); }; body.appendChild(pv); }
      var dr = el("<div class='drill'></div>"); body.appendChild(dr);
      (function one() {
        dr.innerHTML = ""; var d = drillLine();
        dr.appendChild(el("<div class='lab'>《" + esc(d.title) + "》</div>"));
        dr.appendChild(fillBox([d.item], function () { var n = el("<button class='go sec' style='margin-top:8px'>再来一句</button>"); n.onclick = one; dr.appendChild(n); }));
      })();
    }
    function openView() {
      body.appendChild(el("<div class='gq'><div class='lab'>讨论题</div><div class='q'>" + esc(st.q) + "</div>" + (st.tip ? "<div class='tip'>怎么讨论：" + esc(st.tip) + "</div>" : "") + "</div>"));
      body.appendChild(el("<div class='peers'></div>"));
      body.appendChild(el("<div class='pen'></div>"));
    }
    var editing = false, ta = null;
    function penArea() {
      var box = $(".pen", c); if (!box) return;
      var pen = PREVIEW ? me : penOf(gid), ga = groupAns(gid);
      if (ta && document.body.contains(ta) && pen === me && (editing || !ga)) return;   // 正在写，不打断
      box.innerHTML = ""; ta = null;
      if (ga && !editing) {
        box.appendChild(el("<div class='sent'><div class='lab'>本组答案已交给大屏（" + esc(ga.choice || "") + " 执笔）</div>" + esc(ga.txt) + "</div>"));
        var ed = el("<button class='go sec' style='margin-top:10px'>我来补充修改</button>"); ed.onclick = function () { editing = true; claim(); }; box.appendChild(ed);
        box.appendChild(el("<div class='tip'>交好了，点下面的“继续”往下走。</div>"));
        return;
      }
      if (!pen) {
        box.appendChild(el("<div class='tip'>讨论得差不多了，就请一个人执笔。谁来写？</div>"));
        var b = el("<button class='go'>我来执笔</button>"); b.onclick = claim; box.appendChild(b); return;
      }
      if (pen !== me) {
        box.appendChild(el("<div class='tip'><b>" + esc(pen) + "</b> 在执笔。你看着题和组员写的，口头帮 TA 想、帮 TA 改；交上来以后，这里会显示你们组的答案。</div>"));
        var sw = el("<button class='go sec'>换我来执笔</button>"); sw.onclick = claim; box.appendChild(sw); return;
      }
      var w = el("<div><div class='lab'>你在执笔：把组里商量好的写下来（至少 " + st.min + " 字）</div><textarea></textarea><div class='row'><span class='cnt'></span><span style='flex:1'></span><button class='go sub'>交给大屏</button></div></div>"); box.appendChild(w);
      ta = writer(w, "G" + gid, st.min, "我们组认为……", ga ? ga.txt : "");
      var sub = $(".sub", w); function can() { sub.disabled = clen(ta.value) < st.min; } w.addEventListener("len", can); can();
      sub.onclick = function () { var t = ta.value.trim(); sub.disabled = true; send("G:" + gid, me, t).then(function () { editing = false; ta = null; toast("交上去了，大屏上能看到"); draw(); }).catch(function () { can(); }); };
    }
    function claim() { if (PREVIEW) { draw(); return; } send("@pen:" + gid, null, null).then(draw).catch(function () {}); }
    function peers() {
      var box = $(".peers", c); if (!box) return;
      var mem = members(), out = [];
      (st.see || []).forEach(function (q) {
        mem.forEach(function (n) {
          var x = null; rows.forEach(function (r) { if (r.qid === q && r.student === n) x = r; });
          if (n === me && !x && mine[q] && mine[q].t) x = { txt: mine[q].t };
          if (x && x.txt) out.push("<div class='peer'><b>" + esc(n) + "</b>" + esc(x.txt) + "</div>");
        });
      });
      box.innerHTML = out.length ? "<div class='lab'>组员刚才自己写的（先每人说说）</div>" + out.join("") : "";
    }
    draw();
  };
  // 看一看、动一动，再自己写发现；写完才出参考说法，再自己对照（12-08 老师：赏析不要用选择题一下子给答案）
  R.explore = function (st, m) {
    var c = el("<div class='card'><div class='lab'>" + esc(st.label || "看一看，动一动") + "</div>" + (st.lead ? "<div class='q'>" + esc(st.lead) + "</div>" : "") + "<div class='vbox'></div>" +
      "<div class='wr'><div class='lab' style='margin-top:14px'>写下你的发现</div><div class='q'>" + esc(st.q) + "</div><textarea disabled></textarea><div class='row'><span class='cnt'></span><span style='flex:1'></span><button class='go sub' disabled>交上去</button></div></div><div class='fb'></div><div class='row nav'></div></div>");
    m.appendChild(c);
    var ta = writer(c, st.id, st.min, "先动一动上面的画面，再写。", mine[st.id] && mine[st.id].t), sub = $(".sub", c), nav = $(".nav", c), nb, ok = !!mine[st.id];
    function can() { sub.disabled = !ok || clen(ta.value) < st.min; }
    c.addEventListener("len", can);
    window.GK_VIZ[st.viz]($(".vbox", c), function () { ok = true; ta.disabled = false; ta.placeholder = st.ph || "我发现……"; can(); });
    if (ok) { ta.disabled = false; }
    function reveal() {
      var fb = $(".fb", c); fb.innerHTML = "<div class='ex'><b>参考说法：</b>" + esc(st.ref) + "</div><div class='lab' style='margin-top:10px'>对照一下，你说到了哪几点？（自己勾）</div>";
      st.checks.forEach(function (k, i) { var l = el("<label class='chk'><input type='checkbox'> " + esc(k) + "</label>"); fb.appendChild(l); var cb = $("input", l); cb.checked = !!(mine[st.id] && mine[st.id].c && mine[st.id].c[i]); cb.onchange = function () { mine[st.id].c = mine[st.id].c || []; mine[st.id].c[i] = cb.checked; store(); send(st.id + ":对照", mine[st.id].c.filter(Boolean).length + "/" + st.checks.length, null).catch(function () {}); }; });
      nb.disabled = false;
    }
    sub.onclick = function () {
      var t = ta.value.trim(); sub.disabled = true;
      send(st.id, null, t).then(function () { mine[st.id] = mine[st.id] || {}; mine[st.id].t = t; store(); sub.textContent = "改了再交"; can(); reveal(); }).catch(function () { can(); });
    };
    backBtn(nav); nb = nextBtn(nav, null, false); can();
    if (mine[st.id] && mine[st.id].t) { sub.textContent = "改了再交"; reveal(); }
  };
  // 12-08 老师：“笔记只涉及字词，字词需要涉及到赏析……一定要适量，不要硬让学生写很多。”——每首诗读完、探究完就记一次：字词注在原文旁，赏析抄三行。
  R.note = function (st, m) {
    var P = null; Object.keys(L.poems).forEach(function (k) { if ((st.label || "").indexOf(L.poems[k].title) >= 0) P = L.poems[k]; });
    var li = function (x) { return "<li>" + esc(x) + "</li>"; };
    var c = el("<div class='card note'><div class='lab'>" + esc(st.label || "笔记") + "</div>" +
      (st.zi ? "<div class='nh'>字词 · 注在课本原文旁边</div><div class='what'><ul>" + st.zi.map(li).join("") + "</ul></div>" : "") +
      (st.shang ? "<div class='nh'>赏析 · 抄在诗旁空白处</div><div class='what'><ul>" + st.shang.map(li).join("") + "</ul></div>" : "") +
      (st.how ? "<ul>" + st.how.map(li).join("") + "</ul>" : "") + (st.what ? "<div class='what'><ul>" + st.what.map(li).join("") + "</ul></div>" : "") +
      "<div class='row nav'></div></div>");
    m.appendChild(c); var nav = $(".nav", c); backBtn(nav);
    var b = nextBtn(nav, "我记好了 ▸", !!mine["note" + idx]);
    if (!mine["note" + idx]) { var n = 25; b.textContent = "记完再点（" + n + "）"; var iv = setInterval(function () { n--; if (n <= 0 || !document.body.contains(b)) { clearInterval(iv); b.textContent = "我记好了 ▸"; b.disabled = false; mine["note" + idx] = 1; store(); } else b.textContent = "记完再点（" + n + "）"; }, 1000); }
  };
  R.end = function (st, m) {
    speak("hy", st.text, function (nav) { backBtn(nav); }, st.full);
    var left = skipped.filter(function (k) { return !mine[L.steps[k].id]; });
    if (left.length) {
      var b = el("<div class='card'><div class='lab'>还没做的题（刚才为了去小组关跳过的）</div><div class='row'></div></div>"); m.appendChild(b);
      left.forEach(function (k) { var x = el("<button class='go sec' style='margin:4px 8px 4px 0'>" + esc(L.steps[k].label || "第 " + (k + 1) + " 步") + "</button>"); x.onclick = function () { go(k); }; $(".row", b).appendChild(x); });
    }
    if (!PREVIEW && sid) send("@done", null, null).catch(function () {}); mine.__done = 1; store();
  };

  // ---------- 开始 ----------
  if (!ROSTER.length && !PREVIEW) ROSTER = [];
  if (PREVIEW && !me) me = "试课";
  if (me) join(); else pickName();
})();
