/* 古诗课 · 大屏（老师用）：分组、开始上课、看每个人走到哪、小组关放行、各组答案上墙。
 * 分组存在这台电脑的浏览器里（gk-groups-g8），开课时写进课堂状态；网站代码里没有分组。 */
(function () {
  "use strict";
  var L = window.GK_LESSON, S = window.LIVE_SYNC, ROSTER = (window.PROJ_ROSTER || {})[L.klass] || [];
  var GN = ["长歌组", "清弦组"], GKEY = "gk-groups-" + L.klass;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var sid = null, state = null, rows = [], clk = null;
  var gates = L.steps.map(function (s, i) { return s.t === "gate" ? { id: s.id, i: i, label: s.label, q: s.q } : null; }).filter(Boolean);
  var last = L.steps.length - 1;

  // 12-08 老师：系统自动分组。默认按老师 12-07 定的两组（名字已在 ketang/roster.js 里；学生情况只存在项目文档里）；这台电脑上改过就按改过的
  var DEFAULT = { g8: { "长歌组": ["李舒雅", "厉惠媛", "李墨可", "胡多加"], "清弦组": ["施在恩", "宋嘉怡", "潘思成", "宋谦恩"] } };
  function loadGroups() { var g = null; try { g = JSON.parse(localStorage.getItem(GKEY) || "null"); } catch (e) {} if (!g) g = JSON.parse(JSON.stringify(DEFAULT[L.klass] || {})); g = g || {};
    // 名单里新来的同学：自动放进人少的一组
    ROSTER.forEach(function (n) { if (!whichGroup(g, n)) { var k = GN.slice().sort(function (a, b) { return (g[a] || []).length - (g[b] || []).length; })[0]; (g[k] = g[k] || []).push(n); } }); GN.forEach(function (n) { g[n] = (g[n] || []).filter(function (x) { return ROSTER.indexOf(x) >= 0; }); }); return g; }
  function saveGroups(g) { try { localStorage.setItem(GKEY, JSON.stringify(g)); } catch (e) {} }
  function whichGroup(g, n) { for (var k in g) if (g[k].indexOf(n) >= 0) return k; return null; }

  // ---------- 开课前 ----------
  function setup(editing) {
    document.body.className = "scr";
    var g = editing ? JSON.parse(JSON.stringify(state.groups || {})) : loadGroups();
    var other = L.n === 1 ? 2 : 1;
    $("#app").innerHTML = "<div id='setup'><h1>" + esc(L.title) + "</h1><div style='color:#8a8177'>" + esc(L.sub) + "</div>" +
      "<p>已经自动分好组，直接点“开始上课”就行。要调整：点名字，在<b style='color:#b0643a'>长歌组</b>、<b style='color:#3f6f6a'>清弦组</b>、不分组之间切换。</p>" +
      "<div class='chips'></div><div id='cnt' style='color:#8a8177'></div>" +
      "<div class='btns'>" + (editing ? "<button id='save'>保存分组，回到大屏</button>" :
        "<button id='start'>开始上课</button><button id='resume' class='sec' style='display:none'>回到刚才的课堂</button><a class='sec' href='xue.html?d=" + L.n + "&preview=1' target='_blank'>试课（打开学生页，不计入课堂）</a><a class='sec' href='index.html?d=" + other + "'>换到第" + (other === 1 ? "一" : "二") + "节</a><a class='sec' href='../index.html'>退出</a>") + "</div>" +
      "<p style='font-size:14px'>上课流程：学生在弦歌里会自动弹出“进入课堂”。每人各走各的；到了小组关，组里到了 2 人就开讨论，没到的同学屏幕上会出现“去小组关”的提示；只有 1 人在等、又不想让他干等时，点“放行”。</p></div>";
    function draw() {
      $(".chips").innerHTML = ROSTER.map(function (n) { var k = whichGroup(g, n); return "<button data-n='" + esc(n) + "'" + (k ? " data-g='" + k + "'" : "") + ">" + esc(n) + "<small>" + (k || "未分组") + "</small></button>"; }).join("");
      Array.prototype.forEach.call(document.querySelectorAll(".chips button"), function (b) {
        b.onclick = function () {
          var n = b.dataset.n, k = whichGroup(g, n), j = GN.indexOf(k);
          GN.forEach(function (x) { g[x] = (g[x] || []).filter(function (y) { return y !== n; }); });
          if (j < GN.length - 1) g[GN[j + 1]].push(n);
          draw();
        };
      });
      $("#cnt").textContent = GN.map(function (k) { return k + " " + (g[k] || []).length + " 人"; }).join("　");
    }
    GN.forEach(function (k) { g[k] = g[k] || []; }); draw();
    if (editing) { $("#save").onclick = function () { state.groups = g; saveGroups(g); push(); board(); }; return; }
    $("#start").onclick = function () {
      saveGroups(g); this.disabled = true; this.textContent = "正在开课……";
      S.create(L.id, L.klass).then(function (id) {
        sid = id; state = { live: true, stuUrl: L.stuUrl, title: "古诗课：" + L.title, groups: g, release: {}, t0: Date.now() };
        return push();
      }).then(begin).catch(function (e) { alert("开课没成功，请检查网络再试。"); console.warn(e); $("#start").disabled = false; $("#start").textContent = "开始上课"; });
    };
    S.latestLive(L.id).then(function (row) {
      if (!row) return; var b = $("#resume"); if (!b) return; b.style.display = "";
      b.onclick = function () { sid = row.id; state = row.state; begin(); };
    }).catch(function () {});
  }
  function push() { return S.setState(sid, "live", state); }

  // ---------- 上课中 ----------
  function begin() {
    S.onAnswer(sid, function (r) { rows.push(r); board(); });
    S.answers(sid).then(function (all) { rows = all || []; board(); });
    board();
    clearInterval(clk); clk = setInterval(function () { var c = $("#clk"); if (c) c.textContent = mmss(Date.now() - (state.t0 || Date.now())); }, 1000);
  }
  function mmss(ms) { var s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ":" + ("0" + s % 60).slice(-2); }
  function posOf(n) { var p = null, best = -1; rows.forEach(function (r) { if (r.student === n && r.qid === "@pos") { var t = +(String(r.choice).split(":")[1] || 0) || r.id || 0; if (t >= best) { best = t; p = r; } } }); return p; }
  function at(gid, n) { return rows.some(function (r) { return r.qid === "@at:" + gid && r.student === n; }); }
  function gAns(gid, k) { var x = null; rows.forEach(function (r) { if (r.qid === "G:" + gid && r.student === k) x = r; }); return x; }
  function board() {
    if (!sid) return;
    document.body.className = "scr";
    if (!$("#board")) {
      $("#app").innerHTML = "<div id='hdr'><span class='t'>" + esc(L.title) + "</span><span>" + esc(L.sub) + "</span><span class='grow'></span><span>已上 <b id='clk' class='clk'>0:00</b></span>" +
        "<button id='bEdit'>改分组</button><button id='bRev'>看作答</button><button id='bFull'>全屏</button><button id='bEnd' class='warn'>下课</button><button id='bExit'>退出</button></div><div id='board'></div><div id='review'></div><div id='big'><div></div></div>";
      $("#bEdit").onclick = function () { setup(true); };
      $("#bRev").onclick = function () { var r = $("#review"); r.classList.toggle("on"); this.textContent = r.classList.contains("on") ? "回到大屏" : "看作答"; review(); };
      $("#bFull").onclick = function () { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(function () {}); };
      $("#bEnd").onclick = function () { if (!confirm("确定下课吗？学生页会提示下课。")) return; state.ended = true; push(); this.textContent = "已下课"; this.disabled = true; };
      $("#bExit").onclick = function () { if (confirm("退出大屏？课堂不会结束，回到这一页点“回到刚才的课堂”还能接着看。")) location.href = "../index.html"; };
      $("#big").onclick = function () { this.classList.remove("on"); };
    }
    if (state.ended) { $("#bEnd").textContent = "已下课"; $("#bEnd").disabled = true; }
    var g = state.groups || {}, html = "";
    GN.forEach(function (k) {
      var mem = g[k] || [];
      html += "<div class='grp'><h2>" + k + "</h2>";
      mem.forEach(function (n) {
        var p = posOf(n), i = p ? parseInt(p.choice, 10) : -1, lab = p ? (p.txt || "") : "还没进课堂";
        var waiting = gates.filter(function (x) { return i === x.i; })[0];
        if (waiting) { var open = (state.release || {})[waiting.id + "|" + k] || mem.filter(function (y) { return at(waiting.id, y); }).length >= Math.min(2, mem.length); lab = waiting.label + (open ? " · 讨论中" : " · 等组员"); }
        if (i === last) lab = "走完了";
        html += "<div class='mem'><span class='" + (p ? "" : "off") + "'>" + esc(n) + "</span><div class='pg'><i style='width:" + (p ? Math.round(100 * (i + 1) / (last + 1)) : 0) + "%'></i><s>" + esc(lab) + "</s></div></div>";
      });
      gates.forEach(function (x) {
        var n = mem.filter(function (y) { return at(x.id, y); }).length, rel = (state.release || {})[x.id + "|" + k], all = mem.length && n >= Math.min(2, mem.length), a = gAns(x.id, k);
        html += "<div class='gt'><div class='hd'><b>" + esc(x.label) + "</b><span>到了 " + n + "/" + mem.length + "</span>" +
          (all ? "<span style='color:#3f7a4a'>已开讨论</span>" : rel ? "<span style='color:#3f7a4a'>已放行</span>" : "<button data-rel='" + x.id + "|" + k + "'>放行</button>") + "</div>" +
          (a ? "<div class='ans' data-k='" + k + "' data-g='" + x.id + "'><small>" + esc(a.choice || "") + " 执笔 · " + new Date(a.created_at || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + "</small>" + esc(a.txt) + "</div>" : "") + "</div>";
      });
      html += "</div>";
    });
    var none = ROSTER.filter(function (n) { return !whichGroup(g, n) && posOf(n); });
    if (none.length) html += "<div class='grp' style='grid-column:1/-1'><h2 style='font-size:18px'>没分组但进了课堂</h2>" + none.map(function (n) { return "<div class='mem'><span>" + esc(n) + "</span><div class='pg'><s>" + esc(posOf(n).txt || "") + "</s></div></div>"; }).join("") + "</div>";
    $("#board").innerHTML = html;
    Array.prototype.forEach.call(document.querySelectorAll("[data-rel]"), function (b) {
      b.onclick = function () { state.release = state.release || {}; state.release[b.dataset.rel] = true; push(); board(); };
    });
    Array.prototype.forEach.call(document.querySelectorAll(".ans"), function (b) {
      b.onclick = function () { var x = gates.filter(function (y) { return y.id === b.dataset.g; })[0], a = gAns(b.dataset.g, b.dataset.k); $("#big div").innerHTML = "<h3>" + esc(b.dataset.k) + " · " + esc(x.label) + "</h3>" + esc(a.txt); $("#big").classList.add("on"); };
    });
    if ($("#review").classList.contains("on")) review();
  }
  function review() {
    var out = "";
    L.steps.forEach(function (s) {
      if (s.t === "write" || s.t === "gate") {
        out += "<h3>" + esc(s.label) + "</h3><div style='color:#6b6258'>" + esc(s.q) + "</div>";
        rows.forEach(function (r) { if (r.qid === (s.t === "gate" ? "G:" : "") + s.id) out += "<div class='r'><b>" + esc(r.student) + (s.t === "gate" ? "（" + esc(r.choice || "") + " 执笔）" : "") + "</b>" + esc(r.txt) + "</div>"; });
      }
      if (s.t === "mc" || s.t === "fill") {
        var got = {}; rows.forEach(function (r) { if (r.qid === s.id) got[r.student] = r; });
        var names = Object.keys(got); if (!names.length) return;
        out += "<h3>" + esc(s.label) + "</h3><div class='r'>" + names.map(function (n) { var r = got[n]; return esc(n) + "：" + esc(r.choice) + (s.t === "fill" && r.choice && r.choice.split("/")[0] !== r.choice.split("/")[1] ? "（" + esc(r.txt) + "）" : ""); }).join("　") + "</div>";
      }
    });
    $("#review").innerHTML = out || "<p>还没有作答。</p>";
  }

  setup(false);
})();
