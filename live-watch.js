/* 课堂推送：学生在弦歌（首页或任何一篇课文）里，老师在投屏上开始上课（点了课前阅读／课前准备／开始上课），
 * 页面顶部就弹出“正在上课”，5 秒后自动进入课堂学生页；不用老师再发链接。
 * 只看学生签到的年级（G9 → g9）；老师签到时不弹。数据来自课堂实时同步（Supabase 项目 hora-ketang）的 live_sessions。 */
(function () {
  "use strict";
  var URL = "https://agcobztmzindysxzkstf.supabase.co", KEY = "sb_publishable_XYNW1v0wd4wjWAMvYNwQgg_hJIie4CW";
  var ROOT = (function () { var s = document.currentScript && document.currentScript.src; return s ? s.replace(/live-watch\.js.*$/, "") : "./"; })();
  var skipped = {}, timer = null, shown = null;
  function sess() { try { return JSON.parse(sessionStorage.getItem("hora-session") || "null"); } catch (e) { return null; } }
  function isTeacher() { try { return !!sessionStorage.getItem("hora-teacher"); } catch (e) { return false; } }
  function klass() { var s = sess(); if (!s || !s.cls) return null; var m = /(\d{1,2})/.exec(s.cls); return m ? "g" + (+m[1]) : null; }
  try { skipped = JSON.parse(sessionStorage.getItem("hora-live-skip") || "{}"); } catch (e) {}

  function check() {
    var k = klass(); if (!k || isTeacher() || document.hidden) return;
    var since = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
    fetch(URL + "/rest/v1/live_sessions?select=id,state,updated_at&klass=eq." + k + "&updated_at=gt." + encodeURIComponent(since) + "&order=updated_at.desc&limit=5", { headers: { apikey: KEY } })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        var row = (rows || []).filter(function (x) { return x.state && x.state.live && !x.state.ended && x.state.stuUrl; })[0];
        if (!row) { hide(); return; }
        var here = location.pathname.replace(/\/+$/, "");
        if (here.slice(-row.state.stuUrl.length) === row.state.stuUrl) return;   // 已经在课堂里
        show(row);
      }).catch(function () {});
  }

  function show(row) {
    if (shown === row.id) return;
    shown = row.id;
    var bar = document.getElementById("hora-live-bar");
    if (!bar) {
      bar = document.createElement("div"); bar.id = "hora-live-bar";
      bar.setAttribute("role", "alert");
      bar.style.cssText = "position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:2147483000;display:flex;align-items:center;gap:14px;flex-wrap:wrap;justify-content:center;" +
        "max-width:calc(100vw - 24px);padding:12px 18px;border-radius:16px;background:#1f2a2e;color:#f6ecd8;box-shadow:0 10px 30px rgba(0,0,0,.35);" +
        "font:600 18px/1.4 'Noto Sans SC','PingFang SC','Microsoft YaHei',sans-serif";
      document.body.appendChild(bar);
    }
    var url = ROOT + row.state.stuUrl, title = row.state.title || "课堂";
    bar.innerHTML = "";
    var t = document.createElement("span"); t.textContent = "老师开始上课了：" + title; bar.appendChild(t);
    var go = document.createElement("a"); go.href = url; go.textContent = "进入课堂";
    go.style.cssText = "background:#e8b45a;color:#1f2a2e;border-radius:999px;padding:8px 20px;text-decoration:none;font-weight:700";
    bar.appendChild(go);
    var cd = document.createElement("span"); cd.style.cssText = "font-weight:400;opacity:.8"; bar.appendChild(cd);
    var auto = !skipped[row.id];
    if (auto) {
      var n = 5; cd.textContent = n + " 秒后自动进入";
      var no = document.createElement("button"); no.type = "button"; no.textContent = "等一下";
      no.style.cssText = "background:transparent;color:#f6ecd8;border:1px solid rgba(246,236,216,.5);border-radius:999px;padding:6px 14px;font:inherit;font-weight:400;cursor:pointer";
      bar.appendChild(no);
      clearInterval(timer);
      timer = setInterval(function () { n--; if (n <= 0) { clearInterval(timer); location.href = url; } else cd.textContent = n + " 秒后自动进入"; }, 1000);
      no.onclick = function () { clearInterval(timer); skipped[row.id] = 1; try { sessionStorage.setItem("hora-live-skip", JSON.stringify(skipped)); } catch (e) {} cd.textContent = ""; no.remove(); };
    }
  }
  function hide() { shown = null; clearInterval(timer); var b = document.getElementById("hora-live-bar"); if (b) b.remove(); }

  function boot() { check(); setInterval(check, 8000); document.addEventListener("visibilitychange", function () { if (!document.hidden) check(); }); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
