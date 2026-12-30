/* claude-shim.js（弦歌网站版）— 网站上没有 Claude：不接实时 AI（页面自动用脚本回应），
 * 朗读和语音输入用浏览器自带的；不给教师权限。本地带 AI 的版本见交接包「国内AI接入」。
 * 原说明：在 claude.ai 之外模拟页面用到的 window.claude
 * 提供：sample.json（经本地服务 /ai 转发到 DeepSeek 等 OpenAI 兼容接口）
 *       tts（浏览器自带朗读 speechSynthesis）
 *       dictation（浏览器自带语音识别；Safari/Chrome 才有，国内 Chrome 可能连不上谷歌语音）
 *       user.id（本机随机 id，存在 localStorage）
 * 不提供：db（页面会自动退回本机保存/示例同学）、hot。
 * 由「弦歌本地服务.js」自动插进每个 html，不用改页面文件。
 */
(function () {
  if (window.claude && window.claude.__real) return;
  function err(code, msg) { var e = new Error(msg || code); e.code = code; return e; }

  /* ---------- sample ---------- */
  var sample = {
    json: async function (prompt, opt) {
      opt = opt || {};
      var r = await fetch('/ai', {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({prompt: String(prompt), json: true}), signal: opt.signal
      });
      if (r.status === 503) throw err('not_granted', '没有配置 AI 接口');
      if (!r.ok) throw err('error', 'AI 接口出错 ' + r.status);
      var d = await r.json();
      if (!d || typeof d.json !== 'object' || d.json === null) throw err('bad_output', 'AI 没返回 JSON');
      return d.json;
    },
    text: async function (prompt, opt) {
      opt = opt || {};
      var r = await fetch('/ai', {method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({prompt: String(prompt), json: false}), signal: opt.signal});
      if (r.status === 503) throw err('not_granted');
      if (!r.ok) throw err('error', 'AI 接口出错 ' + r.status);
      return (await r.json()).text || '';
    }
  };

  /* ---------- tts ---------- */
  var SS = window.speechSynthesis, rate = 1, stateCbs = [], cur = null;
  function emit(s) { stateCbs.forEach(function (f) { try { f({state: s}); } catch (e) {} }); }
  function zhVoice() {
    var vs = SS ? SS.getVoices() : [];
    return vs.find(function (v) { return /zh[-_]CN/i.test(v.lang) && /Tingting|婷婷|Xiaoxiao|晓晓|Meijia/i.test(v.name); })
      || vs.find(function (v) { return /zh[-_]CN/i.test(v.lang); })
      || vs.find(function (v) { return /^zh/i.test(v.lang); }) || null;
  }
  var tts = SS ? {
    speak: function (text, o) {
      o = o || {};
      return new Promise(function (res, rej) {
        try { SS.cancel(); } catch (e) {}
        var u = new SpeechSynthesisUtterance(String(text));
        var v = zhVoice(); if (v) u.voice = v; u.lang = (v && v.lang) || 'zh-CN';
        u.rate = Math.max(0.5, Math.min(2, (o.rate || rate)));
        cur = u;
        u.onstart = function () { emit('speaking'); };
        u.onend = function () { if (cur === u) { cur = null; emit('idle'); } res(); };
        u.onerror = function (e) { if (cur === u) { cur = null; emit('idle'); }
          if (e.error === 'interrupted' || e.error === 'canceled') rej(err('viewer_stopped')); else rej(err('error', e.error)); };
        SS.speak(u);
      });
    },
    stop: function () { try { SS.cancel(); } catch (e) {} cur = null; emit('idle'); },
    setRate: function (r) { rate = r || 1; },
    onState: function (f) { stateCbs.push(f); return function () { stateCbs = stateCbs.filter(function (g) { return g !== f; }); }; }
  } : null;
  if (SS && SS.onvoiceschanged === null) SS.onvoiceschanged = function () {};

  /* ---------- dictation ---------- */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, dictation = null;
  if (SR) {
    var rec = null, fin = [], st = [];
    var dst = function (s) { st.forEach(function (f) { try { f({state: s}); } catch (e) {} }); };
    dictation = {
      start: function () {
        return new Promise(function (res, rej) {
          try {
            rec = new SR(); rec.lang = 'zh-CN'; rec.interimResults = false; rec.continuous = true;
            rec.onresult = function (e) { for (var i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal)
              fin.forEach(function (f) { try { f({text: e.results[i][0].transcript}); } catch (x) {} }); };
            rec.onstart = function () { dst('listening'); res(); };
            rec.onend = function () { dst('idle'); };
            rec.onerror = function (e) { dst('idle'); rej(err(e.error === 'not-allowed' ? 'not_granted' : 'error', e.error)); };
            rec.start();
          } catch (e) { rej(err('error', e.message)); }
        });
      },
      stop: function () { try { rec && rec.stop(); } catch (e) {} return Promise.resolve(); },
      onFinal: function (f) { fin.push(f); }, onPartial: function () {},
      onState: function (f) { st.push(f); }
    };
  }

  /* ---------- user ---------- */
  var user = { id: async function () {
    var k = 'hora-shim-uid', v = null;
    try { v = localStorage.getItem(k); if (!v) { v = 'local-' + Math.random().toString(36).slice(2, 10); localStorage.setItem(k, v); } } catch (e) { v = 'local-anon'; }
    return v;
  }, name: async function () { return ''; },
    // 本地版只在老师自己电脑上跑，当作有编辑权（页面里的“教师视角”等按钮会出现）
    canEdit: async function () { return false; } };

  var CAPS = {sample: null, tts: tts, dictation: dictation, user: user, db: null};
  window.claude = {
    __shim: true,
    use: function (n) { return Object.prototype.hasOwnProperty.call(CAPS, n) && CAPS[n] ? Promise.resolve(CAPS[n]) : Promise.reject(err('not_granted', '本地版没有 ' + n)); }
  };
})();
