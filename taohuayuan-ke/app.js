/* 《桃花源记》课堂 AI 课 · 引擎（12-30 会后改版）
   三节三层＋可选第四节＋课下；每人在自己的设备上各走各的，到“小组关”组内一起做、交大屏。
   实时 AI（claude sample）只做判读、回应和挑选；注释、讲明、译文、参考说法取 data.js / data2.js。连不上 AI 时用关键词兜底。 */
{
const D = window.D, D2 = window.D2, L = D2.L;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const PUNC = /[，。：“”；？！、…]/;
const norm = s => String(s||'').replace(/[^\u4e00-\u9fff]/g,'');
const has = (t, kws) => kws.some(k => String(t||'').includes(k));
const KEY = 'tyj-g8-demo-v3'; /* 12-30 晚改版：换新键，旧的测试记录不带过来 */

/* ---------------- 状态 ---------------- */
const fresh = () => ({v:2, name:'', li:0, si:0, view:'stu', tab:'card', aiMode:'auto', t0:Date.now(),
  done:{}, rec:{}, qa:{}, reads:{}, marks:{}, keys:{}, gist:'', gistSent:false, gistR:'', route:null, gistJ:null, keyR:[], keyN:0,
  items:[], selfc:{}, transShown:false, chuan:{}, wc:{},
  a2:{first:'', used:0, sent:false, group:null, thread:[], phase:'group', bg:false, reread:false, cur:''},
  a3:{rows:[{t:'',tag:''}], used:0, sent:false, readings:[], has:'', hasnot:'', l1sent:false, l1a:'', bg:false, chain:'', chainSent:false, l2:[], reached:null, cur:'', rewrite:''},
  a4:{br:[], reasons:'', level:0, ok:false, sent:0, choice:'', text:'', stage:0, tries:[], rtext:'', bad:null, follow:false},
  g:{}, silent:{}, hands:[], faith:[], ai:[], auto:true, pos:{}, log:[], rate:1});
let S = fresh();
try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && o.v === 2) S = Object.assign(fresh(), o); } catch (e) {}
const REC = {}; let MR = null, MRKEY = null, PENDING = 0;
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} dbSave(); }

/* ---------------- 能力 ---------------- */
const CAP = {};
function use(n) { try { const p = window.claude?.use?.(n); if (p && p.then) p.then(v => { CAP[n] = v; onCap(n); }).catch(() => { CAP[n] = null; onCap(n); }); } catch (e) {} }
const CAPS = ['sample','tts','dictation','user','db'];
if (window.claude?.use) CAPS.forEach(use); else { let n = 0; const iv = setInterval(() => { if (window.claude?.use) { clearInterval(iv); CAPS.forEach(use); } else if (++n > 20) clearInterval(iv); }, 300); }
setTimeout(() => { if (!('sample' in CAP)) { CAP.sample = null; badge(); } }, 15000);
let DICT_T = null, DICT_ON = false;
function onCap(n) {
  if (n === 'sample') badge();
  if (n === 'dictation' && CAP.dictation) {
    const d = CAP.dictation;
    d.onFinal(({text}) => { const el = DICT_T && document.getElementById(DICT_T); if (el && text) { el.value += text; el.dispatchEvent(new Event('input', {bubbles:true})); } });
    d.onState(({state}) => { DICT_ON = state === 'listening'; document.querySelectorAll('.mic').forEach(b => b.classList.toggle('on', DICT_ON && b.dataset.f === DICT_T)); });
    render();
  }
  if (n === 'tts') { if (CAP.tts) try { CAP.tts.onState(({state}) => { TTSON = state === 'speaking'; mouth(TTSON); }); } catch (e) {} render(); }
  if (n === 'db' || n === 'user') dbInit();
}
function badge() { const b = $('#aib'); if (!b) return; b.textContent = S.aiMode === 'script' ? 'AI：脚本（老师切换）' : CAP.sample ? 'AI：实时' : ('sample' in CAP ? 'AI：脚本兜底' : 'AI：连接中'); b.classList.toggle('live', !!(CAP.sample && S.aiMode === 'auto')); }

/* ---------------- 实时 AI ---------------- */
const BASE = '你是 HORA 学校八年级语文课的 AI 老师“徽音老师”里的判读模块，正在上《桃花源记》。学生是海外的中国孩子。你不翻译原文，不写注释，不讨论信仰。只输出一个 JSON 对象，不要任何别的文字。';
async function ai(kind, prompt, fallback) {
  const step = cur().id; let out, src = 'script';
  if (CAP.sample && S.aiMode === 'auto') {
    try { const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), 25000);
      out = await CAP.sample.json(BASE + '\n\n' + prompt, {signal: ac.signal, modelTier: 'default'}); clearTimeout(tm);
      if (!out || typeof out !== 'object') throw new Error('bad'); src = 'ai';
    } catch (e) { out = null; if (e && e.code === 'not_granted') { CAP.sample = null; badge(); } }
  }
  if (!out) out = fallback();
  S.ai.push({step, kind, src, out: JSON.stringify(out).slice(0, 400), t: Date.now()}); if (S.ai.length > 150) S.ai.shift();
  return out;
}
const W = id => D.WORDS.find(w => w.id === id);
function judgeMeaning(w, said) {
  const fb = () => ({ok: w.acc ? w.acc.every(g => has(said, g)) : null});
  if (w.unknown) return Promise.resolve({ok: null});
  return ai('字词判读', `原句：${w.sent}\n考点：“${w.key || w.hit}”（在“${w.hit}”里）\n审定的意思：${(w.l3 || '').replace('注释：','')}；这一处讲明为“${w.l4}”\n学生说：“${said}”\n只判断学生对考点在这句里的意思是否说对：意思对、说法不同也算对；只解释了考点、没串整句也算对；用今天的意思代替古义算不对；完全拿不准给 null。输出 {"ok": true 或 false 或 null}`, fb).then(o => ({ok: o.ok === true ? true : o.ok === false ? false : null}));
}
/* 开放题的回应：答得通就具体肯定；不完整就追问一句（不给答案）；第二轮给肯定或参考说法 */
const CORPUS = norm(D.TEXT.join('') + D.ZUWEN.map(z => z.s).join('') + D.LUNYU);
const CITE = t => { const n = norm(t); for (let i = 0; i + 4 <= n.length; i++) if (CORPUS.includes(n.slice(i, i + 4))) return true; return false; };
async function respondOpen(q, ans, round, ref, one) {
  if (one) { const o1 = await ai('回应', `问题：${q}\n学生回答：“${ans}”\n这是读原文之前的问题，没有对错。请给一句回应，不超过 40 个字：具体肯定他说的合理的一点，可以顺着补半句。不说教。输出 {"kind":"praise","text":"..."}`, () => ({kind: 'praise', text: '说得好，记住你的这个想法，读完原文再来对照。'})); return {kind: 'praise', text: String(o1.text || '说得好！').slice(0, 80)}; }
  const fb = () => round >= 2 ? {kind: ref ? 'reveal' : 'praise', text: ref ? '没关系，可以这样想：' + ref + '我们课下继续练。' : '好，记下了。'} : CITE(ans) ? {kind: 'praise', text: '你指着原文说话了，很好。'} : {kind: 'follow', text: '你说的这一点，原文哪一句告诉你的？'};
  const o = await ai('回应', `问题：${q}\n${ref ? '参考要点（只给你看，不要整段念给学生）：' + ref + '\n' : ''}学生${round >= 2 ? '第二次' : '第一次'}回答：“${ans}”\n请给一句回应，不超过 40 个字。${round >= 2 ? 'kind 只能是 praise 或 reveal：说得通就具体肯定他说对的那一点；还是不对，就用“没关系，……我们课下继续练。”给出参考说法。' : 'kind 是 praise 或 follow：说得通、有依据，就具体肯定他说对的那一点（可以说“答对了！”）；不完整或没有依据，就提一个新的追问，只指方向，不给答案。'}不评价学生这个人，不说教。输出 {"kind":"...","text":"..."}`, fb);
  const kind = ['praise', 'follow', 'reveal'].includes(o.kind) ? o.kind : 'praise';
  return {kind, text: String(o.text || fb().text).slice(0, 80)};
}

/* ---------------- 课程结构 ---------------- */
const cur = () => L[S.li].steps[S.si];
const isT = () => S.view === 'tea', isBig = () => S.view === 'big';
function go(li, si, toEnd) { READING = null; S.li = li; S.si = si; S.t0 = Date.now(); if (toEnd) S.pos[cur().id] = {b: 999, l: 999}; enterStep(); save(); render(); scrollTo(0, 0); }
function next() { const ls = L[S.li].steps; S.done[cur().id] = true; if (S.si < ls.length - 1) go(S.li, S.si + 1); else if (S.li < L.length - 1) go(S.li + 1, 0); }
function enterStep() { if (cur().id === 'guess2' && !S.items.length) buildItems(); groupTouch(); }

/* 圈出的难处 → 字词条目 */
function spans(map) { const out = []; D.TEXT.forEach((s, p) => { let st = -1; for (let i = 0; i <= s.length; i++) { const on = map[p + ':' + i]; if (on && st < 0) st = i; if (!on && st >= 0) { out.push({p, a: st, b: i}); st = -1; } } }); return out; }
function buildItems() {
  const ids = new Set(), items = [];
  const add = (w, own) => { if (ids.has(w.id)) return; ids.add(w.id); items.push({id: w.id, own, guess: '', reason: '', tries: 0, res: [], level: null, peek: false, fin: false}); };
  for (const sp of spans(S.marks)) {
    const hit = D.WORDS.filter(w => { if (w.p !== sp.p) return false; const a = D.TEXT[w.p].indexOf(w.hit), b = a + w.hit.length; return a < sp.b && sp.a < b; });
    if (hit.length) hit.forEach(w => add(w, true));
    else { const t = D.TEXT[sp.p].slice(sp.a, sp.b); const id = 'x' + sp.p + '_' + sp.a; if (!ids.has(id)) { ids.add(id); items.push({id, own: true, unknown: true, hit: t, p: sp.p, guess: '', reason: '', tries: 0, res: [], level: null, fin: false}); } }
  }
  const route = S.route || 'part';
  if (route === 'part' || route === 'unsure') ['yao', 'wulun', 'buzu', 'zhi', 'xun'].forEach(i => add(W(i), false));
  if (route === 'none') ['yuan', 'qiong', 'jiaotong', 'huangfa'].forEach(i => add(W(i), false));
  S.items = items;
}
function wOf(it) { if (it.unknown) { const s = D.TEXT[it.p]; return {id: it.id, unknown: true, hit: it.hit, p: it.p, sent: sentOf(s, s.indexOf(it.hit)), l2: '这句写的是谁、在做什么？', l3: '这一处课前没有审定的注释，已经记下，课后由老师补上。', l4: ''}; } return W(it.id); }
function sentOf(s, i) { let a = i, b = i; while (a > 0 && !/[。：”]/.test(s[a - 1])) a--; while (b < s.length && !/[。”]/.test(s[b])) b++; return s.slice(a, b + 1); }

/* ---------------- 小部件 ---------------- */
const SPK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9a4 4 0 010 6M19 6a8 8 0 010 12"/></svg>';
const MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/></svg>';
let SAYS = [], LEAD = '', LEAD2 = '';
function get(path) { return path.split('.').reduce((o, k) => o == null ? o : o[k], S) ?? ''; }
function set(path, v) { const ks = path.split('.'); let o = S; for (let i = 0; i < ks.length - 1; i++) { if (o[ks[i]] == null) o[ks[i]] = {}; o = o[ks[i]]; } o[ks[ks.length - 1]] = v; }
function ta(id, bind, ph = '', rows = 3) { return `<div class="row"><textarea id="${id}" data-bind="${bind}" rows="${rows}" placeholder="${esc(ph)}">${esc(get(bind))}</textarea>${CAP.dictation ? `<button class="mic" data-act="dict" data-f="${id}" aria-label="说出来">${MIC}</button>` : ''}</div>`; }
function recBtn(k, label = '录音') { const r = REC[k]; return `<button class="btn rec${MRKEY === k ? ' on' : ''}" data-act="rec" data-k="${k}">${MRKEY === k ? '停止录音' : r ? '重录' : label}</button>${r ? `<audio controls src="${r}" style="height:40px;vertical-align:middle"></audio>` : S.rec[k] === 'skip' ? '<span class="wait">这台设备不能录音，出声读就好。</span>' : ''}`; }
function pic(key, small) { const p = D2.PIC[key]; if (!p) return ''; return `<figure class="pic${small ? ' sm' : ''}"><div class="ph${p.src ? ' real' : ''}" role="img" aria-label="${esc(p.alt)}" style="background-image:url(img/${p.src}.webp)"></div><figcaption>${esc(p.alt)}</figcaption></figure>`; }
function goalCard(idx) { return `<div class="card goal"><h3>学完能做到什么</h3><ol style="margin:0;padding-left:20px">${D.GOALS.map((g, i) => `<li style="${idx.includes(i) ? 'font-weight:700' : 'opacity:.5'}">${esc(g)}</li>`).join('')}</ol></div>`; }
function selfCheck(idx) { return idx.map(i => `<div class="card"><p>${i + 1}. ${esc(D.GOALS[i])}</p><div class="seg" style="margin-top:6px">${['做到了', '还没有'].map(v => `<button data-act="selfc" data-i="${i}" data-v="${v}" aria-pressed="${S.selfc[i] === v}">${v}</button>`).join('')}</div></div>`).join(''); }
function mine(t) { return `<div class="mine"><small>我写的</small><p>${esc(t)}</p></div>`; }
const ONTOP = '你可以把答案写在上面的卡片里。';

/* 分屏：一个步骤由几屏组成，依次替换。每屏＝上面一样东西（top）＋徽音老师的几句话（lines）＋可能有一问一答（ex）。
   ex：{q 问题, hist [{a 学生说的, r 老师的回应}], inp 对话框里的作答框 {id,bind,ph,rows}, btns 按钮, wait 没做完不能往下} */
let BEATS = [];
function B(o) { BEATS.push({lines: [], ...o}); }

/* 一问一答，每次都有回应。mode open：开放题（两轮：追问→肯定/参考）；mode ref：有标准答案（两轮：提示→答案） */
const QAQ = {}; /* key → {q, mode, ref, w, hint} 在渲染时登记 */
function qx(key, q, o = {}) { QAQ[key] = {q, ...o}; const st = {a: [], r: [], ...(S.qa[key] || {})};
  const open = !st.done && st.a.length === st.r.length;
  return {q: o.noq ? '' : q, hist: st.a.map((a, i) => ({a, r: st.r[i]})), wait: !st.done,
    inp: open ? {id: 'qa_' + key, bind: 'qa.' + key + '.cur', ph: o.ph || (st.a.length ? '再说一次' : ''), rows: o.rows || 2} : null,
    btns: open ? `<button class="btn pri" data-act="qa" data-k="${key}" ${PENDING ? 'disabled' : ''}>${st.a.length ? '再说一次' : '说好了'}</button>` : ''}; }
async function sendQA(key) {
  const st = S.qa[key] = {a: [], r: [], ...(S.qa[key] || {})}; const meta = QAQ[key] || {}; const t = (st.cur || '').trim(); if (!t) { toast('先说一说'); return; }
  st.a.push(t); st.cur = ''; checkFaith(t); PENDING++; save(); render();
  const round = st.a.length; let r;
  if (meta.mode === 'ref') {
    const w = meta.w || {acc: meta.acc, key: meta.q, hit: meta.q, sent: meta.q, l3: meta.ref, l4: meta.ref};
    const j = await judgeMeaning(w, t);
    if (j.ok === true) r = {kind: 'praise', text: '答对了！' + meta.ref};
    else if (round < 2) r = {kind: 'follow', text: meta.hint || '再看看原句前后，想一想。'};
    else r = {kind: 'reveal', text: '没关系，正确答案是：' + meta.ref + '。我们课下继续练。'};
    if (j.ok === true || round >= 2) { st.done = true; st.ok = j.ok === true; if (!st.ok && meta.w) S.wc[meta.w.id] = S.wc[meta.w.id] || {}; }
  } else {
    r = await respondOpen(meta.q, t, round, meta.ref, meta.one);
    if (meta.one || r.kind !== 'follow' || round >= 2) st.done = true;
  }
  st.r.push(r); PENDING--; save(); render();
}
/* ---------------- 原文（左边）：难字注音、点字看拼音、按住划过去圈字 ---------------- */
let READMODE = null; /* 'mark' 圈难处 | 'key' 划撑起故事的句子 | null */
function hlSet(s, phrases) { const st = new Set(); (phrases || []).forEach(ph => { if (!ph) return; let i = s.indexOf(ph); while (i >= 0) { for (let k = 0; k < ph.length; k++) st.add(i + k); i = s.indexOf(ph, i + 1); } }); return st; }
function para(p, o = {}) {
  const s = D.TEXT[p], hs = hlSet(s, o.hl), pre = hlSet(s, D.PRE_NOTES.filter(n => n.p === p).map(n => n.hit));
  let h = '';
  for (let i = 0; i < s.length; i++) { const ch = s[i], k = p + ':' + i;
    if (PUNC.test(ch)) { h += ch; continue; }
    const c = ['c']; if (o.marks && S.marks[k]) c.push('on'); if (o.keys && S.keys[k]) c.push('key'); if (hs.has(i)) c.push('hl'); if (pre.has(i)) c.push('pre');
    const py = D2.PY[p][i];
    h += D2.RUBY.has(ch) ? `<ruby class="${c.join(' ')}" data-k="${k}">${ch}<rt>${py}</rt></ruby>` : `<span class="${c.join(' ')}" data-k="${k}">${ch}</span>`; }
  const notes = D.PRE_NOTES.filter(n => n.p === p).map(n => `<p class="pnote">${esc(n.note)}</p>`).join('');
  return `<p class="yw" id="rp${p}"><span class="pn">〔${p + 1}〕</span>${h}</p>${notes}`;
}
let DRAG = null;
function charAt(x, y) { const el = document.elementFromPoint(x, y); const c = el && el.closest && el.closest('#reader [data-k]'); return c ? c.dataset.k : null; }
function rangeKeys(a, b) { const [pa, ia] = a.split(':').map(Number), [pb, ib] = b.split(':').map(Number); if (pa !== pb) return [a]; const out = []; for (let i = Math.min(ia, ib); i <= Math.max(ia, ib); i++) if (!PUNC.test(D.TEXT[pa][i])) out.push(pa + ':' + i); return out; }
function paintDrag() { document.querySelectorAll('#reader .drag').forEach(e => e.classList.remove('drag')); if (!DRAG) return; rangeKeys(DRAG.a, DRAG.b).forEach(k => document.querySelector(`#reader [data-k="${k}"]`)?.classList.add('drag')); }
document.addEventListener('pointerdown', e => { const c = e.target.closest && e.target.closest('#reader [data-k]'); if (!c) { if (!e.target.closest('.pybub')) closeBub(); return; } DRAG = {a: c.dataset.k, b: c.dataset.k, moved: false, x: e.clientX, y: e.clientY}; if (READMODE) e.preventDefault(); });
document.addEventListener('pointermove', e => { if (!DRAG || !READMODE) return; const k = charAt(e.clientX, e.clientY); if (k && k !== DRAG.b) { DRAG.b = k; DRAG.moved = true; paintDrag(); } });
document.addEventListener('pointerup', e => { if (!DRAG) return; const d = DRAG; DRAG = null; paintDrag();
  if (d.moved && READMODE) { const ks = rangeKeys(d.a, d.b), map = READMODE === 'key' ? S.keys : S.marks, all = ks.every(k => map[k]); ks.forEach(k => { if (all) delete map[k]; else map[k] = true; }); save(); render(); }
  else showBub(d.a); });
function closeBub() { document.querySelector('.pybub')?.remove(); }
function showBub(k) { closeBub(); const el = document.querySelector(`#reader [data-k="${k}"]`); if (!el) return; const [p, i] = k.split(':').map(Number); const rd = $('#reader');
  const map = READMODE === 'key' ? S.keys : S.marks, on = map[k];
  const b = document.createElement('div'); b.className = 'pybub'; b.innerHTML = `<b>${esc(D.TEXT[p][i])}</b><span>${esc(D2.PY[p][i])}</span>${READMODE ? `<button class="btn sm" data-act="bubmark" data-bk="${k}">${on ? '取消' : READMODE === 'key' ? '划这个字' : '圈出'}</button>` : ''}`;
  rd.appendChild(b); const r = el.getBoundingClientRect(), rr = rd.getBoundingClientRect(); b.style.left = Math.max(4, r.left - rr.left + rd.scrollLeft - 20) + 'px'; b.style.top = (r.top - rr.top + rd.scrollTop - 58) + 'px'; }

/* ---------------- 小组关：组内共享（页面数据库）；没有数据库时只在本机，配示例同学 ---------------- */
let UID = null, META = {map: {}, sides: {...D2.SIDES}}, GM = {}, GA = {}, DBROWS = [];
function myGid() { if (META.map && META.map[UID]) return META.map[UID]; if (!UID) return 'A'; let h = 0; for (const c of UID) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 2 ? 'B' : 'A'; }
function gkey(k) { return k + '_' + myGid(); }
function gdoc(k) { return (CAP.db && UID ? GA[gkey(k)] : S.g[k]) || {}; }
let GW = {};
function gwrite(k, patch) { const cur = {...gdoc(k), ...patch, gid: myGid(), k, t: Date.now(), by: S.name || '我'}; const now = cur._now; delete cur._now; patch = {...patch, _now: now};
  if (CAP.db && UID) { GA[gkey(k)] = cur; clearTimeout(GW[k]); GW[k] = setTimeout(() => { try { CAP.db.doc('ga/' + gkey(k)).set(cur).catch(() => {}); } catch (e) {} }, patch._now ? 0 : 900); }
  else { S.g[k] = cur; save(); } }
function groupTouch() { const id = cur().id; if (!/^group/.test(id) || !CAP.db || !UID) return; dbSave(true); }
function teammates() { const g = myGid(); const real = Object.entries(GM).filter(([u, m]) => u !== UID && (META.map[u] || hashG(u)) === g).map(([u, m]) => ({...m, real: true}));
  if (real.length) return real; return classRows().filter(r => r.sim && r.gid === g).slice(0, 3); }
function hashG(u) { let h = 0; for (const c of u) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 2 ? 'B' : 'A'; }
function groupHead(k) { const tm = teammates(), here = tm.filter(m => m.at === k || m.sim).length;
  return `<div class="ghead"><b>${myGid() === 'A' ? '长歌组' : '清弦组'}</b><span>${tm.map(m => `<i class="${m.at === k || m.sim ? 'in' : ''}">${esc(m.name)}${m.sim ? '（示例）' : ''}</i>`).join('')}</span><small>组里到了 ${here + 1} 人${tm.some(m => m.sim) ? '；示例同学只用来演示' : ''}</small></div>`; }

/* ---------------- 各步骤：每步拆成依次替换的几屏 ---------------- */
const R = {};
const card = (h, cls = '') => `<div class="card${cls ? ' ' + cls : ''}">${h}</div>`;
const qcard = q => `<div class="card q"><p>${esc(q)}</p></div>`;
/* 第一课时 */
R.intro = () => { const I = D2.INTRO, i1 = S.qa.i1 || {}, i2 = S.qa.i2 || {};
  const title = `<div class="title"><h1>桃花源记</h1><p>陶渊明</p></div>`;
  B({top: title + `<label class="f" for="nm">你的名字</label><input type="text" id="nm" data-bind="name" value="${esc(S.name)}" placeholder="写你的名字">`, lines: ['今天读一篇一千六百年前的文章。我是徽音老师，这节课我陪着你读。', '先在上面写上你的名字。'], wait: !S.name.trim(), why: '先在上面写上你的名字'});
  const sw = `<div class="big-word">世外桃源</div>`;
  B({top: sw, lines: ['先问你一个词。'], ex: qx('i1', I.q1, {mode: 'open', one: true})});
  if (!i1.done) return;
  B({top: sw, lines: [I.a1]});
  B({top: pic('taoyuanming'), lines: I.who});
  B({top: pic('taoyuanming'), ex: qx('i2', I.q2, {mode: 'open', one: true})});
  if (!i2.done) return;
  B({top: goalCard(L[0].goal), lines: ['我们来读原文，看看他到底写了一个什么样的地方。', '这一节学完，你能做到上面加粗的这两条。']}); };
R.read2 = () => { const n = S.reads;
  B({top: card(`<div class="acts">${recBtn('read', '录下我的朗读（可以不录）')}</div>${[1, 2].map(i => `<label class="chk"><input type="checkbox" data-act="readn" data-i="${i}" ${n['r' + i] ? 'checked' : ''}> 第${i === 1 ? '一' : '二'}遍出声读完了</label>`).join('')}<p class="wait">已圈 ${spans(S.marks).length} 处读不懂的地方。</p>`),
    lines: ['左边是原文，难字注了拼音，别的字点一下也能看。', '出声读两遍。读不懂的地方，用手指或鼠标在原文上按住划过去，就圈上了。', '每读完一遍，在上面打一个勾。'], wait: !n.r2, why: '出声读两遍，读完在上面打勾'});
  };
R.gist2 = () => {
  B({top: '', ex: {q: '用两三句话说一说：这篇讲了一件什么事？', hist: S.gistSent ? [{a: S.gist, r: S.gistR || null}] : [],
    inp: S.gistSent ? null : {id: 'gs', bind: 'gist', ph: '用你自己的话说，两三句', rows: 3}, btns: S.gistSent ? '' : `<button class="btn pri" data-act="gistSend" ${PENDING ? 'disabled' : ''}>交给徽音老师</button>`, wait: !S.gistR}});
  if (!S.gistR) return;
  const ks = spans(S.keys).length;
  B({top: mine(S.gist) + card(`<p class="wait">已划 ${ks} 处。按住划过去就划上，再划一次取消。</p>`), lines: ['现在到左边原文里，划出最能撑起整个故事的三四句。按住划过去就行。'],
    ex: {hist: S.keyR.map(r => ({a: null, r})), btns: S.keyDone ? '' : `<button class="btn pri" data-act="keySend" ${PENDING ? 'disabled' : ''}>划好了</button>`, wait: !S.keyDone}});
  if (S.keyDone) B({top: mine(S.gist), lines: ['好，我们接着看你圈出的读不懂的地方。']}); };
function itemSrc(w) { const s = w.sent, i = s.indexOf(w.hit); return `<span data-act="loc" data-p="${w.p}" style="cursor:pointer" title="在左边原文里找到这一句">${i < 0 ? esc(s) : esc(s.slice(0, i)) + '<b>' + esc(w.hit) + '</b>' + esc(s.slice(i + w.hit.length))}</span>`; }
R.guess2 = () => { const route = S.route || 'part';
  const intro = route === 'full' ? '今天分三组读。你这一组：对你圈的每一处，先猜意思、说理由，再核对。' : route === 'none' ? '今天分三组读。你这一组先跟着听第一、二段，再来猜。' : '今天分三组读。你这一组从第三段起多看几处。每一处先猜意思、说理由，再核对。';
  if (route === 'none') { B({top: card(`<div class="acts">${playBtn(0)}${playBtn(1)}<label class="chk"><input type="checkbox" data-act="follow" ${S.follow ? 'checked' : ''}> 我跟着读完了</label></div>`), lines: [intro, '看着左边原文，听一句跟一句。跟着读完了，在上面打一个勾。'], wait: !S.follow, why: '跟读第一、二段，读完打勾'}); if (!S.follow) return; }
  else B({top: card(`<p>要看的地方：${S.items.length} 处</p>`), lines: [intro, '拿不准可以点“看注释”。']});
  if (!S.items.length) { B({lines: ['你没有圈难处，也没有要补的字词。']}); return; }
  for (let n = 0; n < S.items.length; n++) { const it = S.items[n], w = wOf(it), pk = D2.PICOF[it.id];
    let top = `<div class="item${it.fin ? ' fin' : ''}"><p class="wait">第 ${n + 1} 处，共 ${S.items.length} 处${it.own ? '' : '（这一处你没圈，也请猜一猜）'}</p><p class="src">${itemSrc(w)}</p>`;
    if (it.peek || it.fin) top += `<div class="help">${esc(w.l3)}</div>`;
    if (pk && D2.PIC[pk] && (it.tries || it.fin || it.peek)) top += pic(pk);
    top += '</div>';
    B({top, ex: {q: `“${w.hit}”在这句里是什么意思？${it.tries ? '' : '先猜，再说说你的理由。'}`, hist: it.res.map(r => ({a: r.a, r: r.r})), wait: !it.fin,
      inp: it.fin ? null : {id: 'g' + n, bind: `items.${n}.guess`, ph: it.tries ? '再说一次' : '我猜……，因为……', rows: 2},
      btns: it.fin ? '' : `<button class="btn pri" data-act="check" data-n="${n}" ${PENDING ? 'disabled' : ''}>核对</button>${it.peek ? '' : `<button class="btn" data-act="peek" data-n="${n}">看注释</button>`}`}});
    if (!it.fin) return; }
  const st = stuckShare();
  if (st.length) B({top: card(`<h3>全班大多数人都卡在这${st.length > 1 ? '两' : '一'}处</h3>${st.map(id => { const w = W(id); return `<p class="src" style="font:500 18px/1.8 var(--fs)">${itemSrc(w)}</p><div class="help">${esc(w.l4)}。${esc(w.l3.replace('注释：', ''))}。</div>`; }).join('')}`, 'tool'), lines: [`全班大多数人都卡在这${st.length > 1 ? '两' : '一'}处，我统一讲一次。`, '看上面的讲解，再回原文里读一读这一句。']}); };
function g1cards() { return gdoc('g1').cards || D2.CARDS.map(() => ({t: '', s: '', open: false})); }
R.group1 = () => { const g = gdoc('g1'), cards = g1cards(), fb = g.fb || [], tm = teammates();
  B({top: groupHead('g1') + card(`<h3>组里的大意</h3><p><b>我：</b>${esc(S.gist || '（还没写）')}</p>${tm.map(m => `<p><b>${esc(m.name)}${m.sim ? '（示例）' : ''}：</b>${esc(m.gist || '（还没写）')}</p>`).join('')}`),
    lines: ['到小组关了。几个人合起来，把整个故事拼完整。', '先看看上面组里每个人写的大意，说一说谁漏了什么。']});
  B({top: groupHead('g1') + `<div class="cards">${cards.map((c, i) => `<div class="scard${fb[i] && fb[i].ok ? ' ok' : ''}"><div class="sn">${i + 1}</div>${c.open ? `<p class="sq">${esc(D2.CARDS[i])}</p>` : `<button class="btn sm sq0" data-act="cardopen" data-i="${i}" ${g.sub ? 'disabled' : ''}>卡住了</button>`}
    <textarea id="gc${i}" data-gbind="g1.${i}.t" rows="3" placeholder="用自己的话写这一段" ${g.sub ? 'disabled' : ''}>${esc(c.t)}</textarea>
    <input type="text" id="gs${i}" data-gbind="g1.${i}.s" placeholder="原文里的一句" value="${esc(c.s)}" ${g.sub ? 'disabled' : ''}>
    ${fb[i] ? `<p class="cfb ${fb[i].ok ? 'good' : ''}">${esc(fb[i].text)}</p>` : ''}</div>`).join('')}</div>`,
    lines: ['用自己的话填满六张故事卡，每张配一句原文。', ONTOP + '组里谁都可以改，一人执笔也可以。哪一张卡住了，就点那张卡上的“卡住了”。'],
    ex: {hist: g.overall ? [{a: null, r: {kind: g.sub || (fb.length && fb.every(x => x.ok)) ? 'praise' : g.round >= 2 ? 'reveal' : 'follow', text: g.overall + (fb.length ? '每张卡下面我也写了一句。' : '')}}] : [],
      btns: g.sub ? '' : `<button class="btn pri" data-act="g1check" ${PENDING ? 'disabled' : ''}>交给徽音老师看看</button>${g.round ? '<button class="btn" data-act="g1sub">交到大屏</button>' : ''}`, wait: !g.sub, note: g.sub ? '已经交到大屏上了。' : ''}}); };
R.close1n = () => {
  B({top: card(`<h3>全文译文</h3>${D.TRANS.map((t, i) => `<p style="margin:6px 0"><b class="ok">〔${i + 1}〕</b>${esc(t)}</p>`).join('')}`), lines: ['今天整体读懂了。上面是全文译文，读一遍，和你刚才的理解对一对。']});
  B({top: selfCheck([0, 1]), lines: ['对一对：这两条你做到了吗？在上面点一下。']});
  B({top: '', lines: ['课后做两件事：把全文出声读两遍，读给家人听；打开“课下练习”，把今天没猜到的字词再练一遍。']}); };
/* 第二课时 */
R.know = () => { D2.KNOW.forEach((k, i) => { if (BEATS.stop) return; const w = k.id === 'xun2' ? null : W(k.id);
    const top = `<div class="item"><p class="wait">${esc(k.kind)} · 第 ${i + 1} 个，共 ${D2.KNOW.length} 个</p>${w ? `<p class="src">${itemSrc(w)}</p>` : '<p class="src">寻<b>向所志</b>／<b>寻</b>病终</p>'}</div>`;
    const ex = qx('k_' + k.id, k.q, {mode: 'ref', ref: k.ref || (w.l3.replace('注释：', '') + '；' + w.l4), w: w ? {...w} : {id: 'xun2', acc: k.acc, key: '寻', hit: '寻', sent: '寻向所志／寻病终', l3: k.ref, l4: k.ref}, hint: w ? w.l2 : '“向所志”是先前做的记号，“病终”是病死。两个“寻”放进去读读。'});
    B({top, lines: i ? [] : ['先弄清几个关键的字。只讲必须的，其他的放到课下。'], ex});
    if (ex.wait) BEATS.stop = true; }); };
function silent(k) { return 60 - Math.floor((Date.now() - (S.silent[k] || Date.now())) / 1000); }
function silentOn(k) { if (!S.silent[k]) { S.silent[k] = Date.now(); save(); } return silent(k) > 0 && !S[k].sent && !S[k + 'go']; }
function silentTop(k) { return `<div class="timer" id="sil">${silent(k)}</div><p class="wait" style="text-align:center">静想一分钟</p>${isT() ? `<div class="acts" style="justify-content:center"><button class="btn sm" data-act="skipSil" data-k="${k}">（预览）跳过静想</button></div>` : ''}`; }
R.first2 = () => { const a = S.a2, sil = silentOn('a2');
  if (sil) { B({top: qcard(D.Q2) + silentTop('a2'), lines: ['这是今天的问题。先自己想，一分钟以后再写。'], wait: true, why: '先静想一分钟'}); return; }
  B({top: qcard(D.Q2) + (a.used ? D.STEPS2.slice(0, a.used).map(t => `<div class="help">${esc(t)}</div>`).join('') : ''), ex: {q: '把你的回答写下来，要指出原文哪一句。', hist: a.sent ? [{a: a.first, r: a.r || null}] : [],
    inp: a.sent ? null : {id: 'f2', bind: 'a2.first', ph: '我认为……，原文“……”', rows: 3},
    btns: a.sent ? '' : `<button class="btn pri" data-act="send2" ${PENDING ? 'disabled' : ''}>交</button><button class="btn" data-act="frame2">用句式框</button><button class="btn" data-act="cant2" ${a.used >= 3 ? 'disabled' : ''}>我找不到</button>`,
    note: a.used ? '（这次用了台阶）' : '', wait: !(a.sent && a.group && a.r)}}); };
function othersFor(g) { const c = classRows().filter(r => !r.me && r.g2 === g && r.a2); return c.length ? c[0].a2 : D.G2[g].sample; }
R.unfold2 = () => { const a = S.a2; if (!a.sent) { B({lines: ['先在上一步交第一次的回答。'], wait: true}); return; }
  if (!a.thread.length) { B({top: qcard(D.Q2) + mine(a.first), lines: ['我在看全班的回答……'], wait: true}); return; }
  const last = a.thread[a.thread.length - 1];
  const top = qcard(D.Q2) + (last.clash ? card(`<h3>班上还有同学这样说</h3>${last.clash.map(s => `<p>“${esc(s)}”</p>`).join('')}`) : mine(a.first));
  B({top, lines: ['我们把你的回答再往下想一想。'], ex: {q: last.q, hist: last.a ? [{a: last.a, r: null}] : [], wait: a.phase !== 'done' && !last.a,
    inp: last.a ? null : {id: 't2', bind: 'a2.cur', ph: '', rows: 3}, btns: last.a ? '' : `<button class="btn pri" data-act="ans2" ${PENDING ? 'disabled' : ''}>说好了</button>`}});
  if (a.phase !== 'done') { BEATS[BEATS.length - 1].ex.wait = true; return; }
  B({top: a.bg ? card(`<small>给一样工具</small><p>${esc(D.BG)}</p>`, 'tool') : qcard(D.Q2), lines: ['你把前后几处放在一起想了，很好。下面到小组里再串一遍。'],
    ex: {hist: [], btns: a.bg ? '' : '<button class="btn" data-act="bg2">我想问：作者为什么要写这样一个地方？</button>'}}); };
R.group2 = () => { const g = gdoc('g2'), tm = teammates(), chain = `<p class="yw" style="font-size:18px">${D.CHAIN.map(esc).join('　→　')}</p>`;
  B({top: groupHead('g2') + chain + card(`<h3>组里第一次的回答</h3><p><b>我：</b>${esc(S.a2.first || '（还没写）')}</p>${tm.map(m => `<p><b>${esc(m.name)}${m.sim ? '（示例）' : ''}：</b>${esc(m.a2 || '（还没写）')}</p>`).join('')}`),
    lines: ['到小组关了。组里一起，把上面这五处串起来，说清渔人为什么再也找不到。', '先看看组里每个人第一次的回答。']});
  B({top: groupHead('g2') + chain + (g.sub ? card(`<p>${esc((g.hist || []).slice(-1)[0]?.a || '')}</p>`) : `<label class="f" for="g2t">我们组的回答（一人执笔，大家可以改）</label><textarea id="g2t" data-gbind="g2.text" rows="5">${esc(g.text || '')}</textarea>`),
    lines: ['你们组的回答写在上面的卡片里，一人执笔，大家可以改。写好了交给我看看。'],
    ex: {hist: (g.hist || []).map(x => ({a: x.a, r: x.r})), btns: g.sub ? '' : `<button class="btn pri" data-act="g2check" ${PENDING ? 'disabled' : ''}>交给徽音老师看看</button>${(g.hist || []).length ? '<button class="btn" data-act="gsub" data-k="g2">交到大屏</button>' : ''}`, wait: !g.sub, note: g.sub ? '已经交到大屏上了。' : ''}}); };
R.back2n = () => {
  B({top: card(`<div class="acts">${playBtn(1, '听美读第二段')}<label class="chk"><input type="checkbox" data-act="reread2" ${S.a2.reread ? 'checked' : ''}> 我跟着读了</label></div>`), lines: ['听美读第二段，跟着读，读出语气。读完在上面打个勾。']});
  B({top: card(`<h3>你第一次的回答</h3><p>${esc(S.a2.first || '（没有交）')}</p>`), ex: qx('rw2', '改写你的回答，再说说你改了哪里、为什么改。', {mode: 'open', rows: 3})});
  if (!QD('rw2')) return;
  B({top: selfCheck([2]), lines: ['对一对：这一条你做到了吗？']});
  B({top: '', lines: ['课下做两件事：打开“课下练习”，逐句串译全文；背第二段的前一半，从“林尽水源”背到“豁然开朗”。']}); };
/* 第三课时 */
R.first3 = () => { const a = S.a3, sil = silentOn('a3');
  if (sil) { B({top: qcard(D.Q3) + silentTop('a3'), lines: ['这是今天的问题。先自己想，一分钟以后再写。'], wait: true, why: '先静想一分钟'}); return; }
  const rows = a.sent ? card(a.rows.filter(r => r.t.trim()).map(r => `<p>${esc(r.t)} <span class="chip">${esc(r.tag || '没标')}</span></p>`).join('')) :
    `${a.rows.map((r, i) => `<div class="item"><input type="text" id="f3_${i}" data-bind="a3.rows.${i}.t" value="${esc(r.t)}"><div class="seg" style="margin-top:6px">${['原文说的', '我推出来的'].map(v => `<button data-act="tag3" data-i="${i}" data-v="${v}" aria-pressed="${r.tag === v}">${v}</button>`).join('')}</div></div>`).join('')}
    ${a.used ? '<div class="help">句式框：陶渊明借桃花源寄托了……；他让它找不到，是因为……；依据是“……”</div>' : ''}<div class="acts"><button class="btn sm" data-act="row3">再加一句</button><button class="btn sm" data-act="frame3">用句式框</button></div>`;
  B({top: qcard(D.Q3) + rows, lines: ['一句一行写在上面的卡片里，每句标明是“原文说的”还是“我推出来的”。写好了点“交”。'],
    ex: {hist: a.sent ? [{a: a.rows.filter(r => r.t.trim()).map(r => r.t).join(' / '), r: a.r || null}] : [], btns: a.sent ? '' : `<button class="btn pri" data-act="send3" ${PENDING ? 'disabled' : ''}>交</button>`, wait: !(a.sent && a.r)}}); };
R.layer1 = () => { const a = S.a3, zw = card(`<b>${esc(D.ZUWEN[0].t)}</b><p class="yw" style="font-size:18px">${esc(D.ZUWEN[0].s)}</p>`);
  const cols = `<div class="two"><div><label class="f" for="has">桃花源里有的</label>${a.l1sent ? card(`<p>${esc(a.has).replace(/\n/g, '<br>')}</p>`) : ta('has', 'a3.has', '一行一样', 5)}</div><div><label class="f" for="hasnot">桃花源里没有的</label>${a.l1sent ? card(`<p>${esc(a.hasnot).replace(/\n/g, '<br>')}</p>`) : ta('hasnot', 'a3.hasnot', '一行一样', 5)}</div></div>`;
  B({top: zw + cols, lines: ['对照左边第二、三段和上面的《桃花源诗》，列两栏：桃花源里有的，桃花源里没有的。', '两栏写在上面的卡片里，列好了点“列好了”。'],
    ex: {hist: [], btns: a.l1sent ? '' : '<button class="btn pri" data-act="l1send">列好了</button>', wait: !a.l1sent}});
  if (!a.l1sent) return;
  B({top: cols + (a.bg ? card(`<small>给一样工具</small><p>${esc(D.BG)}</p>`, 'tool') : ''), lines: ['两栏都列出来了。'], ex: {...qx('l1q', '你列的“没有”，陶渊明自己住的世界里有没有？', {mode: 'open'}), extra: a.bg ? '' : '<button class="btn" data-act="bg3">我想知道陶渊明那时候是什么样</button>'}}); };
R.layer2 = () => { const a = S.a3, chain = card(`<p class="yw" style="font-size:18px">${D.CHAIN.map(esc).join('　→　')}</p>`);
  const n = a.l2.length, open = a.chainSent && a.reached === null && n && !a.l2[n - 1];
  let q = '把左边标出的这几处串起来，找找哪里说不通。', hist = a.chainSent ? [{a: a.chain, r: null}] : [];
  if (n) { q = D.L2ASK[n - 1]; hist = a.l2[n - 1] ? [{a: a.l2[n - 1], r: null}] : []; }
  B({top: chain, ex: {q, hist, inp: !a.chainSent ? {id: 'ch', bind: 'a3.chain', ph: '', rows: 3} : open ? {id: 'l2', bind: 'a3.cur', ph: '', rows: 3} : null,
    btns: !a.chainSent ? `<button class="btn pri" data-act="chain3" ${PENDING ? 'disabled' : ''}>说好了</button>` : open ? `<button class="btn pri" data-act="l2ans" ${PENDING ? 'disabled' : ''}>说好了</button>` : '', wait: a.reached === null}});
  if (a.reached === null) return;
  if (a.reached >= 0) B({top: chain + D.TOOLS3.map(t => card(`<p>${esc(t)}</p>`, 'tool')).join(''), lines: ['答对了！你自己说出来了：桃花源一被占有、被管起来，就不再是桃花源了。', '给你两样工具，在上面，放在一起想一想。']});
  else B({top: chain, lines: ['没关系，可以这样想：一个被画进记号、报给官府、要派人来管的桃花源，就不再是原来的桃花源了。我们课下继续想。']}); };
R.group3 = () => { const g = gdoc('g3'), side = (META.sides || D2.SIDES)[myGid()] || '盼望', sq = D2.SIDEQ[side], hist = g.hist || [];
  const zw = `<details class="card" open><summary><b>组文和后人的读法</b></summary>${D.ZUWEN.map(z => `<p style="margin:8px 0 2px"><b>${esc(z.t)}</b></p><p class="yw" style="font-size:17px;line-height:1.9;margin:0">${esc(z.s)}</p>`).join('')}</details>`;
  B({top: groupHead('g3') + zw, lines: ['到小组关了。后人对桃花源有好几种读法。', `你们组站“${side}”这一边。先一起读一读上面的组文和后人的读法。`]});
  const other = GA['g3_' + (myGid() === 'A' ? 'B' : 'A')];
  const mat = hist.find(x => x.mat);
  B({top: groupHead('g3') + (other && other.text ? card(`<h3>另一边（${esc((META.sides || D2.SIDES)[myGid() === 'A' ? 'B' : 'A'])}）这样说</h3><p>${esc(other.text)}</p>`) : '') + (mat ? card(`<p>${esc(mat.mat)}</p>`, 'tool') : '') +
      (g.sub ? card(`<p>${esc(hist.slice(-1)[0]?.a || '')}</p>`) : `<label class="f" for="g3t">${hist.length ? '回答徽音老师的问题（一人执笔）' : `我们组为什么说桃花源是“${esc(side)}”（一人执笔，每条理由写上原句）`}</label><textarea id="g3t" data-gbind="g3.text" rows="5">${esc(g.text || '')}</textarea>`),
    lines: [`你们组为什么说桃花源是“${side}”？每条理由都要指出原文或组文。`, '答案写在上面的卡片里，一人执笔，大家可以改。'],
    ex: {hist: hist.map(x => ({a: x.a, r: {...x.r, text: x.r.text + (x.q ? ' ' + x.q : '')}})), btns: g.sub ? '' : `<button class="btn pri" data-act="g3check" ${PENDING ? 'disabled' : ''}>交给徽音老师看看</button>${hist.length >= 2 ? '<button class="btn" data-act="gsub" data-k="g3">交到大屏</button>' : ''}`, wait: !g.sub, note: g.sub ? '已经交到大屏上了。' : ''}}); };
R.close3 = () => { const a = S.a3;
  B({top: card(`<h3>你第一次的回答</h3>${a.rows.filter(r => r.t.trim()).map(r => `<p>${esc(r.t)} <span class="chip">${esc(r.tag || '没标')}</span></p>`).join('') || '<p>（没有交）</p>'}`), lines: ['看看你第一次的回答，改一改。'], ex: qx('rw3', '改写你的回答（每句标明原文说的还是我推出来的），再说说你改了哪里。', {mode: 'open', rows: 3})});
  if (!QD('rw3')) return;
  B({top: selfCheck([3]), lines: ['对一对：这一条你做到了吗？']});
  B({top: card(`<h3>课后</h3><p>${esc(D.ESSAY)}</p>`), lines: ['课后写一篇短文，题目在上面。']}); };
/* 第四课时（可选） */
R.enter4 = () => { B({top: `<div class="title"><h1>桃花源记</h1><p>用出来</p></div>` + goalCard(L[3].goal), lines: ['今天先读一段没读过的陶渊明，再写，再背。']}); };
function duanPos() { const p = []; let n = 0; for (const c of D.DUAN_ANS) { if (PUNC.test(c)) { if (n < D.DUAN_RAW.length) p.push(n - 1); } else n++; } return [...new Set(p)]; }
R.duan = () => { const a = S.a4, raw = D.DUAN_RAW, hint = a.level >= 3 ? D.DUAN_HINT3.map(ch => ch === '言' ? raw.indexOf('少言') + 1 : raw.indexOf(ch)) : [];
  const hist = []; for (let l = 1; l <= a.level; l++) hist.push({a: null, r: {kind: l >= 4 ? 'reveal' : 'follow', text: l >= 4 ? '没关系，正确答案是：' + D.DUAN_ANS + '我们课下继续练。' : D.DUAN_HELP[l - 1]}});
  if (a.ok) hist.push({a: null, r: {kind: 'praise', text: '答对了！这一段你都断开了。'}});
  B({top: `<div class="lin" style="font-size:24px">${[...raw].map((c, k) => c + (k < raw.length - 1 ? `<button class="gap duan${a.br.includes(k) ? ' on' : ''}${hint.includes(k) ? ' hint' : ''}" data-act="dgap" data-g="${k}" aria-label="在“${c}”后断开" ${a.ok || a.level >= 4 ? 'disabled' : ''}></button>` : '')).join('')}</div><label class="f" for="dr">每处断开的理由（一行一处）</label>${ta('dr', 'a4.reasons', '比如：“也”放在句末，所以在它后面断', 3)}<div class="acts">${recBtn('duan', '断好后出声读，录音')}</div>`,
    lines: ['这是一段没读过的陶渊明，没有标点。', '在上面该断开的两个字中间点一下，理由也写在上面的卡片里。'],
    ex: {hist, btns: a.ok || a.level >= 4 ? '' : '<button class="btn pri" data-act="duanSend">断好了</button>', wait: !(a.ok || a.level >= 4)}}); };
R.write4 = () => { const a = S.a4;
  B({top: `<div class="seg">${[['甲', '甲：把第二段译成白话，先字字落实，再求通顺'], ['乙', '乙：照第二段的写法（先写地，再写房屋田路，最后写人），用白话写一个你心里安宁的地方，约 150 字']].map(([v, t]) => `<button data-act="choice" data-v="${v}" aria-pressed="${a.choice === v}" style="text-align:left">${t}</button>`).join('')}</div>`,
    lines: ['二选一。写的时候我不插话，写完给你回应。', '先在上面选一个。'], wait: !a.choice, why: '先选一个'});
  if (!a.choice) return;
  B({top: `<p class="wait">${a.choice === '甲' ? '甲：把第二段译成白话' : '乙：写一个你心里安宁的地方'}</p>` + (a.r ? card(`<p>${esc(a.text)}</p>`) : ta('w4', 'a4.text', '', 9) + `<p class="wait" id="wc">${norm(a.text).length} 字</p>`),
    lines: ['写在上面的卡片里。写好了点“写好了”。'], ex: {hist: a.r ? [{a: null, r: a.r}] : [], btns: a.r ? '' : `<button class="btn pri" data-act="w4send" ${PENDING ? 'disabled' : ''}>写好了</button>`, wait: !a.r}}); };
const CLAUSES = D.PARA2.split(/[，。]/).filter(Boolean);
function hintOf(c, st) { const n = norm(c).length; return st === 0 ? c.slice(0, 2) + '＿'.repeat(Math.max(0, n - 2)) : st === 1 ? c.slice(0, 1) + '＿'.repeat(n - 1) : '＿'.repeat(n); }
function hintPara(st) { let out = ''; for (const seg of D.PARA2.split(/([，。])/)) { if (seg === '，' || seg === '。') out += seg; else if (seg) out += hintOf(seg, st); } return out; }
R.recite = () => { const a = S.a4, st = Math.min(a.stage, 2);
  B({top: card(`<div class="acts">${playBtn(1, '听美读第二段')}<label class="chk"><input type="checkbox" data-act="follow4" ${a.follow ? 'checked' : ''}> 我跟读熟了</label></div>`), lines: ['听美读第二段，看着左边的原文跟读到熟。读熟了在上面打个勾。'], wait: !a.follow, why: '跟读到熟，打勾'});
  if (!a.follow) return;
  const hist = []; if (a.bad) hist.push({a: null, r: a.bad.length ? {kind: 'follow', text: '这几句再看一下，别的都对了。'} : {kind: 'praise', text: '这一轮全对！'}});
  if (a.stage >= 3) { B({top: '', lines: ['答对了！不看提示也背下来了。课后晨读再复诵。']}); return; }
  B({top: card(`<h3>第 ${st + 1} 轮：${['每句给头两个字', '每句只给第一个字', '不给提示'][st]}</h3>${st < 2 ? `<p class="yw" style="font-size:19px">${esc(hintPara(st))}</p>` : '<p class="wait">不看原文，背出第二段。</p>'}
    ${a.bad && a.bad.length ? a.bad.map(i => `<div class="help">${esc(hintOf(CLAUSES[i], Math.max(0, st - 1)))}</div>`).join('') : ''}<label class="f" for="rc">背出来（说给麦克风，或者写下来）</label>${ta('rc', 'a4.rtext', '', 4)}`),
    lines: ['左边的原文收起来了。按上面的提示背：先给每句头两个字，再只给第一个字，最后不给。', '背出来写在上面的框里，也可以按话筒说。'],
    ex: {hist, btns: '<button class="btn pri" data-act="reciteSend">背好了</button><button class="btn" data-act="handRecite">请现场老师听我背一遍</button>', wait: !(a.stage >= 3 || a.tries.length >= 3)}}); };
R.close4 = () => { B({top: selfCheck([4, 5]), lines: ['用出来的这一节完成了。对一对上面这两条。', '课后晨读复诵第二段。']}); };
/* 课下练习 */
R.chuanall = () => { const p = S.cp || 0;
  const seg = `<div class="seg" style="margin-bottom:8px">${D.TEXT.map((_, i) => { const ss = D2.SENT.filter(s => s.p === i), dn = ss.filter(s => (S.chuan[s.p + '_' + s.i] || {}).done).length; return `<button data-act="cpara" data-i="${i}" aria-pressed="${i === p}">第${'一二三四五'[i]}段 ${dn}/${ss.length}</button>`; }).join('')}</div>`;
  const ss = D2.SENT.filter(s => s.p === p);
  B({top: seg, lines: ['一段一段来，每一句都自己串译。我会指出哪个字还没落实。']});
  for (let n = 0; n < ss.length; n++) { const s = ss[n], k = s.p + '_' + s.i, o = S.chuan[k] || {};
    B({top: seg + `<div class="item${o.done ? ' fin' : ''}"><p class="wait">第 ${n + 1} 句，共 ${ss.length} 句</p><p class="src">${esc(s.src)}</p>${o.done ? `<div class="help"><small>审定译文</small>${esc(s.tr)}</div>` : ''}</div>`,
      ex: {q: '把这一句串译成白话。', hist: (o.hist || []).map(x => ({a: x.a, r: x.r})), inp: o.done ? null : {id: 'ch_' + k, bind: 'chuan.' + k + '.cur', ph: '我的串译', rows: 2},
        btns: o.done ? '' : `<button class="btn pri" data-act="chk" data-k="${k}" ${PENDING ? 'disabled' : ''}>核对</button>`, wait: !o.done}});
    if (!o.done) return; }
  B({top: seg, lines: [p < 4 ? `第${'一二三四五'[p]}段串完了。在上面点下一段接着来。` : '五段都串完了。']}); };
R.wordcards = () => { const ids = [...new Set([...S.items.filter(i => !i.unknown && (i.level || 0) >= 1 || i.peek).map(i => i.id), ...Object.keys(S.wc)])].filter(id => W(id));
  if (!ids.length) { B({lines: ['课上的字词你都自己猜对了，这里没有要补的。']}); return; }
  ids.forEach((id, i) => { const w = W(id), ex = qx('wc_' + id, '“' + w.hit + '”在这句里是什么意思？', {mode: 'ref', ref: w.l3.replace('注释：', '') + '；' + w.l4, w, hint: w.l2});
    if (BEATS.stop) return;
    B({top: `<div class="item"><p class="wait">第 ${i + 1} 个，共 ${ids.length} 个</p><p class="src">${itemSrc(w)}</p></div>`, lines: i ? [] : ['课上卡住的字，再说一遍它在句子里的意思。'], ex});
    if (ex.wait) BEATS.stop = true; }); };
/* 能不能往下走 */
const QD = k => (S.qa[k] || {}).done;
const CAN = {
  intro: () => S.name.trim() && QD('i2'), read2: () => S.reads.r2, gist2: () => S.keyDone && S.route,
  guess2: () => (S.route !== 'none' || S.follow) && S.items.every(i => i.fin), group1: () => gdoc('g1').sub, close1n: () => true,
  know: () => D2.KNOW.every(k => QD('k_' + k.id)), first2: () => S.a2.sent && S.a2.group && S.a2.r, unfold2: () => S.a2.phase === 'done', group2: () => gdoc('g2').sub, back2n: () => QD('rw2'),
  first3: () => S.a3.sent && S.a3.r, layer1: () => S.a3.l1sent && QD('l1q'), layer2: () => S.a3.reached !== null, group3: () => gdoc('g3').sub, close3: () => QD('rw3'),
  enter4: () => true, duan: () => S.a4.ok || S.a4.level >= 4, write4: () => !!S.a4.r, recite: () => S.a4.stage >= 3 || S.a4.tries.length >= 3, close4: () => true,
  chuanall: () => true, wordcards: () => true
};
const WHY = {intro: '写名字，回答两个问题', read2: '出声读两遍，读完打勾', gist2: '写大意，再划出撑起故事的句子', guess2: '每一处都核对完', group1: '组里交到大屏', know: '每个字都说一说', first2: '先交第一次的回答', unfold2: '把追问都答完', group2: '组里交到大屏', back2n: '改写你的回答', first3: '先交第一次的回答', layer1: '列两栏并回答追问', layer2: '先答追问', group3: '组里交到大屏', close3: '先改写', duan: '断好并交', write4: '写好交给徽音老师', recite: '再背一轮'};

/* ---------------- 渲染 ---------------- */
const SC = {intro: 'taoyuanming', read2: 'luoying', gist2: 'luoying', guess2: 'shankou', group1: 'yanran', close1n: 'qianmo', know: 'qianmo', first2: 'yanran', unfold2: 'huangfa', group2: 'shejiu', back2n: 'zhizhi', first3: 'taoyuanming', layer1: 'yanran', layer2: 'zhizhi', group3: 'huangfa', close3: 'luoying', enter4: 'luoying', duan: 'shankou', write4: 'qianmo', recite: 'yanran', close4: 'zhizhi', chuanall: 'luoying', wordcards: 'qianmo'};
const ALL = [0, 1, 2, 3, 4];
const READER = {
  read2: () => ({mode: 'mark', marks: true, tip: '难字注了拼音，别的字点一下也能看。读不懂的地方按住划过去就圈上了。'}),
  gist2: () => S.gistR && !S.keyDone ? {mode: 'key', keys: true, tip: '按住划过去，划出撑起故事的句子；再划一次取消。'} : {keys: true},
  guess2: () => ({hl: S.items.map(i => wOf(i).hit), marks: true}), group1: () => ({}), close1n: () => ({}),
  know: () => ({hl: ['阡陌交通', '无论魏晋', '来此绝境', '率妻子邑人', '便要还家', '寻向所志', '寻病终']}), first2: () => ({}), unfold2: () => ({}), group2: () => ({hl: D.CHAIN, em: [2, 3, 4]}), back2n: () => ({em: [1]}),
  first3: () => ({}), layer1: () => ({em: [1, 2]}), layer2: () => ({hl: D.CHAIN, em: [3, 4]}), group3: () => ({}), close3: () => ({}),
  write4: () => S.a4.choice ? {only: [1]} : null, recite: () => S.a4.follow && S.a4.stage < 3 ? null : {only: [1]}, chuanall: () => ({em: [S.cp || 0]}), wordcards: () => ({})
};
let LASTSTEP = null;
function readerHTML(o) { const ps = o.only || ALL;
  return `<div class="rh"><b>桃花源记</b><span>陶渊明</span></div>${o.tip ? `<p class="tip">${esc(o.tip)}</p>` : ''}${ps.map(p => { const h = para(p, {hl: o.hl, marks: o.marks, keys: o.keys}); return o.em && !o.em.includes(p) ? h.replace('<p class="yw"', '<p class="yw dim"') : h; }).join('')}`; }

/* 当前在第几屏、第几句 */
let BEAT = null, SEQ = [], EXPH = false;
function seqOf(b) { const s = b.lines.slice(); if (b.ex && b.ex.q) s.push(b.ex.q); return s; }
function posOf() { const id = cur().id; return S.pos[id] = S.pos[id] || {b: 0, l: 0}; }
const beatWait = b => !!(b.wait || (b.ex && b.ex.wait));
function adv() { const p = posOf(); SPEAKID++; if (CAP.tts && TTSON) try { CAP.tts.stop(); } catch (e) {}
  if (p.l < SEQ.length - 1) { p.l++; save(); render(); return; }
  if (beatWait(BEAT) && !isT()) { toast(PENDING ? '徽音老师还在看，稍等一下。' : '还要：' + (BEAT.why || WHY[cur().id] || '把这一屏做完')); return; }
  if (p.b < BEATS.length - 1) { p.b++; p.l = 0; save(); render(); return; }
  if (isT() || CAN[cur().id]()) next(); else toast(PENDING ? '徽音老师还在看，稍等一下。' : '还要：' + (WHY[cur().id] || '这一步还没做完')); }
function back() { const p = posOf();
  if (p.l > 0) p.l--; else if (p.b > 0) { p.b--; p.l = 999; }
  else { if (S.si > 0) go(S.li, S.si - 1, true); else if (S.li > 0) go(S.li - 1, L[S.li - 1].steps.length - 1, true); return; }
  save(); render(); }

/* 历史对话 */
const LOGK = new Set();
function logLine(who, text) { if (!text) return; const id = cur().id, k = S.li + '|' + id + '|' + who + '|' + text; if (LOGK.has(k)) return; LOGK.add(k); S.log.push({li: S.li, id, who, text}); if (S.log.length > 800) S.log.shift(); }
function histDlg() { const items = S.log.filter(x => x.li === S.li); let h = '', lastId = '';
  items.forEach(x => { if (x.id !== lastId) { lastId = x.id; const st = L[S.li].steps.find(s => s.id === x.id); h += `<h4>${esc(st ? st.name : '')}</h4>`; } h += `<p class="${x.who === 'm' ? 'hm' : 'ht'}"><b>${x.who === 'm' ? '我' : '徽音老师'}：</b>${esc(x.text)}</p>`; });
  const d = document.createElement('div'); d.className = 'mdl hist'; d.innerHTML = `<div><div class="hh"><h3>历史对话 · ${esc(L[S.li].t)}</h3><button class="btn sm" data-act="hx">关上</button></div><div class="hb">${h || '<p class="wait">这一节还没有对话。</p>'}</div></div>`; document.body.appendChild(d); const hb = d.querySelector('.hb'); hb.scrollTop = hb.scrollHeight; }

/* 徽音老师：说话时动嘴，平时隔几秒眨眼 */
/* 嘴跟着真实的声音动：tts 报“正在说”时动，停了就停；没有朗读时按字数动一会儿 */
let TALKT = null, TTSON = false, SPEAKID = 0;
function mouth(on) { $('#dlg')?.classList.toggle('talking', on); }
function talkFor(ms) { clearTimeout(TALKT); mouth(true); TALKT = setTimeout(() => mouth(TTSON), ms); }
const posKey = () => { const p = posOf(); return cur().id + '|' + p.b + '|' + p.l + '|' + S.li; };
async function speakLine(t) { const my = ++SPEAKID, k = posKey();
  if (!CAP.tts) { talkFor(Math.min(3500, 400 + norm(t).length * 140)); return; }
  const ok = await speakT(t);
  if (ok && my === SPEAKID && S.auto !== false) setTimeout(() => { if (my === SPEAKID && posKey() === k && !isBig()) autoNext(); }, (S.rate || 1) >= 2 ? 200 : 650 / (S.rate || 1)); }
/* 朗读开着时，一句说完自动往下；遇到要学生作答、要动手的一屏，或者这一步说完了，就停下等学生 */
function autoNext() { const p = posOf(), ae = document.activeElement;
  if (ae && /TEXTAREA|INPUT/.test(ae.tagName) && ae.value) return;
  if (p.l < SEQ.length - 1) { p.l++; save(); render(); return; }
  if (!beatWait(BEAT) && p.b < BEATS.length - 1) { p.b++; p.l = 0; save(); render(); } }
setInterval(() => { const d = $('#dlg'); if (!d || d.classList.contains('talking')) return; d.classList.add('blink'); setTimeout(() => d.classList.remove('blink'), 150); }, 4300);

function renderDlg() { const p = posOf(), ex = EXPH ? BEAT.ex : null, h = ex ? ex.hist || [] : [], last = h[h.length - 1];
  let utter = SEQ[p.l] || '', kind = '', meT = '', qSmall = '';
  if (ex) { if (last && last.r) { utter = last.r.text; kind = last.r.kind; } if (last && last.a) meT = last.a; if (!utter && SEQ.length) utter = SEQ[SEQ.length - 1]; }
  const ls = L[S.li].steps, lastStep = S.si === ls.length - 1 && (S.li === L.length - 1 || L[S.li].after), endOfStep = p.b >= BEATS.length - 1 && p.l >= SEQ.length - 1;
  const waitNow = p.l >= SEQ.length - 1 && beatWait(BEAT);
  const contLabel = endOfStep && S.si === ls.length - 1 ? (L[S.li + 1] && L[S.li + 1].after ? '去课下练习' : '下一节') : '继续';
  SAYS = [utter];
  let b = `<div class="dtop"><span class="nm">徽音老师</span></div>`;
  if (qSmall) b += `<p class="dq">${esc(qSmall)}</p>`;
  if (meT) b += `<p class="dme"><b>我：</b>${esc(meT)}</p>`;
  b += `<p class="tx${kind ? ' r-' + kind : ''}" id="dtx">${esc(utter)}</p>`;
  if (PENDING) b += '<p class="dthink">徽音老师在想……</p>';
  if (S.faith.some(x => x.step === cur().id) && EXPH) b += `<p class="dfaith">${esc(D.FAITH_REPLY)}</p>`;
  if (ex && ex.inp) b += `<div class="din">${ta(ex.inp.id, ex.inp.bind, ex.inp.ph, ex.inp.rows || 2)}</div>`;
  if (ex && ex.note) b += `<p class="why">${esc(ex.note)}</p>`;
  const exb = ex ? (ex.btns || '') + (ex.extra || '') : '';
  b += `<div class="bt"><div class="exb">${exb}</div><div class="nav"><button class="db" data-act="hist">历史对话</button>${CAP.tts ? `<button class="db" data-act="auto" aria-pressed="${S.auto !== false}">自动朗读：${S.auto !== false ? '开' : '关'}</button><button class="spk2" data-act="speak" data-say="0" aria-label="再读一遍">${SPK}</button><button class="db rate" data-act="rate" aria-label="倍速">×${(S.rate || 1).toFixed(1)}</button>` : ''}<button class="db" data-act="prev" ${S.li === 0 && S.si === 0 && p.b === 0 && p.l === 0 ? 'disabled' : ''}>上一步</button>${lastStep && endOfStep ? '' : `<button class="cont${waitNow && !isT() ? ' wait' : ''}" data-act="next">${contLabel}</button>`}</div></div>`;
  if (waitNow && !isT() && !PENDING && !(ex && ex.inp)) b += `<p class="why">还要：${esc(BEAT.why || WHY[cur().id] || '把这一屏做完')}</p>`;
  const act = document.activeElement, keep = act && act.closest && act.closest('#dbody') && act.id, sel = keep && act.selectionStart;
  $('#dbody').innerHTML = b;
  if (keep) { const el = document.getElementById(keep); if (el) { el.focus(); try { el.setSelectionRange(sel, sel); } catch (e) {} } }
  logLine('t', utter); if (meT) logLine('m', meT);
  if (utter && utter !== LASTSAID) { LASTSAID = utter; if (S.auto !== false && HEARD) speakLine(utter); else talkFor(Math.min(3000, 400 + norm(utter).length * 120)); }
  const dh = $('#dlg').offsetHeight, fi = $('#dlg .fig img'), fh = document.body.classList.contains('ava') ? 0 : (fi?.offsetHeight || 330) - 12, rs = document.documentElement.style;
  rs.setProperty('--dlgoff', (dh + 22) + 'px'); rs.setProperty('--figtop', (Math.max(dh, fh) + 22) + 'px');
  const dl = $('#dlg').getBoundingClientRect(); rs.setProperty('--figr', document.body.classList.contains('ava') ? '0px' : Math.max(0, dl.left + (fi?.offsetWidth || 300) * .72) + 'px');
}
function render() {
  SAYS = []; LEAD = ''; LEAD2 = ''; for (const k in QAQ) delete QAQ[k];
  document.body.classList.toggle('tv', isT()); document.body.classList.toggle('big', isBig());
  document.documentElement.style.setProperty('--hh', $('#top').offsetHeight + 'px');
  $('#les').innerHTML = L.map((l, i) => `<button data-act="les" data-i="${i}" aria-current="${i === S.li}" ${!isT() && !isBig() && i > S.li && !l.after && !L[i - 1].steps.every(s => S.done[s.id]) ? 'disabled' : ''}>${l.after ? '课下' : '第' + '一二三四'[i] + '节' + (l.opt ? '·选' : '')}</button>`).join('');
  ['stu', 'tea', 'big'].forEach(v => $('#v-' + v).setAttribute('aria-pressed', S.view === v));
  $('#tea').hidden = !isT(); $('#hand').hidden = isT() || isBig(); $('#bigv').hidden = !isBig();
  $('#main').hidden = isBig(); $('#dlg').hidden = isBig(); $('#strip').hidden = isBig();
  if (isBig()) { renderBig(); badge(); return; }
  const ls = L[S.li].steps, st = cur();
  const sc = SC[st.id] || 'luoying'; $('#bg').style.backgroundImage = `url(img/tyj-${sc}.webp)`; document.body.dataset.tint = '';
  $('#strip').innerHTML = `<span class="lt">${esc(L[S.li].t)}</span>` + ls.map((s, i) => `<button data-act="step" data-i="${i}" class="${S.done[s.id] ? 'done' : ''}" aria-current="${i === S.si}" ${isT() || i <= S.si || S.done[s.id] || L[S.li].after ? '' : 'disabled'}><i></i>${esc(s.name)}<small>${s.min}${/分|课下/.test(s.min) ? '' : ' 分'}</small></button>`).join('');
  BEATS = []; R[st.id](); if (!BEATS.length) B({lines: ['听徽音老师说。']});
  const p = posOf(); if (p.b > BEATS.length - 1) { p.b = BEATS.length - 1; p.l = 999; }
  BEAT = BEATS[p.b]; SEQ = seqOf(BEAT); if (p.l > Math.max(0, SEQ.length - 1)) p.l = Math.max(0, SEQ.length - 1);
  EXPH = !!BEAT.ex && p.l >= SEQ.length - 1;
  let top = ''; for (let i = 0; i <= p.b; i++) if (BEATS[i].top != null) top = BEATS[i].top;
  const ro = READER[st.id] ? READER[st.id]() : null; READMODE = ro && ro.mode || null;
  $('#reader').hidden = !ro; $('#main').classList.toggle('solo', !ro); $('#reader').classList.toggle('marking', !!READMODE);
  if (ro) { const rd = $('#reader'), sc0 = rd.scrollTop, same = LASTSTEP === st.id; rd.innerHTML = readerHTML(ro);
    if (same) rd.scrollTop = sc0; else { const tg = rd.querySelector('.hl') || rd.querySelector('.yw:not(.dim)'); rd.scrollTop = tg && ro.em ? tg.closest('.yw').offsetTop - 70 : tg && ro.hl ? Math.max(0, tg.offsetTop - 120) : 0; } }
  LASTSTEP = st.id;
  const dots = BEATS.length > 1 ? `<span class="dots">${BEATS.map((_, i) => `<i class="${i < p.b ? 'on' : i === p.b ? 'cur' : ''}"></i>`).join('')}</span>` : '';
  const act = document.activeElement, keep = act && act.closest && act.closest('#stage') && act.id, sel = keep && act.selectionStart;
  $('#stage').innerHTML = `<div class="head"><h2>${esc(st.name)}</h2><span class="when">${st.min}${/分|课下/.test(st.min) ? '' : ' 分'}</span>${dots}<span class="clk" id="clk"></span></div>${top ? `<div class="task">${L[S.li].note && S.si === 0 && p.b === 0 ? `<p class="wait">${esc(L[S.li].note)}</p>` : ''}${top}</div>` : ''}`;
  if (keep) { const el = document.getElementById(keep); if (el) { el.focus(); try { el.setSelectionRange(sel, sel); } catch (e) {} } }
  /* 人物摆法：上面只有一张卡、屏幕够大时，徽音老师站成半身大图；左边有原文、屏幕矮或窄时，换成对话框里的大头像，不挡画面 */
  document.body.classList.toggle('ava', !!ro || innerHeight < 700 || innerWidth <= 900);
  renderDlg();
  if (isT()) renderTea();
  badge(); tick();
}
let LASTSAID = '', HEARD = false;
addEventListener('pointerdown', () => { HEARD = true; setTimeout(() => { if (S.auto !== false && CAP.tts && !TTSON && SAYS[0] && !isBig()) speakLine(SAYS[0]); }, 400); }, {capture: true, once: true});
addEventListener('keydown', () => { HEARD = true; }, {capture: true, once: true});
function tick() { const c = $('#clk'); if (c) { const s = Math.floor((Date.now() - S.t0) / 1000); c.textContent = `这一步已用 ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
  const sl = $('#sil'); if (sl) { const k = cur().id === 'first2' ? 'a2' : 'a3'; const left = silent(k); if (left <= 0) render(); else sl.textContent = left; } }
setInterval(tick, 1000);
addEventListener('resize', () => { clearTimeout(window.__rz); window.__rz = setTimeout(render, 200); });

/* ---------------- 教师视角 ---------------- */
function renderTea() {
  const tabs = [['card', '步骤卡'], ['list', '读懂清单与四级帮助'], ['board', '全班看板'], ['plan', '课案']];
  let h = `<div class="th"><b>教师视角</b><button class="btn sm" data-act="view" data-v="big">打开大屏</button><button class="btn sm" data-act="view" data-v="stu">回到学生视角</button></div><div class="tabs">${tabs.map(([k, t]) => `<button data-act="tab" data-k="${k}" aria-pressed="${S.tab === k}">${t}</button>`).join('')}</div>`;
  h += ({card: teaCard, list: teaList, board: teaBoard, plan: teaPlan})[S.tab]();
  h += `<h3>预览工具</h3><div class="acts"><button class="btn sm" data-act="sample">示例作答</button><button class="btn sm" data-act="aimode">${S.aiMode === 'auto' ? '切到脚本' : '切到实时 AI'}</button><button class="btn sm" data-act="reset">清空本机记录</button></div><p class="note">学生视角里步骤做完才能往下走；教师视角可以跳到任何一步，“示例作答”会把这一步填成一个典型学生的回答。</p>`;
  $('#tea').innerHTML = h;
}
function teaCard() { const s = cur(), c = s.card || {}, logs = S.ai.filter(x => x.step === s.id).slice(-6);
  return `<h3>${esc(s.name)} · ${s.min}<span class="tag">12-30 改版，待审</span></h3><div class="kv"><b>练哪个点</b><span>${esc(c.p)}</span><b>对学生说</b><span>${esc(c.why)}</span><b>证据</b><span>${esc(c.ev)}</span><b>做不到时</b><span>${c.types && c.types.length ? '<ol>' + c.types.map(t => `<li>${esc(t)}</li>`).join('') + '</ol>' : '—'}</span><b>查因</b><span>${esc(c.check)}</span><b>对策</b><span>${esc(c.fix)}</span></div>
  <h3>这一步的课案</h3><div class="kv"><b>学生做什么</b><span>${esc(s.plan.stu)}</span><b>AI 老师</b><span>${esc(s.plan.ai)}</span></div>
  <h3>AI 在这一步的判读</h3>${logs.length ? `<div class="log">${logs.map(l => `${new Date(l.t).toLocaleTimeString()} ${l.kind} · ${l.src === 'ai' ? '实时' : '脚本'}\n${esc(l.out)}`).join('\n\n')}</div>` : '<p class="note">还没有。</p>'}`; }
function teaList() { const rt = D.ROUTES;
  return `<h3>大意</h3><p style="font-size:14px">${esc(D.GIST)}</p><h3>要点（六条）＝小组关一的六张故事卡</h3><ol>${D.POINTS.map((p, i) => `<li>${esc(p.t)}<br><small class="note">卡住时的小问题：${esc(D2.CARDS[i])}</small></li>`).join('')}</ol>
  <h3>撑起故事的句子（说大意后的判读参考）</h3><ol>${D2.KEYSENT.map(k => `<li>${k.s.map(esc).join('／')}</li>`).join('')}</ol>
  <h3>三路</h3><div class="tbl"><table class="stack"><thead><tr><th>读懂多少</th><th>怎样判断</th><th>接下来</th></tr></thead><tbody>${['full', 'part', 'none', 'unsure'].map(k => `<tr><td>${rt[k].name}</td><td>${esc(rt[k].rule)}</td><td>${esc(rt[k].next)}</td></tr>`).join('')}</tbody></table></div>
  <h3>关键字词</h3><div class="tbl"><table><thead><tr><th>字词</th><th>提示（没猜对时）</th><th>注释</th><th>讲明</th></tr></thead><tbody>${D.WORDS.map(w => `<tr><td>${esc(w.hit)}${w.ai ? '<span class="tag">AI 拟</span>' : ''}</td><td>${esc(w.l2)}</td><td>${esc(w.l3)}</td><td>${esc(w.l4)}</td></tr>`).join('')}</tbody></table></div>
  <p class="note">改版后的回应：猜对说“答对了”并给注释；第一次没猜对给提示，再说一次；还不对就说“没关系，正确答案是……我们课下继续练”，这个字进课下字词卡。学生随时可以点“看注释”，会记下来。</p>
  <h3>全文译文<span class="tag">AI 拟，待审</span></h3>${D.TRANS.map((t, i) => `<p style="font-size:14px;margin:4px 0">〔${i + 1}〕${esc(t)}</p>`).join('')}`; }
function rnd(i, k) { const x = Math.sin(i * 97.3 + k * 13.7) * 10000; return x - Math.floor(x); }
const SIMGIST = ['一个渔人顺着小溪走进桃花林，进了山里一个村子，村里人过得很快乐。他出来以后再去找，就找不到了。', '有个打鱼的人发现了一个世外桃源，村里人请他吃饭。', '渔人进了一个和外面隔开的村子，村里人是躲秦朝战乱来的。后来太守派人去找，迷路了。', '一个人去了桃花源，后来再也找不到。'];
function classRows() {
  const RT = ['full', 'full', 'full', 'full', 'full', 'full', 'full', 'full', 'full', 'part', 'part', 'part', 'part', 'part', 'part', 'part', 'part', 'part', 'part', 'none', 'none', 'none', 'none'];
  const sim = D.NAMES.map((n, i) => { const r = RT[(i * 7) % 23]; const lv = id => { const x = rnd(i, id.length + id.charCodeAt(0)); if (r === 'full') return id === 'yao' || id === 'wulun' ? (x < .45 ? 1 : 0) : 0; if (r === 'part') return id === 'yao' || id === 'wulun' ? 1 + Math.floor(x * 2) : x < .4 ? 1 : 0; return Math.floor(x * 3); };
    const words = {}; D.WORDS.filter(w => w.core).forEach(w => { words[w.id] = lv(w.id); });
    const g2 = r === 'full' ? (rnd(i, 3) < .6 ? 'dao' : 'zhi') : r === 'part' ? (rnd(i, 4) < .5 ? 'zhi' : 'mi') : 'mi';
    return {name: n, sim: true, gid: i % 2 ? 'B' : 'A', step: Math.max(0, Math.min(L[S.li].steps.length - 1, S.si + Math.round(rnd(i, 9) * 2 - 1))), li: S.li, route: r, words, g2, a2: D.G2[g2].sample, gist: SIMGIST[i % 4], untested2: rnd(i, 6) < .15, reading: D.READINGS[Math.floor(rnd(i, 7) * 6)].id, duan: Math.floor(rnd(i, 8) * 5), recite: Math.floor(rnd(i, 10) * 4), hands: 0, faith: 0}; });
  const meRow = {me: true, name: (S.name || '我') + '（本机）', gid: myGid(), step: S.si, li: S.li, route: S.route, words: Object.fromEntries(S.items.filter(i => !i.unknown && i.level != null).map(i => [i.id, i.level])), g2: S.a2.group, a2: S.a2.first, gist: S.gist, untested2: S.a2.used > 0, reading: (S.a3.readings || [])[0], duan: S.a4.sent ? (S.a4.ok ? S.a4.level : 4) : null, recite: S.a4.stage, hands: S.hands.length, faith: S.faith.length, unknown: S.items.filter(i => i.unknown).map(i => i.hit)};
  return [meRow, ...DBROWS, ...sim];
}
function stuckShare() { const rows = classRows(); return D.COMMON.filter(id => { const r = rows.filter(x => x.words && id in x.words); return r.length && r.filter(x => x.words[id] >= 1).length / r.length > .5; }); }
const RN = {full: '大体读懂', part: '读懂一部分', none: '基本没读懂', unsure: '未测'};
function teaBoard() { const rows = classRows(), N = rows.length, cnt = k => rows.filter(r => r.route === k).length;
  const core = D.WORDS.filter(w => w.core), stuck = core.map(w => ({w, n: rows.filter(r => r.words && r.words[w.id] >= 1).length})).sort((a, b) => b.n - a.n);
  const RD = Object.fromEntries(D.READINGS.map(r => [r.id, r.name]));
  return `<p class="note">上课时用“打开大屏”看分组和各组答案；这里看每个人。</p><h3>第一节：三路</h3><div class="bars">${['full', 'part', 'none'].map(k => `<div class="bar"><span>${RN[k]}</span><i class="${k === 'none' ? 'pk' : ''}" style="width:${cnt(k) / N * 100}%"></i><span>${cnt(k)}</span></div>`).join('')}</div>
  <h3>第一次没猜到的字词（人数）</h3><div class="bars">${stuck.slice(0, 6).map(x => `<div class="bar"><span>${esc(x.w.hit)}</span><i class="pk" style="width:${x.n / N * 100}%"></i><span>${x.n}</span></div>`).join('')}</div>
  <h3>每个人</h3><div class="tbl"><table style="min-width:720px"><thead><tr><th>学生</th><th>组</th><th>进度</th><th>第一节</th><th>没猜到的字词</th><th>入口问题</th><th>第三节读法</th></tr></thead><tbody>
  ${rows.map(r => `<tr class="${r.me ? 'me' : ''}"><td>${esc(r.name)}${r.sim ? '' : r.me ? '' : '<span class="tag">真实</span>'}</td><td>${r.gid === 'B' ? '清弦组' : '长歌组'}</td><td>${esc(L[r.li ?? 0]?.t.split('：')[0] || '')} · ${esc(L[r.li ?? 0]?.steps[r.step ?? 0]?.name || '')}</td><td>${r.route ? `<span class="chip r-${r.route}">${RN[r.route]}</span>` : '—'}</td><td>${Object.entries(r.words || {}).filter(([, l]) => l >= 1).map(([id, l]) => `<span class="chip">${esc(W(id)?.hit || id)}${l >= 2 ? ' · 给了答案' : ''}</span>`).join('') || '—'}</td><td>${r.g2 ? esc(D.G2[r.g2]?.name || '其他') : '—'}${r.untested2 ? ' · 未测' : ''}</td><td>${r.reading ? esc(RD[r.reading] || '') : '—'}</td></tr>`).join('')}</tbody></table></div><p class="note">除第一行（本机）和标“真实”的，都是示例同学。</p>`; }
function teaPlan() { return L.map((l, li) => `<h3>${esc(l.t)}</h3>${l.note ? `<p class="note">${esc(l.note)}</p>` : ''}<div class="tbl"><table class="stack"><thead><tr><th>分钟</th><th>环节</th><th>学生做什么</th><th>AI 老师</th></tr></thead><tbody>${l.steps.map((s, si) => `<tr class="${li === S.li && si === S.si ? 'me' : ''}"><td>${s.min}</td><td>${esc(s.name)}</td><td>${esc(s.plan.stu)}</td><td>${esc(s.plan.ai)}</td></tr>`).join('')}</tbody></table></div>`).join('') + `<h3>现场老师做什么</h3><p style="font-size:14px">教学全部由 AI 老师负责。现场老师管纪律，处理 AI 做不到的事：学生按“请现场老师”；学生请他听背诵；有人问到信仰问题时，AI 已用回应语接住，现场老师记下转给敬虔老师。</p>`; }

/* ---------------- 大屏 ---------------- */
function bigRows() { const real = DBROWS.length ? DBROWS : []; const me0 = classRows()[0]; const sim = classRows().filter(r => r.sim).slice(0, 8);
  const rows = (CAP.db && UID && real.length) ? real : [me0, ...sim.slice(0, 7)];
  return rows.map(r => ({...r, gid: r.uid && META.map[r.uid] ? META.map[r.uid] : r.gid || 'A'})); }
function renderBig() { const rows = bigRows(), K = S.bigK || 'g1', KN = {g1: '小组关一：拼出整个故事', g2: '小组关二：串起来', g3: '小组关三：逃避还是盼望'};
  const EX = {g1: {cards: D.POINTS.map((p, i) => ({t: p.t.replace(/（.*?）/g, ''), s: D2.KEYSENT[i].s[0]})), fb: D.POINTS.map(() => ({ok: true})), sub: true, ex: true}, g2: {text: D.G2.dao.sample, sub: true, ex: true}, g3: null};
  const EXG3 = side => ({text: side === '逃避' ? '“乃不知有汉，无论魏晋”：他们躲开了外面的朝代更替，像是逃开了乱世。' : '“春蚕收长丝，秋熟靡王税”：他盼的是不交重税、安安稳稳过日子。', sub: true, ex: true});
  const gAns = g => { const d = (CAP.db && UID) ? GA[K + '_' + g] : (g === myGid() ? S.g[K] : K === 'g3' ? EXG3((META.sides || D2.SIDES)[g]) : EX[K]); return d; };
  let h = `<div class="bigtop"><h2>读《桃花源记》· 大屏</h2><span>${rows.length} 人在课堂${CAP.db && UID && DBROWS.length ? '' : '（示例同学，用来演示）'}</span><button class="btn sm" data-act="view" data-v="tea">回到教师视角</button></div>
  <div class="seg" style="margin:8px 0 12px">${Object.entries(KN).map(([k, t]) => `<button data-act="bigk" data-k="${k}" aria-pressed="${K === k}">${t}</button>`).join('')}</div><div class="bigcols">`;
  ['A', 'B'].forEach(g => { const d = gAns(g), mem = rows.filter(r => r.gid === g);
    h += `<section class="bigcol"><h3>${g === 'A' ? '长歌组' : '清弦组'}${K === 'g3' ? ` · ${esc((META.sides || D2.SIDES)[g])}` : ''}</h3><div class="mems">${mem.map(m => `<button class="chip" data-act="regroup" data-u="${esc(m.uid || '')}" title="点一下换到另一组">${esc(m.name)}<small> ${esc(L[m.li ?? 0]?.steps[m.step ?? 0]?.name || '')}</small></button>`).join('')}</div>`;
    if (d && d.ex) h += '<p class="note">（示例答案，用来演示）</p>';
    if (!d) h += '<p class="note">这一组还没有交。</p>';
    else if (K === 'g1') h += `<ol class="bigcards">${(d.cards || []).map((c, i) => `<li class="${d.fb && d.fb[i] && d.fb[i].ok ? 'ok' : ''}"><p>${esc(c.t || '（空）')}</p>${c.s ? `<small>“${esc(c.s)}”</small>` : ''}</li>`).join('')}</ol>${d.sub ? '<p class="ok">已交</p>' : '<p class="note">还在改</p>'}`;
    else h += `<div class="card"><p>${esc(d.text || (d.hist || []).slice(-1)[0]?.a || '')}</p>${(d.hist || []).slice(-1).map(x => `<p class="note">徽音老师：${esc(x.r.text)}</p>`).join('')}</div>${d.sub ? '<p class="ok">已交</p>' : '<p class="note">还在改</p>'}`;
    h += '</section>'; });
  h += `</div><div class="acts">${K === 'g3' ? '<button class="btn" data-act="swapside">两组对调立场</button>' : ''}<button class="btn" data-act="autogroup">按进课堂的顺序重新分两组</button></div><p class="note bnote">学生不需要看大屏，各走各的；到小组关停下一起讨论，组里交的答案会出现在这里。点学生名字可以换组。${CAP.db && UID ? '' : '这台设备没有连上页面数据库，现在显示的是示例。'}</p>`;
  $('#bigv').innerHTML = h; }

/* ---------------- 动作 ---------------- */
function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 3200); }
function checkFaith(txt) { if (has(txt, D.FAITH_KW)) S.faith.push({step: cur().id, text: txt.slice(0, 80), t: Date.now()}); }
const VOICE = 'rounded';
/* 倍速：Claude 声音最快 1.5 倍，选 ×2.0 时声音用 1.5 倍，句与句之间的停顿再减半 */
const RATES = [0.8, 1, 1.2, 1.5, 2];
const vRate = (base = 1) => Math.max(0.7, Math.min(1.5, base * (S.rate || 1)));
async function speakT(text, rate) { const t = CAP.tts; if (!t || !text) return false; const o = {voice: VOICE, language: 'zh', rate: vRate(rate || 1)};
  try { await t.speak(text, o); return true; } catch (e) { const c = e && e.code; if (c === 'viewer_stopped' || c === 'busy' || c === 'rate_limited') return false; if (c === 'not_granted') { CAP.tts = null; render(); return false; } try { delete o.language; await t.speak(text, o); return true; } catch (e2) { return false; } } }
const SAYFIX = [['便要还家', '便邀还家'], ['外人间隔', '外人见隔'], ['一一为具言', '一一未具言'], ['不足为外人道', '不足未外人道'], ['数百步', '树百步'], ['数十步', '树十步'], ['停数日', '停树日'], ['桑竹之属', '桑竹之蜀'], ['男女衣着', '男女衣酌'], ['便舍船', '便捨船'], ['此中人语云', '此中人遇云']];
let READING = null;
function play(p) { const t = CAP.tts; if (!t) { toast('这台设备不能朗读，请自己出声读。'); return; } if (READING === p) { t.stop(); READING = null; return; } READING = p; speakT(SAYFIX.reduce((x, [a, b]) => x.split(a).join(b), D.TEXT[p]), .9).finally(() => { if (READING === p) READING = null; }); }
function playBtn(p, t) { return `<button class="btn" data-act="play" data-p="${p}">${t || '听第' + '一二三四五'[p] + '段'}</button>`; }
async function doRec(k) { if (MR) { MR.stop(); return; } let st; try { st = await navigator.mediaDevices.getUserMedia({audio: true}); } catch (e) { S.rec[k] = 'skip'; save(); render(); return; }
  const ch = []; MR = new MediaRecorder(st); MRKEY = k; MR.ondataavailable = e => ch.push(e.data); MR.onstop = () => { st.getTracks().forEach(t => t.stop()); REC[k] = URL.createObjectURL(new Blob(ch, {type: MR.mimeType})); S.rec[k] = true; MR = null; MRKEY = null; save(); render(); }; MR.start(); render(); }
function locate(p) { const rd = $('#reader'); if (rd.hidden) return; const el = rd.querySelector('#rp' + p); if (el) rd.scrollTo({top: el.offsetTop - 70, behavior: 'smooth'}); }

async function sendGist() { S.gistSent = true; PENDING++; save(); render();
  const marks = spans(S.marks).map(sp => D.TEXT[sp.p].slice(sp.a, sp.b)).join('、');
  const fb = () => { const g = S.gist; const pts = D.POINTS.filter(p => has(g, p.kw)).map(p => p.n); return {gist_ok: has(g, ['渔', '打鱼', '捕鱼']) && has(g, ['找不到', '再也', '迷', '没找到']), points: pts, misread: has(g, ['神仙', '仙境', '仙人']), unsure: false, reply: pts.length >= 4 ? '答对了！你把整个故事说出来了。' : '你说出了故事的开头。故事最后，渔人还能找到那里吗？'}; };
  const o = await ai('判读大意', `读懂清单：\n大意：${D.GIST}\n要点：\n${D.POINTS.map(p => p.n + '. ' + p.t).join('\n')}\n\n学生用自己的话说的大意：“${S.gist}”\n学生圈出的读不懂的地方：${marks || '没有'}\n\n判断：gist_ok＝大意是否基本对；points＝说到了哪几条要点；misread＝是否把村人说成神仙或说不出去了哪里；unsure＝完全拿不准。另写 reply：给学生的一句回应（不超过 40 字）：说得完整就肯定（可以说“答对了！”）；漏了后半个故事，就问一句引他想结尾，不给答案。note：给老师看的一句话。输出 {"gist_ok":bool,"points":[数字],"misread":bool,"unsure":bool,"reply":"...","note":"..."}`, fb);
  const pts = Array.isArray(o.points) ? o.points.map(Number) : [];
  S.gistJ = {gist_ok: !!o.gist_ok, points: pts, misread: !!o.misread, note: o.note || ''};
  S.route = o.unsure ? 'unsure' : (o.misread || (!o.gist_ok && pts.length <= 1)) ? 'none' : (o.gist_ok && pts.length >= 4 && (pts.includes(3) || pts.includes(5))) ? 'full' : 'part';
  S.gistR = {kind: pts.length >= 4 && o.gist_ok ? 'praise' : 'follow', text: String(o.reply || fb().reply).slice(0, 80)};
  S.items = []; checkFaith(S.gist); PENDING--; save(); render(); }
async function keySend() { const sel = spans(S.keys).map(sp => D.TEXT[sp.p].slice(sp.a, sp.b)); if (!sel.length) { toast('先在左边原文里划几句'); return; }
  S.keyN++; PENDING++; render();
  const cov = D2.KEYSENT.filter(k => k.s.some(x => sel.some(s => norm(s).length >= 2 && (norm(x).includes(norm(s)) || norm(s).includes(norm(x)))))).map(k => k.n);
  const fb = () => ({covered: cov, reply: cov.length >= 3 && cov.some(n => n >= 5) ? '答对了！你划的句子把开头、村子和“找不到”都撑起来了。' : S.keyN >= 2 ? '' : '你划的多在故事前半。结尾那几段里，有没有一句撑起“再也找不到”？'});
  const o = await ai('撑起故事的句子', `学生在《桃花源记》原文里划出了他认为最能撑起整个故事的句子：\n${sel.map((s, i) => (i + 1) + '. ' + s).join('\n')}\n参考（按情节，不给学生看）：\n${D2.KEYSENT.map(k => k.n + '. ' + k.s.join('／')).join('\n')}\n判断他划的句子覆盖了哪几段情节（covered，编号），再给一句回应（reply，不超过 40 字）：覆盖了开头、桃花源和“找不到”就具体肯定；缺哪一块就问一句引他去找，不给句子。输出 {"covered":[数字],"reply":"..."}`, fb);
  const c = (o.covered || cov).map(Number), good = c.length >= 3 && c.some(n => n >= 5);
  if (good) { S.keyR.push({kind: 'praise', text: String(o.reply || fb().reply).slice(0, 80)}); S.keyDone = true; }
  else if (S.keyN >= 2) { S.keyR.push({kind: 'reveal', text: '没关系，可以划这几句：“缘溪行，忘路之远近”“豁然开朗”“不足为外人道也”“遂迷，不复得路”。我们课下继续练。'}); S.keyDone = true; }
  else S.keyR.push({kind: 'follow', text: String(o.reply || '结尾那几段里，有没有一句撑起“再也找不到”？').slice(0, 80)});
  PENDING--; save(); render(); }
async function checkItem(n) { const it = S.items[n], w = wOf(it), g = (it.guess || '').trim(); if (!g) { toast('先写下你的意思'); return; }
  if (w.unknown) { it.res.push({a: g, r: {kind: 'praise', text: '记下了。这一处课前没有审定的注释，课后由老师补上。'}}); it.fin = true; it.level = 0; it.guess = ''; save(); render(); return; }
  PENDING++; render(); const o = await judgeMeaning(w, g + (it.reason ? '（理由：' + it.reason + '）' : '')); PENDING--;
  let r; it.tries++;
  if (o.ok === true) { r = {kind: 'praise', text: '答对了！' + w.l3.replace('注释：', '') + '。'}; it.fin = true; it.level = it.tries - 1; }
  else if (it.tries < 2) r = {kind: 'follow', text: w.l2};
  else { r = {kind: 'reveal', text: '没关系，正确答案是：' + w.l4 + '（' + w.l3.replace('注释：', '') + '）。我们课下继续练。'}; it.fin = true; it.level = 2; S.wc[w.id] = {}; }
  it.res.push({a: g + (it.tries === 1 && it.reason ? '（' + it.reason + '）' : ''), r}); it.guess = ''; save(); render(); }
async function send2() { const a = S.a2; a.sent = true; PENDING++; checkFaith(a.first); save(); render();
  const fb = () => { const t = a.first; return {group: has(t, ['不足', '外人道', '嘱咐', '保密', '答应']) ? 'dao' : has(t, ['志', '记号', '标记']) ? 'zhi' : has(t, ['迷', '路', '忘']) ? 'mi' : 'other'}; };
  const o = await ai('入口问题分组', `问题：${D.Q2}\n学生第一次的回答：“${a.first}”\n分组：mi＝只说迷路了；zhi＝说到一路做了记号却还是找不到；dao＝说到村人嘱咐“不足为外人道也”，并把它和渔人出来后去报告太守放在一起；other＝都不是。说到几种取最深的（dao>zhi>mi）。cites＝有没有引原文句子。输出 {"group":"mi|zhi|dao|other","cites":bool}`, fb);
  a.group = ['mi', 'zhi', 'dao', 'other'].includes(o.group) ? o.group : 'other'; a.cites = !!o.cites;
  a.r = await respondOpen(D.Q2, a.first, 1); if (a.r.kind === 'follow') a.r = {kind: 'follow', text: a.r.text + ' 下一步我们接着想。'};
  PENDING--; startThread(); save(); render(); }
function startThread() { const a = S.a2; if (a.thread.length) return; a.asked = []; if (a.group === 'other' || !a.cites) { a.thread.push({q: '你说的理由，原文哪一句告诉你的？', k: 'quote'}); a.quoted = true; return; } pushNext2(0); }
function g2Asks() { return D.G2[S.a2.group === 'other' ? 'mi' : S.a2.group].asks; }
function pushNext2(i) { const a = S.a2; a.asked.push(i); a.thread.push({q: g2Asks()[i], k: i}); }
async function ans2() { const a = S.a2, last = a.thread[a.thread.length - 1], t = (a.cur || '').trim(); if (!t) return; last.a = t; a.cur = ''; checkFaith(t);
  if (a.phase === 'group') { const left = g2Asks().map((q, i) => i).filter(i => !a.asked.includes(i));
    if (left.length) { PENDING++; render();
      const o = await ai('挑下一问', `问题：${D.Q2}\n学生第一次的回答：“${a.first}”\n已经的追问和回答：\n${a.thread.map(x => '问：' + x.q + '\n答：' + (x.a || '')).join('\n')}\n还没问的追问：\n${left.map(i => i + '：' + g2Asks()[i]).join('\n')}\n${a.quoted ? '' : 'quote：你说的这一点，原文哪一句告诉你的？\n'}挑下一问：回答已经包含了某个追问要引出的意思就跳过；下了判断没引原文挑 quote；都说到了给 "done"。只能挑，不能自己写。输出 {"next": 编号 或 "quote" 或 "done"}`, () => ({next: left[0]}));
      PENDING--;
      if (o.next === 'quote' && !a.quoted) { a.quoted = true; a.thread.push({q: '你说的这一点，原文哪一句告诉你的？', k: 'quote'}); save(); render(); return; }
      if (o.next !== 'done') { const i = left.includes(Number(o.next)) ? Number(o.next) : left[0]; pushNext2(i); save(); render(); return; } }
    a.phase = 'clash'; a.thread.push({q: '这些说法和你的放在一起，哪一种更说得通？能不能合起来说？', clash: ['mi', 'zhi', 'dao'].filter(g => g !== a.group).map(othersFor)}); }
  else if (a.phase === 'clash') { a.phase = 'all'; a.thread.push({q: D.Q2ALL}); }
  else if (a.phase === 'all') a.phase = 'done';
  save(); render(); }
async function send3() { const a = S.a3; a.sent = true; PENDING++; const txt = a.rows.map(r => r.t + '（' + (r.tag || '没标') + '）').join('\n'); checkFaith(txt); save(); render();
  const o = await ai('落脚问题读法', `问题：${D.Q3}\n学生的回答（后面是学生自己标的“原文说的／我推出来的”）：\n${txt}\n几种读法：\n${D.READINGS.map(r => r.id + '：' + r.name + '——' + r.what).join('\n')}\n判断说到了哪几种读法（readings）；tag_issues＝把推出来的话标成“原文说的”的句子编号。另写 reply：给学生的一句回应（不超过 40 字），肯定他说到的一点，或者提醒他分清原文说的和推出来的。输出 {"readings":["r1"],"tag_issues":[数字],"reply":"..."}`, () => ({readings: D.READINGS.filter(r => has(txt, r.kw)).map(r => r.id), reply: '收到了。记住：原文说的和你推出来的，要分开标。'}));
  a.readings = (o.readings || []).filter(x => D.READINGS.some(r => r.id === x)); a.tagIssues = o.tag_issues || []; a.r = {kind: 'praise', text: String(o.reply || '收到了。').slice(0, 80)}; PENDING--; save(); render(); }
const REACH = ['占有', '想管', '来管', '派人', '报告太守', '诣太守', '报官', '据为己有', '抓住', '刻意', '功利', '不守', '没守', '违背', '说出去'];
async function reach3(text) { const o = await ai('第二层是否说出', `《桃花源记》：把“处处志之”“诣太守”“遂迷”“寻病终”“无问津者”串起来，找出说不通的地方。要引出的意思：渔人想占有、想报给官府、要派人来管，桃花源就找不到了；桃花源只给偶然走进去的人，不给按记号去找、去管的人。\n学生说：“${text}”\n学生自己是否已经说出了这个意思？输出 {"reached":bool}`, () => ({reached: has(text, REACH)})); return !!o.reached; }
async function chain3() { const a = S.a3; a.chainSent = true; PENDING++; render(); const r = await reach3(a.chain); PENDING--; if (r) a.reached = 0; else a.l2.push(''); save(); render(); }
async function l2ans() { const a = S.a3, t = (a.cur || '').trim(); if (!t) return; a.l2[a.l2.length - 1] = t; a.cur = ''; checkFaith(t); PENDING++; render(); const r = await reach3(t); PENDING--; if (r) a.reached = a.l2.length; else if (a.l2.length >= 4) a.reached = -1; else a.l2.push(''); save(); render(); }
/* 小组关 */
async function g1check() { const g = gdoc('g1'), cards = g.cards || D2.CARDS.map(() => ({t: '', s: '', open: false})); if (!cards.some(c => (c.t || '').trim())) { toast('先填几张卡'); return; }
  const round = (g.round || 0) + 1; PENDING++; render();
  const fb = () => ({cards: cards.map((c, i) => { const ok = has(c.t + c.s, D.POINTS[i].kw); return {ok, hint: ok ? '这一张说清了。' : !(c.t || '').trim() ? '这一张还空着。' : '这一张还没说清，再对照原文看看。'}; }), overall: ''});
  const o = await ai('小组关一', `一个小组在拼《桃花源记》的故事，六张卡按顺序：\n${cards.map((c, i) => `${i + 1}. 自己的话：${c.t || '（空）'}；原文句：${c.s || '（空）'}`).join('\n')}\n每张卡应对应的要点（只给你看）：\n${D.POINTS.map(p => p.n + '. ' + p.t).join('\n')}\n逐张判断说清了没有（ok），并给一句回应（hint，不超过 30 字）：说清了就具体肯定；没说清就只指方向，不给要点原话，也不要替他们说出这一段的情节；空着的只说“还空着”；原文句对不上也指出。另给 overall：对全组的一句话（不超过 40 字）。输出 {"cards":[{"ok":bool,"hint":"..."}],"overall":"..."}`, fb);
  const cs = Array.isArray(o.cards) && o.cards.length === 6 ? o.cards : fb().cards;
  const res = cs.map((c, i) => c.ok ? {ok: true, text: String(c.hint || '这一张说清了。').slice(0, 60)} : round >= 2 ? {ok: false, text: '没关系，这一张可以这样说：' + D.POINTS[i].t.replace(/（.*?）/g, '') + ' 我们课下继续练。'} : {ok: false, text: String(c.hint || '这一张还没说清。').slice(0, 60)});
  const allOk = res.every(x => x.ok);
  gwrite('g1', {cards, fb: res, round, overall: allOk ? '答对了！六张卡把整个故事拼完整了，可以交到大屏。' : round >= 2 ? '参考说法已经给出，改好就交到大屏。' : String(o.overall || '还有几张没说清，看看每张下面的话，改一改再交给我。').slice(0, 80), _now: 1});
  PENDING--; render(); }
async function g2check() { const g = gdoc('g2'), t = (g.text || '').trim(); if (!t) { toast('先写组里的回答'); return; } const hist = g.hist || [], round = hist.length + 1; PENDING++; render();
  const ok = await ai('小组关二', `问题：${D.Q2}\n要串起的五处：${D.CHAIN.join('、')}\n参考（只给你看）：${D2.G2SYN}\n小组的回答：“${t}”\n判断他们是否已经把“答应不说—却报告太守/做记号—迷路—再无人找”这层矛盾说出来了，再给一句回应（不超过 40 字）：说出来了就具体肯定（可以说“答对了！”）；没说出来就提一个追问，只指方向。输出 {"ok":bool,"text":"..."}`, () => ({ok: has(t, ['不足', '嘱咐', '答应', '没守', '不守']) && has(t, ['太守', '记号', '志']), text: '你们说到了记号。村人临走嘱咐了什么？渔人照做了吗？'}));
  const r = ok.ok ? {kind: 'praise', text: String(ok.text || '答对了！').slice(0, 80)} : round >= 2 ? {kind: 'reveal', text: '没关系，可以这样串：' + D2.G2SYN + '我们课下继续想。'} : {kind: 'follow', text: String(ok.text || '村人临走嘱咐了什么？渔人照做了吗？').slice(0, 80)};
  gwrite('g2', {hist: [...hist, {a: t, r}], text: '', ok: !!ok.ok, _now: 1}); PENDING--; render(); }
async function g3check() { const g = gdoc('g3'), t = (g.text || '').trim(); if (!t) { toast('先写组里的回答'); return; } const hist = g.hist || [], side = (META.sides || D2.SIDES)[myGid()] || '盼望', sq = D2.SIDEQ[side]; PENDING++; render();
  const r = await respondOpen(hist.length ? sq.q : `桃花源是不是“${side}”？每条理由指出原文或组文。`, t, Math.min(2, hist.length + 1));
  const x = {a: t, r}; if (!hist.length) { x.mat = sq.mat; x.q = sq.q; }
  gwrite('g3', {hist: [...hist, x], text: '', side, _now: 1}); PENDING--; render(); }

/* 示例作答（教师预览） */
function sample() { const id = cur().id;
  const F = {
    intro: () => { S.name = S.name || '示例学生'; S.qa.i1 = {a: ['一个很美、很安静的地方'], r: [{kind: 'praise', text: '答对了！安静、美好，和外面的世界隔开。'}], done: true}; S.qa.i2 = {a: ['没有打仗、人人快乐的地方'], r: [{kind: 'praise', text: '你想到了乱世里的人最盼望的东西。'}], done: true}; },
    read2: () => { S.reads = {r1: true, r2: true}; const t1 = D.TEXT[1], i = t1.indexOf('俨然'); S.marks['1:' + i] = S.marks['1:' + (i + 1)] = true; const t2 = D.TEXT[2], j = t2.indexOf('要'); S.marks['2:' + j] = true; },
    gist2: () => { if (!S.gistSent) S.gist = '一个渔人顺着小溪走进桃花林，从山洞进去看到一个村子，村里人请他吃饭。他出来以后报告了太守，再去找就找不到了。'; },
    guess2: () => { S.follow = true; },
    group1: () => { gwrite('g1', {cards: D.POINTS.map((p, i) => ({t: p.t.replace(/（.*?）/g, '').slice(0, 24), s: D2.KEYSENT[i].s[0], open: false}))}); },
    know: () => {}, first2: () => { S.a2.first = '渔人出来以后去报告了太守，可是村人说过“不足为外人道也”。'; S.a2go = true; },
    group2: () => { gwrite('g2', {text: '渔人答应不说，出来却“处处志之”，又“诣太守”，所以太守派人去找就“遂迷”了。'}); },
    back2n: () => { S.a2.reread = true; S.qa.rw2 = {cur: '渔人没有守住村人的嘱咐，出来就“诣太守”，所以“遂迷，不复得路”。我加上了第四段的两句。'}; },
    first3: () => { S.a3.rows = [{t: '陶渊明借桃花源寄托了一个没有战乱和赋税的地方', tag: '我推出来的'}, {t: '村人“自云先世避秦时乱”', tag: '原文说的'}]; S.a3go = true; },
    layer1: () => { S.a3.has = '良田美池\n老人小孩都快乐'; S.a3.hasnot = '王税\n战乱'; S.a3.l1sent = true; S.qa.l1q = {cur: '有，东晋就有战乱和重税。'}; },
    layer2: () => { S.a3.chain = '他一路做记号，又去报告太守，好像想让官府来管这个地方。'; },
    group3: () => { gwrite('g3', {text: '“秋熟靡王税”说明陶渊明盼着没有重税的日子；“黄发垂髫，并怡然自乐”是他盼望的样子。'}); },
    close3: () => { S.qa.rw3 = {cur: '陶渊明借桃花源寄托没有重税的日子（我推出来的），依据是“秋熟靡王税”（原文说的）。我加了诗里的依据。'}; },
    duan: () => { S.a4.br = duanPos().filter((_, i) => i !== 2); }, write4: () => { S.a4.choice = '乙'; S.a4.text = '走过一座小桥，眼前是一片平平的草地。草地边上有几间小屋，屋前种着菜，菜地之间有小路连着。奶奶坐在门口晒太阳，弟弟和小狗追着跑。'; },
    recite: () => { S.a4.follow = true; S.a4.rtext = D.PARA2; }
  };
  (F[id] || (() => toast('这一步没有要填的')))(); save(); render(); }

/* ---------------- 事件 ---------------- */
document.addEventListener('input', e => { const t = e.target;
  if (t.dataset?.bind) { set(t.dataset.bind, t.value); save(); const wc = $('#wc'); if (wc && t.dataset.bind === 'a4.text') wc.textContent = norm(t.value).length + ' 字'; return; }
  if (t.dataset?.gbind) { const [k, a, b] = t.dataset.gbind.split('.'); const g = gdoc(k);
    if (k === 'g1') { const cards = (g.cards || D2.CARDS.map(() => ({t: '', s: '', open: false}))).map(c => ({...c})); cards[+a][b] = t.value; gwrite('g1', {cards}); }
    else gwrite(k, {[a]: t.value}); } });
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'); if (!t) { const id = e.target.id; if (id === 'hand') handDlg(); return; }
  const a = t.dataset.act, d = t.dataset;
  switch (a) {
    case 'view': S.view = d.v; save(); render(); scrollTo(0, 0); break;
    case 'next': adv(); break;
    case 'prev': back(); break;
    case 'hist': histDlg(); break;
    case 'rate': { const i = RATES.indexOf(S.rate || 1); S.rate = RATES[(i + 1) % RATES.length]; save(); try { CAP.tts && CAP.tts.setRate(vRate()); } catch (e) {} render(); toast('倍速 ×' + S.rate.toFixed(1) + (S.rate >= 2 ? '（声音最快 1.5 倍，句间停顿减半）' : '')); break; }
    case 'step': go(S.li, +d.i); break;
    case 'les': go(+d.i, 0); break;
    case 'tab': S.tab = d.k; save(); render(); break;
    case 'speak': SPEAKID++; speakT(SAYS[+d.say]); break;
    case 'auto': S.auto = S.auto === false; save(); SPEAKID++; if (!S.auto && CAP.tts) CAP.tts.stop(); if (S.auto) LASTSAID = ''; render(); break;
    case 'play': play(+d.p); break;
    case 'loc': locate(+d.p); break;
    case 'dict': { const dd = CAP.dictation; if (!dd) break; if (DICT_ON && DICT_T === d.f) { dd.stop().catch(() => {}); break; } DICT_T = d.f; dd.start().catch(err => { if (err && err.code === 'not_granted') toast('没有打开听写，可以直接打字。'); }); break; }
    case 'rec': doRec(d.k); break;
    case 'bubmark': { const map = READMODE === 'key' ? S.keys : S.marks; if (map[d.bk]) delete map[d.bk]; else map[d.bk] = true; closeBub(); save(); render(); break; }
    case 'readn': S.reads['r' + d.i] = t.checked; save(); render(); break;
    case 'qa': sendQA(d.k); break;
    case 'gistSend': if (!S.gist.trim()) toast('先用两三句话写大意'); else sendGist(); break;
    case 'keySend': keySend(); break;
    case 'follow': S.follow = t.checked; save(); render(); break;
    case 'check': checkItem(+d.n); break;
    case 'peek': S.items[+d.n].peek = true; save(); render(); break;
    case 'cardopen': { const g = gdoc('g1'); const cards = (g.cards || D2.CARDS.map(() => ({t: '', s: '', open: false}))).map(c => ({...c})); cards[+d.i].open = true; gwrite('g1', {cards, _now: 1}); render(); break; }
    case 'g1check': g1check(); break;
    case 'g1sub': gwrite('g1', {sub: true, _now: 1}); render(); break;
    case 'g2check': g2check(); break;
    case 'g3check': g3check(); break;
    case 'gsub': gwrite(d.k, {sub: true, _now: 1}); render(); break;
    case 'selfc': S.selfc[d.i] = d.v; save(); render(); break;
    case 'skipSil': S[d.k + 'go'] = true; save(); render(); break;
    case 'frame2': if (!S.a2.used) S.a2.used = 1; if (!S.a2.first.trim()) S.a2.first = '我认为渔人找不到，是因为……；原文“……”这一句可以说明。'; save(); render(); break;
    case 'cant2': S.a2.used = Math.min(3, S.a2.used + 1); save(); render(); break;
    case 'send2': if (!S.a2.first.trim()) toast('先写下你的回答'); else send2(); break;
    case 'ans2': ans2(); break;
    case 'bg2': S.a2.bg = true; save(); render(); break;
    case 'reread2': S.a2.reread = t.checked; save(); break;
    case 'tag3': S.a3.rows[+d.i].tag = d.v; save(); render(); break;
    case 'row3': S.a3.rows.push({t: '', tag: ''}); save(); render(); break;
    case 'frame3': S.a3.used = 1; if (S.a3.rows.every(r => !r.t.trim())) S.a3.rows = [{t: '陶渊明借桃花源寄托了……', tag: ''}, {t: '他让它找不到，是因为……', tag: ''}, {t: '依据是“……”', tag: ''}]; save(); render(); break;
    case 'send3': if (!S.a3.rows.some(r => r.t.trim())) toast('先写下你的回答'); else send3(); break;
    case 'l1send': if (!S.a3.has.trim() || !S.a3.hasnot.trim()) { toast('两栏都列一列'); break; } S.a3.l1sent = true; save(); render(); break;
    case 'bg3': S.a3.bg = true; save(); render(); break;
    case 'chain3': if (!S.a3.chain.trim()) toast('先说说哪里说不通'); else chain3(); break;
    case 'l2ans': l2ans(); break;
    case 'dgap': { const g = +d.g, l = S.a4.br, k = l.indexOf(g); k >= 0 ? l.splice(k, 1) : l.push(g); save(); render(); break; }
    case 'duanSend': { const a4 = S.a4; if (!a4.br.length) { toast('先在该断开的地方点一下'); break; } const key = [...a4.br].sort((x, y) => x - y).join(','); if (a4.sent && a4.lastBr === key) { toast('先按提示改一改，再交。'); break; } a4.lastBr = key; a4.sent++; const ans = duanPos(); if (ans.length === a4.br.length && ans.every(p => a4.br.includes(p))) a4.ok = true; else a4.level = Math.min(4, a4.level + 1); save(); render(); break; }
    case 'choice': S.a4.choice = d.v; save(); render(); break;
    case 'w4send': if (norm(S.a4.text).length < 20) { toast('至少写 20 个字'); break; } (async () => { PENDING++; render(); S.a4.r = await respondOpen(S.a4.choice === '甲' ? '把第二段译成白话，先字字落实，再求通顺。' : '照第二段的写法（先写地，再写房屋田路，最后写人），写一个你心里安宁的地方。', S.a4.text, 1); if (S.a4.r.kind === 'follow') S.a4.r.text += ' 课下可以再改一改。'; PENDING--; save(); render(); })(); break;
    case 'follow4': S.a4.follow = t.checked; save(); render(); break;
    case 'reciteSend': { const a4 = S.a4; if (!a4.rtext.trim()) { toast('先背出来'); break; } const tx = norm(a4.rtext); const bad = CLAUSES.map((c, i) => { const n = norm(c); return tx.includes(n) || subMatch(n, tx) >= .85 ? -1 : i; }).filter(i => i >= 0); a4.tries.push({stage: a4.stage, bad: bad.length}); a4.bad = bad; if (!bad.length) { a4.stage++; a4.rtext = ''; } save(); render(); break; }
    case 'handRecite': S.hands.push({kind: '请老师听背诵', t: Date.now()}); save(); toast('已经告诉现场老师，他会过来听你背。'); break;
    case 'cpara': S.cp = +d.i; save(); render(); break;
    case 'chk': chkSent(d.k); break;
    case 'hk': S.hands.push({kind: d.k, t: Date.now()}); save(); document.querySelector('.mdl')?.remove(); toast('已经告诉现场老师。'); break;
    case 'hx': document.querySelector('.mdl')?.remove(); break;
    case 'bigk': S.bigK = d.k; save(); render(); break;
    case 'regroup': regroup(d.u); break;
    case 'swapside': { const s0 = META.sides || {...D2.SIDES}; metaWrite({sides: {A: s0.B, B: s0.A}}); break; }
    case 'autogroup': autoGroup(); break;
    case 'sample': sample(); break;
    case 'aimode': S.aiMode = S.aiMode === 'auto' ? 'script' : 'auto'; save(); render(); break;
    case 'reset': { const v = S.view; S = fresh(); S.view = v; LOGK.clear(); save(); render(); break; }
  }
});
function lcs(a, b) { const m = Array(b.length + 1).fill(0); for (const x of a) { let prev = 0; for (let j = 1; j <= b.length; j++) { const tmp = m[j]; m[j] = x === b[j - 1] ? prev + 1 : Math.max(m[j], m[j - 1]); prev = tmp; } } return m[b.length]; }
function subMatch(c, t) { const L0 = c.length, W0 = L0 + 2; let best = 0; for (let i = 0; i <= Math.max(0, t.length - L0); i++) { best = Math.max(best, lcs(c, t.slice(i, i + W0))); if (best === L0) break; } return best / L0; }
async function chkSent(k) { const o = S.chuan[k] = S.chuan[k] || {}; const t = (o.cur || '').trim(); if (!t) { toast('先写你的串译'); return; } const [p, i] = k.split('_').map(Number); const s = D2.SENT.find(x => x.p === p && x.i === i); o.hist = o.hist || []; const round = o.hist.length + 1; PENDING++; render();
  const j = await ai('串译', `原句：${s.src}\n审定译文（只给你看）：${s.tr}\n学生的串译：“${t}”\n判断是否字字落实（意思对、说法不同也算）。missing＝原句里学生没译出或译错的字词（最多 3 个，写原句里的字）。另给一句回应（text，不超过 30 字）。输出 {"ok":bool,"missing":["字"],"text":"..."}`, () => { const miss = [...new Set((D.WORDS.filter(w => w.p === p && s.src.includes(w.key || '')).filter(w => w.acc && !w.acc.every(g => has(t, g)))).map(w => w.key))].slice(0, 3); return {ok: !miss.length && subMatch(norm(s.tr).slice(0, 8), norm(t)) >= .4, missing: miss, text: ''}; });
  let r; if (j.ok) { r = {kind: 'praise', text: '答对了！' + (j.text || '')}; o.done = true; }
  else if (round < 2) r = {kind: 'follow', text: (j.missing && j.missing.length ? '这几个字还没落实：' + j.missing.join('、') + '。' : '再贴着原文，一个字一个字对一对。') + '再改一次。'};
  else { r = {kind: 'reveal', text: '没关系，审定译文在下面。我们课下继续练。'}; o.done = true; }
  o.hist.push({a: t, r}); o.cur = ''; PENDING--; save(); render(); }
function handDlg() { const d = document.createElement('div'); d.className = 'mdl'; d.innerHTML = `<div><h3>请现场老师</h3><p class="wait" style="margin:6px 0 10px">现场老师不讲课，只帮你处理这些事。</p><div class="acts">${['设备出了问题', '身体不舒服', '周围太吵', '别的事'].map(k => `<button class="btn" data-act="hk" data-k="${k}">${k}</button>`).join('')}</div><div class="acts"><button class="btn sm" data-act="hx">算了</button></div></div>`; document.body.appendChild(d); }
document.addEventListener('keydown', e => { if (e.key === 'Escape') { document.querySelector('.mdl')?.remove(); closeBub(); } });

/* ---------------- 页面数据库 ---------------- */
let DBT = null;
async function dbInit() { if (!CAP.db || !CAP.user || UID) return;
  try { UID = await CAP.user.id(); } catch (e) { return; }
  const db = CAP.db;
  try { db.doc('meta/groups').onSnapshot(s => { if (s.exists) { const d = s.data(); META = {map: {...(d.map || {})}, sides: {...D2.SIDES, ...(d.sides || {})}}; } render(); }, () => {}); } catch (e) {}
  try { db.collection('gm').onSnapshot(s => { GM = {}; s.docs.forEach(d => { GM[d.id] = d.data(); }); if (/^group/.test(cur().id) || isBig()) render(); }, () => {}); } catch (e) {}
  try { db.collection('ga').onSnapshot(s => { const foc = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.gbind; s.docs.forEach(d => { if (!(foc && d.id === gkey(foc.split('.')[0]) && GW[foc.split('.')[0]])) GA[d.id] = d.data(); }); if (!foc && (/^group/.test(cur().id) || isBig())) render(); }, () => {}); } catch (e) {}
  try { db.collection('class').onSnapshot(s => { DBROWS = s.docs.filter(d => d.id !== UID).map(d => ({...d.data(), uid: d.id, sim: false})); if (isT() || isBig()) render(); }, () => {}); } catch (e) {}
  dbSave(true); }
function dbSave(now) { if (!CAP.db || !UID) return; clearTimeout(DBT);
  DBT = setTimeout(() => { const m = classRows()[0], id = cur().id, at = /^group/.test(id) ? {group1: 'g1', group2: 'g2', group3: 'g3'}[id] : null;
    const row = {name: S.name || '未写名字', li: S.li, step: S.si, gid: myGid(), route: S.route, words: m.words, g2: S.a2.group, a2: (S.a2.first || '').slice(0, 120), untested2: S.a2.used > 0, reading: m.reading || null, hands: S.hands.length, faith: S.faith.length, t: Date.now()};
    try { CAP.db.doc('class/' + UID).set(row).catch(() => {}); } catch (e) {}
    try { CAP.db.doc('gm/' + UID).set({name: S.name || '未写名字', gid: myGid(), li: S.li, si: S.si, at, gist: (S.gist || '').slice(0, 160), a2: (S.a2.first || '').slice(0, 160), t: Date.now()}).catch(() => {}); } catch (e) {} }, now ? 0 : 2500); }
function metaWrite(patch) { META = {...META, ...patch}; if (CAP.db && UID) { try { CAP.db.doc('meta/groups').set({map: META.map, sides: META.sides}).catch(() => toast('只有老师能改分组')); } catch (e) {} } render(); }
function regroup(u) { if (!u) { toast('示例同学不能换组'); return; } const cur0 = META.map[u] || hashG(u); metaWrite({map: {...META.map, [u]: cur0 === 'A' ? 'B' : 'A'}}); }
function autoGroup() { const rs = DBROWS.slice().sort((a, b) => (a.t || 0) - (b.t || 0)); const map = {}; rs.forEach((r, i) => { map[r.uid] = i % 2 ? 'B' : 'A'; }); if (UID) map[UID] = map[UID] || 'A'; metaWrite({map}); }

/* ---------------- 启动 ---------------- */
function start(d) { if (d && d.v === 2) S = Object.assign(fresh(), d); (S.log || []).forEach(x => LOGK.add(x.li + '|' + x.id + '|' + x.who + '|' + x.text)); enterStep(); render(); }
window.claude?.hot?.snapshot?.(() => S);
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(null);
}
