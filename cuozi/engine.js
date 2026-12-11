/* HORA 课文引擎 v0.3 · 剧场式
 * 课文内容在配置文件里（如 lesson-rili.js），本文件不含课文内容。用法：HORA.start(LESSON)
 * 画面：顶部课程条（天、环节）→ 左原文、右任务卡 → 底部人物与对话框（与《岳阳楼记》课件同一种形式）。
 * 技术：主线一律写死的脚本；扣原文的判断由规则完成；AI 只用在三处——
 *   1) 对话框“聊一聊”（独立作答时关闭）；2) t:"ai" 开放写作点评；3) 老师端课后小结。拿不到 AI 时自动隐藏或降级。
 * 学情：带 obs 的步骤记录 试了几次 / 触发哪条误区 / 作答原文，老师端汇总。
 */
(function(){
"use strict";
window.HORA={start:start};

function start(L){
if(!document.body){document.addEventListener("DOMContentLoaded",function(){start(L);});return;}
var reduce=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
function $(s,r){return (r||document).querySelector(s);}
function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s));}
function el(t,a,k){var e=document.createElement(t);if(a)for(var n in a){if(n==="class")e.className=a[n];else if(n==="text")e.textContent=a[n];else if(n==="html")e.innerHTML=a[n];else e.setAttribute(n,a[n]);}(k||[]).forEach(function(c){if(c!=null)e.append(typeof c==="string"?document.createTextNode(c):c);});return e;}
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c];});}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}

var C=L.cast,PEOPLE=C.people;
var MSG=Object.assign({keyOut:"这一句不在这一层的段落里。关键句要在这一层的几段里找。",ladderEmpty:"还有一级空着，先把它写完。"},L.msgs||{});
function lead(){return C.lead;}
function coach(){return C.coach||C.lead;}

/* ================= 页面骨架 ================= */
document.title=L.title;
var app=el("div",{class:"app",id:"app"});
app.innerHTML=
 '<header class="bar"><div class="bar-in"><div class="brand">'+esc(L.title)+'<small>'+esc(L.sub||"")+'</small></div>'+
 '<nav class="days" id="days" aria-label="第几天"></nav>'+
 '<div class="tools"><button class="tbtn only-narrow" id="bText" type="button">原文</button><button class="tbtn" id="bSnd" type="button" aria-pressed="false" title="背景声">声音</button><button class="tbtn" id="bVoice" type="button" aria-pressed="true" title="把台词读出来">配音</button><button class="tbtn" id="bBook" type="button">'+esc(L.notebook.button)+'</button><button class="tbtn" id="bTMode" type="button" aria-pressed="false" hidden>老师</button><button class="tbtn" id="bTeacher" type="button" hidden>看作答</button></div></div>'+
 '<nav class="stages" id="stages" aria-label="环节"></nav></header>'+
 '<div class="main"><section class="reader" id="reader" aria-label="原文"><div class="rhead"><h2 id="rTitle">'+esc(L.textTitle)+'</h2><small id="rAuthor">'+esc(L.author)+'</small><span class="rtabs" id="rTabs"></span><span class="sp"></span><button class="ghost closer" id="bClose" type="button">收起</button></div><div class="rmode" id="rmode" hidden></div><div class="rbody" id="rbody"></div></section>'+
 '<section class="work" aria-live="polite"><div class="head"><h2 id="stTitle"></h2><span class="when" id="stWhen"></span></div><div class="th-task" id="task"></div></section></div>'+
 '<div class="th-cast" id="cast"><div class="actors l"></div><div class="dlg"><div class="dlg-who" id="dWho"></div><div class="dlg-txt" id="dTxt"></div><div class="dlg-ctl"><button type="button" class="dbtn" id="bLog">回看</button><button type="button" class="dbtn" id="bChat" hidden>聊一聊</button><span class="sp"></span><button type="button" class="tskip" id="bSkip" hidden>老师：跳过这一环节</button><button type="button" class="cont" id="bCont" hidden>继续 ▸</button></div></div><div class="actors r"></div></div>';
document.body.append(app,
 el("div",{class:"ov",id:"ovBook",hidden:""},[el("div",{class:"sheet",role:"dialog","aria-label":L.notebook.button,id:"bookSheet"})]),
 el("div",{class:"ov",id:"ovTeacher",hidden:""},[el("div",{class:"sheet",role:"dialog","aria-label":"看作答",id:"teacherSheet"})]),
 el("div",{class:"ov",id:"ovLog",hidden:""},[el("div",{class:"sheet log",role:"dialog","aria-label":"对话回看",id:"logSheet"})]));
var task=$("#task"),dWho=$("#dWho"),dTxt=$("#dTxt"),bCont=$("#bCont"),bSkip=$("#bSkip"),bChat=$("#bChat");

/* ================= 原文 ================= */
var PARAS=L.paras,CENTER=L.center||{},GLOSS=L.gloss||{};
var GKEYS=Object.keys(GLOSS).sort(function(a,b){return b.length-a.length;});
var SENT=[],PSENT=[];
PARAS.forEach(function(p,pi){var parts=p.match(/[^。！？]+[。！？]+[”’]?|[^。！？]+$/g)||[p];PSENT[pi]=[];parts.forEach(function(t){var id=SENT.length;SENT.push({id:id,p:pi,t:t});PSENT[pi].push(id);});});
var FULL=PARAS.join("");
/* 一个单元里有几篇课文（L.texts）：左边原文栏可以切换；第几天默认显示哪篇看 day.text */
var TEXTS={main:{title:L.textTitle,author:L.author,source:L.source,paras:L.paras,center:L.center,gloss:L.gloss,narration:L.narration}};if(L.texts)Object.keys(L.texts).forEach(function(k){TEXTS[k]=L.texts[k];});var CURTEXT="main";function PTXT(d){if(L.practiceText)return L.practiceText(d)||"main";return d>=6&&TEXTS.mt?"mt":"main";}
function useText(id){var T=TEXTS[id];if(!T)return;CURTEXT=id;PARAS=T.paras;CENTER=T.center||{};GLOSS=T.gloss||{};GKEYS=Object.keys(GLOSS).sort(function(a,b){return b.length-a.length;});SENT=[];PSENT=[];
  PARAS.forEach(function(p,pi){var parts=p.match(/[^。！？]+[。！？]+[”’]?|[^。！？]+$/g)||[p];PSENT[pi]=[];parts.forEach(function(t){var id2=SENT.length;SENT.push({id:id2,p:pi,t:t});PSENT[pi].push(id2);});});FULL=PARAS.join("");
  var h=document.getElementById("rTitle"),a=document.getElementById("rAuthor");if(h)h.textContent=T.title;if(a)a.textContent=T.author;paintTabs();if(typeof rbody!=="undefined"&&rbody){R.keys={};R.picks={};R.marks={};renderText();rbody.scrollTop=0;}}
function paintTabs(){var box=document.getElementById("rTabs");if(!box||!L.texts)return;box.innerHTML="";Object.keys(TEXTS).forEach(function(k){var b=el("button",{type:"button",class:"rtab"+(k===CURTEXT?" on":""),text:"《"+TEXTS[k].title+"》"});b.addEventListener("click",function(){if(k!==CURTEXT&&R.mode==="none")useText(k);});box.append(b);});}
function norm(s){return String(s).replace(/[\s，。！？；：、“”‘’"'（）()——…·,.!?;:]/g,"");}
var FULLN=norm(FULL);
function findQuoted(txt){var n=norm(txt);if(n.length<6)return null;for(var Lg=Math.min(n.length,30);Lg>=6;Lg--){for(var i=0;i+Lg<=n.length;i++){var w=n.slice(i,i+Lg);if(FULLN.indexOf(w)>=0){for(var k=0;k<SENT.length;k++){if(norm(SENT[k].t).indexOf(w)>=0)return k;}return -1;}}}return null;}
function findQuotedAll(txt){var out=[];String(txt).split(/[“”"「」『』\n]|[，。！？；：,.!?;:]/).forEach(function(ch){var k=findQuoted(ch);if(k!=null&&k>=0&&out.indexOf(k)<0)out.push(k);});var k0=findQuoted(txt);if(k0!=null&&k0>=0&&out.indexOf(k0)<0)out.push(k0);return out.sort(function(a,b){return a-b;});}
function joinSents(ids){return ids.slice().sort(function(a,b){return a-b;}).map(function(i){return SENT[i].t;}).join("");}

/* ================= 状态与路径 ================= */
var KEY="hora-"+L.id;
var S={day:1,beat:{},done:{},data:{},log:{},chats:[]};
try{var raw=localStorage.getItem(KEY);if(raw){var o=JSON.parse(raw);for(var k in o)S[k]=o[k];}}catch(e){}
function save(){S.savedAt=new Date().toISOString();try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}if(typeof BK!=="undefined"&&BK.mode==="sheet"&&BK.me)sync();}
function get(path,D){if(path==="buddy"&&!D&&typeof BUDDYNAME!=="undefined")return BUDDYNAME;var v=D||S.data;String(path).split(".").forEach(function(p){v=(v==null)?undefined:v[p];});return v;}
function set(path,val){var ps=String(path).split("."),o=S.data;for(var i=0;i<ps.length-1;i++){if(o[ps[i]]==null||typeof o[ps[i]]!=="object")o[ps[i]]={};o=o[ps[i]];}o[ps[ps.length-1]]=val;}
function del(path){var ps=String(path).split("."),o=S.data;for(var i=0;i<ps.length-1;i++){o=o&&o[ps[i]];}if(o)delete o[ps[ps.length-1]];}
var TPL={};
/* 录音用的“中性版”：去掉名字等占位（有备用词就用备用词），清掉多余的标点 */
function voiceText(t){return String(t).replace(/\{buddy(?:\|[^}]*)?\}/g,function(){return typeof BUDDYNAME!=="undefined"?BUDDYNAME:"清弦";}).replace(/\{([\w.]+)(?:\|([^}]*))?\}/g,function(m,p,fb){return fb||"";}).replace(/^[，、,\s]+/,"").replace(/([，。！？])[，、\s]+/g,"$1").replace(/\s{2,}/g," ").trim();}
function fill(str,extra){var out=String(str==null?"":str).replace(/\{([\w.]+)(?:\|([^}]*))?\}/g,function(m,p,fb){var v=extra&&extra[p]!=null?extra[p]:get(p);if(Array.isArray(v))v=v.filter(Boolean).join("；");v=(v==null?"":String(v)).trim();return v||(fb||"");});out=out.replace(/^[，、,\s]+/,"");if(/\{/.test(String(str)))TPL[out]=String(str);return out;}

/* ---- 学情 ---- */
var OBS={},OBSORDER=[];
function regObs(step,day){var o=step.obs;if(!o||OBS[o.id])return;var ml={};(step.misses||[]).forEach(function(m){if(m.id)ml[m.id]=m.label||m.text;});if(step.requireEnd)ml.noEnd=step.requireEnd.label||"没有按要求收尾";if(step.fallback)ml.other="点了其他不相关的句子";if(step.t==="layering"){ml.few="层分得太少";ml.many="层分得太密";ml.keyOut="关键句不在这一层";}if(step.t==="ask"){ml.h0="第一次没说对";ml.h1="提示后还没说对";ml.h2="要看选项";ml.typo="默写写错了字";(step.choices||[]).forEach(function(c,i){if(!c.ok)ml["c"+i]="选了“"+String(c.text).slice(0,30)+"”";});}if(step.options&&step.t==="mc")step.options.forEach(function(op,i){if(op.ok!==true&&!ml["o"+i])ml["o"+i]="选了“"+String(op.text||"").replace(/\{[a-z]+\}/g,"…").slice(0,40)+"”";});OBS[o.id]={id:o.id,label:o.label,skill:o.skill||"",day:day,misses:ml,kind:step.t,stance:!!step.stance,q:String(step.q||"").replace(/\{[^}|]*\|([^}]*)\}/g,"$1").replace(/\{[^}]*\}/g,"…").slice(0,80)};OBSORDER.push(o.id);}
function logStep(obs,patch){if(!obs)return;if(patch&&patch.answer!=null&&S.data._dr&&typeof task!=="undefined"){try{delete S.data._dr[draftSig()];}catch(e){}}var r=S.log[obs.id]||{tries:0,misses:{}};if(patch.try)r.tries++;if(patch.miss){r.misses[patch.miss]=(r.misses[patch.miss]||0)+1;r.lm=1;}if(patch.answer!=null){r.answer=patch.answer;r.at=new Date().toISOString();r.last=r.lm?0:1;r.lm=0;}if(patch.ai!=null)r.ai=patch.ai;S.log[obs.id]=r;}

/* ---- 作答存哪里：BK（后台）有三种
   sheet：老师的 Google 表格（网站版，学生不用任何账号，用“班级码＋名字＋4位数字”进入）
   claude：claude.ai 页面自带的数据库（学生要有 Claude 账号）
   local：哪里都不存，只在这台设备上 ---- */
var SITE=window.HORA_SITE||{};
var RESTORED=false,DB=null,UID=null,syncOK=null,writing=false,pending=false,CANEDIT=false;
function payload(){return {name:S.data.name||"",data:S.data,log:S.log,done:S.done,day:S.day,beat:S.beat,reach:S.reach||{},savedAt:S.savedAt||"",chats:(S.chats||[]).slice(-30),updatedAt:new Date().toISOString()};}
/* 11-20 合并进度：本机和老师表格里的两份，取并集，不再“谁新用谁”。
   原来连不上表格时会用本机那份（可能是空的）接着做，再存回表格，把表格里的进度盖掉。
   现在：读完的天、作答、交过的作业，只要有一边有，就都留下；同一题两边都有，留做过的、时间晚的那份。 */
/* 作答 data 逐层合并（x1.fears、x1.loom1 这样分开存在 x1 里；只比最上一层的话，本机那份 x1 会把表格里 x1 多出来的作答盖掉） */
function mergeData(o,k,y,newer){if(y==null)return false;var x=o[k];if(x==null){o[k]=JSON.parse(JSON.stringify(y));return true;}
  if(x&&y&&typeof x==="object"&&typeof y==="object"&&!Array.isArray(x)&&!Array.isArray(y)){var c=false;Object.keys(y).forEach(function(j){if(mergeData(x,j,y[j],newer))c=true;});return c;}
  if(newer&&JSON.stringify(x)!==JSON.stringify(y)){o[k]=JSON.parse(JSON.stringify(y));return true;}return false;}
function mergeLog(a,b){if(!a)return b;if(!b)return a;var p=(b.answer!=null&&a.answer==null)?b:(a.answer!=null&&b.answer==null)?a:((b.at||"")>(a.at||"")?b:a);
  var o=JSON.parse(JSON.stringify(p));o.tries=Math.max(a.tries||0,b.tries||0);var m={};[a.misses||{},b.misses||{}].forEach(function(x){for(var k in x)m[k]=Math.max(m[k]||0,x[k]||0);});o.misses=m;return o;}
function mergeRemote(r){if(!r||typeof r!=="object")return false;if(typeof fixXShift==="function")fixXShift(r);
  var newer=!!(r.savedAt&&(!S.savedAt||r.savedAt>S.savedAt)),ch=false;S.done=S.done||{};S.log=S.log||{};S.beat=S.beat||{};S.reach=S.reach||{};S.data=S.data||{};
  Object.keys(r.done||{}).forEach(function(k){if(r.done[k]&&!S.done[k]){S.done[k]=r.done[k];ch=true;}});
  Object.keys(r.log||{}).forEach(function(k){if(!r.log[k]||typeof r.log[k]!=="object")return;var a=S.log[k],m=mergeLog(a,r.log[k]);if(JSON.stringify(m)!==JSON.stringify(a)){S.log[k]=m;ch=true;}});
  Object.keys(r.reach||{}).forEach(function(k){if(S.reach[k]==null||+r.reach[k]>+S.reach[k]){S.reach[k]=r.reach[k];ch=true;}});
  Object.keys(r.beat||{}).forEach(function(k){if(S.beat[k]==null||(newer&&S.beat[k]!==r.beat[k])){S.beat[k]=r.beat[k];ch=true;}});
  var D=(r.data&&typeof r.data==="object")?r.data:{};Object.keys(D).forEach(function(k){
    if(k==="hw"){var H=D.hw||{},M=S.data.hw=S.data.hw||{};Object.keys(H).forEach(function(d){if(H[d]&&(!M[d]||(H[d].at||"")>(M[d].at||""))){M[d]=H[d];ch=true;}});return;}
    if(k==="name")return;if(mergeData(S.data,k,D[k],newer))ch=true;});
  if(Array.isArray(r.chats)&&r.chats.length){var cs={},cc=(S.chats||[]).concat(r.chats).filter(function(x){var s=JSON.stringify(x);if(cs[s])return false;cs[s]=1;return true;});cc.sort(function(x,y){var p=String((x&&x.at)||""),q=String((y&&y.at)||"");return p<q?-1:p>q?1:0;});if(cc.length!==(S.chats||[]).length)ch=true;S.chats=cc;}
  if(newer){S.savedAt=r.savedAt;if(r.day&&r.day!==S.day){S.day=r.day;ch=true;}}
  try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}return ch;}
/* 连不上表格时先在本机做，但先不往表格存；重新连上、取回表格里那份并合并以后，才存回去。 */
function pullThen(f,g){if(!BK.me){f();return;}var me=BK.me;api("login",me).then(function(j){if(BK.me!==me){if(g)g();return;}var c=mergeRemote(j.state);pxInfer(S);BK.pull=0;if(c){try{paintDays();paintHw();}catch(e){}}f();}).catch(function(e){if(g)g();setSaveSt(e&&(e.code==="pin"||e.code==="roster")?"没保存：请重新签到":"没连上，稍后自动再存",true);setTimeout(function(){if(dirty)sheetSave();},15000);});}
var BK={mode:SITE.sheetUrl?"sheet":"claude",me:null,tpw:null};
function online(){return BK.mode==="sheet"?!!BK.me:!!(DB&&UID);}
/* 表格后台：一律用 POST、正文是 JSON 文本（不设 Content-Type，浏览器就不会先发预检请求） */
function api(action,body){return fetch(SITE.sheetUrl,{method:"POST",body:JSON.stringify(Object.assign({action:action,lesson:L.id,lessonTitle:L.title},body||{}))}).then(function(r){return r.json();}).then(function(j){if(!j||!j.ok){var e=new Error((j&&j.err)||"server");e.code=(j&&j.err)||"server";throw e;}return j;});}
function cred(){var m=BK.me||{};return {cls:m.cls,name:m.name,pin:m.pin};}
var saveT=null,dirty=false,saveSt=null;
function setSaveSt(t,bad){if(!saveSt){saveSt=el("span",{class:"savest",id:"saveSt"});$(".tools").prepend(saveSt);}saveSt.textContent=t;saveSt.classList.toggle("bad",!!bad);}
function sync(){
  if(BK.mode==="sheet"){if(!BK.me)return;dirty=true;SV++;clearTimeout(saveT);saveT=setTimeout(sheetSave,2500);return;}
  if(!DB||!UID||syncOK===false)return;if(writing){pending=true;return;}writing=true;DB.doc("answers/"+UID).set(JSON.parse(JSON.stringify(payload()))).then(function(){syncOK=true;}).catch(function(e){if(e&&e.code==="invalid_argument")syncOK=false;}).then(function(){writing=false;if(pending){pending=false;sync();}});}
/* 存表格：同一时间只发一个请求；发送期间又有改动，回来后再存一次（全班同时用时不挤） */
var SV=0,INFL=false;
function sheetSave(){if(INFL||!BK.me)return;if(BK.pull){INFL=true;pullThen(function(){INFL=false;sheetSave();},function(){INFL=false;});return;}INFL=true;var v=SV,p=JSON.parse(JSON.stringify(payload()));setSaveSt("保存中…");
  api("save",Object.assign(cred(),{payload:p,summary:studentText(p),progress:progressText(p)})).then(function(){INFL=false;if(SV===v){dirty=false;setSaveSt("已保存");}else sheetSave();})
    .catch(function(e){INFL=false;setSaveSt(e.code==="pin"||e.code==="roster"?"没保存：请重新签到":"没连上，稍后自动再存",true);setTimeout(function(){if(dirty)sheetSave();},15000);});}
function commit(){save();sync();}
/* 随时保存：作答框里每打几个字就存一份草稿（存本机，同时存表格）；换页、关页、切到别的应用时立刻存一次。
   草稿按“第几天｜第几个环节｜题目｜第几个框”记；回到这道题时，空着的框自动填回草稿。 */
var DRT=null;
function draftFields(){return [].filter.call(task.querySelectorAll("textarea,input[type=text],input:not([type])"),function(f){return !f.disabled&&f.offsetParent!==null;});}
function draftSig(){var qe=task.querySelector(".task-q");return S.day+"|"+((S.beat||{})[S.day]||0)+"|"+(qe?qe.textContent.slice(0,60):"");}
task.addEventListener("input",function(e){var f=e.target;if(!f||!/^(TEXTAREA|INPUT)$/.test(f.tagName)||(f.type&&!/^(text|search)$/.test(f.type)))return;
  var fs=draftFields(),i=fs.indexOf(f);if(i<0)return;var dr=S.data._dr||(S.data._dr={}),k=draftSig(),o=dr[k]||(dr[k]={v:[]});o.v[i]=f.value;o.q=k.split("|").slice(2).join("|");o.at=new Date().toISOString();
  clearTimeout(DRT);DRT=setTimeout(save,700);});
new MutationObserver(function(){var dr=S.data&&S.data._dr;if(!dr)return;var o=dr[draftSig()];if(!o||!o.v)return;draftFields().forEach(function(f,i){if(!f.value&&o.v[i]&&!f.dataset.drOk){f.dataset.drOk=1;f.value=o.v[i];try{f.dispatchEvent(new Event("input",{bubbles:true}));}catch(e){}}});}).observe(task,{childList:true,subtree:true});
function flushSave(){
  if(BK.mode!=="sheet"||!BK.me||!dirty||BK.pull)return;clearTimeout(saveT);var p=JSON.parse(JSON.stringify(payload()));var body=JSON.stringify(Object.assign({action:"save",lesson:L.id,lessonTitle:L.title},cred(),{payload:p,summary:studentText(p),progress:progressText(p)}));
  try{fetch(SITE.sheetUrl,{method:"POST",body:body,keepalive:body.length<60000}).catch(function(){});}catch(e){}}
document.addEventListener("visibilitychange",function(){if(document.visibilityState==="hidden"){if(DRT){clearTimeout(DRT);save();}flushSave();}});
addEventListener("pagehide",function(){if(DRT){clearTimeout(DRT);save();}flushSave();});
var leaving=false;
function leaveTo(url){leaving=true;if(BK.mode!=="sheet"||!dirty||!BK.me||BK.pull){location.href=url;return;}clearTimeout(saveT);setSaveSt("保存中…");var done=false;function go(){if(!done){done=true;location.href=url;}}
  var p=JSON.parse(JSON.stringify(payload()));api("save",Object.assign(cred(),{payload:p,summary:studentText(p),progress:progressText(p)})).then(function(){dirty=false;go();}).catch(go);setTimeout(go,4000);}
addEventListener("beforeunload",function(e){if(BK.mode==="sheet"&&dirty&&!leaving){e.preventDefault();e.returnValue="";}});
BK.share=function(key,items){if(BK.mode==="sheet"){if(BK.me)api("share",Object.assign(cred(),{key:key,items:items})).catch(function(){});return;}if(DB&&UID)DB.doc("shares/"+UID).set({key:key,items:items,at:new Date().toISOString()}).catch(function(){});};
BK.gallery=function(key,maxReal){
  if(BK.mode==="sheet"){if(!BK.me)return Promise.resolve({real:[],got:[]});return api("gallery",Object.assign(cred(),{key:key})).then(function(j){return {real:shuffle(j.shares||[]).slice(0,maxReal),got:j.got||[]};}).catch(function(){return {real:[],got:[]};});}
  if(!DB||!UID)return Promise.resolve({real:[],got:[]});
  return Promise.all([DB.collection("shares").get().catch(function(){return null;}),DB.collection("replies").get().catch(function(){return null;})]).then(function(r){
    var real=[],got=[];if(r[0])r[0].docs.forEach(function(d){if(d.id===UID)return;var v=d.data();if(v&&v.key===key&&v.items&&v.items.length)real.push({id:d.id,items:v.items});});
    if(r[1])r[1].docs.forEach(function(d){if(d.id===UID)return;((d.data()||{}).items||[]).forEach(function(it){if(it.to===UID&&it.key===key)got.push(it.text);});});
    return {real:shuffle(real).slice(0,maxReal),got:got};});};
BK.reply=function(to,key,text,all){if(BK.mode==="sheet"){if(BK.me)api("reply",Object.assign(cred(),{key:key,to:to,text:text})).catch(function(){});return;}if(DB&&UID)DB.doc("replies/"+UID).set({items:all}).catch(function(){});};
BK.teacherLoad=function(){if(BK.mode==="sheet")return api("t_all",{pw:BK.tpw}).then(function(j){var sh={};tHw={};(j.hw||[]).forEach(function(h){tHw[h.sid+"|"+h.day]=h;});var docs=(j.rows||[]).map(function(r){var v=r.payload||{};pxInfer(v);v._id=r.sid;v.name=v.name||r.name;v._cls=r.cls;if(r.shared)sh[r.sid]=1;return v;});return {docs:docs,shares:sh};});
  return Promise.resolve(null);};
BK.teacherHide=function(id){if(BK.mode==="sheet")return api("t_hide",{pw:BK.tpw,sid:id});return DB.doc("shares/"+id).delete();};
var SAMPLE=null,sampleP=null;
function getSample(){if(!sampleP)sampleP=BK.mode!=="sheet"&&window.claude&&window.claude.use?Promise.resolve(window.claude.use("sample")).then(function(s){SAMPLE=s;return s;},function(){return null;}):Promise.resolve(null);return sampleP;}
getSample().then(function(s){if(s&&C.chat!==false)bChat.hidden=false;});
(function boot(){if(BK.mode==="sheet"||!window.claude||!window.claude.use)return;Promise.all([window.claude.use("db"),window.claude.use("user")]).then(function(r){DB=r[0];var U=r[1];if(!U)return null;return Promise.resolve(U.id()).then(function(id){UID=id;if(!DB||!UID)return U.canEdit?U.canEdit():false;
      /* 换了设备：先取回这个账号存在老师那边的进度和作答，比本机新就用它，再开始同步 */
      return DB.doc("answers/"+UID).get().then(function(snap){var r=snap&&snap.exists?snap.data():null;if(mergeRemote(r))RESTORED=true;
      }).catch(function(){}).then(function(){sync();if(RESTORED)restart();return U.canEdit?U.canEdit():false;});});}).then(function(edit){if(edit){CANEDIT=true;$("#bTMode").hidden=false;if(DB)$("#bTeacher").hidden=false;}}).catch(function(){});})();

/* ================= 原文栏 ================= */
var rbody=$("#rbody"),reader=$("#reader"),rmode=$("#rmode");
var R={mode:"none",onPick:null,onCut:null,onMark:null,marks:{},picks:{},keys:{},cuts:{}};
function renderText(){rbody.innerHTML="";
  PARAS.forEach(function(p,pi){var pe=el("p",{class:CENTER[pi]?"center":"","data-p":String(pi)});
    PSENT[pi].forEach(function(id){var t=SENT[id].t,sp=el("span",{class:"s","data-id":String(id),tabindex:"-1"});var i=0;
      while(i<t.length){var hit=null;for(var g=0;g<GKEYS.length;g++){if(t.substr(i,GKEYS[g].length)===GKEYS[g]){hit=GKEYS[g];break;}}
        if(hit){sp.append(el("span",{class:"g","data-g":hit,text:hit}));i+=hit.length;}else{sp.append(document.createTextNode(t[i]));i++;}}
      sp.normalize();pe.append(sp);});
    rbody.append(pe);
    if(pi<PARAS.length-1){var gp=el("span",{class:"gap","data-after":String(pi)});gp.append(el("button",{type:"button","aria-label":"在第"+(pi+1)+"段后面分层"},["在这里分层"]));rbody.append(gp);}});
  var src=(TEXTS[CURTEXT]||{}).source;if(src)rbody.append(el("p",{class:"src",text:src}));paintMarks();}
function paintMarks(){$$(".s",rbody).forEach(function(s){var id=s.getAttribute("data-id");s.classList.toggle("hl-mark",!!R.marks[id]);s.classList.toggle("hl-pick",!!R.picks[id]);s.classList.toggle("hl-key",!!R.keys[id]);});$$(".gap",rbody).forEach(function(g){g.classList.toggle("on",!!R.cuts[g.getAttribute("data-after")]);});}
function setMode(m,label){R.mode=m;if(m==="pick"||m==="mark"||m==="cut")unmaskParas();reader.classList.toggle("picking",m==="pick"||m==="mark");reader.classList.toggle("cutting",m==="cut");rmode.hidden=!label;rmode.className="rmode"+(m==="mark"?" mark":m==="cut"?" cut":"");rmode.textContent=label||"";if(label&&isNarrow())openReader();}
function flashSent(id){var s=$('.s[data-id="'+id+'"]',rbody);if(!s)return;s.scrollIntoView({block:"center",behavior:reduce?"auto":"smooth"});s.classList.remove("flash");void s.offsetWidth;s.classList.add("flash");}
var gpop=null;function closePop(){if(gpop){gpop.remove();gpop=null;}}
rbody.addEventListener("click",function(e){
  var gapb=e.target.closest(".gap button");if(gapb&&R.mode==="cut"){var a=gapb.parentNode.getAttribute("data-after");if(R.cuts[a])delete R.cuts[a];else R.cuts[a]=1;paintMarks();if(R.onCut)R.onCut();return;}
  var s=e.target.closest(".s");
  if((R.mode==="pick"||R.mode==="mark")&&s){var id=+s.getAttribute("data-id");if(R.mode==="mark"){if(R.marks[id])delete R.marks[id];else R.marks[id]=1;paintMarks();if(R.onMark)R.onMark();}else if(R.onPick){R.onPick(id);}return;}
  var g=e.target.closest(".g");if(g){closePop();var w=g.getAttribute("data-g");var r1=rbody.getBoundingClientRect(),r2=g.getBoundingClientRect();gpop=el("div",{class:"gpop"},[el("b",{text:w}),GLOSS[w],el("button",{type:"button","aria-label":"关上",text:"×"})]);gpop.style.left=clamp(r2.left-r1.left,8,Math.max(8,r1.width-300))+"px";gpop.style.top=(r2.bottom-r1.top+rbody.scrollTop+6)+"px";rbody.style.position="relative";rbody.append(gpop);gpop.querySelector("button").addEventListener("click",function(ev){ev.stopPropagation();closePop();});return;}
  closePop();});
function isNarrow(){return matchMedia("(max-width:860px)").matches;}
function openReader(){reader.classList.add("open");}
function closeReaderIfNarrow(){if(isNarrow())reader.classList.remove("open");}
$("#bText").addEventListener("click",openReader);$("#bClose").addEventListener("click",function(){reader.classList.remove("open");});

/* ================= 人物（印章式头像，与《岳阳楼记》同款） ================= */
var CV={},SPEAKER=null,TALK=false,NOD={};
function tok2(n){return getComputedStyle(document.documentElement).getPropertyValue(n).trim();}
var COL={};function readCols(){COL={page:tok2("--page")||"#fbf8f1",page2:tok2("--page2")||"#f1ebdf",bg:tok2("--bg")||"#ebe5d8",ink:tok2("--ink")||"#1f1b17",muted:tok2("--muted")||"#6f675b",line:tok2("--line")||"#ddd4c3"};}readCols();
if(window.matchMedia)matchMedia("(prefers-color-scheme: dark)").addEventListener("change",readCols);
new MutationObserver(readCols).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
function inkOf(w){var c=PEOPLE[w].ink;if(c.indexOf("--")===0){var v=tok2(c);return v||"#25211b";}return c;}
function nameOf(w){var p=PEOPLE[w];return w==="me"?(S.data.name||p.name):p.name;}
function chOf(w){var p=PEOPLE[w];if(w!=="me")return p.glyph||p.ch||"";var n=(S.data.name||"").trim();if(!n)return p.glyph||p.ch;var cj=n.match(/[\u3400-\u9fff]/g);return cj?cj[cj.length-1]:n.charAt(0).toUpperCase();}
function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.lineTo(x+w-r,y);c.quadraticCurveTo(x+w,y,x+w,y+r);c.lineTo(x+w,y+h-r);c.quadraticCurveTo(x+w,y+h,x+w-r,y+h);c.lineTo(x+r,y+h);c.quadraticCurveTo(x,y+h,x,y+h-r);c.lineTo(x,y+r);c.quadraticCurveTo(x,y,x+r,y);c.closePath();}
/* 人物有两种画法：shape:"seal" 圆形（毛笔字＋两字朱印，同《岳阳楼记》）；shape:"torn" 一张撕下来的旧日历页。
   人物配置里给了 img（图片路径）时，直接画图片。说话的那个会轻轻动。 */
var IMGS={};function imgOf(src){if(!IMGS[src]){var im=new Image();im.src=src;IMGS[src]=im;}var m=IMGS[src];return m.complete&&m.naturalWidth?m:null;}
function hexA(h,a){h=String(h).replace("#","");if(h.length===3)h=h.split("").map(function(c){return c+c;}).join("");var n=parseInt(h,16);if(isNaN(n))return "rgba(0,0,0,"+a+")";return "rgba("+(n>>16&255)+","+(n>>8&255)+","+(n&255)+","+a+")";}
var TORN=null;function tornShape(){if(TORN)return TORN;var r=[],x=0;while(x<1){r.push([x,.02+Math.random()*.05]);x+=.03+Math.random()*.05;}r.push([1,.03]);TORN=r;return r;}
function drawActor(cv,who){var c=cv.getContext("2d"),W=cv.width,H=cv.height,P=PEOPLE[who],t=performance.now()/1000,ink=inkOf(who);c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,W,H);
  var talking=SPEAKER===who&&TALK&&!reduce,nod=NOD[who]||-9,bump=reduce?0:Math.max(0,1-(t-nod)*1.8)*Math.sin((t-nod)*10)*5,br=reduce?0:Math.sin(t*1.6+who.length)*1.4;
  if(P.img){var im=imgOf(P.img);if(im){c.save();c.translate(W/2,H/2+bump);if(!P.round)c.rotate(-.05+(talking?Math.sin(t*4.5)*.03:0));var sc=Math.min(W/im.naturalWidth,H/im.naturalHeight)*.86;var iw=im.naturalWidth*sc,ih=im.naturalHeight*sc;if(P.round){c.save();c.beginPath();c.arc(0,0,Math.min(iw,ih)/2+3,0,7);c.fillStyle="rgba(255,250,240,.9)";c.shadowColor="rgba(40,30,20,.3)";c.shadowBlur=8;c.fill();c.restore();c.save();c.beginPath();c.arc(0,0,Math.min(iw,ih)/2,0,7);c.clip();c.drawImage(im,-iw/2,-ih/2,iw,ih);c.restore();}else c.drawImage(im,-iw/2,-ih/2,iw,ih);
    /* 图上叠字（图本身不带字，文字由代码印上去，保证准确） */
    if(P.glyph){c.textAlign="center";c.textBaseline="middle";c.globalAlpha=.88;c.fillStyle="#1f1b17";c.font="900 "+Math.round(ih*.36)+"px 'Noto Serif SC',serif";c.fillText(P.glyph,0,ih*.05);
      if(P.top){c.fillStyle="#a8352a";c.font="700 "+Math.round(ih*.075)+"px 'Noto Serif SC',serif";c.fillText(P.top,0,-ih*.3);}c.globalAlpha=1;}
    if(talking){c.fillStyle=ink;for(var k3=0;k3<3;k3++){c.globalAlpha=.3+.7*Math.max(0,Math.sin(t*6-k3*.9));c.beginPath();c.arc((k3-1)*W*.06,ih/2+H*.04,W*.013,0,7);c.fill();}c.globalAlpha=1;}
    c.restore();return;}}
  if(P.shape==="torn"){var w=W*.6,h=H*.8,x0=-w/2,y0=-h/2;c.save();c.translate(W/2,H/2+4+bump);c.rotate(-.06+(talking?Math.sin(t*4.5)*.03:0));
    c.beginPath();var tp=tornShape();c.moveTo(x0,y0+h*tp[0][1]);tp.forEach(function(p){c.lineTo(x0+w*p[0],y0+h*p[1]);});c.lineTo(x0+w,y0+h-h*.16);c.lineTo(x0+w-w*.2,y0+h);c.lineTo(x0+6,y0+h);c.quadraticCurveTo(x0,y0+h,x0,y0+h-6);c.closePath();
    c.save();c.shadowColor="rgba(50,35,15,.35)";c.shadowBlur=12;c.shadowOffsetY=5;c.fillStyle="#efe4cc";c.fill();c.restore();
    c.save();c.clip();var g=c.createRadialGradient(x0+w*.3,y0+h*.25,2,x0+w*.4,y0+h*.4,w*.95);g.addColorStop(0,"rgba(255,250,236,.55)");g.addColorStop(1,"rgba(120,92,52,.32)");c.fillStyle=g;c.fillRect(x0,y0,w,h);
      c.fillStyle="rgba(110,84,48,.13)";[[.75,.7,.22],[.2,.82,.14],[.62,.18,.1]].forEach(function(d){c.beginPath();c.ellipse(x0+w*d[0],y0+h*d[1],w*d[2],w*d[2]*.7,.4,0,7);c.fill();});
      c.strokeStyle="rgba(178,58,44,.75)";c.lineWidth=W*.008;c.beginPath();c.moveTo(x0+w*.12,y0+h*.24);c.lineTo(x0+w*.88,y0+h*.24);c.stroke();
      c.fillStyle="rgba(150,50,38,.85)";c.font="700 "+Math.round(W*.05)+"px 'Noto Serif SC',serif";c.textAlign="center";c.textBaseline="middle";c.fillText(P.top||"",0,y0+h*.17);
      c.fillStyle="rgba(28,24,20,.86)";c.font="900 "+Math.round(W*.27)+"px 'Noto Serif SC',serif";c.fillText(P.glyph||"",0,y0+h*.55);
      c.fillStyle="rgba(150,50,38,.7)";c.font="500 "+Math.round(W*.045)+"px 'Noto Serif SC',serif";c.fillText(P.foot||"",0,y0+h*.83);
      c.strokeStyle="rgba(90,70,40,.18)";c.lineWidth=1;c.beginPath();c.moveTo(x0+w*.05,y0+h*.62);c.lineTo(x0+w,y0+h*.48);c.stroke();
    c.restore();
    c.fillStyle="#dccba8";c.beginPath();c.moveTo(x0+w,y0+h-h*.16);c.lineTo(x0+w-w*.2,y0+h);c.lineTo(x0+w-w*.17,y0+h-h*.14);c.closePath();c.fill();
    c.restore();
    if(talking){c.fillStyle=ink;for(var k=0;k<3;k++){c.globalAlpha=.3+.7*Math.max(0,Math.sin(t*6-k*.9));c.beginPath();c.arc(W/2+(k-1)*W*.06,H*.97,W*.013,0,7);c.fill();}c.globalAlpha=1;}
    return;}
  /* 圆形 */
  c.translate(W/2,H/2+bump);var Rr=Math.min(W,H)/2-8;
  var g2=c.createRadialGradient(0,0,Rr*.2,0,0,Rr);g2.addColorStop(0,COL.page);g2.addColorStop(.78,COL.page2);g2.addColorStop(1,hexA(COL.page2,0));c.fillStyle=g2;c.beginPath();c.arc(0,0,Rr,0,7);c.fill();
  var rot=reduce?0:t*.25+who.length;for(var k2=0;k2<3;k2++){c.strokeStyle=hexA(ink,.6-k2*.15);c.lineWidth=Rr*(.07-k2*.018);c.beginPath();c.arc(0,0,Rr*.83+k2*Rr*.045+br,rot+k2*1.9,rot+k2*1.9+4.4);c.stroke();}
  if(talking){for(var q2=0;q2<2;q2++){var q=(t*1.8+q2/2)%1;c.strokeStyle=hexA(ink,.5*(1-q));c.lineWidth=2;c.beginPath();c.arc(0,0,Rr*.86+q*Rr*.14,0,7);c.stroke();}}
  var gl=chOf(who);c.fillStyle=ink;c.font="700 "+Math.round(Rr*(gl.length>1?.7:.95))+"px 'Noto Serif SC',serif";c.textAlign="center";c.textBaseline="middle";c.fillText(gl,0,Rr*.04+br*.5);
  if(P.seal){var sz=Rr*.34;c.fillStyle="#b23a2c";c.fillRect(Rr*.36,Rr*.4,sz,sz);c.fillStyle="#f6ead8";c.font="700 "+(sz*.42)+"px 'Noto Serif SC',serif";c.fillText(P.seal.slice(0,1),Rr*.36+sz/2,Rr*.4+sz*.3);c.fillText(P.seal.slice(1,2),Rr*.36+sz/2,Rr*.4+sz*.74);}}
/* 立绘（纸娃娃）：人物配置里写 sprite:"me"（我＝学生在换装间选的样子）或 sprite:"buddy"（伴学＝学生选的清弦或长歌）。
   图在网站根目录 chars/：{发型}_outfit_{衣服}.webp 是身体，{发型}_{衣服}_face_{表情}.webp 是只有眼睛和嘴的表情补丁（每套衣服一份，tools/mask_face_patches.py 生成），叠在身体上。
   说话时嘴在 talk 补丁和底模之间切换；隔几秒眨一次眼；“我”在作答时换成思考的表情。
   两种摆法，按页面空白自动切换：任务下面空白多，人物在右下角站成半身或全身的大图；空白少，就在底栏里把头像圈在圆里。
   课文配置可写 L.outfit（如 "ancient"）让“我”和伴学这一课都穿这套。 */
var CHARS=(SITE.home||"")+"chars/",SPR={},FIGS=null,FIGMODE="";
var FACES={qingxian:{blink:1,talk:1,think:1,idle:1},changge:{blink:1,talk:1,think:1,smile:1},g1:{blink:1,talk:1,think:1,idle:1},b1:{blink:1,talk:1,think:1,smile:1}};
var HAIRS=["g1","g2","g3","g4","b1","b2","b3","b4"],OUTFITS=["daily","sport","formal","ancient"];
var BUDDIES={qingxian:{name:"清弦",voice:"k1"},changge:{name:"长歌",voice:"k2"}};
/* 头像圈：每个人头的中心（原图坐标），圈的直径对应原图 316 像素，头正好在圈中间 */
var HEAD={qingxian:[488,346],changge:[493,214],g:[480,318],b:[470,214]};
function lsGet(k){try{return JSON.parse(localStorage.getItem(k)||"null");}catch(e){return null;}}
function myLook(){var a=lsGet("hora-avatar")||{};return {hair:HAIRS.indexOf(a.hair)>=0?a.hair:"g1",outfit:OUTFITS.indexOf(a.outfit)>=0?a.outfit:"daily"};}
function myBuddy(){var b=lsGet("hora-buddy")||{};return {who:BUDDIES[b.who]?b.who:"qingxian",outfit:OUTFITS.indexOf(b.outfit)>=0?b.outfit:"daily"};}
var BUDDYNAME=BUDDIES[myBuddy().who].name;
/* 伴学的名字、声音跟着学生选的伴学；“我”的声音跟着学生选的样子（女生 g / 男生 b） */
for(var pw in PEOPLE){var pp=PEOPLE[pw];
  if(pp.sprite==="buddy"){pp.name=BUDDYNAME;if(pp.voicesBy)pp.voices=pp.voicesBy[myBuddy().who]||[];pp.voice=Object.assign({},pp.voice,{gender:myBuddy().who==="changge"?"male":"female",pitch:myBuddy().who==="changge"?.9:1.15});}
  if(pp.sprite==="me"&&pp.voicesBy){var mg=myLook().hair.charAt(0);pp.voices=pp.voicesBy[mg]||[];pp.voice=Object.assign({},pp.voice,{gender:mg==="b"?"male":"female",pitch:mg==="b"?1.1:.95});pp.label=mg==="b"?"我（男）":"我（女）";}}
function spriteHair(w){var P=PEOPLE[w];return P.sprite==="me"?myLook().hair:P.sprite==="buddy"?myBuddy().who:P.sprite;}
function spriteOutfit(w){var P=PEOPLE[w];return L.outfit||P.outfit||(P.sprite==="me"?myLook().outfit:P.sprite==="buddy"?myBuddy().outfit:"daily");}
function spriteSrc(w,kind){return CHARS+spriteHair(w)+(kind?"_"+spriteOutfit(w)+"_face_"+kind:"_outfit_"+spriteOutfit(w))+".webp";}
/* 来客：小满（或别的配了 fig 的同学）说话时，借“我”的位置站出来；“我”开口、或别人连说两句，就换回“我”。
   fig:{a:平常图,b:认输图,head:[头中心x,y]}，图和立绘一样是 1024×1536 透明底。认输的话（好吧/行吧……）换 b。 */
var GUEST={who:"",pose:"a",quiet:0};
function guestFig(){return GUEST.who&&PEOPLE[GUEST.who]&&PEOPLE[GUEST.who].fig;}
function guestNote(who,txt){var P=PEOPLE[who];if(P&&P.fig){GUEST.who=who;GUEST.quiet=0;GUEST.pose=/^(好吧|行吧|行，)|你两边都说通了/.test(txt)?"b":"a";}else if(who==="me")GUEST.who="";else if(GUEST.who&&++GUEST.quiet>=2)GUEST.who="";}
function headPos(w,box){var h=spriteHair(w),gf=w==="me"&&guestFig(),c=gf?gf.head:HEAD[h]||HEAD[h.charAt(0)]||[480,300],sc=box/316;return {w:Math.round(1024*sc),l:Math.round(box/2-c[0]*sc),t:Math.round(box/2-c[1]*sc)};}
function applyHead(o,w){var box=o.circle.clientWidth||76,p=headPos(w,box);[o.cb,o.cf].forEach(function(im){im.style.width=p.w+"px";im.style.left=p.l+"px";im.style.top=p.t+"px";});}
function buildCast(){[["l",C.left],["r",C.right]].forEach(function(side){var host=$(".actors."+side[0]);side[1].forEach(function(w){var P=PEOPLE[w],spr=!!P.sprite;
  var d=el("button",{class:"actor"+(spr?" sprite":""),type:"button","data-who":w,"aria-label":w==="me"?"我":"和"+P.name+"聊一聊"});
  d.innerHTML=spr?'<span class="circ"><img class="cb" alt="" draggable="false"><img class="cf" alt="" hidden draggable="false"></span><span class="nm"></span>':'<canvas width="220" height="220" aria-hidden="true"></canvas><span class="nm"></span>';
  $(".nm",d).textContent=nameOf(w);host.append(d);
  if(spr){if(!FIGS){FIGS=el("div",{class:"figs",id:"figs","aria-hidden":"true"});document.body.append(FIGS);}
    var fig=el("div",{class:"fig","data-who":w});fig.innerHTML='<div class="fbox"><img class="fb" alt="" draggable="false"><img class="ff" alt="" hidden draggable="false"></div><span class="fnm"></span>';$(".fnm",fig).textContent=nameOf(w);FIGS.append(fig);
    
    var o={el:d,fig:fig,circle:$(".circ",d),cb:$(".cb",d),cf:$(".cf",d),fb:$(".fb",fig),ff:$(".ff",fig),cur:"",blinkAt:performance.now()/1000+2+Math.random()*3};SPR[w]=o;
    o.cb.onerror=function(){d.classList.remove("sprite");d.innerHTML='<canvas width="220" height="220" aria-hidden="true"></canvas><span class="nm"></span>';$(".nm",d).textContent=nameOf(w);CV[w]=$("canvas",d);fig.remove();delete SPR[w];};
    o.cb.src=o.fb.src=spriteSrc(w);applyHead(o,w);var ff=FACES[spriteHair(w)]||{};for(var fk in ff)loadFace(spriteSrc(w,fk));}
  else CV[w]=$("canvas",d);
  if(w!=="me")d.addEventListener("click",function(){if(!bChat.hidden&&!bChat.disabled)openChat(w);});});});
  if(FIGS){addEventListener("resize",layoutFigs);setInterval(layoutFigs,400);requestAnimationFrame(layoutFigs);}}
/* 摆法：量一下任务卡下面到底栏之间还有多高 */
function layoutFigs(){if(!FIGS)return;var work=$(".work"),cast=$("#cast"),task=$("#task");if(!work||!cast)return;
  var wr=work.getBoundingClientRect(),cr=cast.getBoundingClientRect(),bottom=($(".work .head")||work).getBoundingClientRect().bottom;
  /* 任务卡里所有看得见的内容的最下沿（藏起来的元素量出来是 0，不能只看最后一个） */
  [].forEach.call(document.querySelectorAll("#task *,#cal5 *"),function(e){var r=e.getBoundingClientRect();if(r.height>0&&r.bottom>bottom)bottom=r.bottom;});
  var free=cr.top-bottom-14,wide=innerWidth>860&&wr.width>=380,mode;
  /* 内容已经要往下滑才看得完：不放大图，只用头像圈，免得挡字 */
  if(work.scrollHeight>work.clientHeight+4)free=0;
  if(!wide||free<280||(L.theme&&L.theme.figs==="circle"))mode="circle";else if(free<320&&FIGMODE==="circle")mode="circle";else mode=free>=470?"full":"half";
  var h=Math.min(free,mode==="full"?600:420);
  /* 并排的几个人加起来不能比右栏宽，不然会伸到左边原文上 */
  var nf=0;for(var wk in SPR)nf++;nf=Math.max(1,nf);
  function capH(md){var RR=md==="full"?[20,30,1004,1530]:[130,20,880,900];return (wr.width-8)/(nf*.94*(RR[2]-RR[0])/(RR[3]-RR[1]));}
  if(mode==="full"&&capH("full")<Math.min(h,470)){mode="half";h=Math.min(free,420);}
  if(mode!=="circle"){h=Math.min(h,capH(mode));if(h<250)mode="circle";}
  if(mode!==FIGMODE){FIGMODE=mode;document.body.classList.toggle("figs-on",mode!=="circle");FIGS.className="figs "+mode;}
  if(mode==="circle"){for(var w in SPR)applyHead(SPR[w],w);return;}
  FIGS.style.right=Math.max(16,innerWidth-wr.right)+"px";var SINK=mode==="half"?Math.min(70,Math.round(h*.16)):14;FIGS.style.bottom=Math.round(innerHeight-cr.top-SINK)+"px";FIGS.style.setProperty("--sink",SINK+"px");FIGS.style.maxWidth=Math.round(wr.width)+"px";
  /* 全身：原图 x20–1004、y30–1530；半身：x130–880、y20–900（四周留出发光的位置） */
  var R=mode==="full"?[20,30,1004,1530]:[130,20,880,900],sc=h/(R[3]-R[1]),bw=Math.round((R[2]-R[0])*sc);
  for(var w2 in SPR){var o=SPR[w2];o.fig.querySelector(".fbox").style.cssText="width:"+bw+"px;height:"+Math.round(h)+"px";[o.fb,o.ff].forEach(function(im){im.style.width=Math.round(1024*sc)+"px";im.style.left=Math.round(-R[0]*sc)+"px";im.style.top=Math.round(-R[1]*sc)+"px";});}}
function spriteFrame(t){var thinking=!SPEAKER&&!!document.querySelector("#task input:not([type=checkbox]):not([type=radio]),#task textarea");
  var gf=guestFig();
  for(var w in SPR){var o=SPR[w],f=FACES[spriteHair(w)]||{},on=SPEAKER===w,want="",talking=on&&(TALK||VOICE.busy())&&!reduce;
    if(w==="me"){var base=gf?gf[GUEST.pose]||gf.a:spriteSrc(w);if(o.base!==base){if(!o.base||!gf||imgOf(base)){o.base=base;o.cb.src=o.fb.src=base;applyHead(o,w);var nm=gf?PEOPLE[GUEST.who].short||nameOf(GUEST.who):nameOf("me");$(".nm",o.el).textContent=nm;$(".fnm",o.fig).textContent=nm;o.cur="?";o.el.classList.toggle("guest",!!gf);o.fig.classList.toggle("guest",!!gf);}}
      if(gf){on=SPEAKER===GUEST.who;talking=on&&(TALK||VOICE.busy())&&!reduce;o.el.classList.toggle("on",on);o.fig.classList.toggle("on",on);o.fig.classList.toggle("talking",talking);if(o.cur!==""){o.cur="";o.cf.hidden=o.ff.hidden=true;}continue;}}
    o.el.classList.toggle("on",on);o.fig.classList.toggle("on",on);o.fig.classList.toggle("talking",talking&&!f.talk);
    /* 不说话时：闭嘴微笑（有 idle 补丁的用 idle；长歌、B1 的底模本身就是闭嘴的）＋眨眼 */
    var rest=f.idle?"idle":"";
    if(talking&&f.talk)want=Math.floor(t*6.5)%2?"talk":rest;
    else if(f.blink&&t>o.blinkAt){want="blink";if(t>o.blinkAt+.14)o.blinkAt=t+2.5+Math.random()*3.5;}
    else if(w==="me"&&thinking&&f.think)want="think";
    else want=rest;
    if(want!==o.cur){o.cur=want;var src=want?spriteSrc(w,want):"";if(!src||FACEOK[src])[o.cf,o.ff].forEach(function(im){if(src){im.src=src;im.hidden=false;}else im.hidden=true;});else{loadFace(src);o.cur="";}}}}
/* 表情图先预加载，加载好之前不换（避免闪出别的五官） */
var FACEOK={},FACEING={};function loadFace(src){if(FACEING[src])return;FACEING[src]=1;var im=new Image();im.onload=function(){FACEOK[src]=1;};im.src=src;}
/* 换装间在首页（所有课文共用）；没有首页（claude.ai 版）时就地提示 */
function goWardrobe(){if(guestFig())return;if(HOME){try{sessionStorage.setItem("hora-return",location.pathname+location.search);}catch(e){}leaveTo(HOME+"#wardrobe");}}
buildCast();
/* 11-20：场景里的人物（李商隐、琦君等 extra，没有立绘）说话时，借用主讲老师的头像位，画他的头像、换他的名字；主讲老师一开口就换回来 */
var LEFTG="";function leftWho(w){if(w!==lead())return w;var sp=SPEAKER,P=sp&&PEOPLE[sp];if(P&&P.extra&&!P.fig&&!CV[sp])LEFTG=sp;else if(sp===w)LEFTG="";return LEFTG||w;}
var castLast=0;function castLoop(){var _n=performance.now();if(_n-castLast<38){requestAnimationFrame(castLoop);return;}castLast=_n;for(var w in CV){var w2=leftWho(w),on=SPEAKER===w2,box=CV[w].parentElement;box.classList.toggle("on",on);var nm=$(".nm",box);if(nm&&nm.textContent!==nameOf(w2))nm.textContent=nameOf(w2);drawActor(CV[w],w2);}spriteFrame(performance.now()/1000);requestAnimationFrame(castLoop);}
requestAnimationFrame(castLoop);
function refreshMe(){var b=$('.actor[data-who="me"] .nm');if(b)b.textContent=nameOf("me");var f=$('.fig[data-who="me"] .fnm');if(f)f.textContent=nameOf("me");}

/* ================= 声音：背景声与配音（照《岳阳楼记》的做法：现场合成，说话时背景压低） ================= */
var PREF={snd:true,voice:true};try{var pr=JSON.parse(localStorage.getItem("hora-prefs")||"{}");for(var pk in pr)PREF[pk]=pr[pk];}catch(e){}
function savePref(){try{localStorage.setItem("hora-prefs",JSON.stringify(PREF));}catch(e){}}
var SOUND=(function(){var cfg=L.sound||{},ctx=null,master,rev,on=false,mood=cfg.mood||"calm",timer=null,tickT=null,ducked=false,tickOn=0,musicOn=1,tk=0;var VOL=cfg.vol||.5,DUCK=.16;var btnS=document.getElementById("bSnd");
  var NOTES=cfg.notes||[523.25,587.33,659.25,783.99,880,1046.5,1174.66,1318.5];
  function init(){ctx=new (window.AudioContext||window.webkitAudioContext)();master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
    rev=ctx.createConvolver();var sr=ctx.sampleRate,ir=ctx.createBuffer(2,sr*2.4,sr);for(var c2=0;c2<2;c2++){var d=ir.getChannelData(c2);for(var i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,3);}rev.buffer=ir;var rg=ctx.createGain();rg.gain.value=.45;rev.connect(rg);rg.connect(master);ambG=ctx.createGain();ambG.gain.value=0;ambG.connect(ctx.destination);}
  function bell(f,when,vel,len){len=len||2.2;[[1,1],[2.01,.28],[3.98,.08]].forEach(function(p){var o=ctx.createOscillator(),g=ctx.createGain();o.type="sine";o.frequency.value=f*p[0];g.gain.setValueAtTime(0,when);g.gain.linearRampToValueAtTime(vel*p[1],when+.006);g.gain.exponentialRampToValueAtTime(.0001,when+len/p[0]);o.connect(g);g.connect(master);g.connect(rev);o.start(when);o.stop(when+len+.1);});}
  function click(when,f,vel){var sr=ctx.sampleRate,b=ctx.createBuffer(1,Math.floor(sr*.03),sr),d=b.getChannelData(0);for(var i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,6);var s2=ctx.createBufferSource();s2.buffer=b;var bp=ctx.createBiquadFilter();bp.type="bandpass";bp.frequency.value=f;bp.Q.value=6;var g=ctx.createGain();g.gain.value=vel;s2.connect(bp);bp.connect(g);g.connect(master);s2.start(when);}
  function rustle(when,len,vel){var sr=ctx.sampleRate,b=ctx.createBuffer(1,Math.floor(sr*len),sr),d=b.getChannelData(0);for(var i=0;i<d.length;i++){var e=Math.sin(Math.PI*i/d.length);d[i]=(Math.random()*2-1)*e*(.6+.4*Math.random());}var s2=ctx.createBufferSource();s2.buffer=b;var bp=ctx.createBiquadFilter();bp.type="bandpass";bp.Q.value=.9;bp.frequency.setValueAtTime(1800,when);bp.frequency.linearRampToValueAtTime(4200,when+len);var g=ctx.createGain();g.gain.value=vel;s2.connect(bp);bp.connect(g);g.connect(master);s2.start(when);}
  var idx=3;function phrase(){if(!on||!ctx)return;if(musicOn>0){var t=ctx.currentTime+.05,n=1+Math.floor(Math.random()*3);for(var k=0;k<n;k++){idx=Math.max(0,Math.min(NOTES.length-1,idx+[-2,-1,-1,1,1,2][Math.floor(Math.random()*6)]));bell(NOTES[idx],t+k*(.38+Math.random()*.3),.055*musicOn-k*.008);}if(Math.random()<.25)bell(NOTES[0]/2,t,.04*musicOn,3);}
    timer=setTimeout(phrase,3200+Math.random()*2600);}
  function tick(){if(!on||!ctx)return;if(tickOn>0){click(ctx.currentTime+.02,tk%2?2300:1700,.05*tickOn);tk++;}tickT=setTimeout(tick,1000);}
  function applyMood(){var m=(cfg.moods||{})[mood]||{music:1,tick:.5};musicOn=m.music;tickOn=m.tick;}
  function lvl(){return ducked?DUCK:VOL;}
  /* 背景音（雨声等）：lesson.sound.amb = {dir, v, vol, duck, def, byBg:{背景图:名称}}；每个环节按背景图自动换，环节里写 amb 可以单独指定（写 "" 就是不要）。
     循环：同一段录音前后叠放，等功率交叉淡入淡出，不依赖 mp3 首尾是否无缝；配音时压低。 */
  var AC=cfg.amb||null,ambName="",ambG=null,AV=(AC&&AC.vol)||.8,AD=(AC&&AC.duck)||.4,ABUF={},ALOAD={},aGen=0,aVoices=[],aT=null,CIN=null,COUT=null;
  var AS=1;function aLvl(){return (ducked?AV*AD:AV)*AS;}
  function aCurves(){if(CIN)return;CIN=new Float32Array(64);COUT=new Float32Array(64);for(var i=0;i<64;i++){var x=i/63*Math.PI/2;CIN[i]=Math.sin(x);COUT[i]=Math.cos(x);}}
  function aLoad(n,cb){if(ABUF[n]){cb(ABUF[n]);return;}if(ALOAD[n]){ALOAD[n].push(cb);return;}ALOAD[n]=[cb];var done=function(b){var l=ALOAD[n]||[];ALOAD[n]=null;if(b){ABUF[n]=b;l.forEach(function(f){f(b);});}};
    fetch((AC.dir||"amb/")+n+".mp3"+(AC.v?"?v="+AC.v:"")).then(function(r){if(!r.ok)throw new Error(r.status);return r.arrayBuffer();}).then(function(ab){var pr=ctx.decodeAudioData(ab,function(b){done(b);},function(){done(null);});if(pr&&pr.catch)pr.catch(function(){});}).catch(function(){done(null);});}
  function aStop(fade){clearTimeout(aT);if(!ctx)return;var t=ctx.currentTime;aVoices.forEach(function(v){try{v.h.gain.setValueAtTime(1,t);v.h.gain.linearRampToValueAtTime(0,t+fade);}catch(e){}try{v.s.stop(t+fade+.05);}catch(e){}});aVoices=[];}
  function aStart(){if(!AC||!ctx||!on)return;aGen++;var my=aGen,n=ambName;aStop(1.6);if(!n)return;aCurves();
    aLoad(n,function(b){if(my!==aGen||!on)return;var TR=.15,seg=b.duration-2*TR,XF=Math.min(3,seg/4);
      (function spawn(when){if(my!==aGen||!on)return;when=Math.max(when,ctx.currentTime+.05);var s=ctx.createBufferSource(),g=ctx.createGain(),h=ctx.createGain();s.buffer=b;s.connect(g);g.connect(h);h.connect(ambG);
        g.gain.setValueCurveAtTime(CIN,when,XF);g.gain.setValueCurveAtTime(COUT,when+seg-XF,XF);s.start(when,TR,seg);
        var v={s:s,g:g,h:h};aVoices.push(v);s.onended=function(){var k=aVoices.indexOf(v);if(k>=0)aVoices.splice(k,1);try{s.disconnect();g.disconnect();h.disconnect();}catch(e){}};
        var next=when+seg-XF;aT=setTimeout(function(){spawn(next);},Math.max(0,(next-ctx.currentTime-1.5)*1000));})(ctx.currentTime+.05);});}
  function setOn(v){on=v;PREF.snd=v;savePref();if(btnS)btnS.setAttribute("aria-pressed",String(v));
    if(v){if(!ctx)init();ctx.resume();master.gain.setTargetAtTime(lvl(),ctx.currentTime,.5);ambG.gain.setTargetAtTime(aLvl(),ctx.currentTime,.5);applyMood();clearTimeout(timer);clearTimeout(tickT);phrase();tick();aStart();}
    else if(ctx){master.gain.setTargetAtTime(0,ctx.currentTime,.3);ambG.gain.setTargetAtTime(0,ctx.currentTime,.3);aGen++;aStop(.6);clearTimeout(timer);clearTimeout(tickT);}}
  if(btnS){btnS.addEventListener("click",function(){setOn(!on);});btnS.setAttribute("aria-pressed",String(!!PREF.snd));}
  if(PREF.snd){var once=function(){removeEventListener("pointerdown",once,true);removeEventListener("keydown",once,true);if(!on)setOn(true);};addEventListener("pointerdown",once,true);addEventListener("keydown",once,true);}
  return{duck:function(v){ducked=!!v;if(on&&ctx){master.gain.setTargetAtTime(lvl(),ctx.currentTime,v?.08:.6);ambG.gain.setTargetAtTime(aLvl(),ctx.currentTime,v?.25:.9);}},
    isOn:function(){return on;},ambScale:function(v){AS=v==null?1:v;if(on&&ctx&&ambG)ambG.gain.setTargetAtTime(aLvl(),ctx.currentTime,.5);},
    amb:function(n){n=n||"";if(n===ambName)return;ambName=n;if(on&&ctx)aStart();},
    ambFor:function(bg){return (AC&&AC.byBg&&AC.byBg[bg])||(AC&&AC.def)||"";},
    mood:function(m){if(!m)return;mood=m;applyMood();},
    sfx:function(type){if(!on||!ctx)return;var t=ctx.currentTime+.01;
      if(type==="page")rustle(t,.28,.22);
      else if(type==="ok"){bell(NOTES[4],t,.09,1.6);bell(NOTES[6],t+.11,.08,1.8);}
      else if(type==="no"){var o=ctx.createOscillator(),g=ctx.createGain();o.frequency.setValueAtTime(220,t);o.frequency.exponentialRampToValueAtTime(140,t+.14);g.gain.setValueAtTime(.08,t);g.gain.exponentialRampToValueAtTime(.0001,t+.2);o.connect(g);g.connect(master);o.start(t);o.stop(t+.22);}}};})();
/* 配音：固定台词用预先录好的自然人声（voice/*.mp3，每个人物可选两种音色）；
   带名字、带学生作答的台词和 AI 的回复没法预录，用设备自带语音兜底。设置面板照《岳阳楼记》。 */
function vhash(w,v,t){var h=0x811c9dc5,s2=w+"|"+v+"|"+t;for(var i=0;i<s2.length;i++){h^=s2.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0;}return ("0000000"+h.toString(16)).slice(-8);}
var VOICE=(function(){var tts=!!(window.speechSynthesis&&window.SpeechSynthesisUtterance),voices=[],btnV=document.getElementById("bVoice"),CL=(window.LESSON_VOICE||{keys:{}}),cur=null,seq=0;
  var V=Object.assign({on:true,rate:1,pick:{},dev:{},fb:true,ai:false,me:false},PREF.v||{});PREF.v=V;
  function sv(){PREF.v=V;savePref();}
  var MALE=/kangkang|yunxi|yunyang|yunjian|yunfeng|yunhao|yunze|li-?mu|male|男/i,FEMALE=/xiaoxiao|xiaoyi|xiaohan|xiaomo|huihui|yaoyao|tingting|meijia|lili|female|女/i;
  function load(){if(!tts)return;voices=speechSynthesis.getVoices().filter(function(v){return /^zh/i.test(v.lang);}).sort(function(a,b){return ((/natural|online/i.test(b.name))-(/natural|online/i.test(a.name)))||((/CN/i.test(b.lang))-(/CN/i.test(a.lang)));});}
  if(tts){load();if(speechSynthesis.addEventListener)speechSynthesis.addEventListener("voiceschanged",load);else speechSynthesis.onvoiceschanged=load;}
  function rec(w){var p=PEOPLE[w];return p.voices||[];}
  function choice(w){var r=rec(w);if(!r.length)return null;var id=V.pick[w];for(var i=0;i<r.length;i++)if(r[i].id===id)return r[i];return r[0];}
  function devPick(w){var name=V.dev[w];for(var i=0;i<voices.length;i++)if(voices[i].name===name)return voices[i];var c=choice(w),g=(c&&c.gender)||(PEOPLE[w].voice||{}).gender,re=g==="male"?MALE:FEMALE;for(var j=0;j<voices.length;j++)if(re.test(voices[j].name)&&/CN/i.test(voices[j].lang))return voices[j];for(var k=0;k<voices.length;k++)if(re.test(voices[k].name))return voices[k];return voices[0]||null;}
  var FIX=[[/……|…/g,"，"],[/——/g,"，"],[/[“”「」‘’《》（）()]/g," "]];
  function stop(){seq++;if(cur){try{cur.pause();}catch(e){}cur=null;}if(tts)speechSynthesis.cancel();SOUND.duck(false);}
  function device(w,text){if(!tts)return;load();var v=devPick(w);var t=String(text);FIX.forEach(function(f){t=t.replace(f[0],f[1]);});var u=new SpeechSynthesisUtterance(t),c=PEOPLE[w].voice||{};u.lang="zh-CN";if(v){u.voice=v;u.lang=v.lang;}u.pitch=c.pitch||1;u.rate=(c.rate||1)*V.rate;var my=seq;u.onstart=function(){SOUND.duck(true);};u.onend=u.onerror=function(){if(my===seq)SOUND.duck(false);};setTimeout(function(){if(my===seq)try{speechSynthesis.speak(u);}catch(e){}},60);}
  function clip(w,text){var c=choice(w);if(!c)return null;var k=vhash(w,c.id,text);return CL.keys[k]?k:null;}
  /* 11-24 老师：画面出来好久还没配音。每个环节一开始就预先下载这一环节的录音；播放被浏览器拦住时，学生下一次点击就补播 */var PRE={},PREN=[];function pre(key){if(PRE[key]||!key)return;var x=new Audio();x.preload="auto";x.src=(CL.dir||"voice/")+key+".mp3";try{x.load();}catch(e){}PRE[key]=x;PREN.push(key);if(PREN.length>40)delete PRE[PREN.shift()];}function prefetch(list){(list||[]).forEach(function(p){try{var k=clip(p[0],p[1]);if(k)pre(k);}catch(e){}});}function play(key,w,text,force){var my=seq,a=PRE[key]&&!PRE[key]._used?PRE[key]:new Audio((CL.dir||"voice/")+key+".mp3");a._used=true;delete PRE[key];a.playbackRate=V.rate;try{a.preservesPitch=true;}catch(e){}cur=a;SOUND.duck(true);
    a.onended=function(){a._done=true;if(cur===a){cur=null;SOUND.duck(false);}};a.onerror=function(){a._done=true;if(my===seq){cur=null;SOUND.duck(false);if(V.fb||force)device(w,text);}};
    var p=a.play();if(p&&p.catch)p.catch(function(err){if(err&&err.name==="NotAllowedError"&&my===seq){var re=function(){if(my===seq&&cur===a)a.play().catch(function(){});};document.addEventListener("pointerdown",re,{once:true,capture:true});return;}a._done=true;if(my===seq){SOUND.duck(false);}});}
  function say(w,text,kind,force){stop();if(!text||!(V.on||force))return;if(w==="me"&&!V.me&&!force)return;
    if(kind==="ai"){if(V.ai||force)device(w,text);return;}
    var k=clip(w,text)||(TPL[text]?clip(w,voiceText(TPL[text])):null);if(k){play(k,w,text,force);return;}(window.HORA.voiceMiss=window.HORA.voiceMiss||[]).push(w+"："+text);if(V.fb||force)device(w,text);}
  /* 设置面板 */
  var panelEl=null;
  function openPanel(){if(panelEl&&!panelEl.hidden){panelEl.hidden=true;return;}if(!panelEl){panelEl=el("div",{class:"chat vpanel",role:"dialog","aria-label":"配音设置"});document.body.append(panelEl);}load();
    var who=Object.keys(PEOPLE).filter(function(w){return !PEOPLE[w].extra&&(w!=="me"||rec("me").length);});function lbl(w){return PEOPLE[w].label||PEOPLE[w].name;}
    var h='<div class="chat-h"><b>配音设置</b><span class="sp"></span><button type="button" class="dbtn" data-x>关上</button></div><div class="chat-b vb">'+
      '<label class="row"><input type="checkbox" id="vOn"'+(V.on?" checked":"")+'> <b>开启配音</b></label>'+
      '<label class="vrow"><span class="vn">语速</span><input type="range" min="0.8" max="1.25" step="0.05" value="'+V.rate+'" id="vRate" aria-label="语速"><span class="vv" id="vRateV"></span></label>'+
      who.map(function(w){var r=rec(w);return '<div class="vrow"><span class="vn">'+esc(lbl(w))+'</span>'+(r.length?'<span class="seg" role="group" aria-label="'+esc(lbl(w))+'的音色">'+r.map(function(c){return '<button type="button" data-w="'+w+'" data-v="'+c.id+'" aria-pressed="'+(choice(w).id===c.id)+'">'+esc(c.name)+'</button>';}).join("")+'</span>':'<span class="note">设备语音</span>')+'<button type="button" class="dbtn" data-t="'+w+'">试听</button></div>';}).join("")+
      '<details class="vmore"><summary>设备语音（读带名字的话、AI 的回复）</summary><p class="note">课文里的台词是提前录好的。带你名字、带你作答的台词，还有 AI 现场的回复，没法提前录，只能用这台设备自带的语音读，会生硬一些。</p>'+
      '<label class="row"><input type="checkbox" id="vFb"'+(V.fb?" checked":"")+'> 读带名字、带作答的台词</label>'+
      '<label class="row"><input type="checkbox" id="vAi"'+(V.ai?" checked":"")+'> 也读 AI 的回复</label>'+
      '<label class="row"><input type="checkbox" id="vMe"'+(V.me?" checked":"")+'> 也读“我”的话</label>'+
      (tts&&voices.length?who.concat(["me"]).map(function(w){var dv=devPick(w);return '<div class="vrow"><span class="vn">'+esc(nameOf(w))+'</span><select data-d="'+w+'" aria-label="'+esc(nameOf(w))+'的设备音色">'+voices.map(function(v){return '<option value="'+esc(v.name)+'"'+(dv===v?" selected":"")+'>'+esc(v.name.replace(/Microsoft |Google |\(.*?\)/g,"").trim())+'</option>';}).join("")+'</select><button type="button" class="dbtn" data-dt="'+w+'">试听</button></div>';}).join("")+'<p class="note">名字里带 Natural 或 Online 的音色最自然（比如 Edge 浏览器里的晓晓、云希）。</p>':'<p class="note">这台设备上没有找到中文语音。</p>')+
      '</details></div>';
    panelEl.innerHTML=h;panelEl.hidden=false;
    function rv(){$("#vRateV",panelEl).textContent=(+V.rate).toFixed(2)+"×";}rv();
    $("[data-x]",panelEl).addEventListener("click",function(){panelEl.hidden=true;});
    $("#vOn",panelEl).addEventListener("change",function(e){V.on=e.target.checked;sv();paintBtn();if(!V.on)stop();});
    $("#vRate",panelEl).addEventListener("input",function(e){V.rate=+e.target.value;sv();rv();if(cur)cur.playbackRate=V.rate;});
    $$("[data-v]",panelEl).forEach(function(b){b.addEventListener("click",function(){var w=b.getAttribute("data-w");V.pick[w]=b.getAttribute("data-v");sv();$$('[data-w="'+w+'"]',panelEl).forEach(function(x){x.setAttribute("aria-pressed",String(x===b));});say(w,fill(PEOPLE[w].sample||"你好。"),null,true);});});
    $$("[data-t]",panelEl).forEach(function(b){b.addEventListener("click",function(){var w=b.getAttribute("data-t");say(w,fill(PEOPLE[w].sample||"你好。"),null,true);});});
    ["Fb","Ai","Me"].forEach(function(k){var x=$("#v"+k,panelEl);if(x)x.addEventListener("change",function(e){V[k.toLowerCase()]=e.target.checked;sv();});});
    $$("select[data-d]",panelEl).forEach(function(x){x.addEventListener("change",function(){V.dev[x.getAttribute("data-d")]=x.value;sv();});});
    $$("[data-dt]",panelEl).forEach(function(b){b.addEventListener("click",function(){stop();device(b.getAttribute("data-dt"),"这是设备自带的语音，用来读带名字的话和 AI 的回复。");});});}
  function paintBtn(){if(btnV){btnV.setAttribute("aria-pressed",String(!!V.on));btnV.textContent=V.on?"配音":"配音（关）";}}
  if(btnV){paintBtn();btnV.addEventListener("click",openPanel);}
  var WARM={};function warm(list){var ws=Object.keys(PEOPLE);list.forEach(function(t){if(!t||typeof t!=="string"||t.length<2)return;var tt=fill(t);ws.forEach(function(w){var k=clip(w,tt)||(TPL[tt]?clip(w,voiceText(TPL[tt])):null);if(k&&!WARM[k]){WARM[k]=1;try{fetch((CL.dir||"voice/")+k+".mp3").catch(function(){});}catch(e){}}});});}
  /* 等这句录音放完（还没开始播的也算在等）；最长 25 秒 */
  function wait(){var t0=Date.now();return new Promise(function(res){(function chk(){var b=(cur&&!cur.ended&&!cur._done)||(tts&&(speechSynthesis.speaking||speechSynthesis.pending));if(!b||Date.now()-t0>25000)return res();setTimeout(chk,120);})();});}
  return{say:say,prefetch:prefetch,stop:stop,wait:wait,warm:warm,dur:function(){return cur&&isFinite(cur.duration)&&cur.duration>0?cur.duration/(cur.playbackRate||1):0;},busy:function(){return !!(cur&&!cur.paused&&!cur.ended)||(tts&&speechSynthesis.speaking);}};})();

/* ================= 对话框 ================= */
var RUN={token:0};var CANCEL={};
var DLOG=[];
var SAYSEQ=0;var FULL=false;/* 11-08：字快速打完、“继续”马上出来，配音接着读；对听（FULL）仍等读完 */
/* 新的一句开始，上一句还没打完的字就停下（不然两句会在同一个框里来回闪） */
var SHOWNEXT=null;function say(txt,who,tok){who=who||lead();var shown=SHOWNEXT||txt;SHOWNEXT=null;var full=FULL;FULL=false;return new Promise(function(res,rej){if(tok!==RUN.token)return rej(CANCEL);var my=++SAYSEQ;
  SPEAKER=who;guestNote(who,shown);NOD[who]=performance.now()/1000;dWho.textContent=nameOf(who);dWho.style.background=inkOf(who);DLOG.push({who:who,text:shown});VOICE.say(who,txt);
  paraMention(shown);if(reduce){dTxt.textContent=shown;return VOICE.wait().then(function(){res();});}
  var i=0,skip=false;TALK=true;var k=function(){skip=true;};dTxt.addEventListener("click",k,{once:true});
  (function step(){if(tok!==RUN.token){TALK=false;return rej(CANCEL);}if(my!==SAYSEQ){dTxt.removeEventListener("click",k);return res();}if(skip||i>=shown.length){dTxt.textContent=shown;dTxt.removeEventListener("click",k);if(skip){TALK=false;return res();}var k2=function(){skip=true;};dTxt.addEventListener("click",k2,{once:true});/* 11-18 平板反馈：打字很快就打完了，录音还没读完，下一步一开口就把它切断。现在一律等录音读完（录音没播放就不等） */var wv=Promise.all([VOICE.wait(),new Promise(function(r){setTimeout(r,350);})]);var gone=setInterval(function(){if(skip||my!==SAYSEQ||tok!==RUN.token){clearInterval(gone);if(skip&&my===SAYSEQ)VOICE.stop();fin();}},100);function fin(){if(fin.d)return;fin.d=1;clearInterval(gone);dTxt.removeEventListener("click",k2);TALK=false;if(tok!==RUN.token)return rej(CANCEL);res();}wv.then(fin);return;}i++;dTxt.textContent=shown.slice(0,i);var vd=VOICE.dur();
    setTimeout(step,full&&vd?Math.min(24,Math.max(12,vd*1000*.5/shown.length)):/[。！？]/.test(shown[i-1])?70:/[，；：、]/.test(shown[i-1])?35:14);})();});}
/* 讲到“第几段”：原文里那几段加框，其余变淡；连着两句不再提段落就撤掉 */
var PMASK=0;function paraNums(t){var out=[];String(t).replace(/第([0-9０-９、和到至\-–~]+)段/g,function(m,g){var a=g.replace(/[０-９]/g,function(c){return String.fromCharCode(c.charCodeAt(0)-65248);});var r=a.match(/^(\d+)[到至\-–~](\d+)$/);if(r){for(var x=+r[1];x<=+r[2]&&x-r[1]<20;x++)out.push(x);}else a.split(/[、和]/).forEach(function(x){if(/^\d+$/.test(x))out.push(+x);});});return out;}
function unmaskParas(){PMASK=0;rbody.classList.remove("pmask");$$("p.pfocus",rbody).forEach(function(p){p.classList.remove("pfocus");});}
function maskParas(ns){var ps=ns.map(function(n){return $('p[data-p="'+(n-1)+'"]',rbody);}).filter(Boolean);if(!ps.length)return false;$$("p.pfocus",rbody).forEach(function(p){p.classList.remove("pfocus");});ps.forEach(function(p){p.classList.add("pfocus");if(p.classList.contains("struck")){var k=+p.dataset.p,x;for(var d=-1;d<=1;d+=2){var j=k+d;while((x=$('p[data-p="'+j+'"]',rbody))&&x.classList.contains("struck"))j+=d;if(x)x.classList.add("pfocus");}}});rbody.classList.add("pmask");PMASK=1;if(!rbody.querySelector("mark.qflag,mark.wd.hot"))ps[0].scrollIntoView({block:"center",behavior:reduce?"auto":"smooth"});return true;}
function quoteParas(t){var out=[];(String(t).match(/“([^”]{4,})”/g)||[]).forEach(function(q){q=q.slice(1,-1).replace(/^[…\.]+/,"");var parts=q.split(/[：:，。；！？]/).filter(function(x){return x.length>=4;});parts.forEach(function(seg){$$("p[data-p]",rbody).forEach(function(pe){if(pe.textContent.indexOf(seg)>=0){var n=+pe.dataset.p+1;if(out.indexOf(n)<0)out.push(n);}});});});return out;}
function mentionNums(t){var ns=paraNums(t);if(ns.length)quoteParas(t).forEach(function(n){if(ns.indexOf(n)<0)ns.push(n);});else{var qs=quoteParas(t);if(qs.length&&qs.length<=3)ns=qs;}return ns;}
function paraMention(t){if(R.mode==="pick"||R.mode==="mark")return;var ns=mentionNums(t);if(ns.length&&maskParas(ns))return;if(PMASK&&++PMASK>2)unmaskParas();}
function sayQ(txt,who,tok){say(txt,who,tok).catch(function(){});}
/* 一段话说完，等学生点“继续”再往下（下一步本来就是“继续”按钮时不重复） */
var NEXT="end";
function line(txt,who,tok){return say(txt,who,tok).then(function(){if(NEXT==="next")return;return next("继续",tok,true);});}
function logMe(txt){DLOG.push({who:"me",text:txt});}
function clearTask(){task.innerHTML="";task.classList.remove("plain","ask");}
function btn(label){return el("button",{class:"btn",type:"button",text:label});}
var contKey=null;
function next(label,tok,keep){return new Promise(function(res,rej){task.classList.remove("ask");bCont.hidden=false;bCont.textContent=(label||"继续")+" ▸";bCont.focus({preventScroll:true});
  function go(){if(tok!==RUN.token)return rej(CANCEL);if(bCont.disabled)return;SOUND.sfx("page");VOICE.stop();bCont.hidden=true;bCont.onclick=null;removeEventListener("keydown",contKey);contKey=null;if(!keep)clearTask();res();}
  if(contKey)removeEventListener("keydown",contKey);
  contKey=function(e){if((e.key==="Enter"||e.key===" ")&&!/TEXTAREA|INPUT|SELECT|BUTTON/.test(document.activeElement.tagName)){e.preventDefault();go();}};
  bCont.onclick=go;addEventListener("keydown",contKey);});}
function pickSent(label,tok,check){return new Promise(function(res,rej){setMode("pick",label);R.onPick=function(id){if(tok!==RUN.token){R.onPick=null;return rej(CANCEL);}flashSent(id);var ok=check?check(id):true;if(ok===true){R.onPick=null;setMode("none");closeReaderIfNarrow();res(id);}else if(typeof ok==="function"){ok(id);}};});}
function pickMulti(label,tok,preset,okLabel){return new Promise(function(res,rej){var sel=(preset||[]).slice();R.picks={};sel.forEach(function(i){R.picks[i]=1;});paintMarks();setMode("pick",label);
  var ok=el("button",{type:"button"});rmode.append(ok);
  function upd(){ok.textContent=(okLabel||"就是这些")+(sel.length?"（已选 "+sel.length+" 句）":"");ok.disabled=!sel.length;}upd();
  R.onPick=function(id){if(tok!==RUN.token){R.onPick=null;return rej(CANCEL);}var k=sel.indexOf(id);if(k>=0)sel.splice(k,1);else{sel.push(id);flashSent(id);}R.picks={};sel.forEach(function(i){R.picks[i]=1;});paintMarks();upd();};
  ok.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);if(!sel.length)return;R.onPick=null;setMode("none");closeReaderIfNarrow();res(sel.sort(function(a,b){return a-b;}));});});}
function sleepTick(ms){return new Promise(function(r){setTimeout(r,reduce?10:ms);});}
function textBox(id,rows,ph,val){var ta=el("textarea",{id:id,rows:String(rows||3),placeholder:ph||""});ta.value=val||"";return ta;}
function inPara(id,paras){return paras.indexOf(SENT[id].p)>=0;}
var QP=null,LOC=null,LOCK={};
/* 11-10 定位：题目写 paras:[段落号…] 亮出这几段，hl:["词或句"…] 把含这些词的句子标出来、词加底色。
   换到下一道题（mc/input/frame/pick/focus/read/layering/text）时清掉。pick 只标不遮（找句子要自己找）。 */
var LOCNEW={mc:1,input:1,frame:1,pick:1,focus:1,read:1,layering:1,text:1,listen:1,ask:1};
function clearLoc(){$$("mark.loc",rbody).forEach(function(m){m.replaceWith(document.createTextNode(m.textContent));});rbody.normalize();Object.keys(LOCK).forEach(function(k){delete R.keys[k];});LOCK={};paintMarks();}
function markWords(ws,ns){var ps=$$("p[data-p]",rbody).filter(function(p){return !ns||!ns.length||ns.indexOf(+p.dataset.p+1)>=0;});
  ws.forEach(function(w){ps.forEach(function(p){var walk=document.createTreeWalker(p,NodeFilter.SHOW_TEXT),n,hits=[];while((n=walk.nextNode())){if(n.parentNode.closest&&n.parentNode.closest("mark.loc"))continue;var i=n.nodeValue.indexOf(w);if(i>=0)hits.push([n,i]);}
    hits.forEach(function(h){var r=document.createRange();r.setStart(h[0],h[1]);r.setEnd(h[0],h[1]+w.length);var m=el("mark",{class:"loc"});try{r.surroundContents(m);}catch(e){}});});
    SENT.forEach(function(x){if(x.t.indexOf(w)>=0&&(!ns||!ns.length||ns.indexOf(x.p+1)>=0)&&!R.keys[x.id]){R.keys[x.id]=1;LOCK[x.id]=1;}});});
  paintMarks();var f=rbody.querySelector("mark.loc");if(f)try{f.scrollIntoView({block:"center",behavior:reduce?"auto":"smooth"});}catch(e){}}
function locStep(s){if(LOCNEW[s.t]&&(LOC||Object.keys(LOCK).length))clearLoc();LOC=null;if(!s.paras&&!s.hl)return;LOC={paras:s.paras||null,hl:s.hl?(Array.isArray(s.hl)?s.hl:[s.hl]):null};
  if(s.t==="pick")return;
  if(s.paras)maskParas(s.paras);if(isNarrow())openReader();}
function showLoc(){if(LOC&&LOC.hl&&!rbody.querySelector("mark.loc"))markWords(LOC.hl,LOC.paras);}
/* 11-23 q(text,plain)：plain＝只是展示的标题（lines），不加“请你回答”红框 */
function q(text,plain){var t=fill(text),qp=QP||(LOC&&LOC.paras);QP=null;setTimeout(function(){if(!plain)task.classList.add("ask");var ns=qp||(LOC&&LOC.hl?[]:mentionNums(t));if(ns.length)maskParas(ns);(function(){var sp=task;while(sp&&sp!==document.body){var cs=getComputedStyle(sp);if(/(auto|scroll)/.test(cs.overflowY)&&sp.scrollHeight>sp.clientHeight){sp.scrollTop=0;break;}sp=sp.parentElement;}})();try{task.scrollIntoView({block:"nearest",behavior:reduce?"auto":"smooth"});}catch(e){}},0);return el("div",{class:"task-q",text:t});}

/* ================= 步骤类型 ================= */
var H={};
/* 一句台词的几个版本：textBy＝按学生选的伴学（qingxian／changge）；textIf＝按之前某一题的选择 {key, map:{值:台词}, other} */
function variant(s,f){var by=s[f+"By"];if(by&&by[myBuddy().who])return by[myBuddy().who];var ci=s[f+"If"];if(ci){var v=get(ci.key);if(v!=null&&ci.map[v]!=null)return ci.map[v];if(ci.other!=null)return ci.other;}return s[f];}
var NOWAIT={next:1,input:1,choose:1,independent:1,markHeard:1,layering:1,clear:1,mc:1,findWord:1,frame:1};
/* 11-12 自己说出答案（字词意思、写法名称）：{t:"ask",who,q,ctx:"原句",hl:"要标出的字",accept:["可接受的说法"...],hints:["第一次错的提示","第二次错的提示"],choices:[{text,ok,reply}],ans:"标准答案",reply:"答对后说的话",obs,key,paras}
 * 先自己写 → 错了只给提示（不给答案）→ 提示用完还不对，给几个选项选 → 选对了才讲明白。 */
/* 11-22 默写错字：整句对了、只有一两个字写错（如把“暝”写成“瞑”），直接指出是哪个字，不再提示“回到第几句”，也不算进“看提示/选答案”的次数（各最多两次）。 */
function askTypoOn(s){return s.typo!=null?!!s.typo:!!((s.obs&&s.obs.skill==="默写")||/默写/.test(String(s.q||"")));}
function askTypo(nv,acc){var best=null;(acc||[]).forEach(function(a){var na=String(a).replace(/[\s，。、；：！？“”‘’"'（）()……\.,!?]/g,"");if(na.length<4||nv.length<na.length)return;for(var o=0;o+na.length<=nv.length;o++){var bad=[];for(var i=0;i<na.length;i++){if(nv[o+i]!==na[i])bad.push(nv[o+i]);if(bad.length>2)break;}if(bad.length&&bad.length<=2&&bad.length*4<=na.length&&(!best||bad.length<best.length))best=bad;}});return best;}
H.ask=function(s,tok){var fbWho=s.feedbackWho||lead();var pre=s.say?say(fill(s.say),s.who,tok):Promise.resolve();
  return pre.then(function(){return new Promise(function(res,rej){clearTask();keepQ();if(s.paras)QP=s.paras;task.append(q(s.q));
    if(s.ctx){var cx=el("div",{class:"ask-ctx"});var parts=s.hl?String(s.ctx).split(s.hl):[s.ctx];parts.forEach(function(pt,i){cx.append(document.createTextNode(pt));if(i<parts.length-1)cx.append(el("mark",{text:s.hl}));});task.append(cx);}
    var inp=el("input",{type:"text",class:"ask-in",autocomplete:"off",placeholder:s.ph||"写下你的答案",id:"in-ask-"+(s.obs?s.obs.id:"x")});var go=btn("确定");var row=el("div",{class:"orow"},[inp,go]);task.append(row);
    var typo=0,miss=0,done=false,chBox=null;
    function norm(v){return String(v).replace(/[\s，。、；：！？“”‘’"'（）()……\.,!?]/g,"");}
    function finish(v,how){if(done)return;done=true;var tn0=task.querySelector(".typonote");if(tn0)tn0.remove();inp.disabled=true;go.disabled=true;if(chBox)$$("button",chBox).forEach(function(x){x.disabled=true;});task.classList.remove("ask");SOUND.sfx("ok");
      logStep(s.obs,{answer:v+(how?"（"+how+"）":"")});logMe(v);if(s.key)set(s.key,v);commit();showLoc();
      if(s.note!==false&&(s.paras||s.hl))task.append(typeof s.hl==="string"&&!s.note?noteChip({note:"在“"+s.hl+"”旁边写："+(s.ans||v)},{}):noteChip(s,{text:s.ans||v}));
      var r=s.reply||(s.ans?"对。"+s.ans:"对。");say(fill(r),s.who||fbWho,tok).then(function(){res();},function(){});}
    function showChoices(){if(chBox||!s.choices)return false;chBox=el("div",{class:"mc"});var ord=s.choices.map(function(c,i){return i;});for(var z=ord.length-1;z>0;z--){var r=Math.floor(Math.random()*(z+1)),tz=ord[z];ord[z]=ord[r];ord[r]=tz;}
      ord.forEach(function(i){var c=s.choices[i];var b=el("button",{class:"mco",type:"button",text:fill(c.text)});b.addEventListener("click",function(){if(tok!==RUN.token||done)return;logStep(s.obs,{try:1});
        if(c.ok){b.classList.add("ok");finish(fill(c.text),"选的");}else{b.classList.add("no");b.disabled=true;SOUND.sfx("no");logStep(s.obs,{miss:"c"+i});sayQ(fill(c.reply||"再回到原句读一读。"),fbWho,tok);}});chBox.append(b);});
      task.append(el("p",{class:"note",text:"从下面选一个："}),chBox);return true;}
    function check(){if(tok!==RUN.token)return rej(CANCEL);if(done)return;var v=inp.value.trim();if(norm(v).length<1){inp.focus();return;}logStep(s.obs,{try:1});
      var nv=norm(v);if((nv.match(/[\u4e00-\u9fa5]/g)||[]).length<2){sayQ("用中文写出意思，至少写两个字。",fbWho,tok);inp.select();return;}if(!(s.reject||[]).some(function(a){return nv.indexOf(norm(a))>=0;})&&(s.accept||[]).some(function(a){return nv.indexOf(norm(a))>=0;})){finish(v);return;}
      var bad=(askTypoOn(s)&&!(s.reject||[]).some(function(a){return nv.indexOf(norm(a))>=0;}))?askTypo(nv,s.accept):null;var tn=task.querySelector(".typonote");if(bad){if(!tn){tn=el("p",{class:"note typonote"});inp.parentNode.after?inp.parentNode.after(tn):task.append(tn);}tn.textContent="✗ 写错的字："+bad.join("、")+"　对照原文，看清偏旁再写";typo++;if(typo<=2){logStep(s.obs,{miss:"typo"});SOUND.sfx("no");sayQ(typo===1?"句子找对了，有字写错了。对照原文，看清偏旁，再写一遍。":"还是那个字。把原文里的字和你写的比一比，再写。",fbWho,tok);inp.focus();return;}}else if(tn)tn.remove();
      logStep(s.obs,{miss:"h"+Math.min(miss,2)});SOUND.sfx("no");var h=(s.hints||[])[miss];miss++;
      if(h){sayQ(fill(h),fbWho,tok);inp.select();return;}
      if(showChoices()){sayQ("不着急，从这几个里选一选。",fbWho,tok);return;}
      finish(s.ans||v,"看了答案");}
    go.addEventListener("click",check);inp.addEventListener("keydown",function(e){if(e.key==="Enter"&&!e.isComposing){e.preventDefault();check();}});setTimeout(function(){try{inp.focus({preventScroll:true});}catch(e){}},60);
  });}).then(function(){if(s.wait===false)return;return next(s.next||"继续",tok);});};

H.todo=function(s,tok){var card=el("div",{class:"todocard"},[el("b",{text:s.icon||"✍"}),el("span",{text:fill(s.card||s.text)})]);task.append(card);try{card.scrollIntoView({block:"nearest",behavior:reduce?"auto":"smooth"});}catch(e){}
  return say(fill(s.text),s.who,tok).then(function(){return next(s.btn||"做好了",tok,true);}).then(function(){card.classList.add("done");});};
H.say=function(s,tok){var nx=NEXT;if(s.show)SHOWNEXT=fill(s.show);return say(fill(variant(s,"text")),s.who,tok).then(function(){if(s.wait===false||NOWAIT[nx])return;return next(s.next||"继续",tok,true);});};
H.me=function(s,tok){return line(fill(s.text),"me",tok);};
H.next=function(s,tok){return next(fill(s.label),tok,s.keep);};
H.cover=function(s){document.body.classList.toggle("cover-text",!!s.on);return Promise.resolve();};
H.sleep=function(s){return sleepTick(s.ms||500);};
H.clear=function(){clearTask();return Promise.resolve();};
/* 引一段（同学的作文等）：下一道题清屏后还留着，放在题目上面 */
var KEEPQ=null;function keepQ(){if(KEEPQ){task.append(KEEPQ);KEEPQ=null;}}
H.quote=function(s){clearTask();var qb=el("blockquote",{class:"quote",text:s.para!=null?PARAS[s.para]:fill(s.text)});KEEPQ=s.keep===false?null:qb;task.append(qb);return Promise.resolve();};

H.name=function(s,tok){if(!S.data.name&&BK.mode==="sheet"&&(BK.me||BK.tpw))S.data.name=BK.me?BK.me.name:"老师";if(S.data.name){if(S.data.greeted)return say(fill(s.back),s.who,tok);S.data.greeted=1;save();return line(fill(s.greet),s.who,tok);}
  return say(s.ask,s.who,tok).then(function(){return new Promise(function(res,rej){clearTask();var inp=el("input",{type:"text",id:"in-name",placeholder:"写你的名字或昵称",autocomplete:"off"});var b=btn("说出来");task.append(q(s.ask),el("div",{class:"field"},[inp]),el("div",{class:"row"},[b]));inp.focus();function go(){if(tok!==RUN.token)return rej(CANCEL);var v=inp.value.trim();if(!v){inp.focus();return;}S.data.name=v;S.data.greeted=1;commit();refreshMe();clearTask();res();}b.addEventListener("click",go);inp.addEventListener("keydown",function(e){if(e.key==="Enter")go();});});})
  .then(function(){logMe(fill("我叫{name}。"));return line(fill(s.greet),s.who,tok);});};

H.input=function(s,tok){return new Promise(function(res,rej){clearTask();if(s.q)task.append(q(s.q));if(s.banner)task.append(el("div",{class:"banner",html:fill(s.banner)}));var ta=textBox("in-"+s.key.replace(/\./g,"-"),s.rows,fill(s.ph),get(s.key)||(s.init?get(s.init):null));var b=btn(s.button||"写好了");task.append(el("div",{class:"field"},[ta]),el("div",{class:"row"},[b]));if(s.nopaste){var np=el("p",{class:"banner",text:"这一题要自己一个字一个字写，不能粘贴。"});np.hidden=true;ta.parentNode.after(np);["paste","drop"].forEach(function(ev){ta.addEventListener(ev,function(e){e.preventDefault();np.hidden=false;});});}ta.focus();var nudged=false;
  b.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);var v=ta.value.trim();if(!v){ta.focus();return;}if(s.needWords){var hit=s.needWords.list.filter(function(w){return v.indexOf(w)>=0;});if(hit.length<(s.needWords.n||1)){logStep(s.obs,{miss:"words"});sayQ(fill(s.needWords.text),s.who||coach(),tok);return;}}
    if(s.hard&&s.min&&v.replace(/\s/g,"").length<s.min){logStep(s.obs,{miss:"short"});sayQ(fill(s.short||"再多写一些。"),s.who||coach(),tok);return;}
    if(s.min&&v.replace(/\s/g,"").length<s.min&&!nudged){nudged=true;sayQ(fill(s.short||"再多写一些。"),s.who||coach(),tok);return;}
    if(s.requireEnd&&!new RegExp(s.requireEnd.re).test(v)&&!nudged){nudged=true;logStep(s.obs,{miss:"noEnd"});sayQ(s.requireEnd.text,s.requireEnd.who||coach(),tok);return;}
    set(s.key,v);logStep(s.obs,{try:1,answer:v});commit();res(v);});})
  .then(function(v){if(s.echo!==false)logMe(v);if(!s.replies)return;for(var i=0;i<s.replies.length;i++){var r=s.replies[i];if(!r.re||new RegExp(r.re).test(v))return line(fill(r.text),r.who||s.who,tok);}});};

H.quoteOrPick=function(s,tok){var v=get(s.from)||"";var hits=findQuotedAll(v);
  return say(hits.length?s.hitText:s.askText,s.who,tok).then(function(){clearTask();task.append(q(s.task||s.pickLabel),el("p",{class:"note",text:"在左边原文里点句子；点错了再点一下就取消。选好了按原文上方的按钮。"}));return pickMulti(s.pickLabel,tok,hits,s.okLabel);})
  .then(function(ids){var t=joinSents(ids);clearTask();R.keys={};ids.forEach(function(i){R.keys[i]=1;});R.picks={};paintMarks();set(s.key,t);logStep(s.obs,{try:1,answer:(ids.length>1?"（"+ids.length+"句）":"")+t});commit();return line(s.doneText,s.who,tok);});};

function pickAnsId(s){var A=s.accept||{},hs=A.has?[].concat(A.has):null;for(var a=0;a<(A.paras||[]).length;a++){var ids=PSENT[A.paras[a]]||[];for(var j=0;j<ids.length;j++){if(!hs||hs.some(function(h){return SENT[ids[j]].t.indexOf(h)>=0;}))return ids[j];}}return null;}
H.pick=function(s,tok){var other=0,pkN=0,pkRv=false;var fbWho=s.feedbackWho||coach();return say(fill(s.ask),s.who,tok).then(function(){clearTask();task.append(q(s.task||s.label),el("p",{class:"note",text:"在左边原文里点一句。"}));return pickSent(s.label,tok,function(id){logStep(s.obs,{try:1});
    if(inPara(id,s.accept.paras)&&(!s.accept.has||[].concat(s.accept.has).some(function(h){return SENT[id].t.indexOf(h)>=0;}))){SOUND.sfx("ok");return true;}
    var t=SENT[id].t,ms=s.misses||[];for(var i=0;i<ms.length;i++){var m=ms[i];if((m.has&&t.indexOf(m.has)>=0)||(m.paras&&m.paras.indexOf(SENT[id].p)>=0)){if(++pkN>=2&&pickAnsId(s)!=null){SOUND.sfx("no");logStep(s.obs,{miss:m.id});pkRv=true;return true;}return function(){SOUND.sfx("no");logStep(s.obs,{miss:m.id});sayQ(m.text,fbWho,tok);};}}
    if(++pkN>=2&&pickAnsId(s)!=null){SOUND.sfx("no");logStep(s.obs,{miss:"other"});pkRv=true;return true;}
    return function(){SOUND.sfx("no");logStep(s.obs,{miss:"other"});var fb=s.fallback||["不是这一句，再找找。"];sayQ(fb[Math.min(other,fb.length-1)],fbWho,tok);other++;};});})
  .then(function(id){var rv=pkRv;if(rv){var cid=pickAnsId(s);if(cid!=null)id=cid;}clearTask();logStep(s.obs,{answer:(rv?"（两次没找对，看了答案）":"")+SENT[id].t});commit();if(rv){R.keys[id]=1;paintMarks();try{flashSent(id);}catch(e){}task.append(el("p",{class:"note mcrev",text:"两次都没找对。正确的是这一句：“"+SENT[id].t+"”。这道题记作答错。"}));if(!s.okText)return line("两次都没找对。原文里亮起来的这一句，就是答案。",s.okWho||s.who,tok);}if(s.light!==false){if(!s.keepKeys)R.keys={};s.accept.paras.forEach(function(p){PSENT[p].forEach(function(i){if(!s.accept.has||[].concat(s.accept.has).some(function(h){return SENT[i].t.indexOf(h)>=0;}))R.keys[i]=1;});});paintMarks();}if(s.quote)task.append(el("blockquote",{class:"quote",text:PARAS[s.accept.paras[0]]}));if(s.okText)return line(fill(s.okText),s.okWho||s.who,tok);});};

H.choose=function(s,tok){return new Promise(function(res,rej){clearTask();if(s.q)task.append(q(s.q));var row=el("div",{class:"objs"});var cur=get(s.key)||"";var inp=el("input",{type:"text",id:"in-"+s.key.replace(/\./g,"-"),placeholder:s.ph||"也可以自己写一样",autocomplete:"off"});inp.value=s.options.indexOf(cur)<0?cur:"";var chosen=cur;
  s.options.forEach(function(o){var b=el("button",{class:"obj",type:"button","aria-pressed":String(o===chosen),text:o});b.addEventListener("click",function(){chosen=o;inp.value="";$$(".obj",row).forEach(function(x){x.setAttribute("aria-pressed",String(x===b));});});row.append(b);});
  inp.addEventListener("input",function(){if(inp.value.trim()){chosen=inp.value.trim();$$(".obj",row).forEach(function(x){x.setAttribute("aria-pressed","false");});}});
  var g=btn(s.button||"就它了");task.append(row,el("div",{class:"field"},[inp]),el("div",{class:"row"},[g]));
  g.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);if(!chosen){inp.focus();return;}set(s.key,chosen);logStep(s.obs,{answer:chosen});commit();clearTask();res();});})
  .then(function(){logMe(fill(s.echo||"就选{"+s.key+"}吧。"));});};

/* 课上独立作答：不提示、不能聊、交了不能改；可填多处，点句子加进格子、再点拿掉 */
H.independent=function(s,tok){app.classList.add("hush");bChat.disabled=true;bChat.title="独立作答时不能聊";
  return new Promise(function(res,rej){clearTask();setMode("pick",s.pickHint);
  var card=el("div",{},[el("span",{class:"tag",text:s.tag}),q(s.task)]);
  var groupsBox=el("div",{class:"groups"});var G=[];var focus=null;var maxG=s.max||1;
  var dr=get(s.key+".draft");var saved=(dr&&dr.items)||[{}];
  function keep(){set(s.key+".draft",{items:G.map(function(g){var o={};g.F.forEach(function(x){o[x.f.k]=x.ta.value;o[x.f.k+"_ids"]=x.ids;});return o;})});save();}
  function paintSel(){R.picks={};if(focus)focus.ids.forEach(function(i){R.picks[i]=1;});paintMarks();}
  function label(n){return fill(s.groupLabel||"第 {n} 处",{n:n});}
  function addGroup(val){var gi=G.length;var g={F:[]};var box=el("div",{class:"grp"});var h=el("div",{class:"grp-h"},[el("b",{text:label(gi+1)})]);
    if(gi>0){var rm=el("button",{class:"ghost",type:"button",text:"删掉这一处"});rm.addEventListener("click",function(){G.splice(G.indexOf(g),1);box.remove();if(focus&&g.F.indexOf(focus)>=0)focus=null;$$(".grp-h b",groupsBox).forEach(function(b,k){b.textContent=label(k+1);});keep();paintSel();addB.hidden=G.length>=maxG;});h.append(rm);}
    box.append(h);
    s.fields.forEach(function(f){var ta=textBox("in-"+s.key+"-"+gi+"-"+f.k,f.rows||2,f.ph,(val||{})[f.k]);var x={f:f,ta:ta,ids:((val||{})[f.k+"_ids"]||[]).slice(),edited:false};
      ta.addEventListener("focus",function(){focus=f.pickable?x:null;paintSel();});
      ta.addEventListener("input",function(){if(f.pickable&&ta.value!==joinSents(x.ids))x.edited=true;keep();});
      if(f.pickable&&ta.value&&ta.value!==joinSents(x.ids))x.edited=true;
      g.F.push(x);box.append(el("div",{class:"field"},[el("span",{class:"lab",text:f.label}),ta]));});
    G.push(g);groupsBox.append(box);return g;}
  saved.forEach(function(v){addGroup(v);});
  var addB=el("button",{class:"ghost",type:"button",text:s.addLabel||"再找一处"});addB.hidden=G.length>=maxG;
  addB.addEventListener("click",function(){var g=addGroup({});addB.hidden=G.length>=maxG;keep();g.F[0].ta.focus();});
  R.onPick=function(id){if(tok!==RUN.token)return;
    var x=focus;if(!x){var last=G[G.length-1];x=last.F.filter(function(y){return y.f.pickable&&!y.ta.value.trim();})[0]||last.F.filter(function(y){return y.f.pickable;}).pop();focus=x;}
    var k=x.ids.indexOf(id);if(k>=0)x.ids.splice(k,1);else{x.ids.push(id);flashSent(id);}
    if(x.edited&&k<0){x.ta.value=(x.ta.value.trim()+SENT[id].t);}else{x.ta.value=joinSents(x.ids);x.edited=false;}
    keep();paintSel();};
  var sub=btn("交卷");var box=el("div",{class:"row"},[sub,addB]);task.append(card,groupsBox,box);
  if(!online())task.append(el("p",{class:"note",text:"这台设备没有连上老师那边，作答只存在这台设备上。交卷后，打开“"+L.notebook.button+"”给老师看。"}));
  var nudged=false;
  sub.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);
    for(var a=0;a<G.length;a++){var e=G[a].F.filter(function(x){return !x.ta.value.trim();})[0];if(e){e.ta.focus();return;}}
    if(s.fewNote&&G.length<(s.want||1)&&!nudged&&G.length<maxG){nudged=true;task.insertBefore(el("p",{class:"banner",text:s.fewNote}),box);return;}
    var cf=el("div",{class:"row"});box.replaceWith(cf);var y=btn("确定交"),n=el("button",{class:"ghost",type:"button",text:"再看看"});var shareBox=null;if(s.share){shareBox=el("input",{type:"checkbox",id:"in-share"});shareBox.checked=true;}
    cf.append(el("div",{class:"confirm"},[el("span",{text:"一共 "+G.length+" 处。交了就不能再改了。确定交吗？"}),shareBox?el("label",{class:"row note",style:"gap:6px"},[shareBox,s.share]):null,el("div",{class:"row"},[y,n])]));
    n.addEventListener("click",function(){cf.replaceWith(box);});
    y.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);var items=G.map(function(g){var o={};g.F.forEach(function(x){o[x.f.k]=x.ta.value.trim();});return o;});
      set(s.key+".items",items);set(s.key+".at",new Date().toISOString());del(s.key+".draft");set(s.key+".shared",!!(shareBox&&shareBox.checked));
      if(shareBox&&shareBox.checked)BK.share(s.key,items);
      logStep(s.obs,{try:1,answer:items.map(function(o,k){return label(k+1)+"\n"+s.fields.map(function(f){return "  "+f.label+"："+o[f.k];}).join("\n");}).join("\n")});
      commit();R.onPick=null;R.picks={};paintMarks();setMode("none");clearTask();res();});});})
  .then(function(){app.classList.remove("hush");bChat.disabled=false;bChat.title="";},function(e){app.classList.remove("hush");bChat.disabled=false;throw e;});};

H.markHeard=function(s,tok){return new Promise(function(res,rej){clearTask();R.marks={};(get(s.key)||[]).forEach(function(i){R.marks[i]=1;});paintMarks();setMode("mark",s.label);var cnt=el("p",{class:"note"});
  function upd(){var n=Object.keys(R.marks).length;cnt.textContent=n?"你点亮了 "+n+" 句。":"还没有点亮。";}upd();
  R.onMark=function(){set(s.key,Object.keys(R.marks).map(Number));save();upd();};
  var b=btn(s.button||"听完了");task.append(q(s.q||s.label),cnt,el("div",{class:"row"},[b]));
  b.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);R.onMark=null;setMode("none");logStep(s.obs,{answer:"点亮了 "+Object.keys(R.marks).length+" 句"});commit();clearTask();res();});});};

function layersFrom(cuts){var arr=Object.keys(cuts).map(Number).sort(function(a,b){return a-b;});var Ls=[],st=0;arr.forEach(function(c){Ls.push([st,c]);st=c+1;});Ls.push([st,PARAS.length-1]);return Ls;}
function rng(r){return "第 "+(r[0]+1)+(r[1]>r[0]?"–"+(r[1]+1):"")+" 段";}
H.layering=function(s,tok){var who=s.feedbackWho||coach();return new Promise(function(res,rej){clearTask();R.cuts={};(get(s.key+".cuts")||[]).forEach(function(c){R.cuts[c]=1;});var info=get(s.key+".layers")||[];var active=0,pi=0;
  var stairs=el("div",{class:"stairs"+(s.flat?" flat":"")});var keyMode=null;var doneB=btn(s.button||"我分好了");var tries=0;
  task.append(q(s.q),stairs,el("div",{class:"row"},[doneB]));var cutLabel=s.cutLabel||"在两段之间点“在这里分层”；再点一次就合上";setMode("cut",cutLabel);if(s.flat){$$(".gap button",rbody).forEach(function(b){b.textContent="在这里分开";});rbody.scrollTop=0;}
  function LS(){return layersFrom(R.cuts);}
  function render(){var ls=LS();while(info.length<ls.length)info.push({sum:"",key:""});info.length=ls.length;stairs.innerHTML="";
    ls.forEach(function(r,i){var st=el("div",{class:"step"+(i===active?" act-on":""),style:"--i:"+i});var inp=el("input",{type:"text",id:"in-layer-"+i,placeholder:s.flat?"第 "+(i+1)+" 部分：谁＋做了什么？写一句完整的话":"第 "+(i+1)+" 层说了什么？一句话",value:info[i].sum||""});
      inp.addEventListener("focus",function(){if(active!==i){active=i;$$(".step",stairs).forEach(function(x,k){x.classList.toggle("act-on",k===i);});if(s.prompts)sayQ(s.prompts[pi++%s.prompts.length],who,tok);}});
      inp.addEventListener("input",function(){info[i].sum=inp.value;keep();});
      var kids=[el("b",{text:String(i+1)}),el("div",{class:"field"},[el("span",{class:"rng",text:rng(r)}),inp])];
      if(s.keySentence!==false){var kb=el("button",{class:"ghost",type:"button",text:info[i].key?"换一句":(s.keyOptional?"关键句（可选）":"点原文选关键句")});kb.addEventListener("click",function(){active=i;keyMode=i;setMode("pick","在"+rng(r)+"里点一句关键句");});kids.push(el("div",{class:"key"},[info[i].key?el("span",{text:"关键句："+info[i].key}):null,kb]));}
      kids.forEach(function(k2){st.append(k2);});stairs.append(st);});
    keep();R.keys={};info.forEach(function(x){if(x.key){var k=SENT.findIndex(function(z){return z.t===x.key;});if(k>=0)R.keys[k]=1;}});paintMarks();}
  function keep(){set(s.key+".cuts",Object.keys(R.cuts).map(Number));set(s.key+".layers",info.map(function(x,i){return {sum:x.sum,key:x.key,range:LS()[i]};}));save();}
  R.onCut=function(){var n=LS().length;active=Math.min(active,n-1);render();if(n===2&&s.firstCut)sayQ(s.firstCut,who,tok);};
  R.onPick=function(id){if(keyMode==null)return;var r=LS()[keyMode];if(SENT[id].p<r[0]||SENT[id].p>r[1]){logStep(s.obs,{miss:"keyOut"});sayQ(MSG.keyOut,who,tok);return;}info[keyMode].key=SENT[id].t;keyMode=null;setMode("cut",cutLabel);render();closeReaderIfNarrow();};
  render();
  doneB.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);var ls=LS();var empty=info.filter(function(x){return !x.sum.trim();}).length;tries++;logStep(s.obs,{try:1});
    /* 一层都没分：不能交（这一步就是分层）；层数偏少、偏多：提醒一次，再按就算数；有层没写：一定要写完 */
    if(ls.length<2){logStep(s.obs,{miss:"none"});sayQ(s.none||"还没有分层。在左边原文两段之间点一下，就分出一层。",who,tok);return;}
    if(ls.length<s.min&&tries<2){logStep(s.obs,{miss:"few"});sayQ(fill(s.few,{n:ls.length}),who,tok);return;}
    if(ls.length>s.max&&tries<2){logStep(s.obs,{miss:"many"});sayQ(s.many,who,tok);return;}
    if(empty){logStep(s.obs,{miss:"empty"});sayQ(fill(s.empty,{n:empty}),who,tok);var fi=info.findIndex(function(x){return !x.sum.trim();});var fe=$("#in-layer-"+fi);if(fe)fe.focus();return;}
    keep();set(s.key+".at",new Date().toISOString());logStep(s.obs,{answer:info.map(function(x,i){return (i+1)+"．"+rng(ls[i])+" "+(x.sum||"")+(x.key?"（关键句："+x.key+"）":"");}).join("\n")});commit();R.onCut=null;R.onPick=null;setMode("none");
    doneB.parentNode.remove();if(s.ref&&s.flat){var stp=strips(LS(),s.ref,info,s.accept);task.append(stp);setTimeout(function(){try{stp.scrollIntoView({block:"center",behavior:reduce?"auto":"smooth"});}catch(e){}},300);}if(s.topQuote)task.append(el("div",{class:"topq"},[el("span",{class:"topl",text:s.topLabel||"台阶的顶"}),el("blockquote",{class:"quote",text:s.topQuote})].concat(s.alsoQuote?[el("p",{class:"alsoq",text:s.alsoQuote})]:[])));
    SOUND.sfx("ok");var cmpT=null;if(s.ref&&s.cmp){var mine=Object.keys(R.cuts).map(Number),refc=s.ref.slice(0,-1).map(function(r){return r[r.length-1]-1;}),hit=refc.filter(function(c){return mine.indexOf(c)>=0;}).length;if(s.accept){var J=judgeCuts(mine.map(function(c){return c+1;}),s.accept);cmpT=J.all?s.cmp.all:J.hit>=Math.ceil(s.accept.need.length/2)&&J.bad<=1?s.cmp.some:s.cmp.none;logStep(s.obs,{answer:"分界："+mine.map(function(c){return "第"+(c+1)+"段后";}).join("、")+"；说得通的分界 "+J.hit+"/"+s.accept.need.length+(J.bad?"，另有 "+J.bad+" 处可商量":"")});}else{cmpT=hit===refc.length&&mine.length===refc.length?s.cmp.all:hit>=Math.ceil(refc.length/2)?s.cmp.some:s.cmp.none;logStep(s.obs,{answer:"和参考分法相同的分界："+hit+"/"+refc.length});}}
    line(fill(s.done),s.who||lead(),tok).then(function(){return cmpT?line(cmpT,s.who||lead(),tok):null;}).then(function(){res();}).catch(function(){});});});};

H.ladder=function(s,tok){var who=s.feedbackWho||coach();return say(fill(s.ask),s.who,tok).then(function(){return new Promise(function(res,rej){clearTask();if(s.q)task.append(q(s.q));var st=get(s.key)||[];var box=el("div",{class:"stairs"});var tas=[];var hinted={};
  s.labels.forEach(function(lb,i){var t=textBox("in-"+s.key.replace(/\./g,"-")+"-"+i,2,"",st[i]);tas.push(t);var row=el("div",{class:"step",style:"--i:"+i});row.append(el("b",{text:String(i+1)}),el("div",{class:"field"},[el("span",{class:"lab",text:lb}),t]));box.append(row);
    t.addEventListener("focus",function(){if(hinted[i]||!s.hints)return;hinted[i]=1;sayQ(fill(s.hints[i]),who,tok);});});
  var b=btn(s.button||"写好了");task.append(box,el("div",{class:"row"},[b]));
  b.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);var v=tas.map(function(t){return t.value.trim();});var e=v.findIndex(function(x){return !x;});if(e>=0){tas[e].focus();sayQ(MSG.ladderEmpty,who,tok);return;}
    set(s.key,v);logStep(s.obs,{try:1,answer:v.map(function(x,i){return (i+1)+"．"+x;}).join("\n")});commit();res();});});});};

/* AI 点评（可选）：回答出现在对话框里，也留在任务卡上；拿不到 AI 就换成一句替代提示 */
H.ai=function(s,tok){var who=s.who||lead();return getSample().then(function(sm){
  if(!sm){if(s.offText)return say(s.offText,who,tok).then(function(){return next("继续",tok,true);});return;}
  return say(fill(s.intro),who,tok).then(function(){return new Promise(function(res,rej){var out=el("div",{class:"quote",hidden:""});var ask=btn(s.button||"请你看看");var skip=el("button",{class:"ghost",type:"button",text:s.skipLabel||"不用了，往下"});var row=el("div",{class:"row"},[ask,skip]);task.append(out,row);var used=0;var ctl=null;
    skip.addEventListener("click",function(){if(ctl)ctl.abort();if(tok!==RUN.token)return rej(CANCEL);res();});
    ask.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);if(used>=(s.max||2))return;used++;ask.disabled=true;SPEAKER=who;TALK=true;dWho.textContent=nameOf(who);dWho.style.background=inkOf(who);dTxt.textContent="我看看……";ctl=new AbortController();
      var prompt=(L.ai&&L.ai.pre?L.ai.pre+"\n\n":"")+fill(s.prompt);
      sm(prompt,{signal:ctl.signal,modelTier:"quick",cache:false,onText:function(o){dTxt.textContent=o.text;}}).then(function(r){var txt=(r&&r.text||"").trim();dTxt.textContent=txt;DLOG.push({who:who,text:txt});VOICE.say(who,txt,"ai");out.hidden=false;out.textContent=txt;set(s.key,txt);logStep(s.obs,{ai:txt,answer:"请AI看过"});commit();
        skip.textContent=s.doneLabel||"看完了，往下";ask.textContent="再看一次";ask.disabled=used>=(s.max||2);})
      .catch(function(e){var c=e&&e.code;dTxt.textContent=c==="rate_limited"?"现在问的人太多，等一会儿再试，或者直接往下。":c==="cancelled"?"已停止。":(["not_granted","sampling_disabled","not_declared","capability_disabled"].indexOf(c)>=0?"这里用不了 AI，可以请同桌或老师看。":"这次没看成，可以再点一次，或者直接往下。");ask.disabled=used>=(s.max||2);})
      .then(function(){TALK=false;ctl=null;});});});});});};

/* 看看别人怎么找：不需要全班同步。读匿名同学和虚拟同学的作答，私下做个反应，回应其中一位。
   回应虚拟同学时，AI 扮演他回一两句（拿不到AI就用写好的回话）；回应真同学，TA下次打开时能看到。 */
function shuffle(a){for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t;}return a;}
H.gallery=function(s,tok){var who=s.who||lead();var mine=get(s.from+".items")||[];
  function loadReal(){return BK.gallery(s.from,s.maxReal||3);}
  return loadReal().then(function(R2){return new Promise(function(res,rej){clearTask();
    var cards=[],letters="甲乙丙丁戊";
    R2.real.forEach(function(r,k){cards.push({id:"r"+k,real:true,target:r.id,name:"同学"+letters[k]+"（匿名）",items:r.items});});
    (s.virtual||[]).forEach(function(v){cards.push({id:"v_"+v.id,virtual:v,name:"虚拟同学 · "+v.name,items:v.items});PEOPLE["v_"+v.id]={name:v.name,glyph:v.name.slice(0,1),ink:"--cool",voices:v.voice?[v.voice]:[],voice:{gender:(v.voice||{}).gender}};});
    var react=get(s.key+".react")||{};var chosen=null;
    task.append(q(s.q));
    if(R2.got.length){var gb=el("div",{class:"banner"},[el("b",{text:"有 "+R2.got.length+" 位同学回应了你上次的作答："})]);R2.got.forEach(function(t){gb.append(el("p",{style:"margin:.3em 0 0;font-family:var(--f-text)",text:"“"+t+"”"}));});task.append(gb);}
    if(!R2.real.length)task.append(el("p",{class:"note",text:online()?"还没有别的同学分享，先看看三位虚拟同学的。":"这台设备没有连上全班，先看看三位虚拟同学的。"}));
    var list=el("div",{class:"gal"});task.append(list);
    cards.forEach(function(c){var card=el("article",{class:"gcard"+(c.virtual?" virt":"")});card.append(el("h4",{text:c.name}));
      c.items.forEach(function(it,ii){var blk=el("div",{class:"gitem"});s.fields.forEach(function(f){if(!it[f.k])return;var p=el("p",{},[el("span",{class:"lab",text:f.label}),el("span",{class:f.quote?"gq":"",text:it[f.k]})]);if(f.quote){p.title="点一下，在原文里找到它";p.addEventListener("click",function(){var ids=findQuotedAll(it[f.k]);R.keys={};ids.forEach(function(i){R.keys[i]=1;});paintMarks();if(ids[0]!=null){if(isNarrow())openReader();flashSent(ids[0]);}});}blk.append(p);});card.append(blk);});
      var rb=el("div",{class:"reacts"});(s.reacts||[]).forEach(function(t){var b=el("button",{type:"button",class:"obj","aria-pressed":String(react[c.id]===t),text:t});b.addEventListener("click",function(){react[c.id]=react[c.id]===t?null:t;set(s.key+".react",react);save();$$("button",rb).forEach(function(x){x.setAttribute("aria-pressed",String(react[c.id]===x.textContent));});});rb.append(b);});
      var pickB=el("button",{type:"button",class:"ghost",text:"回应TA"});pickB.addEventListener("click",function(){chosen=c;$$(".gcard",list).forEach(function(x){x.classList.toggle("sel",x===card);});resp.hidden=false;respTo.textContent="回应"+c.name.replace("（匿名）","")+"：";ta.focus();});
      card.append(el("div",{class:"row",style:"justify-content:space-between"},[rb,pickB]));list.append(card);});
    var resp=el("div",{class:"field",hidden:""});var respTo=el("span",{class:"lab"});var ta=textBox("in-"+s.key.replace(/\./g,"-")+"-resp",3,s.respPh||"你同意吗？为什么？用原文里的话说说你的理由。");var send=btn(s.sendLabel||"发出去");
    resp.append(respTo,ta,el("div",{class:"row"},[send]));task.append(el("p",{class:"note",text:s.respHint||"挑一位，点“回应TA”，回应一两句。"}),resp);
    var fin=el("div",{class:"row",hidden:""});var synthB=el("button",{type:"button",class:"ghost",text:s.synthLabel||"请"+nameOf(who)+"把这几种读法放在一起看看"});var doneB=btn(s.doneLabel||"看完了");fin.append(doneB);task.append(fin);
    var sent=false;
    send.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);var v=ta.value.trim();if(!v||!chosen){ta.focus();return;}send.disabled=true;var c=chosen;
      var rs=get(s.key+".resp")||[];rs.push({to:c.name,text:v,at:new Date().toISOString()});set(s.key+".resp",rs);
      logStep(s.obs,{try:1,answer:rs.map(function(r){return "回应"+r.to+"："+r.text;}).join("\n")+(Object.keys(react).length?"\n反应："+Object.keys(react).filter(function(k){return react[k];}).map(function(k){var cc=cards.filter(function(x){return x.id===k;})[0];return (cc?cc.name:k)+"—"+react[k];}).join("；"):"")});commit();logMe(v);
      var p;
      if(c.real){var mineR=get(s.key+".sentReplies")||[];mineR.push({to:c.target,key:s.from,text:v,at:new Date().toISOString()});set(s.key+".sentReplies",mineR);save();BK.reply(c.target,s.from,v,mineR);
        p=line(s.sentReal||"已经匿名送给TA了。TA下次打开这一课，就能看到你的回应。",who,tok);}
      else{var vw="v_"+c.virtual.id;p=getSample().then(function(sm){if(!sm)return line(c.virtual.reply,vw,tok);
          SPEAKER=vw;TALK=true;dWho.textContent=c.virtual.name;dWho.style.background=inkOf(vw);dTxt.textContent="……";
          var pr=(L.ai&&L.ai.peer?L.ai.peer+"\n\n":"")+"你扮演虚拟同学"+c.virtual.name+"。"+(c.virtual.persona||"")+"\n你交上去的作答是：\n"+c.items.map(function(it){return s.fields.map(function(f){return f.label+"："+it[f.k];}).join("\n");}).join("\n\n")+"\n\n一位同学回应你：“"+v+"”\n\n请用同学的口吻回他一两句（不超过60字）：认真接住他的理由，可以坚持自己的看法，也可以被说服，但都要说出你在原文里的依据；不要像老师那样讲解，不要打分。";
          return sm(pr,{modelTier:"quick",cache:false,onText:function(o){dTxt.textContent=o.text;}}).then(function(r){TALK=false;var t=(r.text||"").trim();DLOG.push({who:vw,text:t});VOICE.say(vw,t,"ai");rs[rs.length-1].reply=t;set(s.key+".resp",rs);commit();},function(){TALK=false;return line(c.virtual.reply,vw,tok);});});}
      p.then(function(){sent=true;send.disabled=false;ta.value="";resp.hidden=true;$$(".gcard",list).forEach(function(x){x.classList.remove("sel");});chosen=null;fin.hidden=false;
        getSample().then(function(sm){if(sm&&s.synth&&!fin.contains(synthB))fin.insertBefore(synthB,doneB);});}).catch(function(){});});
    synthB.addEventListener("click",function(){getSample().then(function(sm){if(!sm)return;synthB.disabled=true;SPEAKER=who;TALK=true;dWho.textContent=nameOf(who);dWho.style.background=inkOf(who);dTxt.textContent="我看看……";
      var all=[{name:"你自己",items:mine}].concat(cards).map(function(c){return c.name+"：\n"+(c.items||[]).map(function(it){return s.fields.map(function(f){return f.label+"："+it[f.k];}).join("；");}).join("\n");}).join("\n\n");
      var pr=(L.ai&&L.ai.pre?L.ai.pre+"\n\n":"")+fill(s.synth)+"\n\n大家的作答：\n"+all;
      sm(pr,{modelTier:"quick",cache:false,onText:function(o){dTxt.textContent=o.text;}}).then(function(r){TALK=false;var t=(r.text||"").trim();DLOG.push({who:who,text:t});VOICE.say(who,t,"ai");set(s.key+".synth",t);logStep(s.obs,{ai:t});commit();}).catch(function(){TALK=false;dTxt.textContent="这次没看成，可以直接往下。";});});});
    doneB.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);R.keys={};paintMarks();clearTask();res();});
  });});};

/* 读全文：至少读满 min 秒（只在页面开着、在前台时计时）才能往下；
   这个账号以前读完过（任何设备上），可以直接往下。可选听朗读，读到哪段亮哪段。 */
var NARR=null;
function stopNarr(){if(NARR){NARR.stop();NARR=null;}}
function narrate(btnN){var n=(TEXTS[CURTEXT]||{}).narration;if(!n)return;if(NARR){stopNarr();return;}var i=0,a=null,alive=true;btnN.textContent="停止朗读";VOICE.stop();
  function mark(k){$$("p",rbody).forEach(function(p,pi){p.classList.toggle("reading",pi===k);});var p=$$("p",rbody)[k];if(p)p.scrollIntoView({block:"center",behavior:reduce?"auto":"smooth"});}
  function nx(){if(!alive)return;if(i>=PARAS.length){end();return;}mark(i);a=new Audio(n.prefix+i+".mp3");a.playbackRate=(PREF.v&&PREF.v.rate)||1;SOUND.duck(true);a.onended=function(){i++;nx();};a.onerror=function(){i++;nx();};var p=a.play();if(p&&p.catch)p.catch(function(){end();});}
  function end(){alive=false;if(a){try{a.pause();}catch(e){}}SOUND.duck(false);mark(-1);btnN.textContent="听朗读";NARR=null;}
  NARR={stop:end};nx();}
H.read=function(s,tok){var done=!!get("read."+s.id);var need=s.min||60,sec=0;
  return new Promise(function(res,rej){clearTask();if(isNarrow())openReader();if(!s.paras)rbody.scrollTop=0;
    /* 圆圈倒计时：圈慢慢走满，中间是剩下的秒数 */
    var ring=el("div",{class:"ring",role:"timer","aria-live":"off"});ring.innerHTML='<svg viewBox="0 0 120 120" aria-hidden="true"><circle class="rg-bg" cx="60" cy="60" r="52"/><circle class="rg-fg" cx="60" cy="60" r="52" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/></svg><div class="rg-t"><b></b><small></small></div>';
    var go=btn(done?(s.againLabel||"我读过了，往下"):(s.button||"读完了"));
    var btnN=el("button",{type:"button",class:"ghost",text:"听朗读"});btnN.addEventListener("click",function(){narrate(btnN);});
    task.append(q(s.q||"先把全文读一遍"),el("p",{class:"note",text:fill(s.note||"左边是全文。慢慢读，读满 1 分钟才能往下。")}),el("div",{class:"readrow"},[ring,el("div",{class:"row"},[go,(TEXTS[CURTEXT]||{}).narration?btnN:null])]));
    function upd(){var left=Math.max(0,Math.ceil(need-sec)),full=done||left<=0;$(".rg-fg",ring).setAttribute("stroke-dashoffset",String(full?0:100-Math.min(100,sec/need*100)));ring.classList.toggle("full",full);
      $(".rg-t b",ring).textContent=full?"✓":String(left);$(".rg-t small",ring).textContent=full?(done?"读过了":"可以往下"):"秒";go.disabled=!full;ring.setAttribute("aria-label",full?"可以往下了":"还要读 "+left+" 秒");}
    upd();var iv=setInterval(function(){if(tok!==RUN.token){clearInterval(iv);stopNarr();return;}if(document.visibilityState==="visible"&&document.hasFocus()){sec+=.25;}upd();},250);
    go.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);if(go.disabled)return;clearInterval(iv);stopNarr();set("read."+s.id,{sec:Math.round(sec),at:new Date().toISOString()});logStep(s.obs,{answer:(done?"以前读过；这次":"读了")+" "+Math.round(sec)+" 秒"});commit();clearTask();closeReaderIfNarrow();res();});});};

/* 画面：课文配置提供的插图或实物（不是任务） */
H.vis=function(s){clearTask();task.classList.add("plain");task.append(L.visuals[s.name](el,fill));return Promise.resolve();};

H.openBook=function(){openBook();return Promise.resolve();};

/* ================= 第3天新增的步骤类型（以后别的课文也能用） ================= */
/* 单选：每个选项各有回应；ok:true 对、"half" 半对、false 错；对了才往下（stance:true 时任何一项都算，用来表态）。
   {t:"mc",who,ask,q,key,options:[{text,ok,reply,who,value}],obs,feedbackWho,wait} */
H.text=function(s){if(s.id!==CURTEXT)useText(s.id);return Promise.resolve();};
/* 11-09 互动场景：{t:"scene",id,title,lines:{键:{who,text}},obs}。画面和玩法在 scenes.js（window.HORA_SCENES[id]）。
   台词都写在 lines 里（录音清单从这里收）。场景里只能点、拖，做完出“继续”。 */
H.pic=function(s){clearTask();task.classList.add("plain");stepImg(s);if(s.cap)task.append(el("p",{class:"note",text:fill(s.cap)}));return Promise.resolve();};
H.scene=function(s,tok){var fn=window.HORA_SCENES&&window.HORA_SCENES[s.id];if(!fn)return Promise.resolve();
  clearTask();VOICE.stop();var ov=el("div",{id:"stage",class:"stage",role:"dialog","aria-label":fill(s.title||"场景")});
  var top=el("div",{class:"stg-top"},[el("b",{text:fill(s.title||"")}),el("span",{class:"stg-hint"})]);
  var frame=el("div",{class:"stg-frame"});var cap=el("div",{class:"stg-cap"},[el("span",{class:"stg-who"}),el("span",{class:"stg-txt"})]);var bar=el("div",{class:"stg-bar"});
  ov.append(top,frame,el("div",{class:"stg-bottom"},[cap,bar]));document.body.append(ov);document.body.classList.add("staged");
  function live(){if(tok!==RUN.token)throw CANCEL;}
  function pct(v){return v+"%";}
  var api={frame:frame,el:el,reduce:reduce,
    hint:function(t){$(".stg-hint",top).textContent=t?fill(t):"";},
    img:function(src,cls){var i=el("img",{src:src,class:"stg-img "+(cls||""),alt:"",draggable:"false"});frame.append(i);return i;},
    box:function(x,y,w,h,cls,kids){var d=el("div",{class:cls||""},kids);d.style.left=pct(x);d.style.top=pct(y);if(w!=null)d.style.width=pct(w);if(h!=null)d.style.height=pct(h);frame.append(d);return d;},
    /* 能点的人／物：x,y,w,h 按画面百分比 */
    hot:function(x,y,w,h,label,onTap){var b=el("button",{type:"button",class:"stg-hot","aria-label":label});b.style.left=pct(x);b.style.top=pct(y);b.style.width=pct(w);b.style.height=pct(h);b.addEventListener("click",function(e){e.stopPropagation();if(tok!==RUN.token)return;onTap(b);});frame.append(b);return b;},
    /* 说的话（白）／想的话（灰）气泡 */
    bubble:function(x,y,text,kind,side){var b=el("div",{class:"stg-bub "+(kind||"say")+(side?" "+side:""),text:fill(text)});b.style.left=pct(x);b.style.top=pct(y);frame.append(b);requestAnimationFrame(function(){b.classList.add("on");});return b;},
    /* 说一句台词：底下字幕＋配音；等读完（关了配音就按字数等） */
    line:function(key,o){var L0=s.lines[key];if(!L0)return Promise.resolve();return api.speak(L0.who,L0.text,o);},
    speak:function(w,t,o){live();t=fill(t);o=o||{};
      $(".stg-who",cap).textContent=w==="narr"?"":nameOf(w);$(".stg-who",cap).style.background=w==="narr"?"transparent":inkOf(w);$(".stg-txt",cap).textContent=t;cap.classList.toggle("narr",w==="narr");cap.classList.remove("in");void cap.offsetWidth;cap.classList.add("in");
      VOICE.say(w,t);var t0=Date.now(),min=o.min!=null?o.min:Math.min(2600,400+t.length*60);
      return new Promise(function(r){setTimeout(r,250);}).then(function(){return VOICE.wait();}).then(function(){var left=min-(Date.now()-t0);return left>0?new Promise(function(r){setTimeout(r,reduce?10:left);}):null;}).then(function(){live();});},
    say:function(key){return api.line(key);},
    text:function(key){var L0=s.lines[key];return L0?fill(L0.text):"";},
    wait:function(ms){return new Promise(function(r){setTimeout(r,reduce?10:ms);}).then(live);},
    button:function(label,o){o=o||{};return new Promise(function(res,rej){var b=el("button",{type:"button",class:"btn stg-go","data-auto":"1",text:fill(label)+(o.plain?"":" ▸")});bar.innerHTML="";bar.append(b);b.focus({preventScroll:true});b.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);SOUND.sfx("page");bar.innerHTML="";res();});});},
    clearBar:function(){bar.innerHTML="";},
    sfx:function(t){SOUND.sfx(t);},
    get:get,set:function(k,v){set(k,v);save();},
    log:function(answer){if(s.obs){logStep(s.obs,{try:1});logStep(s.obs,{answer:answer});commit();}},
    /* 拖动：把一个元素在画面里拖来拖去；回调给出中心点（百分比） */
    drag:function(node,onMove){var on=false;function at(e){var r=frame.getBoundingClientRect();var x=(e.clientX-r.left)/r.width*100,y=(e.clientY-r.top)/r.height*100;x=Math.max(0,Math.min(100,x));y=Math.max(0,Math.min(100,y));onMove(x,y);}
      frame.addEventListener("pointerdown",function(e){if(e.target.closest(".stg-hot"))return;on=true;try{frame.setPointerCapture(e.pointerId);}catch(x){}at(e);e.preventDefault();});
      frame.addEventListener("pointermove",function(e){if(on)at(e);});["pointerup","pointercancel","pointerleave"].forEach(function(t){frame.addEventListener(t,function(){on=false;});});}
  };
  return Promise.resolve().then(function(){return fn(api,s);}).then(function(){if(s.obs&&!(S.log[s.obs.id]&&S.log[s.obs.id].answer))api.log("看完了");},function(e){throw e;}).then(function(){VOICE.stop();ov.remove();document.body.classList.remove("staged");},function(e){VOICE.stop();ov.remove();document.body.classList.remove("staged");throw e;});};
/* 12-02 让“应付”没有用：单选第二次答错，直接亮出正确选项和解析（正确项的 reply；没有就用题目自带的解析），
   这题记为答错（log 的 last=0，进错题本），只给“继续”。第一次答错照旧：看回应、可以再选一次。 */
function mcReveal(s,box,VB,fbWho,tok,res){if(s.stance)return false;var ci=-1;(s.options||[]).forEach(function(o,k){if(ci<0&&o.ok===true)ci=k;});if(ci<0)return false;var co=s.options[ci];
  task.classList.remove("ask");$$(".mco",box).forEach(function(x){x.disabled=true;if(x.getAttribute("data-oi")===String(ci))x.classList.add("ok");});if(VB){try{VB.pick(ci,true);VB.post();}catch(e){}}
  if(s.key)set(s.key,co.value!=null?co.value:ci);logStep(s.obs,{answer:"（两次没选对，看了答案）"+fill(co.text)});commit();
  task.append(el("p",{class:"note mcrev",text:"两次都没选对。正确答案是：“"+fill(co.text)+"”。这道题记作答错，已经放进错题本。"}));
  var ex=co.reply||s.explain||s.why||s.ans||s.reply;var r=ex?say(fill(ex),co.who||fbWho,tok):Promise.resolve();r.then(function(){res();},function(){});return true;}
H.mc=function(s,tok){var fbWho=s.feedbackWho||lead();var pre=s.ask?say(fill(variant(s,"ask")),s.who,tok):Promise.resolve();
  return pre.then(function(){return new Promise(function(res,rej){clearTask();if(s.feedbackWho==="xiaoman")closeReaderIfNarrow();keepQ();stepImg(s);var VB=s.vis?visBox(s.vis):null;if(s.q){QP=s.paras||null;task.append(q(s.q));}var box=el("div",{class:"mc"}),wrongN=0;
    var ord=s.options.map(function(o,i){return i;});if(!s.stance&&!s.fixed)for(var z=ord.length-1;z>0;z--){var r=Math.floor(Math.random()*(z+1)),tz=ord[z];ord[z]=ord[r];ord[r]=tz;}ord.forEach(function(i){var o=s.options[i];var b=el("button",{class:"mco",type:"button","data-oi":String(i),text:fill(o.text)});b.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);
        logStep(s.obs,{try:1});var ok=s.stance||o.ok===true;showLoc();if(VB)VB.pick(i,ok);
        if(ok){task.classList.remove("ask");$$(".mco",box).forEach(function(x){x.disabled=true;});b.classList.add("ok");SOUND.sfx(s.stance?"page":"ok");if(VB)VB.post();if(s.key)set(s.key,o.value!=null?o.value:i);logStep(s.obs,{answer:fill(o.text)});logMe(fill(o.text));commit();
          var NC=!s.stance&&s.note!==false&&(s.note||s.paras||s.hl);if(NC){task.append(noteChip(s,o));s.__nc=1;}
          var r=o.reply?say(fill(o.reply),o.who||fbWho,tok):Promise.resolve();if(NC)r=r.then(function(){var t=todoLine("note");return t?say(t,lead(),tok):null;});r.then(function(){res();},function(){});}
        else{b.classList.add(o.ok==="half"?"half":"no");b.disabled=true;SOUND.sfx("no");if(s.wrongFlag)addFlag(s.wrongFlag);logStep(s.obs,{miss:"o"+i});if(++wrongN>=2&&mcReveal(s,box,VB,fbWho,tok,res))return;if(o.reply)sayQ(fill(o.reply),o.who||fbWho,tok);}});box.append(b);});
    if(s.other){var ob=el("button",{class:"mco other",type:"button",text:(s.other===true?"其他":s.other)+"：________"});ob.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);
      var inp=el("input",{type:"text",placeholder:s.otherPh||"写下你自己的想法",autocomplete:"off",id:"in-other-"+(s.key||"x").replace(/\./g,"-")}),okb=btn("就是这个");var row=el("div",{class:"orow"},[inp,okb]);ob.replaceWith(row);inp.focus();
      okb.addEventListener("click",function(){var v=inp.value.trim();if(v.length<2){inp.focus();return;}$$(".mco",box).forEach(function(x){x.disabled=true;});inp.disabled=true;okb.disabled=true;SOUND.sfx("page");
        if(s.key)set(s.key,"其他："+v);logStep(s.obs,{try:1,answer:"其他："+v});logMe("其他："+v);commit();var r=s.otherReply?say(fill(s.otherReply),fbWho,tok):Promise.resolve();r.then(function(){res();},function(){});});});box.append(ob);}
    task.append(box);readGate(s,box,tok);});}).then(function(){if(s.wait===false)return;var nc=s.__nc;s.__nc=0;return next(nc?"✎ 批注好了":(s.next||"继续"),tok,!!s.keep);});};
/* 11-13 要学生动手的地方：老师开口说（预录的几句轮换） */
var TODO_I={};function todoLine(k){var a=(L.todoSay||{})[k]||[];if(!a.length)return "";var i=TODO_I[k]=((TODO_I[k]==null?-1:TODO_I[k])+1)%a.length;return a[i];}
/* 11-13 七年级先读题：题目长，选项晚一点出来，先显示“先把题目读完” */
function readGate(s,box,tok){if(s.stance||!s.q||get("g")!=="7")return;var n=fill(s.q).length;if(n<18)return;var ms=Math.min(6500,Math.max(1800,n*110));if(reduce)ms=Math.min(ms,2500);
  box.classList.add("gated");var tip=el("div",{class:"readgate",text:"👀 先把题目读完，选项马上出来"});box.parentNode.insertBefore(tip,box);
  setTimeout(function(){if(tok!==RUN.token)return;tip.remove();box.classList.remove("gated");},ms);}
/* 11-10 答对后提醒：把答案批注在课本上。s.note 可自写；否则用段落号 + 正确选项 */
function noteChip(s,o){var ns=s.paras||[];var where=ns.length?("第"+(ns.length>1&&ns[ns.length-1]!==ns[0]?ns[0]+"—"+ns[ns.length-1]:ns[0])+"段旁边"):"相关句子旁边";
  return el("div",{class:"notechip"},[el("b",{text:"✎ 批注到课本"}),el("span",{text:s.note?fill(s.note):("在"+where+"写："+fill(o.text))})]);}

/* 在原文里找一个字：每段算一处，找齐为止。{t:"findWord",who,ask,task,word,paras:[段号(0起)],misses:[{paras,text}],other,hint,hintAfter,found,doneText,key,obs} */
function wrapWord(id,word){var sp=$('.s[data-id="'+id+'"]',rbody);if(!sp||sp.getAttribute("data-w"))return;sp.setAttribute("data-w","1");
  var walk=document.createTreeWalker(sp,NodeFilter.SHOW_TEXT),n,list=[];while((n=walk.nextNode()))list.push(n);
  list.forEach(function(tn){var t=tn.nodeValue,i=t.indexOf(word);if(i<0)return;var frag=document.createDocumentFragment(),last=0;while(i>=0){frag.append(document.createTextNode(t.slice(last,i)),el("mark",{class:"wd",text:word}));last=i+word.length;i=t.indexOf(word,last);}frag.append(document.createTextNode(t.slice(last)));tn.parentNode.replaceChild(frag,tn);});}
H.findWord=function(s,tok){var fbWho=s.feedbackWho||lead(),got={},n=s.paras.length;
  function light(p){PSENT[p].forEach(function(i){if(SENT[i].t.indexOf(s.word)>=0){R.keys[i]=1;wrapWord(i,s.word);}});paintMarks();}
  (get(s.key)||[]).forEach(function(p){got[p]=1;light(p);});
  return say(fill(variant(s,"ask")),s.who,tok).then(function(){return new Promise(function(res,rej){clearTask();var cnt=el("div",{class:"wcount"});task.append(q(s.task),cnt,el("p",{class:"note",text:"在左边原文里点句子。"}));
    function upd(){var k=Object.keys(got).length;cnt.textContent="找到 "+k+" / "+n+" 处";}upd();
    var hintT=setTimeout(function(){if(tok===RUN.token&&Object.keys(got).length<n&&s.hint)sayQ(fill(s.hint),fbWho,tok);},(s.hintAfter||60)*1000);
    var first=true,fwN=0;
    function fwReveal(){s.paras.forEach(function(p){if(!got[p]){got[p]=1;light(p);}});upd();set(s.key,Object.keys(got).map(Number));commit();clearTimeout(hintT);s.__fwRv=1;return true;}
    function check(id){var p=SENT[id].p,t=SENT[id].t;logStep(s.obs,{try:1});
      if(s.paras.indexOf(p)>=0&&t.indexOf(s.word)>=0){if(got[p]){sayQ("这一处找过了。",fbWho,tok);return function(){};}got[p]=1;light(p);SOUND.sfx("page");upd();set(s.key,Object.keys(got).map(Number));commit();
        if(Object.keys(got).length>=n){clearTimeout(hintT);return true;}
        if(first&&s.found){first=false;sayQ(fill(s.found),s.who||fbWho,tok);}return function(){};}
      var ms=s.misses||[];for(var i=0;i<ms.length;i++){if(ms[i].paras.indexOf(p)>=0){if(++fwN>=2){SOUND.sfx("no");logStep(s.obs,{miss:"p"+p});return fwReveal();}return function(m){return function(){SOUND.sfx("no");logStep(s.obs,{miss:"p"+p});sayQ(fill(m.text),fbWho,tok);};}(ms[i]);}}
      if(++fwN>=2){SOUND.sfx("no");logStep(s.obs,{miss:"other"});return fwReveal();}
      return function(){SOUND.sfx("no");logStep(s.obs,{miss:"other"});sayQ(fill(s.other||"这一句里没有要找的字。"),fbWho,tok);};}
    if(Object.keys(got).length>=n){clearTimeout(hintT);res();return;}
    pickSent(s.label||("点出“"+s.word+"”在的句子"),tok,check).then(function(){res();},rej);});})
  .then(function(){var rv=s.__fwRv;s.__fwRv=0;logStep(s.obs,{answer:rv?"（两次没找对，看了答案）找齐":"找齐"});var p0=rv?line("两次都没找对。原文里标出来的，就是“"+s.word+"”在的地方。这道题记作答错。",s.who,tok):Promise.resolve();return p0.then(function(){if(s.doneText)return line(fill(s.doneText),s.who,tok);});});};

/* 让原文某段亮起来、滚到眼前（可只亮含某个字的句子）。{t:"focus",para,has,clear} */
H.focus=function(s){if(s.clear!==false)R.keys={};PSENT[s.para].forEach(function(i){if(!s.has||SENT[i].t.indexOf(s.has)>=0)R.keys[i]=1;});paintMarks();var ids=PSENT[s.para].filter(function(i){return R.keys[i];});if(ids.length)flashSent(ids[0]);if(isNarrow())openReader();return Promise.resolve();};

/* 删除试验：把一段划掉、淡出，再把出问题的那个词标红打问号。{t:"strike",para,flag:{para,text,tag}}；{t:"unstrike"} */
function unstrike(){$$("p.struck",rbody).forEach(function(p){p.classList.remove("struck");});$$("mark.qflag",rbody).forEach(function(m){m.replaceWith(document.createTextNode(m.textContent));});}
function addFlag(f){var fp=$('p[data-p="'+f.para+'"]',rbody);if(!fp||fp.querySelector("mark.qflag"))return;var walk=document.createTreeWalker(fp,NodeFilter.SHOW_TEXT),n;while((n=walk.nextNode())){var i=n.nodeValue.indexOf(f.text);if(i>=0){var r=document.createRange();r.setStart(n,i);r.setEnd(n,i+f.text.length);var m=el("mark",{class:"qflag","data-tag":f.tag||"？"});r.surroundContents(m);m.scrollIntoView({block:"center",behavior:reduce?"auto":"smooth"});break;}}}
H.strike=function(s){var pe=$('p[data-p="'+s.para+'"]',rbody);if(pe)pe.classList.add("struck");if(isNarrow())openReader();
  if(s.flag)addFlag(s.flag);else if(pe)pe.scrollIntoView({block:"center",behavior:reduce?"auto":"smooth"});
  return Promise.resolve();};
H.unstrike=function(){unstrike();return Promise.resolve();};

/* 换词试验：在任务区显示换过词的句子，换上的词标红。{t:"swap",text,marks:[...],label} */
H.swap=function(s){clearTask();var bq=el("blockquote",{class:"quote swap"});var t=fill(s.text),parts=[t];(s.marks||[]).forEach(function(m){var out=[];parts.forEach(function(x){if(typeof x!=="string"){out.push(x);return;}var seg=x.split(m);seg.forEach(function(y,k){if(k)out.push({m:m});out.push(y);});});parts=out;});
  parts.forEach(function(x){bq.append(typeof x==="string"?document.createTextNode(x):el("mark",{class:"swapw",text:x.m}));});
  task.append(el("div",{class:"swaptag",text:s.label||"换一换"}),bq);return Promise.resolve();};

/* 对听：两版并排，各配音读一遍，可以再点着听。{t:"listen",ask,who,q,a:{who,label,text,marks},b:{…},next} */
function markedText(t,marks){var parts=[t];(marks||[]).forEach(function(m){var out=[];parts.forEach(function(x){if(typeof x!=="string"){out.push(x);return;}x.split(m).forEach(function(y,k){if(k)out.push({m:m});out.push(y);});});parts=out;});
  var d=el("div",{class:"ltext"});parts.forEach(function(x){d.append(typeof x==="string"?document.createTextNode(x):el("mark",{class:"swapw",text:x.m}));});return d;}
/* 配图：mc / listen 步骤写 img:"img/xx.webp"（可加 alt），图放在题目上面；点一下放大看 */
/* 11-10 八年级动画画面 vis：{img,zoom:[cx,cy,倍数],items:[{k:say|think|tag|stamp|card|doc|rung,x,y,w,text,post,at:"post",who,img,glyph,lines,hi,part,opt}],kind:"mountain",...}
   图慢慢推近到题目说的地方，气泡一个个冒出来；答对后 post（揭晓）：at:"post" 的出现，有 post 文字的翻面。
   opt:i ＝ 和第 i 个选项对应（答错时那个东西抖一下、变灰）。part:i ＝ frame 第 i 格写好才点亮。 */
function visBox(v){var f=el("div",{class:"vis"+(v.kind?" vis-"+v.kind:"")}),pan=el("div",{class:"vis-pan"}),lay=el("div",{class:"vis-lay"});
  if(v.img)pan.style.backgroundImage="url("+v.img+")";f.append(pan,lay);task.append(f);
  var z=v.zoom||[50,50,1],ox=z[0],oy=z[1],sc=z[2];
  function map(x,y){return [ox+sc*(x-ox),oy+sc*(y-oy)];}
  var nodes=[],k0=0;
  if(v.kind==="mountain")mountain(v,lay,nodes);
  (v.items||[]).forEach(function(it,i){var n;var P=[it.x,it.y];
    if(it.k==="card"){n=el("div",{class:"v-card"},[it.img?el("img",{src:it.img,alt:""}):el("b",{class:"v-glyph",text:it.glyph||""}),el("span",{class:"v-front",text:it.text}),it.post?el("span",{class:"v-back",text:it.post}):null]);}
    else if(it.k==="doc"){n=el("div",{class:"v-doc"},[it.title?el("b",{text:it.title}):null].concat((it.lines||[]).map(function(t,j){return el("span",{class:"v-ln"+(j===it.hi?" v-hi":""),text:t});})));}
    else if(it.k==="pic"){n=el("img",{class:"v-pic",src:it.img,alt:""});}
    else if(it.k==="rung"){n=el("div",{class:"v-rung"},[it.img?el("img",{src:it.img,alt:""}):el("b",{class:"v-glyph",text:it.glyph||""}),el("span",{text:it.text})]);}
    else{n=el("div",{class:"v-"+it.k+(it.k==="say"||it.k==="think"?" v-bub":""),text:it.text});if(it.post)n.dataset.post=it.post;}
    n.style.left=P[0]+"%";n.style.top=P[1]+"%";if(it.w)n.style.width=it.w+"%";if(it.side==="r")n.classList.add("r");
    n.classList.add("v-it");if(it.part!=null)n.classList.add("v-dim");lay.append(n);nodes.push({n:n,it:it});
    if(it.at!=="post"){var d=(v.zoom?1100:250)+(k0++)*(it.gap||650);setTimeout(function(){n.classList.add("in");},reduce?0:d);}});
  requestAnimationFrame(function(){requestAnimationFrame(function(){if(v.zoom){pan.style.transformOrigin=ox+"% "+oy+"%";pan.style.transform="scale("+sc+")";}f.classList.add("go");});});
  var done=false;
  return {post:function(){if(done)return;done=true;f.classList.add("post");nodes.forEach(function(o,j){var it=o.it;if(it.at==="post")setTimeout(function(){o.n.classList.add("in");},reduce?0:250+j*120);if(it.post){setTimeout(function(){o.n.classList.add("flip");if(o.n.dataset.post!=null)o.n.textContent=o.n.dataset.post;},reduce?0:300+j*260);}});},
    pick:function(i,ok){nodes.forEach(function(o){if(o.it.opt===i){o.n.classList.remove("shake");void o.n.offsetWidth;o.n.classList.add(ok?"hit":"shake");if(!ok)o.n.classList.add("miss");}});},
    lit:function(i,on){nodes.forEach(function(o){if(o.it.part===i){o.n.classList.toggle("v-dim",!on);if(on)o.n.classList.add("in");}});var all=nodes.filter(function(o){return o.it.part!=null;});if(all.length&&all.every(function(o){return !o.n.classList.contains("v-dim");}))this.post();}};}
/* 情节山：横轴是段落，纵轴是“推得多高”；每部分一级台阶往上，转折后落下 */
function mountain(v,lay,nodes){var N=v.n||37,parts=v.parts||[],W=100,Hh=100;function X(p){return 4+92*(p-1)/(N-1);}
  var pts=[];parts.forEach(function(pt){pts.push([X(pt.a),pt.h]);pts.push([X(pt.b),pt.h]);});
  var d="M"+pts.map(function(q){return q[0].toFixed(1)+" "+(92-q[1]*0.8).toFixed(1);}).join(" L");
  var svg='<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="mt-line" d="'+d+'" pathLength="100"/>'+(v.after?'<path class="mt-after" d="M'+X(v.after.a).toFixed(1)+' '+(92-v.after.h0*0.8).toFixed(1)+' L'+X(v.after.b).toFixed(1)+' '+(92-v.after.h1*0.8).toFixed(1)+'" pathLength="100"/>':'')+'</svg>';
  var box=el("div",{class:"mt",html:svg});lay.append(box);
  parts.forEach(function(pt,i){var lb=el("div",{class:"v-it mt-lb",text:pt.label});lb.style.left=X((pt.a+pt.b)/2)+"%";lb.style.top=(92-pt.h*0.8+3)+"%";lay.append(lb);setTimeout(function(){lb.classList.add("in");},reduce?0:400+i*380);});
  (v.flags||[]).forEach(function(fl){var n=el("div",{class:"v-it mt-flag",text:fl.text});var hh=fl.h!=null?fl.h:50;n.style.left=X(fl.p)+"%";n.style.top=(92-hh*0.8-14)+"%";lay.append(n);nodes.push({n:n,it:{opt:fl.opt,at:"pre"}});setTimeout(function(){n.classList.add("in");},reduce?0:2700);});}
/* 分层做完：我的 / 参考 两条色带 */
function judgeCuts(mc,A){var ok=[].concat.apply(A.may||[],A.need),hit=A.need.filter(function(g){return g.some(function(c){return mc.indexOf(c)>=0;});}).length,bad=mc.filter(function(c){return ok.indexOf(c)<0;}).length;return {hit:hit,bad:bad,all:hit===A.need.length&&!bad,ok:ok};}
function strips(mine,ref,info,A){var N=PARAS.length,wrap=el("div",{class:"strips"});
  function row(label,rs,names){var r=el("div",{class:"strip"},[el("span",{class:"sl",text:label})]),bar=el("div",{class:"sb"});rs.forEach(function(x,i){var a=x[0],b=x[x.length-1];var c=el("i",{title:names[i]||"",text:names[i]||""});c.style.flex=(b-a+1)+" 1 0";c.style.setProperty("--d",(i*0.18)+"s");c.style.setProperty("--h",(i*47%360));bar.append(c);});r.append(bar);return r;}
  var m=mine.map(function(x){return [x[0]+1,x[1]+1];}),mc=m.slice(0,-1).map(function(x){return x[1];}),rc=ref.slice(0,-1).map(function(x){return x[x.length-1];});
  wrap.append(row("我的",m,info.map(function(x){return x.sum;})),row("参考",ref,[]));
  var marks=el("div",{class:"sb sm"});function mk(c,cls,tx){var t=el("b",{class:cls,text:tx});t.style.left=(c/N*100)+"%";marks.append(t);}if(A){var J=judgeCuts(mc,A);mc.forEach(function(c){var g=J.ok.indexOf(c)>=0;mk(c,g?"same":"ask",g?"✓":"?");});A.need.forEach(function(g){if(!g.some(function(c){return mc.indexOf(c)>=0;}))mk(g[g.length===1?0:Math.min(1,g.length-1)],"diff","");});}else rc.forEach(function(c){mk(c,mc.indexOf(c)>=0?"same":"diff",mc.indexOf(c)>=0?"✓":"");});wrap.append(el("div",{class:"strip"},[el("span",{class:"sl",text:""}),marks]));if(A)wrap.append(el("p",{class:"slegend",text:"✓ 分得说得通　? 那里场面换了吗　● 这里也该分开"}));return wrap;}
function stepImg(s){if(!s.img)return;var f=el("figure",{class:"simg"});var im=el("img",{src:s.img,alt:s.alt||"",draggable:"false"});f.append(im);f.addEventListener("click",function(){var ov=el("div",{class:"simg-big"});ov.append(el("img",{src:s.img,alt:s.alt||""}));ov.addEventListener("click",function(){ov.remove();});document.body.append(ov);});task.append(f);}
H.listen=function(s,tok){var pre=s.ask?say(fill(s.ask),s.who||lead(),tok):Promise.resolve();
  return pre.then(function(){clearTask();closeReaderIfNarrow();var box=el("div",{class:"listen"}),cards=[];
    [s.a,s.b].forEach(function(x,i){var c=el("div",{class:"lcard"+(i?" lb":" la")});var pb=el("button",{class:"lplay",type:"button",text:"▶ 再听一遍"});pb.disabled=true;
      pb.addEventListener("click",function(){if(tok!==RUN.token)return;cards.forEach(function(k){k.classList.remove("on");});c.classList.add("on");sayQ(fill(x.text),x.who,tok);});
      c.append(el("div",{class:"ltag",text:x.label||(i?"改过的":"原文")}),markedText(fill(x.text),x.marks),pb);cards.push(c);box.append(c);});
    keepQ();stepImg(s);task.append(el("div",{class:"task-q",text:fill(s.q||"听一听：两版读起来有什么不一样？")}),box);
    function play(i){cards.forEach(function(k){k.classList.remove("on");});cards[i].classList.add("on");var x=i?s.b:s.a;return (FULL=true,say)(fill(x.text),x.who,tok);}
    return play(0).then(function(){return play(1);}).then(function(){cards.forEach(function(k){k.classList.remove("on");$(".lplay",k).disabled=false;});return next(s.next||"听好了",tok,true);});});};

/* 五页日历条：做完一处盖一枚心情章、写上比喻；最后变成结构图。{t:"cal5",op:"show"|"stamp"|"map",page,mood,fig}  页上的内容存在 S.data.d3.cal */
function cal5El(){var c=$("#cal5");if(!c){c=el("div",{class:"cal5",id:"cal5"});task.parentNode.insertBefore(c,task);}return c;}
function paintCal5(){var c=cal5El(),st=get("d3.cal")||{},P=L.cal5||{pages:[]};c.innerHTML="";
  if(st.map&&P.map){var ol=el("ol",{class:"c5map"});P.map.forEach(function(m){ol.append(el("li",{class:m.k?"k-"+m.k:""},[el("b",{text:m.t}),el("span",{text:m.s})]));});c.append(el("div",{class:"c5h",text:"全文结构"}),ol);return;}
  var row=el("div",{class:"c5row"});P.pages.forEach(function(pg,i){var d=st[i+1];row.append(el("div",{class:"c5p"+(d?" on":"")},[el("small",{text:pg.label}),el("b",{class:"c5m",text:d?d.mood:"？"}),el("span",{class:"c5f",text:d?d.fig:""})]));});c.append(row);}
H.cal5=function(s){var st=get("d3.cal")||{};if(s.op==="stamp"){st[s.page]={mood:s.mood,fig:s.fig||""};set("d3.cal",st);commit();SOUND.sfx("ok");}else if(s.op==="map"){st.map=1;set("d3.cal",st);commit();}else if(s.op==="hide"){var c=$("#cal5");if(c)c.remove();return Promise.resolve();}paintCal5();return Promise.resolve();};

/* 句框写作：几个空连成一句话。{t:"frame",key,q,example,parts:[{label,ph,min}],nudge:{field,re,text,who},replies:[{field,re,text,who}],button,obs} */
H.frame=function(s,tok){return new Promise(function(res,rej){clearTask();var VB=s.vis?visBox(s.vis):null;if(s.q)task.append(q(s.q));if(s.example)task.append(el("div",{class:"banner",html:fill(s.example)}));
  var old=get(s.key)||{},ins=[];s.parts.forEach(function(pt,i){var inp=el("input",{type:"text",id:"in-"+s.key.replace(/\./g,"-")+"-"+i,placeholder:fill(pt.ph||""),autocomplete:"off"});inp.value=old["p"+i]||"";ins.push(inp);if(VB){var lt=function(){VB.lit(i,inp.value.trim().length>=(pt.min||1));};inp.addEventListener("input",lt);setTimeout(lt,0);}task.append(el("label",{class:"fr"},[el("span",{class:"frl",text:fill(pt.label)}),inp]));});
  var b=btn(s.button||"写好了");task.append(el("div",{class:"row"},[b]));ins[0].focus();var nudged=false;
  b.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);var v={};for(var i=0;i<ins.length;i++){var x=ins[i].value.trim();if(x.replace(/[，。！？、\s]/g,"").length<(s.parts[i].min||1)){ins[i].focus();sayQ(s.parts[i].short||"这一空再多写几个字。",coach(),tok);return;}v["p"+i]=x;}
    var nd=s.nudge;if(nd&&!nudged&&!new RegExp(nd.re).test(v["p"+nd.field])){nudged=true;logStep(s.obs,{miss:"nudge"});sayQ(fill(nd.text),nd.who||lead(),tok);return;}
    var whole=s.join==="plain"?s.parts.map(function(pt,i){return v["p"+i].trim();}).join(""):s.parts.map(function(pt,i){var t=v["p"+i].replace(/[，,。.！!？?；;]+$/,"");return fill(pt.label).replace(/[:：]\s*$/,"：")+t;}).join("。")+"。";v.text=whole;set(s.key,v);logStep(s.obs,{try:1,answer:whole});commit();res(v);});})
  .then(function(v){logMe(v.text);var rs=s.replies||[];for(var i=0;i<rs.length;i++){var r=rs[i];if(!r.re||new RegExp(r.re).test(v["p"+(r.field||0)]))return line(fill(r.text),r.who||s.who,tok);}});};

/* ================= 11-19 改版：《下雨天，真好》的新互动 =================
   listenAll 整篇听读（背景画、雨声随段落换，顶上的雨珠逐颗点亮；可调速、可改默读）
   order 串雨珠（按顺序点卡片）  tags 选签看原文  curve 情感曲线  sides 两双眼睛（句子分两边）
   soundMap 声音地图  fade 越来越轻的声线  assemble 拼答案  note 笔记卡（写明誊抄方式和内容，锁几秒）
   lines 一件一件亮出原文  beads 雨珠手链（纯画面） */
function xyLay(){setTimeout(function(){try{layoutFigs();}catch(e){}},40);}
function xyShake(b){b.classList.remove("shake");void b.offsetWidth;b.classList.add("shake");}
function xyShuffle(a){var o=a.slice();for(var z=o.length-1;z>0;z--){var r=Math.floor(Math.random()*(z+1)),t=o[z];o[z]=o[r];o[r]=t;}return o;}
function xyBead(b,on){var e=el("span",{class:"xbead"+(on?" on":""),title:b.label||""},[el("i",{style:b.img?'background-image:url("'+b.img+'")':""}),b.label?el("small",{text:b.label}):null]);return e;}
H.beads=function(s){var bar=el("div",{class:"xbeads lit"+(s.big?" big":"")});(s.beads||L.beads||[]).forEach(function(b){bar.append(xyBead(b,true));});task.append(bar);return Promise.resolve();};
H.listenAll=function(s,tok){var n=L.narration,done=!!get("read."+s.id);var beads=s.beads||L.beads||[],scenes=s.scenes||[];
  return new Promise(function(res,rej){clearTask();if(isNarrow())openReader();rbody.scrollTop=0;
    var bar=el("div",{class:"xbeads"});var bs=beads.map(function(b){var e=xyBead(b,false);bar.append(e);return e;});
    var play=btn("▶ 开始听"),silent=el("button",{class:"ghost",type:"button",text:"我想自己默读"});
    var spd=el("div",{class:"xspd"},[el("small",{text:"语速"})]);[1,1.2,1.4].forEach(function(r){var b=el("button",{type:"button",class:"ghost"+(r===(s.rate||1.2)?" on":""),text:r+"×"});b.addEventListener("click",function(){rate=r;$$("button",spd).forEach(function(x){x.classList.toggle("on",x===b);});if(a)a.playbackRate=r;});spd.append(b);});
    var info=el("p",{class:"note",text:fill(s.note||"左边原文会跟着声音亮起来。只听、只看，不用答题。")});
    var go=btn(fill(s.button||"听完了，往下"));
    task.append(q(s.q||"把全文从头听到尾"),bar,el("div",{class:"row"},[play,spd,silent]),info,el("div",{class:"row"},[go]));xyLay();
    var SEQ=s.only||PARAS.map(function(x,k){return k;}),pos=0,i=SEQ[0],a=null,playing=false,rate=s.rate||1.2,mode="listen",sec=0,ended=false;
    function sceneFor(pi){var sc=null;scenes.forEach(function(x){if(x.p<=pi)sc=x;});return sc;}
    function light(pi){bs.forEach(function(e,k){e.classList.toggle("on",pi>=beads[k].p||ended);});}
    function show(pi,hl){if(hl)$$("p",rbody).forEach(function(p,k){p.classList.toggle("reading",k===pi);});var sc=sceneFor(pi);if(sc){setBg(sc.bg);SOUND.amb(SOUND.ambFor(sc.bg));}light(pi);}
    function canGo(){return done||ended||TMODE||(mode==="silent"&&sec>=(s.silentMin||420));}
    function upd(){go.disabled=!canGo();if(mode==="silent"&&!canGo()){var left=Math.max(0,Math.ceil((s.silentMin||420)-sec));info.textContent="自己默读：左边原文滚到哪里，画面就跟到哪里。再读 "+Math.floor(left/60)+" 分 "+(left%60)+" 秒，就可以往下。";}}
    function nx(){if(tok!==RUN.token){stop();return;}i=SEQ[pos];if(pos>=SEQ.length){ended=true;stop();show(PARAS.length-1,false);$$("p",rbody).forEach(function(p){p.classList.remove("reading");});light(PARAS.length);info.textContent="听完了。";play.textContent="↺ 从头再听";set("read."+s.id,{sec:Math.round(sec),at:new Date().toISOString()});commit();upd();return;}
      show(i,true);var p=$$("p",rbody)[i];if(p)p.scrollIntoView({block:"center",behavior:reduce?"auto":"smooth"});
      a=new Audio(n.prefix+i+".mp3");a.playbackRate=rate;try{a.preservesPitch=true;}catch(e){}SOUND.duck(true);a.onended=function(){pos++;nx();};a.onerror=function(){pos++;nx();};var pr=a.play();if(pr&&pr.catch)pr.catch(function(){stop();});}
    function stop(){playing=false;if(a){try{a.pause();}catch(e){}}SOUND.duck(false);if(!ended)play.textContent=pos>0?"▶ 接着听":"▶ 开始听";}
    play.addEventListener("click",function(){if(tok!==RUN.token)return;if(playing){stop();return;}if(ended){ended=false;pos=0;}mode="listen";silent.classList.remove("on");VOICE.stop();playing=true;play.textContent="❚❚ 暂停";nx();});
    silent.addEventListener("click",function(){stop();mode="silent";silent.classList.add("on");$$("p",rbody).forEach(function(p){p.classList.remove("reading");});if(isNarrow())openReader();upd();});
    function onScroll(){if(mode!=="silent")return;var ps=$$("p",rbody),r=rbody.getBoundingClientRect(),mid=r.top+r.height*.45,best=0;ps.forEach(function(p,k){if(p.getBoundingClientRect().top<mid)best=k;});show(best,false);}
    rbody.addEventListener("scroll",onScroll,{passive:true});
    var iv=setInterval(function(){if(tok!==RUN.token){clearInterval(iv);rbody.removeEventListener("scroll",onScroll);stop();return;}if((playing||mode==="silent")&&document.visibilityState==="visible")sec+=.5;upd();},500);
    upd();show(SEQ[0],false);
    go.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);if(go.disabled)return;clearInterval(iv);rbody.removeEventListener("scroll",onScroll);stop();$$("p",rbody).forEach(function(p){p.classList.remove("reading");});
      if(!get("read."+s.id))set("read."+s.id,{sec:Math.round(sec),mode:mode,at:new Date().toISOString()});logStep(s.obs,{answer:(mode==="silent"?"默读 ":"听读 ")+Math.round(sec)+" 秒"});commit();clearTask();closeReaderIfNarrow();res();});});};
H.order=function(s,tok){var fb=s.feedbackWho||coach();return say(fill(s.ask||""),s.who,tok).then(function(){return new Promise(function(res,rej){clearTask();
    var thread=el("div",{class:"xthread"});var slots=s.cards.map(function(c,k){var sl=el("span",{class:"xslot"},[el("i"),el("small",{text:String(k+1)})]);thread.append(sl);return sl;});
    var pool=el("div",{class:"xpool"}),at=0,miss=0,mAt=0,BTN={};
    xyShuffle(s.cards.map(function(c,k){return k;})).forEach(function(k){var c=s.cards[k];var b=el("button",{type:"button",class:"xcard"},[el("i",{style:'background-image:url("'+c.img+'")'}),el("span",{text:c.label})]);BTN[k]=b;
      b.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);logStep(s.obs,{try:1});
        if(k!==at&&mAt>=1){miss++;mAt=0;SOUND.sfx("no");logStep(s.obs,{miss:"c"+k});var kk=at;BTN[kk].click();sayQ("两次都没排对。这一颗应该是“"+s.cards[kk].label+"”，已经替你放上。",fb,tok);return;}
        if(k===at){mAt=0;SOUND.sfx("ok");b.classList.add("gone");b.disabled=true;var sl=slots[at];sl.classList.add("on");$("i",sl).style.backgroundImage='url("'+c.img+'")';$("small",sl).textContent=c.label;at++;
          if(at===s.cards.length){logStep(s.obs,{answer:"排好了，错 "+miss+" 次"});commit();setTimeout(res,500);}}
        else{miss++;mAt++;SOUND.sfx("no");xyShake(b);logStep(s.obs,{miss:"c"+k});if(s.miss)sayQ(fill(s.miss),fb,tok);}});pool.append(b);});
    task.append(q(s.q),thread,pool,el("p",{class:"note",text:fill(s.note||"按课文的先后，一颗一颗点。拿不准，看左边的原文。")}));xyLay();});});};
H.tags=function(s,tok){return new Promise(function(res,rej){clearTask();var left=s.scenes.length;var grid=el("div",{class:"xtags"});
    s.scenes.forEach(function(sc,si){var chosen={};var card=el("div",{class:"xtcard"},[el("div",{class:"xtimg",style:'background-image:url("'+sc.img+'")'},[el("b",{text:sc.label})])]);
      var chips=el("div",{class:"xchips"}),ev=el("div",{class:"xev",hidden:""}),see=el("button",{type:"button",class:"ghost",text:"看原文"});see.disabled=true;
      s.tags.forEach(function(t){var c=el("button",{type:"button",class:"xchip",text:t});c.addEventListener("click",function(){if(card.classList.contains("done"))return;chosen[t]=!chosen[t];c.classList.toggle("sel",!!chosen[t]);see.disabled=!Object.keys(chosen).some(function(k){return chosen[k];});});chips.append(c);});
      see.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);card.classList.add("done");see.hidden=true;var soft=false;
        $$(".xchip",chips).forEach(function(c){var t=c.textContent,ok=sc.ok.indexOf(t)>=0;if(chosen[t]&&ok)c.classList.add("ok");else if(chosen[t]){c.classList.add("soft");soft=true;}else if(ok)c.classList.add("also");});
        ev.hidden=false;sc.ev.forEach(function(e){ev.append(el("p",{text:e}));});if(soft)ev.append(el("p",{class:"xsoft",text:fill(s.soft||"这一样，在这一幕的原文里写得不明显，再看看原文。")}));
        SOUND.sfx("ok");logStep(s.obs,{answer:sc.label+"："+Object.keys(chosen).filter(function(k){return chosen[k];}).join("、")});left--;if(!left){commit();setTimeout(res,400);}});
      card.append(chips,see,ev);grid.append(card);});
    task.append(q(s.q),el("p",{class:"note",text:fill(s.note||"每一幕选一两样，再点“看原文”。")}),grid);xyLay();});};
H.curve=function(s,tok){return new Promise(function(res,rej){clearTask();var N=s.points.length,vals=(get(s.key)||[]).slice();for(var k=0;k<N;k++)if(vals[k]==null)vals[k]=50;
    var box=el("div",{class:"xcurve"});var svgNS="http://www.w3.org/2000/svg";var svg=document.createElementNS(svgNS,"svg");svg.setAttribute("viewBox","0 0 1000 300");svg.setAttribute("preserveAspectRatio","none");
    var refL=document.createElementNS(svgNS,"polyline");refL.setAttribute("class","ref");var myL=document.createElementNS(svgNS,"polyline");myL.setAttribute("class","mine");svg.append(refL,myL);box.append(svg,el("span",{class:"xc-top",text:s.top||"欢乐"}),el("span",{class:"xc-bot",text:s.bottom||"凄凉"}));
    function X(k){return (k+.5)/N*1000;}function Y(v){return 280-v/100*260;}
    var beadsE=s.points.map(function(p,k){var b=el("button",{type:"button",class:"xcb","aria-label":p.label+"：上下拖动，或用方向键"},[el("i",{style:p.img?'background-image:url("'+p.img+'")':""})]);var lab=el("small",{class:"xcl",text:p.label});box.append(b,lab);
      function place(){b.style.left=(X(k)/10)+"%";b.style.top=(Y(vals[k])/3)+"%";lab.style.left=(X(k)/10)+"%";}place();b.__place=place;
      b.addEventListener("pointerdown",function(e){e.preventDefault();b.setPointerCapture(e.pointerId);b.classList.add("drag");function mv(ev){var r=box.getBoundingClientRect();var y=(ev.clientY-r.top)/r.height*300;vals[k]=Math.max(0,Math.min(100,Math.round((280-y)/260*100)));place();draw();}
        function up(){b.classList.remove("drag");b.removeEventListener("pointermove",mv);b.removeEventListener("pointerup",up);b.removeEventListener("pointercancel",up);moved=true;}b.addEventListener("pointermove",mv);b.addEventListener("pointerup",up);b.addEventListener("pointercancel",up);});
      b.addEventListener("keydown",function(e){if(e.key==="ArrowUp"||e.key==="ArrowDown"){e.preventDefault();vals[k]=Math.max(0,Math.min(100,vals[k]+(e.key==="ArrowUp"?8:-8)));place();draw();moved=true;}});return b;});
    function draw(){myL.setAttribute("points",vals.map(function(v,k){return X(k)+","+Y(v);}).join(" "));}draw();var moved=false;
    var ok=btn("我放好了"),words=el("div",{class:"xcw",hidden:""});
    task.append(q(s.q),el("p",{class:"note",text:fill(s.note||"把每颗雨珠往上或往下拖，放到你读到的心情高度。")}),box,words,el("div",{class:"row"},[ok]));xyLay();
    ok.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);ok.disabled=true;set(s.key,vals);logStep(s.obs,{answer:s.points.map(function(p,k){return p.label+" "+vals[k];}).join("；")});commit();
      if(s.ref){refL.setAttribute("points",s.ref.map(function(v,k){return X(k)+","+Y(v);}).join(" "));box.classList.add("showref");}
      if(s.words){words.hidden=false;s.words.forEach(function(w,k){words.append(el("div",{class:"xcwi"},[el("b",{text:s.points[k].label}),el("span",{text:w})]));});if(s.refLabel)words.append(el("p",{class:"note",text:s.refLabel}));}
      SOUND.sfx("page");res();});});};
H.sides=function(s,tok){var fb=s.feedbackWho||lead();return new Promise(function(res,rej){clearTask();var left=s.items.length;
    var colL=el("div",{class:"xside"},[el("h4",{text:s.left})]),colR=el("div",{class:"xside r"},[el("h4",{text:s.right})]),pool=el("div",{class:"xspool"});
    xyShuffle(s.items).forEach(function(it){var lb=el("button",{type:"button",class:"ghost",text:"← "+s.left}),rb=el("button",{type:"button",class:"ghost",text:s.right+" →"});var row=el("div",{class:"xsit"},[lb,el("span",{text:it.text}),rb]);
      function pickSide(side){if(tok!==RUN.token)return rej(CANCEL);logStep(s.obs,{try:1});if(side===it.side){SOUND.sfx("ok");row.remove();(side==="L"?colL:colR).append(el("p",{text:it.text}));left--;if(!left){logStep(s.obs,{answer:"分好了"});commit();setTimeout(res,400);}}
        else{SOUND.sfx("no");xyShake(row);logStep(s.obs,{miss:it.text.slice(0,8)});if(s.miss)sayQ(fill(s.miss),fb,tok);}}
      lb.addEventListener("click",function(){pickSide("L");});rb.addEventListener("click",function(){pickSide("R");});pool.append(row);});
    task.append(q(s.q),el("div",{class:"xsides"},[colL,colR]),pool);xyLay();});};
H.soundMap=function(s,tok){return new Promise(function(res,rej){clearTask();var sel=null,left=s.chips.length;var map=el("div",{class:"xsmap"}),tray=el("div",{class:"xstray"});
    var tiles={};s.scenes.forEach(function(sc){var t=el("button",{type:"button",class:"xst",style:'background-image:url("'+sc.img+'")'},[el("b",{text:sc.label}),el("span",{class:"xsg"})]);tiles[sc.id]=t;
      t.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);if(!sel)return;var c=sel.c,b=sel.b;logStep(s.obs,{try:1});
        if(c.scene===sc.id){b.remove();sel=null;$(".xsg",t).append(el("i",{text:c.text}));t.classList.add("got");left--;xyPlay(c.amb);if(!left){logStep(s.obs,{answer:"放好了"});commit();setTimeout(res,700);}}
        else{SOUND.sfx("no");xyShake(t);logStep(s.obs,{miss:c.text});b.dataset.m=(+b.dataset.m||0)+1;if(+b.dataset.m>=2&&tiles[c.scene]){var tt=tiles[c.scene];b.remove();sel=null;$(".xsg",tt).append(el("i",{text:c.text}));tt.classList.add("got");left--;if(!left){logStep(s.obs,{answer:"放好了"});commit();setTimeout(res,700);}}}});map.append(t);});
    xyShuffle(s.chips).forEach(function(c){var b=el("button",{type:"button",class:"xchip",text:c.text});b.addEventListener("click",function(){$$(".xchip",tray).forEach(function(x){x.classList.remove("sel");});b.classList.add("sel");sel={c:c,b:b};});tray.append(b);});
    task.append(q(s.q),el("p",{class:"note",text:fill(s.note||"先点一个声音，再点它所在的那一幕。")}),tray,map);xyLay();});};
function xyPlay(name){if(!name||!SOUND.isOn()){SOUND.sfx("ok");return;}try{var a=new Audio("amb/"+name+".mp3");a.volume=.75;a.currentTime=0;var p=a.play();a.addEventListener("loadedmetadata",function(){try{a.currentTime=Math.min(6,a.duration/3);}catch(e){}});setTimeout(function(){var v=.75,iv=setInterval(function(){v-=.08;if(v<=0){clearInterval(iv);a.pause();}else a.volume=v;},60);},2200);if(p&&p.catch)p.catch(function(){});}catch(e){SOUND.sfx("ok");}}
/* 11-23 麦琪试用反馈“点一下出现几条句子，后来又不见了”：lines、fade 展示完自己往下走，下一步若会清屏（mc、note、assemble……），
   学生还没读完就被换掉。下一步是 say 这类不清屏、自己会等“继续”的，照旧直接往下；否则停住，等学生点“继续”。 */
var KEEPTASK={say:1,me:1,todo:1,next:1};
function holdShown(nx,tok){if(KEEPTASK[nx])return Promise.resolve();return next("继续",tok,true);}
H.fade=function(s,tok){var nx=NEXT;return new Promise(function(res,rej){clearTask();var at=0;var line=el("div",{class:"xfade"});var segs=s.items.map(function(t,k){var g=el("div",{class:"xfs",style:"--w:"+(10-k*3.4)+"px"},[el("span",{text:"……"})]);line.append(g);return g;});var pool=el("div",{class:"xpool"});
    xyShuffle(s.items.map(function(t,k){return k;})).forEach(function(k){var b=el("button",{type:"button",class:"xchip",text:s.items[k]});b.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);
      if(k===at){b.remove();segs[at].classList.add("on");$("span",segs[at]).textContent=s.items[k];at++;SOUND.ambScale([1,.6,.3,.08][at]);SOUND.sfx("page");if(at===s.items.length){logStep(s.obs,{answer:"排好了"});commit();setTimeout(function(){SOUND.ambScale(1);if(tok!==RUN.token)return;holdShown(nx,tok).then(res,rej);},1800);}}
      else{SOUND.sfx("no");xyShake(b);}});pool.append(b);});
    task.append(q(s.q),line,pool);xyLay();});};
H.assemble=function(s,tok){return new Promise(function(res,rej){clearTask();var left=s.slots.length,box=el("div",{class:"xasm"});
    s.slots.forEach(function(sl,si){var blank=el("span",{class:"xblank",text:"＿＿＿＿＿＿"});var row=el("div",{class:"xarow"},[el("p",{},[sl.pre,blank,sl.post||"。"])]);var chips=el("div",{class:"xchips"});
      xyShuffle(sl.options).forEach(function(o){var b=el("button",{type:"button",class:"xchip",text:o.text});b.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);logStep(s.obs,{try:1});
        if(o.ok){SOUND.sfx("ok");blank.textContent=o.text;blank.classList.add("on");chips.remove();left--;if(!left){logStep(s.obs,{answer:s.slots.map(function(x){return x.pre+"…";}).join(" ")});commit();setTimeout(res,600);}}
        else{SOUND.sfx("no");b.classList.add("no");b.disabled=true;logStep(s.obs,{miss:o.text.slice(0,8)});if(chips.querySelectorAll("button.no").length>=2){var okO=sl.options.filter(function(x){return x.ok;})[0];if(okO){blank.textContent=okO.text;blank.classList.add("on");chips.remove();row.append(el("p",{class:"note mcrev",text:"两次都没选对，正确的是“"+okO.text+"”。这道题记作答错。"}));left--;if(!left){logStep(s.obs,{answer:s.slots.map(function(x){return x.pre+"…";}).join(" ")});commit();setTimeout(res,1600);}return;}}if(o.reply)sayQ(fill(o.reply),o.who||lead(),tok);}});chips.append(b);});row.append(chips);box.append(row);});
    task.append(q(s.q),box);xyLay();});};
H.lines=function(s,tok){var nx=NEXT;return new Promise(function(res,rej){clearTask();var list=el("div",{class:"xlines"});var go=s.tap?btn(s.tap):null;
    function run(){if(go)go.remove();s.items.forEach(function(t,k){setTimeout(function(){if(tok!==RUN.token)return;list.append(el("p",{class:"xli",text:t}));SOUND.sfx("page");if(k===s.items.length-1)setTimeout(function(){if(tok!==RUN.token)return;holdShown(nx,tok).then(res,rej);},600);},reduce?0:k*900);});}
    [s.q?q(s.q,true):null,list,go].forEach(function(x){if(x)task.append(x);});xyLay();if(go)go.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);run();});else run();});};
H.note=function(s,tok){var NCm=["","①","②","③","④","⑤","⑥","⑦","⑧","⑨","⑩","⑪","⑫","⑬"];clearTask();
  var card=el("div",{class:"xnote"},[el("div",{class:"xnh"},[el("b",{text:s.label||("笔记卡"+(NCm[s.n]||s.n))}),el("span",{class:"seal",text:s.seal||"抄到课本"})]),
    el("h5",{text:"怎么抄"}),el("ol",{},s.how.map(function(h){return el("li",{text:h});})),el("h5",{text:"抄什么"}),el("div",{class:"xnw"},s.what.map(function(w){return el("p",{text:w});})),el("p",{class:"xnfoot",text:"慢慢抄，抄好了自己点“我抄好了”。以后在“我的笔记本”里还能再看到这张卡。"})]);
  task.append(card);xyLay();if(s.mark&&s.mark.length){R.keys={};var first=null;SENT.forEach(function(x){if(s.mark.some(function(m){return x.t.indexOf(m)>=0;})){R.keys[x.id]=1;if(first==null)first=x.id;}});paintMarks();if(first!=null){var se=$('.s[data-id="'+first+'"]',rbody);if(se)try{se.scrollIntoView({block:"center",behavior:reduce?"auto":"smooth"});}catch(e){}}}
  set("nc."+s.n,{at:new Date().toISOString()});commit();logStep(s.obs||{id:"nc"+s.n,label:s.label||("笔记卡"+s.n),skill:"笔记"},{answer:"看到笔记卡"});
  try{card.scrollIntoView({block:"nearest",behavior:reduce?"auto":"smooth"});}catch(e){}
  var lock=TMODE?0:(s.lock||8);var p=s.text?say(fill(s.text),s.who,tok):Promise.resolve();
  return p.then(function(){var pr=next("我抄好了",tok,false);if(lock>0){var t=lock;bCont.disabled=true;var lab=function(){bCont.textContent="先"+(s.seal||"抄到课本")+"上……"+t;};lab();var iv=setInterval(function(){if(tok!==RUN.token){clearInterval(iv);bCont.disabled=false;return;}t--;if(t<=0){clearInterval(iv);bCont.disabled=false;bCont.textContent="我抄好了 ▸";}else lab();},1000);}return pr;});};

/* ================= 11-19《夜雨寄北》的新互动 =================
   poemHide 诗句先藏起来，写到哪句亮哪句　write 诗人一字一字写下一句（配他的声音）
   pond 秋池涨满　candle 剪烛（屋里变暗，点了才亮）　askAuthor 问作者（选问题，听回答）
   recite 跟着画面背（三轮遮字）　dictate 默写，逐字核对　bins 分到几栏 */
function yyShowUpto(n){var ps=$$("p",rbody).slice(0,PARAS.length);$$("p",rbody).slice(PARAS.length).forEach(function(p){p.classList.remove("yyhid");});ps.forEach(function(p,k){if(!p.dataset.ph){var t=(PARAS[k]||p.textContent||"");p.dataset.ph=t.replace(/[^，。、！？]/g,"□");}p.classList.toggle("yyhid",k>=n);p.classList.toggle("yynew",false);});
  rbody.classList.toggle("yypend",n<ps.length);rbody.classList.toggle("yynone",n<=0);if(S.data&&S.data.xink)xstInkPaint(n);}
H.poemHide=function(s){yyShowUpto(s.upto==null?4:s.upto);return Promise.resolve();};
H.write=function(s,tok){var t=s.text||PARAS[s.line]||"";var shown=s.text?s.show:s.line;clearTask();var card=el("div",{class:"yywrite"});var row=el("div",{class:"yyw-line"});card.append(row);task.append(card);xyLay();
  var chars=t.split(""),i=0;return new Promise(function(res,rej){function step(){if(tok!==RUN.token)return rej(CANCEL);if(i>=chars.length){var p=shown!=null?$$("p",rbody)[shown]:null;if(p){p.classList.remove("yyhid");p.classList.add("yynew");var left=$$("p.yyhid",rbody).length;rbody.classList.toggle("yypend",left>0);rbody.classList.remove("yynone");try{p.scrollIntoView({block:"center",behavior:reduce?"auto":"smooth"});}catch(e){}}SOUND.sfx("page");res();return;}
      row.append(el("span",{class:"yyc",text:chars[i]}));i++;var sp=s.speed||260;setTimeout(step,reduce?0:(/[，。；：]/.test(chars[i-1])?Math.round(sp*.5):sp));}step();})
   .then(function(){return say(t,s.who||"lsy",tok);}).then(function(){return next("继续",tok,true);});};
H.pond=function(s,tok){clearTask();var box=el("div",{class:"yypond"},[el("div",{class:"yyp-water"}),el("div",{class:"yyp-mark",text:"前几天的水位"}),el("div",{class:"yyp-label",text:"秋池"})]);
  task.append(q(s.q||"看窗外的池子。"),box,el("p",{class:"note",text:fill(s.note||"")}));xyLay();
  return new Promise(function(res,rej){setTimeout(function(){box.classList.add("rise");},300);setTimeout(function(){if(tok!==RUN.token)return rej(CANCEL);res();},reduce?600:6500);}).then(function(){return next("继续",tok,true);});};
H.candle=function(s,tok){clearTask();var dim=$("#yydim");if(!dim){dim=el("div",{id:"yydim","aria-hidden":"true"});document.body.append(dim);}
  var c=el("div",{class:"yycandle dimmed"},[el("div",{class:"yyc-flame"}),el("div",{class:"yyc-wick"}),el("div",{class:"yyc-body"})]);var b=btn(s.btn||"✂ 剪烛");var msg=el("p",{class:"note",text:""});
  task.append(q(s.q),el("div",{class:"yyc-row"},[c,b]),msg);xyLay();setTimeout(function(){dim.classList.add("on");},50);
  return new Promise(function(res,rej){b.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);b.disabled=true;c.classList.remove("dimmed");c.classList.add("trim");dim.classList.remove("on");SOUND.sfx("ok");msg.textContent=fill(s.done||"");logStep(s.obs,{answer:"剪了烛"});setTimeout(res,900);});});};
H.askAuthor=function(s,tok){var asked=0;clearTask();var list=el("div",{class:"yyask"});var go=btn("问好了，继续");go.disabled=true;
  task.append(q(s.q||"想问什么？"),list,el("div",{class:"row"},[go]));xyLay();
  return new Promise(function(res,rej){var busy=false;s.questions.forEach(function(qq,k){var b=el("button",{type:"button",class:"yyq"},[el("b",{text:"问："}),el("span",{text:qq.q})]);
      b.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);if(busy||b.disabled)return;busy=true;b.disabled=true;b.classList.add("asked");logStep(s.obs,{answer:"问了："+qq.q});commit();
        qq.a.reduce(function(p,line){return p.then(function(){return say(line,s.who,tok);});},Promise.resolve()).then(function(){busy=false;asked++;if(asked>=(s.min||1))go.disabled=false;},function(){busy=false;});});list.append(b);});
    go.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);if(go.disabled||busy)return;clearTask();res();});});};
H.recite=function(s,tok){clearTask();var L4=(s.lines||PARAS).map(function(t){return t.replace(/[，。；：、！？]/g,"");});var round=0,peeks=0;
  var names=["第一轮：看着读","第二轮：藏一半","第三轮：只留开头两个字","第四轮：只看画面"];
  var head=el("div",{class:"yyr-head"}),list=el("div",{class:"yyr"}),go=btn("我背出来了 →");
  function mask(t,k){if(round===0)return t.split("").map(function(c){return {c:c,h:false};});
    return t.split("").map(function(c,i){var h=round===1?(i>=Math.ceil(t.length/2)):round===2?(i>=2):true;return {c:c,h:h};});}
  function paint(){head.textContent=names[round];list.innerHTML="";L4.forEach(function(t,k){var row=el("div",{class:"yyr-row"},[el("i",{style:'background-image:url("'+(s.pics[k]||s.pics[s.pics.length-1]||"")+'")'}),el("small",{text:(s.cues||[])[k]||""})]);var line=el("div",{class:"yyr-line"});
      mask(t,k).forEach(function(o){var sp=el("span",{class:"yyr-c"+(o.h?" hid":""),text:o.c});if(o.h)sp.addEventListener("click",function(){if(sp.classList.contains("hid")){sp.classList.remove("hid");sp.classList.add("peek");peeks++;}});line.append(sp);});row.append(line);list.append(row);});
    go.textContent=round<3?"我背出来了 →":"背完了 ✓";}
  paint();task.append(q(s.q),head,list,el("p",{class:"note",text:"想不起来的字，点一下可以偷看。"}),el("div",{class:"row"},[go]));xyLay();
  return new Promise(function(res,rej){go.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);SOUND.sfx("page");if(round<3){round++;paint();xyLay();return;}logStep(s.obs,{answer:"背完四轮，偷看 "+peeks+" 个字"});commit();clearTask();res();});});};
H.dictate=function(s,tok){clearTask();var want=(s.lines||PARAS).map(function(t){return t.replace(/[，。、！？；：\s]/g,"");});var tries=0;
  var box=el("div",{class:"yyd"}),ins=want.map(function(w,k){var inp=el("input",{type:"text",class:"yyd-in",autocomplete:"off",autocapitalize:"off",spellcheck:"false","aria-label":"第"+(k+1)+"句",placeholder:(s.ph&&s.ph[k])||("第"+(k+1)+"句")});
      inp.addEventListener("paste",function(e){e.preventDefault();});inp.addEventListener("drop",function(e){e.preventDefault();});var fb=el("div",{class:"yyd-fb"});box.append(el("div",{class:"yyd-row"},[inp,fb]));return {inp:inp,fb:fb};});
  var go=btn("核对"),msg=el("p",{class:"note"});var prev=get(s.key);if(prev&&prev.lines)prev.lines.forEach(function(v,k){if(ins[k])ins[k].inp.value=v;});
  task.append(q(s.q),box,el("div",{class:"row"},[go]),msg);xyLay();
  if(isNarrow())closeReaderIfNarrow();var oldVis="";rbody.style.visibility="hidden";var ivD=setInterval(function(){if(tok!==RUN.token){clearInterval(ivD);rbody.style.visibility=oldVis;}},400);
  return new Promise(function(res,rej){function finish(){clearInterval(ivD);rbody.style.visibility=oldVis;clearTask();res();}
    go.addEventListener("click",function(){if(tok!==RUN.token){rbody.style.visibility=oldVis;return rej(CANCEL);}
      if(go.textContent.indexOf("继续")>=0){finish();return;}
      tries++;var wrong=0,lines=[];ins.forEach(function(o,k){var v=o.inp.value.replace(/[，。、！？,.!?\s]/g,"");lines.push(o.inp.value);var w=want[k];o.fb.innerHTML="";
        var ok=v===w;if(!ok)wrong++;o.inp.classList.toggle("ok",ok);o.inp.classList.toggle("no",!ok);
        if(!ok){var out=el("span");for(var i=0;i<Math.max(v.length,w.length);i++){var a=v[i]||"□",b=w[i];out.append(el("b",{class:a===b?"c":"x",text:a}));}o.fb.append(out);o.fb.append(el("span",{class:"yyd-ans",text:"　应为："+w}));/* 12-11 老师：错的那一行直接写出“应为”，免得把学生写的看成答案 */}});
      set(s.key,{lines:lines,tries:tries,ok:!wrong,at:new Date().toISOString()});logStep(s.obs,{try:1,answer:lines.join(" / ")+(wrong?"（错 "+wrong+" 句）":"（全对）")});if(wrong)logStep(s.obs,{miss:"d"+tries});commit();
      if(!wrong){SOUND.sfx("ok");msg.textContent="全对！";go.textContent="继续 ▸";}
      else{SOUND.sfx("no");msg.textContent="红色的字是你写错的（□ 表示少写了字），后面是应为的写法。照着改过来，再核对。";if(tries>=4){go.textContent="继续 ▸";}}});});};

/* ===== 《小石潭记》专用互动（11-20） ===== */
/* 听：竹林那边的水声，夹着玉佩相碰的叮咚声（WebAudio 合成，不用录音文件） */
function xstJade(n){try{var A=window.__xstAC||(window.__xstAC=new (window.AudioContext||window.webkitAudioContext)());if(A.state==="suspended")A.resume();var t0=A.currentTime+.05;
  for(var k=0;k<n;k++){var t=t0+k*(.28+Math.random()*.35),f=[1568,1760,2093,2349,2637][Math.floor(Math.random()*5)];[1,2.76,5.4].forEach(function(m,j){var o=A.createOscillator(),g=A.createGain();o.type="sine";o.frequency.value=f*m;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime([.16,.06,.025][j],t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+[1.6,.7,.35][j]);o.connect(g);g.connect(A.destination);o.start(t);o.stop(t+1.7);});}}catch(e){}}
/* 11-21 换成真实溪水录音（BigSoundBank《Brooklet》CC0）；放不出来才退回合成的叮咚声 */
function xstHearPlay(){try{var a=new Audio("amb/xst-hear.mp3?v=1");a.volume=.9;var p=a.play();if(p&&p.catch)p.catch(function(){xstJade(7);});}catch(e){xstJade(7);}}
H.xstHear=function(s,tok){clearTask();closeReaderIfNarrow();var box=el("div",{class:"xsthear"},[el("div",{class:"xh-bamboo"}),el("div",{class:"xh-wave"},[el("i"),el("i"),el("i"),el("i"),el("i")])]);var b=btn(s.btn||"👂 侧耳听一听");var msg=el("p",{class:"note",text:""});
  task.append(q(s.q),box,el("div",{class:"row"},[b]),msg);xyLay();
  return new Promise(function(res,rej){b.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);b.disabled=true;box.classList.add("on");xstHearPlay();msg.textContent=fill(s.done||"");logStep(s.obs,{answer:"听了水声"});setTimeout(function(){if(tok!==RUN.token)return rej(CANCEL);res();},reduce?300:4200);});}).then(function(){return next("继续",tok,true);});};
/* 伐竹取道：点三下砍开竹子，后面露出小潭 */
H.xstCut=function(s,tok){clearTask();closeReaderIfNarrow();var n=s.times||3,cut=0;var box=el("div",{class:"xstcut"},[el("div",{class:"xc-pond"}),el("div",{class:"xc-l"}),el("div",{class:"xc-r"})]);var b=btn(s.btn||"🪓 砍开竹子");var msg=el("p",{class:"note",text:"还要砍 "+n+" 下"});
  task.append(q(s.q),box,el("div",{class:"row"},[b]),msg);xyLay();
  return new Promise(function(res,rej){b.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);cut++;SOUND.sfx("page");box.style.setProperty("--open",(cut/n).toFixed(2));xyShake(box);
      if(cut<n){msg.textContent="还要砍 "+(n-cut)+" 下";return;}b.disabled=true;box.classList.add("open");msg.textContent=fill(s.done||"");logStep(s.obs,{answer:"开出了路"});setTimeout(function(){if(tok!==RUN.token)return rej(CANCEL);res();},reduce?200:1600);});}).then(function(){return next("继续",tok,true);});};
/* 潭底的石头：按词找形状（坻、屿、嵁、岩），一次一个，点错了给提示 */
function xstStonesSvg(){var B={a:[0.5,46,24.5,13],b:[26,25,22,33],c:[48.5,29.5,27,28.5],d:[76,14.5,23.5,43.5]};var h='<img src="img/xst-stones.webp" alt="潭边四块露出水面的石头：低平的一块、长着草木的小岛、高低不平的一片岩石、高高耸起的大石" draggable="false">';
  for(var k in B){var b=B[k];h+='<div class="xs-shape'+(k==="a"?" low":"")+'" data-k="'+k+'" role="button" tabindex="0" style="left:'+b[0]+'%;top:'+b[1]+'%;width:'+b[2]+'%;height:'+b[3]+'%"></div>';}return h;}
H.xstStones=function(s,tok){clearTask();closeReaderIfNarrow();var fb=s.feedbackWho||lead();var box=el("div",{class:"xststones"});box.innerHTML=xstStonesSvg();var cue=el("div",{class:"xs-cue"});var idx=0,miss=0;
  task.append(q(s.q),cue,box);xyLay();
  return new Promise(function(res,rej){function show(){var it=s.items[idx];cue.innerHTML="";cue.append(el("b",{text:it.w}),el("span",{text:"："+it.gloss+"。点一点，是哪一块？"}));}
    show();$$(".xs-shape",box).forEach(function(g){g.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);if(idx>=s.items.length)return;var it=s.items[idx];logStep(s.obs,{try:1});
      if(g.dataset.k===it.k){SOUND.sfx("ok");g.classList.add("got");g.append(el("span",{class:"xs-w",text:it.w}));idx++;
        if(idx>=s.items.length){cue.innerHTML="";cue.append(el("span",{text:fill(s.done||"都找到了。")}));logStep(s.obs,{answer:"四种都找对了"+(miss?"（点错 "+miss+" 次）":"")});commit();setTimeout(function(){res();},700);}else show();}
      else{SOUND.sfx("no");miss++;xyShake(g);logStep(s.obs,{miss:it.w});box.dataset["m"+idx]=(+box.dataset["m"+idx]||0)+1;if(+box.dataset["m"+idx]>=2){var gg=$$(".xs-shape",box).filter(function(x){return x.dataset.k===it.k;})[0];if(gg){sayQ("两次都没点对。“"+it.w+"”是亮起来的这一块。",fb,tok);gg.dispatchEvent(new MouseEvent("click",{bubbles:true}));return;}}if(it.hint)sayQ(fill(it.hint),fb,tok);}});});}).then(function(){return next("继续",tok,true);});};
/* 一潭鱼：清得像没有水；三步：佁然不动 → 俶尔远逝 → 往来翕忽 */
H.xstFish=function(s,tok){clearTask();closeReaderIfNarrow();var box=el("div",{class:"xstfish ph0"});var fish=[];for(var k=0;k<16;k++){var f=el("div",{class:"xf",style:"--x:"+(5+(k*23)%82)+"%;--y:"+(8+((k*37)%70))+"%;--d:"+(k*0.37).toFixed(2)+"s"},[el("i",{class:"xf-body"}),el("i",{class:"xf-sh"})]);fish.push(f);box.append(f);}
  box.append(el("div",{class:"xf-sun"}));var cap=el("div",{class:"xf-cap"});var b=btn(s.steps[0].btn);var idx=0;
  task.append(q(s.q),box,cap,el("div",{class:"row"},[b]));xyLay();cap.textContent=s.steps[0].cap||"";
  return new Promise(function(res,rej){b.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);var st=s.steps[idx];SOUND.sfx("page");box.className="xstfish "+st.ph;cap.textContent=st.after||"";logStep(s.obs,{answer:st.ph});idx++;
      if(idx>=s.steps.length){b.disabled=true;commit();setTimeout(function(){if(tok!==RUN.token)return rej(CANCEL);res();},reduce?200:1800);return;}b.textContent=s.steps[idx].btn;});}).then(function(){return next("继续",tok,true);});};
/* ===== 小石潭记 11-20 改版：走到哪里写到哪里（xstScene）、炼字（xstLian）、落笔进左边原文（xstInk）、一潭鱼动手看（xstPond） ===== */
/* 落笔：左边原文按句出现。S.data.xink = {句子编号:1}；只管还藏着的段落（poemHide 已整段放出来的不动） */
function xstInkPaint(n){var ink=(S.data&&S.data.xink)||{},any=false;$$("p",rbody).slice(0,PARAS.length).forEach(function(p,k){if(n!=null&&k<n)return;var ids=PSENT[k]||[],got=ids.filter(function(id){return ink[id];});
  if(!got.length){p.classList.remove("xpart");return;}any=true;var all=got.length===ids.length;p.classList.remove("yyhid");p.classList.toggle("xpart",!all);
  ids.forEach(function(id){var sp=$('.s[data-id="'+id+'"]',p);if(!sp)return;if(!sp.dataset.ph)sp.dataset.ph=SENT[id].t.replace(/[^，。、！？；：]/g,"□");sp.classList.toggle("xsh",!all&&!ink[id]);});});
  if(any){rbody.classList.remove("yynone");rbody.classList.toggle("yypend",$$("p.yyhid,p.xpart",rbody).length>0);}}
function xstFindSent(t){var n=String(t).replace(/\s/g,"");for(var k=0;k<SENT.length;k++){if(SENT[k].t.replace(/\s/g,"")===n)return k;}for(var j=0;j<SENT.length;j++){if(SENT[j].t.indexOf(n)>=0||n.indexOf(SENT[j].t)>=0)return j;}return -1;}
H.xstInk=function(s,tok){var id=xstFindSent(s.text);if(!S.data.xink)S.data.xink={};if(id>=0)S.data.xink[id]=1;commit();xstInkPaint(null);if(isNarrow())openReader();
  var sp=id>=0?$('.s[data-id="'+id+'"]',rbody):null;if(sp){sp.classList.remove("xnew");void sp.offsetWidth;sp.classList.add("xnew");try{sp.scrollIntoView({block:"center",behavior:reduce?"auto":"smooth"});}catch(e){}}
  SOUND.sfx("page");clearTask();var card=el("div",{class:"xinkcard"},[el("div",{class:"xi-brush",text:"✒"}),el("div",{class:"xi-t",text:s.text}),el("p",{class:"note",text:fill(s.note||"柳先生写下了这一句。看左边，文章又多了一句。")})]);task.append(card);xyLay();
  return say(s.text,s.who||"lzy",tok).then(function(){return next("继续",tok,true);});};
/* 炼字：句子里空一个词，学生先替柳先生选，再看他用的是哪个、为什么 */
H.xstLian=function(s,tok){clearTask();closeReaderIfNarrow();var who=s.who||"lzy";var parts=String(s.text).split(s.blank);var blank=el("span",{class:"xl-blank",text:"　".repeat(Math.max(1,s.blank.length))});
  var line=el("div",{class:"xl-line"},[parts[0],blank,parts.slice(1).join(s.blank)]);var opts=el("div",{class:"xl-opts"});var cap=el("p",{class:"note",text:fill(s.tip||"你来替柳先生落笔：点一个词，放进空格里。")});
  task.append(q(s.q),el("div",{class:"xlian"},[el("div",{class:"xl-paper"},[line]),opts]),cap);xyLay();
  return new Promise(function(res,rej){var done=false;s.options.forEach(function(o,i){var b=el("button",{type:"button",class:"xl-opt","data-i":String(i)},[el("b",{text:o.t})]);opts.append(b);
    b.addEventListener("click",function(){if(done)return;if(tok!==RUN.token)return rej(CANCEL);done=true;$$(".xl-opt",opts).forEach(function(x){x.disabled=true;});b.classList.add("picked");
      blank.textContent=o.t;blank.classList.add("mine");SOUND.sfx("page");logStep(s.obs,{answer:o.t+(o.ok?"（和柳宗元一样）":"（柳宗元用的是“"+s.blank+"”）")});commit();
      cap.textContent=o.ok?"你放进去的，正是柳先生写的。":"你放进去的是“"+o.t+"”。听听柳先生怎么说。";
      say(fill(o.reply),who,tok).then(function(){if(!o.ok){blank.classList.remove("mine");blank.classList.add("real");blank.textContent=s.blank;cap.textContent="柳先生写的是“"+s.blank+"”。";SOUND.sfx("ok");}else{blank.classList.add("real");}
        return s.reveal?say(fill(s.reveal),s.revealWho||who,tok):null;}).then(res,rej);});});}).then(function(){return next("继续",tok,true);});};
/* 走到哪里写到哪里：一张场景大图，发光的地方点进去，各自带一段小环节；都看过了才往下走 */
H.xstScene=function(s,tok){closeReaderIfNarrow();var seen={};var need=s.need||s.spots.length;
  function render(){clearTask();var box=el("div",{class:"xscene"+(s.chill?" chilly":"")},[el("img",{src:s.img,alt:s.alt||"",draggable:"false"})]);var cnt=Object.keys(seen).length;if(s.chill){box.style.setProperty("--chill",(cnt/s.spots.length).toFixed(2));box.append(el("div",{class:"xtherm","aria-hidden":"true"},[el("i",{style:"height:"+Math.round(90-cnt/s.spots.length*75)+"%"})]));}
    s.spots.forEach(function(p){var b=el("button",{type:"button",class:"xsp"+(seen[p.id]?" seen":"")+(p.x>80?" r":p.x<20?" l":"")+(p.y>78?" up":""),"data-id":p.id,style:"left:"+p.x+"%;top:"+p.y+"%","aria-label":p.label},[el("i"),el("span",{text:(seen[p.id]?"✓ ":"")+p.label})]);box.append(b);});
    var tip=el("p",{class:"note xs-tip",text:cnt>=need?fill(s.done||"都看过了。"):fill(s.tip||"点画面里发光的地方，看一看。")+"（"+cnt+"/"+s.spots.length+"）"});
    task.append(q(s.q),box,tip);xyLay();return box;}
  return new Promise(function(res,rej){function loop(){if(tok!==RUN.token)return rej(CANCEL);var box=render();if(Object.keys(seen).length>=need){setTimeout(function(){if(tok!==RUN.token)return rej(CANCEL);res();},400);return;}
      $$(".xsp",box).forEach(function(b){b.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);var p=s.spots.filter(function(x){return x.id===b.dataset.id;})[0];if(!p)return;
        if(seen[p.id]&&!p.again)return;seen[p.id]=1;logStep(s.obs,{answer:"看了"+Object.keys(seen).length+"处"});SOUND.sfx("page");box.style.transformOrigin=p.x+"% "+p.y+"%";box.classList.add("zoom");
        setTimeout(function(){if(tok!==RUN.token)return rej(CANCEL);runSteps(p.steps||[],tok).then(loop,rej);},reduce?50:750);});});}
    loop();}).then(function(){return next("继续",tok,true);});};
/* 一潭鱼：phase "drift" 只看鱼在“空中”游；phase "rest"：拨开云（阳光、影子、一动不动）→ 点水面（忽然游远）→ 手放进水里（来来往往，围着你游） */
H.xstPond=function(s,tok){clearTask();closeReaderIfNarrow();var box=el("div",{class:"xpond"}),fl=el("div",{class:"xp-fish"}),sl=el("div",{class:"xp-shadow"}),cloud=el("div",{class:"xp-cloud"}),sun=el("div",{class:"xp-sun"});
  box.append(sl,fl,sun);var cap=el("p",{class:"xf-cap"});var row=el("div",{class:"row"});task.append(q(s.q),box,cap,row);xyLay();
  var N=s.n||16,F=[],W=0,Hh=0,mode="drift",ptr=null,raf=0,alive=true,still=false;
  function sz(){W=box.clientWidth;Hh=box.clientHeight;}sz();
  for(var k=0;k<N;k++){var f=el("i",{class:"xpf"}),h=el("i",{class:"xps"});fl.append(f);sl.append(h);F.push({e:f,h:h,x:W*(.12+.76*Math.random()),y:Hh*(.15+.7*Math.random()),vx:(Math.random()-.5),vy:(Math.random()-.5)*.4,ox:(Math.random()-.5)*120,oy:(Math.random()-.5)*80,tx:0,ty:0,a:0});}
  function tgt(f){f.tx=W*(.08+.84*Math.random());f.ty=Hh*(.1+.8*Math.random());}F.forEach(tgt);
  function tick(){if(!alive)return;if(tok!==RUN.token){alive=false;return;}if(!W)sz();
    F.forEach(function(f,i){var sp=mode==="drift"?.45:mode==="still"?0:mode==="flee"?9:mode==="back"?2.2:3.2;
      if(mode==="still"){f.vx*=.85;f.vy*=.85;}
      else if(mode==="flee"){}
      else{var tx=f.tx,ty=f.ty;if(mode==="play"&&ptr){tx=ptr.x+f.ox;ty=ptr.y+f.oy;}var dx=tx-f.x,dy=ty-f.y,d=Math.hypot(dx,dy)||1;if(d<14&&!(mode==="play"&&ptr))tgt(f);
        var burst=(mode==="play"&&Math.random()<.02)?2.4:1;f.vx+=(dx/d*sp*burst-f.vx)*.08;f.vy+=(dy/d*sp*burst-f.vy)*.08;if(mode==="play"&&ptr&&d<30){f.ox=(Math.random()-.5)*130;f.oy=(Math.random()-.5)*90;}}
      f.x+=f.vx;f.y+=f.vy;var spd=Math.hypot(f.vx,f.vy);if(spd>.08)f.a=Math.atan2(f.vy,f.vx);
      f.e.style.transform="translate("+(f.x-22).toFixed(1)+"px,"+(f.y-6).toFixed(1)+"px) rotate("+f.a.toFixed(2)+"rad)";
      f.h.style.transform="translate("+(f.x-22+14).toFixed(1)+"px,"+(f.y-6+26).toFixed(1)+"px) rotate("+f.a.toFixed(2)+"rad)";});
    raf=requestAnimationFrame(tick);}
  raf=requestAnimationFrame(tick);
  function stop(){alive=false;cancelAnimationFrame(raf);}
  function step(label,fn){row.innerHTML="";var b=btn(label);b.classList.add("xp-btn");row.append(b);b.addEventListener("click",fn);return b;}
  return new Promise(function(res,rej){function fin(){row.innerHTML="";var b=btn(s.doneBtn||"继续 ▸");b.classList.add("xp-btn");row.append(b);b.addEventListener("click",function(){stop();res();});}
    if(s.phase==="drift"){box.classList.add("cloudy");cap.textContent=fill(s.c0||"看这些鱼。");setTimeout(function(){if(tok!==RUN.token)return;logStep(s.obs,{answer:"看了鱼"});fin();},reduce?100:2500);return;}
    box.append(cloud);box.classList.add("cloudy");mode="drift";cap.textContent=fill(s.c1||"一片云遮着太阳。点一下云，把它拨开。");
    function sunUp(){if(!box.classList.contains("cloudy"))return;if(tok!==RUN.token)return rej(CANCEL);box.classList.remove("cloudy");box.classList.add("sunny");mode="still";row.innerHTML="";SOUND.sfx("ok");cap.textContent=fill(s.c2||"阳光照到潭底，影子落在石头上。鱼一动不动。");logStep(s.obs,{answer:"拨开云"});
      setTimeout(function(){if(tok!==RUN.token)return;cap.textContent=fill(s.c2b||"伸手点一下水面看看。");step("✋ 点一下水面",function(){tap({x:W*.5,y:Hh*.5});});box.addEventListener("pointerdown",onTap);},reduce?100:2600);}
    cloud.addEventListener("click",sunUp);step("☀ 拨开云",sunUp);
    var tapped=false;function onTap(e){var r=box.getBoundingClientRect();tap({x:e.clientX-r.left,y:e.clientY-r.top});}
    function tap(p){if(tapped||mode!=="still")return;if(tok!==RUN.token)return rej(CANCEL);tapped=true;box.removeEventListener("pointerdown",onTap);var rp=el("i",{class:"xp-ripple",style:"left:"+p.x+"px;top:"+p.y+"px"});box.append(rp);SOUND.sfx("page");
      mode="flee";F.forEach(function(f){var dx=f.x-p.x,dy=f.y-p.y,d=Math.hypot(dx,dy)||1;f.vx=dx/d*(7+Math.random()*4);f.vy=dy/d*(7+Math.random()*4);});cap.textContent=fill(s.c3||"忽然，鱼一下子游远了。");row.innerHTML="";logStep(s.obs,{answer:"点了水面"});
      setTimeout(function(){if(tok!==RUN.token)return;F.forEach(function(f){var side=Math.random()<.5;f.x=side?-30:W+30;f.y=Hh*(.1+.8*Math.random());f.vx=0;f.vy=0;tgt(f);});mode="back";cap.textContent=fill(s.c4||"过了一会儿，它们又游回来了。把手（鼠标）放进水里，慢慢动一动。");
        var moved=0,last=null;function mv(e){var r=box.getBoundingClientRect();var p2={x:e.clientX-r.left,y:e.clientY-r.top};if(last)moved+=Math.hypot(p2.x-last.x,p2.y-last.y);last=p2;ptr=p2;mode="play";if(moved>500&&!box.dataset.ok){box.dataset.ok="1";cap.textContent=fill(s.c5||"它们来来往往，围着你的手游，一会儿过来，一会儿又跑开。");logStep(s.obs,{answer:"手放进水里"});fin();}}
        box.addEventListener("pointermove",mv);box.addEventListener("pointerleave",function(){ptr=null;mode="play";});
        setTimeout(function(){if(tok!==RUN.token)return;mode=ptr?"play":"play";if(!box.dataset.ok){step("👀 就这样看着",function(){box.dataset.ok="1";cap.textContent=fill(s.c5||"它们来来往往，轻快极了。");fin();});}},reduce?100:5000);},1500);}
  }).then(function(){stop();},function(e){stop();throw e;});};
/* ===== 小石潭记 第2、3天（11-21）：顺着溪水画（xstTrace）、断句（xstDuan）；xstScene 加 chill（越看越冷） ===== */
/* 顺着溪水画：手指（鼠标）从潭边按住，沿小溪往上画；按顺序经过各个点；雾一阵浓一阵淡，溪水一段看得见一段看不见 */
H.xstTrace=function(s,tok){clearTask();closeReaderIfNarrow();var box=el("div",{class:"xtrace"},[el("img",{src:s.img,alt:s.alt||"",draggable:"false"})]);var cv=document.createElement("canvas");cv.className="xt-cv";box.append(cv);
  var P=s.pts,at=0,path=[],drawing=false,done=false;var dots=P.map(function(p,i){var d=el("i",{class:"xt-dot"+(i===0?" go":""),style:"left:"+p[0]+"%;top:"+p[1]+"%"});box.append(d);return d;});
  (s.fog||[]).forEach(function(f,i){box.append(el("i",{class:"xt-fog",style:"left:"+f[0]+"%;top:"+f[1]+"%;width:"+f[2]+"%;animation-delay:"+(i*1.7)+"s"}));});
  var cap=el("p",{class:"xf-cap",text:fill(s.c0||"按住潭边发光的点，顺着溪水往上画。")});var row=el("div",{class:"row"});task.append(q(s.q),box,cap,row);xyLay();
  var ctx=cv.getContext("2d"),dpr=window.devicePixelRatio||1;function fit(){var r=box.getBoundingClientRect();cv.width=Math.round(r.width*dpr);cv.height=Math.round(r.height*dpr);paint();}
  function paint(){if(!ctx)return;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,cv.width,cv.height);if(path.length<2)return;ctx.lineCap="round";ctx.lineJoin="round";
    [[12,"rgba(255,255,255,.35)"],[5,"rgba(255,252,235,.95)"]].forEach(function(w){ctx.lineWidth=w[0];ctx.strokeStyle=w[1];ctx.beginPath();path.forEach(function(p,i){if(i)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);});ctx.stroke();});}
  function pos(e){var r=box.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top,w:r.width,h:r.height};}
  function near(p,k){var t=P[k];var dx=(p.x/p.w*100-t[0])*p.w/100,dy=(p.y/p.h*100-t[1])*p.h/100;return Math.hypot(dx,dy)<Math.max(isNarrow()?32:26,p.w*.07);}
  return new Promise(function(res,rej){function hit(p){while(at<P.length&&near(p,at)){dots[at].classList.remove("go");dots[at].classList.add("on");SOUND.sfx("page");at++;if(at<P.length)dots[at].classList.add("go");
        if(at>=P.length){finish();return;}if(s.mid&&s.mid[at])cap.textContent=fill(s.mid[at]);}}
    function finish(){if(done)return;done=true;drawing=false;box.classList.add("done");cap.textContent=fill(s.done||"画到头了。");logStep(s.obs,{answer:"顺着溪水画到了头"});commit();SOUND.sfx("ok");row.innerHTML="";
      var b=btn(s.doneBtn||"继续 ▸");row.append(b);b.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);res();});}
    box.addEventListener("pointerdown",function(e){if(done||tok!==RUN.token)return;var p=pos(e);if(!path.length&&!near(p,0))return;if(!cv.width)fit();e.preventDefault();try{box.setPointerCapture(e.pointerId);}catch(x){}drawing=true;path.push(p);hit(p);paint();});
    box.addEventListener("pointermove",function(e){if(!drawing||done)return;var p=pos(e);path.push(p);hit(p);paint();});
    ["pointerup","pointercancel"].forEach(function(ev){box.addEventListener(ev,function(){drawing=false;});});
    setTimeout(fit,60);window.addEventListener("resize",fit);
    setTimeout(function(){if(done||tok!==RUN.token)return;var b=btn("🖐 帮我画");b.classList.add("ghost");row.append(b);b.addEventListener("click",function(){if(done)return;b.remove();if(!cv.width)fit();var r=box.getBoundingClientRect();var k=at;(function go(){if(done||tok!==RUN.token)return;var t=P[k];var p={x:t[0]/100*r.width,y:t[1]/100*r.height,w:r.width,h:r.height};path.push(p);hit(p);paint();k++;if(k<P.length)setTimeout(go,reduce?30:420);})();});},reduce?200:20000);});};
/* 断句：一串没有标点的字，点两个字之间的缝，加一条“/”；核对后显出标点和意思 */
H.xstDuan=function(s,tok){clearTask();closeReaderIfNarrow();var chars=s.text.split(""),want={};s.breaks.forEach(function(k){want[k]=1;});var on={},tries=0;
  var line=el("div",{class:"xduan"});var gaps=[];chars.forEach(function(c,i){if(i>0){var g=el("button",{type:"button",class:"xd-gap","data-k":String(i),"aria-label":"在“"+chars[i-1]+"”和“"+c+"”之间断开"});g.addEventListener("click",function(){if(line.classList.contains("fin"))return;on[i]=!on[i];g.classList.toggle("on",!!on[i]);g.classList.remove("bad","miss","ok");SOUND.sfx("page");});gaps.push(g);line.append(g);}line.append(el("span",{class:"xd-c",text:c}));});
  var msg=el("p",{class:"note",text:fill(s.tip||"读一读，觉得该停顿的地方，点两个字中间的缝，画一条“/”。再点一下就取消。")});var go=btn("核对");var row=el("div",{class:"row"},[go]);
  var help=s.help?el("div",{class:"xd-help"},s.help.map(function(h){return el("span",{text:h});})):null;
  task.append.apply(task,[q(s.q),line,help,msg,row].filter(Boolean));xyLay();
  return new Promise(function(res,rej){go.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);
      if(line.classList.contains("fin")){res();return;}tries++;var bad=0,miss=0;gaps.forEach(function(g){var k=+g.dataset.k;g.classList.remove("bad","miss","ok");if(on[k]&&want[k])g.classList.add("ok");else if(on[k]){g.classList.add("bad");bad++;}else if(want[k]){miss++;if(tries>=2)g.classList.add("miss");}});
      logStep(s.obs,{try:1,answer:"第"+tries+"次：多断 "+bad+" 处，少断 "+miss+" 处"});
      if(!bad&&!miss||tries>=3){line.classList.add("fin");gaps.forEach(function(g){var k=+g.dataset.k;if(want[k]){g.classList.add("ok");g.classList.remove("bad","miss");}else{g.classList.remove("bad");}});commit();SOUND.sfx(bad||miss?"page":"ok");
        msg.textContent=(!bad&&!miss)?"全对！":"看看绿色的地方，是该停顿的。";task.append(el("blockquote",{class:"quote",text:s.punct}));if(s.mean)task.append(el("p",{class:"note xd-mean",text:s.mean}));go.textContent="继续 ▸";xyLay();
        if(s.after)return say(fill(s.after),s.afterWho||lead(),tok);return;}
      SOUND.sfx("no");msg.textContent=tries>=2?"红色的地方不该断；虚线框的地方是少断的。改一改，再核对。":"有 "+(bad?bad+" 处不该断":"")+(bad&&miss?"，":"")+(miss?"还少断 "+miss+" 处":"")+"。再读一读，改一改。";
      if(s.hints&&s.hints[tries-1])sayQ(fill(s.hints[tries-1]),s.feedbackWho||lead(),tok);});});};
/* 11-21 赏析写作（老师：选择题难以检验是否真读懂情感，要让学生自己写出来）：
   先自己写（有句式支架，不给答案）→ 交了才出参考答案 → 对照要点自己勾“我写到了” → 把批注抄到课本上。写的原文和自评都记进作答，老师页能看到。 */
function xstMarkSents(ms){if(!ms||!ms.length)return;R.keys={};var first=null;SENT.forEach(function(x){if(ms.some(function(m){return x.t.indexOf(m)>=0;})){R.keys[x.id]=1;if(first==null)first=x.id;}});paintMarks();if(first!=null){var se=$('.s[data-id="'+first+'"]',rbody);if(se)try{se.scrollIntoView({block:"center",behavior:reduce?"auto":"smooth"});}catch(e){}}}
/* 11-24 问答题（老师：参考答案只让学生看一看不够；要多给几份，学生必须选一份抄到课本上）
   refs：几份参考答案（角度、写法不同）；copyHow：抄在哪里；pizhu：课本上的一行短批注（可选）
   流程：自己写 → 看几份参考答案、勾自己写到的要点 → 选定一份（或“我照着改好的自己的答案”）完整抄到课本 → 抄好了才往下 */
H.xstShang=function(s,tok){clearTask();if(typeof closeReaderIfNarrow==="function")closeReaderIfNarrow();var who=s.who||lead();var head=[q(s.q)];if(s.quote)head.push(el("blockquote",{class:"quote",text:s.quote}));
  var ta=textBox("in-"+String(s.key||"sh").replace(/\./g,"-"),s.rows||4,fill(s.ph||"自己先写，写完再对照。"),get(s.key));
  var fr=s.frame?el("div",{class:"xsh-frame"},[el("b",{text:"可以这样说"}),el("span",{text:s.frame})]):null;
  var MK=function(m){if(m&&typeof xstMarkSents==="function")try{xstMarkSents(m);}catch(e){}};
  var b=btn("写好了，对照一下");task.append.apply(task,head.concat([fr,el("div",{class:"field"},[ta]),el("div",{class:"row"},[b])]).filter(Boolean));xyLay();MK(s.mark);
  var refs=(s.refs&&s.refs.length?s.refs:(s.ref?[s.ref]:[])),CN=["一","二","三","四","五"];
  return new Promise(function(res,rej){var nudged=0;
    b.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);var v=ta.value.trim();if(!v){ta.focus();return;}
      if(v.replace(/\s/g,"").length<(s.min||25)&&nudged<1){nudged++;logStep(s.obs,{miss:"short"});sayQ(fill(s.short||"再多写一两句：说说你的理由，最好用上原文里的词。"),who,tok);return;}
      set(s.key,v);ta.readOnly=true;b.remove();SOUND.sfx("page");
      var card=el("div",{class:"xshang"},[el("h5",{text:refs.length>1?"参考答案（"+refs.length+"份，写法不一样，意思都对）":"参考答案"})]);
      refs.forEach(function(r,i){card.append(el("div",{class:"xsh-refi"},[refs.length>1?el("b",{text:"参考答案"+CN[i]}):null,el("p",{class:"xsh-ref",text:r})].filter(Boolean)));});
      var got={};var chips=el("div",{class:"xsh-pts"});(s.points||[]).forEach(function(p,i){var c=el("button",{type:"button",class:"xchip",text:p});c.addEventListener("click",function(){got[i]=!got[i];c.classList.toggle("sel",!!got[i]);});chips.append(c);});
      if(s.points&&s.points.length)card.append(el("h5",{text:"对照一下：下面几点，你写到了哪几点？点一点"}),chips);
      /* 抄到课本：选定一份，完整抄下来 */
      var pick=null,opts=refs.map(function(r,i){return refs.length>1?"参考答案"+CN[i]:"参考答案";}).concat(["我照着参考答案改好的自己的答案"]);
      var pbox=el("div",{class:"xsh-pts xsh-pick"});opts.forEach(function(t,i){var c=el("button",{type:"button",class:"xchip",text:t});c.addEventListener("click",function(){pick=t;$$("button",pbox).forEach(function(x){x.classList.toggle("sel",x===c);});armOk();});pbox.append(c);});
      if(s.noCopy)pick="（不抄）";else card.append(el("div",{class:"xsh-pz xsh-cp"},[el("b",{text:/^抄在笔记本/.test(s.copyHow||"")?"抄到笔记本":"抄到课本"}),el("span",{class:"seal",text:"必须抄"}),
        el("p",{text:fill(s.copyHow||"选一份参考答案，一字不落地抄在课本上这一段旁边或下面的空白处（写不下，接着写在这一页最下面）。也可以照着参考答案，把你自己的答案改好再抄。")}),
        el("p",{class:"note",text:"你要抄哪一份？先点一下："}),pbox]));
      if(s.pizhu)card.append(el("div",{class:"xsh-pz"},[el("b",{text:"再加一行批注"}),el("p",{text:(s.pizhu.how||"在左边标出的句子旁边，写下这一行：")}),el("p",{class:"xsh-pzt",text:s.pizhu.text})]));
      task.append(card);xyLay();try{card.scrollIntoView({block:"nearest",behavior:reduce?"auto":"smooth"});}catch(e){}
      if(s.pizhu&&s.pizhu.mark)MK(s.pizhu.mark);
      var ok=null,said=false,left=TMODE?0:(s.lock||8),iv=null;
      function armOk(){if(!ok)return;ok.disabled=!(said&&pick&&left<=0);ok.textContent=s.noCopy?(left>0?"先对照一下……"+left:"对照好了 ▸"):!pick?"先点一下要抄哪一份":left>0?"先抄到课本上……"+left:(s.pizhu?"抄好了，批注也写好了 ▸":"抄好了 ▸");}
      say(fill(s.revealSay||(refs.length>1?"参考答案有几份，写法不一样。先对照，看看自己写到了哪几点；再选一份，完整地抄到课本上。":"对照参考答案，看看自己写到了哪几点。再把参考答案完整地抄到课本上。")),who,tok).then(function(){said=true;
        ok=btn("抄好了");task.append(el("div",{class:"row"},[ok]));xyLay();armOk();
        if(left>0)iv=setInterval(function(){if(tok!==RUN.token){clearInterval(iv);return;}left--;if(left<=0)clearInterval(iv);armOk();},1000);
        ok.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);if(ok.disabled)return;var g=(s.points||[]).filter(function(p,i){return got[i];});
          set(s.key+"_pts",g.length+"/"+(s.points||[]).length);set(s.key+"_copy",pick);
          logStep(s.obs,{try:1,answer:v+"｜自评："+g.length+"/"+(s.points||[]).length+(g.length?"（"+g.join("；")+"）":"")+"｜抄到课本："+pick});commit();res();});},rej);});});};
/* ===== 错别字闯关（11-26 老师：“给学生一个刷错别字的游戏……在本界面禁止打字、退屏”） =====
   每局 10 题；每题 4 个词，只有 1 个里面有错字：①点出那个错字；②再从 4 个字里选出正确的写法（两步都对才算对）。每题 20 秒。
   11-26 老师：“能认出来错字，但不知道正确的怎么写”→加第②步；“错的要让孩子继续刷好几次才算过关”→
   错过的字进“错字清零”：之后每局优先出，每个要再对 3 次才清掉；清零（且至少玩完一局）才算过关。错过的字还要在纸上写、拍照交（作业）。
   这一步里不能打字（按键全部拦下）；开始一局时进全屏，一局中途退出全屏或切到别的窗口、别的应用，这一局作废。
   每局的成绩、错题、离开次数记进作答，老师页能看到；错过的词，下一局更容易再出现。 */
H.czGame=function(s,tok){clearTask();if(typeof closeReaderIfNarrow==="function")closeReaderIfNarrow();
  var BANK=L.czBank||[],N=s.n||10,SEC=s.sec||20,who=s.who||lead();
  var D=get("cz")||{};D.best=D.best||0;D.plays=D.plays||0;D.miss=D.miss||{};D.leave=D.leave||0;D.need=D.need||{};D.ever=D.ever||{};D.pass=!!D.pass;
  var root=el("div",{class:"czg"});task.append(root);xyLay();document.body.classList.add("cz-on");
  function keyBlock(e){if(e.key==="Escape")return;e.preventDefault();e.stopPropagation();}
  function noCopy(e){e.preventDefault();}
  window.addEventListener("keydown",keyBlock,true);window.addEventListener("keypress",keyBlock,true);
  ["copy","paste","cut","contextmenu"].forEach(function(t){document.addEventListener(t,noCopy,true);});
  var inGame=false,fsOn=false,timer=null,Q=[],qi=0,score=0,combo=0,right=0,wrongs=[],done1=false;
  function cleanup(){window.removeEventListener("keydown",keyBlock,true);window.removeEventListener("keypress",keyBlock,true);["copy","paste","cut","contextmenu"].forEach(function(t){document.removeEventListener(t,noCopy,true);});
    document.removeEventListener("visibilitychange",onVis);document.removeEventListener("fullscreenchange",onFs);document.removeEventListener("webkitfullscreenchange",onFs);window.removeEventListener("pagehide",onVis);
    clearInterval(timer);document.body.classList.remove("cz-on");exitFs();}
  function exitFs(){try{if(document.fullscreenElement)document.exitFullscreen();else if(document.webkitFullscreenElement)document.webkitExitFullscreen();}catch(e){}}
  function enterFs(){var d=document.documentElement;try{var p=d.requestFullscreen?d.requestFullscreen():d.webkitRequestFullscreen?d.webkitRequestFullscreen():null;if(p&&p.then)p.then(function(){fsOn=true;}).catch(function(){fsOn=false;});else if(d.webkitRequestFullscreen)fsOn=true;}catch(e){fsOn=false;}}
  function onVis(){if(inGame&&(document.hidden||document.visibilityState==="hidden"))abort("切到了别的窗口或应用");}
  function onFs(){var f=document.fullscreenElement||document.webkitFullscreenElement;if(f){fsOn=true;return;}if(inGame&&fsOn)abort("退出了全屏");}
  document.addEventListener("visibilitychange",onVis);document.addEventListener("fullscreenchange",onFs);document.addEventListener("webkitfullscreenchange",onFs);window.addEventListener("pagehide",onVis);
  function shuffle(a){for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t;}return a;}
  function wpick(pool,n,avoid){var out=[],used={};avoid=avoid||{};var arr=pool.map(function(b,k){return {b:b,k:k,w:1+(b.k?1:0)+Math.min(3,D.miss[b.w+b.i]||0)*2};});
    while(out.length<n&&arr.length){var tot=arr.reduce(function(a,x){return a+x.w;},0),r=Math.random()*tot,j=0;for(;j<arr.length;j++){r-=arr[j].w;if(r<=0)break;}j=Math.min(j,arr.length-1);var it=arr.splice(j,1)[0];if(used[it.b.w]||avoid[it.b.w])continue;used[it.b.w]=1;out.push(it.b);}return out;}
  function KEY(b){return b.w+b.i;}
  function needList(){return BANK.filter(function(b){return D.need[KEY(b)]>0;});}
  function build(){var nl=shuffle(needList()),used={},bad=[];nl.forEach(function(b){if(bad.length<Math.min(7,N)&&!used[b.w]){used[b.w]=1;bad.push(b);}});
    bad=bad.concat(wpick(BANK.filter(function(b){return !used[b.w];}),N-bad.length));bad=shuffle(bad);return bad.map(function(b){var others=shuffle(BANK.filter(function(x){return x.w!==b.w&&x.w.length<=5;})).slice(0,3);var tiles=shuffle([{b:b,bad:true}].concat(others.map(function(o){return {b:o,bad:false};})));return {bad:b,tiles:tiles};});}
  function home(){inGame=false;clearInterval(timer);root.innerHTML="";
    root.append(el("div",{class:"cz-home"},[el("h3",{text:"错别字闯关"}),
      el("p",{text:"每局 "+N+" 题。每题有 4 个词，其中只有 1 个词里藏着错字：先点出那个错字，再选出它正确的写法。两步都对，这题才算对。每题 "+SEC+" 秒，连对有加分。"}),
      el("p",{text:"怎样过关：错过的字会进“错字清零”，每个要在后面的局里再对 3 次才清掉。全部清零，才算过关。"}),
      el("p",{class:"cz-rule",text:"规则：这个界面不能打字；开始后会进入全屏。一局中途退出全屏、切到别的窗口或别的应用，这一局作废，老师能看到。"}),
      el("p",{class:"cz-best",text:"我的最高分："+D.best+"　已玩 "+D.plays+" 局"}),needBox()]));
    var go=btn("开始一局（全屏）");var row=el("div",{class:"row"},[go]);
    if(passed()){var fin=btn(s.finBtn||"过关了，继续 ▸");fin.classList.add("ghost");row.append(fin);fin.addEventListener("click",function(){if(tok!==RUN.token)return;cleanup();RES();});}
    else if(D.plays)root.append(el("p",{class:"note",text:"还没过关。今天刷不完，可以先关掉页面，下次接着刷：清零的进度会保存。"}));
    root.append(row);go.addEventListener("click",function(){if(tok!==RUN.token)return;enterFs();start();});}
  function passed(){return D.plays>0&&!needList().length;}
  function needBox(){var nl=needList();if(!D.plays)return null;if(!nl.length)return el("p",{class:"cz-pass",text:"✓ 错字清零了，过关！还可以接着玩，刷最高分。"});
    var box=el("div",{class:"cz-need"},[el("b",{text:"错字清零：还剩 "+nl.length+" 个（每个再对 3 次）"})]);var ul=el("div",{class:"cz-needl"});nl.forEach(function(b){ul.append(el("span",{text:b.w+"（"+b.w[b.i]+"）还要对 "+D.need[KEY(b)]+" 次"}));});box.append(ul);return box;}
  function start(){Q=build();qi=0;score=0;combo=0;right=0;wrongs=[];inGame=true;ask();}
  function ask(){clearInterval(timer);root.innerHTML="";var q=Q[qi],answered=false,found=false,left=SEC*10;
    var hud=el("div",{class:"cz-hud"},[el("span",{text:"第 "+(qi+1)+" / "+N+" 题"}),el("span",{class:"cz-combo",text:combo>1?"连对 ×"+combo:""}),el("b",{text:"得分 "+score})]);
    var bar=el("div",{class:"cz-bar"},[el("i")]);var grid=el("div",{class:"cz-grid"});var msg=el("div",{class:"cz-msg"});
    root.append(hud,bar,el("p",{class:"cz-q",text:"哪个词里有错字？点出那个错字。"}),grid,msg);
    q.tiles.forEach(function(t){var tile=el("div",{class:"cz-tile"});var chars=t.b.w.split("");if(t.bad)chars[t.b.i]=t.b.x;
      chars.forEach(function(c,ci){var b=el("button",{type:"button",class:"cz-ch",text:c});b.addEventListener("click",function(){if(answered||tok!==RUN.token)return;answer(t,ci,b,tile);});tile.append(b);});grid.append(tile);t.el=tile;});
    function reveal(ok,lab){answered=true;clearInterval(timer);var bt=q.tiles.filter(function(t){return t.bad;})[0];var bc=bt.el.children[q.bad.i];bc.classList.add("cz-bad");
      bt.el.classList.add("cz-show");msg.innerHTML="";msg.append(el("div",{class:"cz-fix"},[el("b",{text:(ok?"✓ 全对了　":(lab||"正确写法："))}),el("span",{class:"cz-w",text:q.bad.w}),el("span",{class:"cz-x",text:"（不是“"+q.bad.x+"”）"})]),el("p",{class:"cz-t",text:q.bad.t}));
      var nx=btn(qi+1<N?"下一题 ▸":"看成绩 ▸");msg.append(el("div",{class:"row"},[nx]));nx.addEventListener("click",function(){if(tok!==RUN.token)return;qi++;if(qi<N)ask();else end();});
      if(ok){setTimeout(function(){if(inGame&&Q[qi]===q&&document.body.contains(nx))nx.click();},reduce?300:1600);}}
    function miss(){combo=0;var k=KEY(q.bad);D.miss[k]=(D.miss[k]||0)+1;D.need[k]=3;D.ever[q.bad.w+"｜"+q.bad.w[q.bad.i]]=1;wrongs.push(q.bad.w);SOUND.sfx("no");}
    function good(){combo++;right++;var pts=10+Math.min(combo-1,5)*2+Math.floor(left/40);score+=pts;SOUND.sfx("ok");var k=KEY(q.bad);if(D.miss[k])D.miss[k]=Math.max(0,D.miss[k]-1);if(D.need[k]>0){D.need[k]--;if(!D.need[k])delete D.need[k];}}
    function answer(t,ci,b,tile){if(found)return;if(t.bad&&ci===t.b.i){found=true;b.classList.add("cz-found");step2(b);}
      else{b.classList.add("cz-no");miss();reveal(false);}}
    function step2(b){/* 第②步：选出正确的写法 */var opts=shuffle((q.bad.o||q.bad.w[q.bad.i]).split(""));if(opts.length<2){good();reveal(true);return;}
      msg.innerHTML="";var row2=el("div",{class:"cz-opts"});msg.append(el("p",{class:"cz-q2",text:"找到了！这个字应该怎么写？选出正确的："}),row2);
      opts.forEach(function(c){var o=el("button",{type:"button",class:"cz-opt",text:c});o.addEventListener("click",function(){if(answered||tok!==RUN.token)return;
        if(c===q.bad.w[q.bad.i]){o.classList.add("cz-ok");b.textContent=c;b.classList.remove("cz-found");b.classList.add("cz-fixed");good();reveal(true);}
        else{o.classList.add("cz-no");miss();reveal(false,"选错了。正确写法：");}});row2.append(o);});xyLay();}
    timer=setInterval(function(){if(answered)return;left--;bar.firstChild.style.width=Math.max(0,left/(SEC*10)*100)+"%";if(left<=0){miss();reveal(false,"时间到！正确写法：");}},100);}
  function end(){inGame=false;clearInterval(timer);exitFs();D.plays++;var nb=score>D.best;if(nb)D.best=score;set("cz",D);done1=true;
    logStep(s.obs,{try:1,answer:"第"+D.plays+"局：对 "+right+"/"+N+"，得分 "+score+(wrongs.length?"；错："+wrongs.join("、"):"")+"；错字清零还剩 "+needList().length+" 个；累计离开界面 "+D.leave+" 次"});commit();
    root.innerHTML="";root.append(el("div",{class:"cz-home"},[el("h3",{text:(right===N?"全对！":"这一局结束")}),el("p",{class:"cz-big",text:"对 "+right+" / "+N+"　得分 "+score+(nb?"　新纪录！":"")}),
      wrongs.length?el("div",{class:"cz-list"},[el("b",{text:"错的这几个，记一记："}),el("p",{text:wrongs.join("　")})]):el("p",{text:"一个都没错。再来一局，试试更高分？"})]));
    root.firstChild.append(needBox()||el("span"));
    if(passed()&&!D.pass){D.pass=true;set("cz",D);logStep(s.passObs||{id:"cz-pass",label:"错别字闯关：过关（错字清零）",skill:"字形"},{try:1,answer:"第"+D.plays+"局过关；错过的字共 "+Object.keys(D.ever).length+" 个："+Object.keys(D.ever).map(function(x){return x.split("｜")[0];}).join("、")});commit();}
    var again=btn("再来一局（全屏）");var row=el("div",{class:"row"},[again]);
    if(passed()){var fin=btn(s.finBtn||"过关了，继续 ▸");fin.classList.add("ghost");row.append(fin);fin.addEventListener("click",function(){if(tok!==RUN.token)return;cleanup();RES();});}
    root.append(row);again.addEventListener("click",function(){if(tok!==RUN.token)return;enterFs();start();});
    say(fill(right===N?"全对，真厉害！":right>=N-2?"不错！错的那几个，再看一眼。":"错的那几个，记一记写法和道理。再来一局，它们还会出现。"),who,tok).catch(function(){});}
  function abort(why){if(!inGame)return;inGame=false;clearInterval(timer);D.leave++;set("cz",D);logStep(s.obs,{miss:"leave",answer:"一局作废："+why+"（累计离开界面 "+D.leave+" 次）"});commit();
    root.innerHTML="";root.append(el("div",{class:"cz-home cz-warn"},[el("h3",{text:"这一局作废了"}),el("p",{text:"你"+why+"。闯关时要一直留在这个界面上。老师能看到离开的次数。"})]));
    var b=btn("重新开始");root.append(el("div",{class:"row"},[b]));b.addEventListener("click",function(){if(tok!==RUN.token)return;home();});}
  var RES;return new Promise(function(res,rej){RES=res;home();});};
H.bins=function(s,tok){var fb=s.feedbackWho||lead();return new Promise(function(res,rej){clearTask();var left=s.items.length;var cols={};var wrap=el("div",{class:"yybins",style:"--n:"+s.cols.length});
    s.cols.forEach(function(c){var d=el("div",{class:"yybin"},[el("h4",{text:c.label})]);cols[c.id]=d;wrap.append(d);});var pool=el("div",{class:"yybpool"});
    xyShuffle(s.items).forEach(function(it){var row=el("div",{class:"yybit"},[el("span",{text:it.text})]);var bs=el("div",{class:"yybbs"});
      s.cols.forEach(function(c){var b=el("button",{type:"button",class:"ghost",text:c.label});b.addEventListener("click",function(){if(tok!==RUN.token)return rej(CANCEL);logStep(s.obs,{try:1});
        if(c.id===it.col){SOUND.sfx("ok");row.remove();cols[c.id].append(el("p",{text:it.text}));left--;if(!left){logStep(s.obs,{answer:"分好了"});commit();setTimeout(res,400);}}
        else{SOUND.sfx("no");xyShake(row);logStep(s.obs,{miss:it.text.slice(0,8)});row.dataset.m=(+row.dataset.m||0)+1;if(+row.dataset.m>=2&&cols[it.col]){row.remove();cols[it.col].append(el("p",{class:"mcrev",text:it.text+"（两次没放对，替你放好了）"}));left--;if(!left){logStep(s.obs,{answer:"分好了"});commit();setTimeout(res,1200);}return;}if(s.miss)sayQ(fill(s.miss),fb,tok);}});bs.append(b);});row.append(bs);pool.append(row);});
    task.append(q(s.q),wrap,pool);xyLay();});};

function runSteps(steps,tok){try{var lw=typeof lead==="function"?lead():"hy";VOICE.prefetch(steps.filter(function(s){return s&&s.t==="say"&&s.text;}).slice(0,8).map(function(s){var t=typeof variant==="function"?variant(s,"text"):s.text;return [s.who||lw,typeof fill==="function"?fill(t):t];}));}catch(e){}return steps.reduce(function(p,s,i){return p.then(function(){if(tok!==RUN.token)throw CANCEL;if(s.when){var wv=get(s.when.key);if(s.when.is!=null?wv!==s.when.is:!wv)return;}var h=H[s.t];locStep(s);if(s.bg){setBg(s.bg);SOUND.amb(SOUND.ambFor(s.bg));}if(!h)throw new Error("未知步骤类型："+s.t);NEXT=steps[i+1]?steps[i+1].t:"end";return h(s,tok);});},Promise.resolve());}

/* ================= 天、环节、老师模式 ================= */
var DAYS=L.days;
/* 作业讲评：lesson 的 reviews 接在天数后面，不在“第几天”条里出现；交了那一天的作业才能打开 */
(L.reviews||[]).forEach(function(r){if(!DAYS.some(function(d){return d.reviewOf===r.reviewOf;}))DAYS.push(Object.assign({hidden:true},r));});
var PG=L.practice?(L.practice.groups||[{days:L.days.map(function(d,i){return i+1;})}]):[];
function pgTitle(gi){var g=PG[gi]||{days:[]},a=g.days[0],b=g.days[g.days.length-1];return "第"+(a===b?a:a+"–"+b)+"天练习";}
if(L.practice&&!DAYS.some(function(d){return d.practice;}))PG.forEach(function(g,gi){DAYS.push({hidden:true,practice:true,pg:gi,title:pgTitle(gi),short:"练习",end:"这一组练习做完了。",beats:[{title:"基础检测",steps:[]}]});});
/* 错题本挪到下面（所有隐藏天之后），见 11-20 修正 */
var NVIS=DAYS.filter(function(d){return !d.hidden;}).length;
/* 练习：每两天一组（lesson 的 practice.groups）。基础检测 ＋ 这一组里自己错过的原题再做 ＋ 每道错题一道相似的新题。每次打开按当下的作答记录重新挑 */
var STEPOF={};
function practiceIdx(gi){for(var i=0;i<DAYS.length;i++)if(DAYS[i].practice&&(gi==null||DAYS[i].pg===gi))return i+1;return 0;}
function pgOf(day){for(var i=0;i<PG.length;i++)if(PG[i].days.indexOf(day)>=0)return i;return -1;}
function dayReached(n){var d=DAYS[n-1];return !!(S.done[n]||(d&&((S.reach||{})[n]||0)>=d.beats.length-1));}
/* 一组练习：读完这一组的最后一天（或者已经读完后面的天）就开放 */
(L.extras||[]).forEach(function(x){if(!DAYS.some(function(d){return d.extraId===x.extraId;}))DAYS.push(Object.assign({hidden:true,extra:true},x));});
/* 11-20 修正：错题本必须放在所有隐藏天的最后。它曾插在补作业前面，补作业的天号往后挪了一位，学生交过的补作业显示成没交。 */
if(!DAYS.some(function(d){return d.cuoti;}))DAYS.push({hidden:true,cuoti:true,title:"错题本",short:"错题",end:"这一轮错题做完了。",beats:[{title:"错题本",steps:[]}]});
/* 11-21 练习组“做完”不再丢：
   以前再点开一组练习（再练、补做）会先把这一组记成“没做完”，学生中途离开就一直显示没做。现在点开不清“做完”。
   已经被清掉的：这一组的基础检测题（不算后来加的作业线上题）都答过，就算做完。 */
function pxInfer(st){if(!st||typeof st!=="object"||!st.done||!L.practice||!L.practice.core||typeof practiceIdx!=="function")return;
  PG.forEach(function(g,gi){var n=practiceIdx(gi);if(!n||st.done[n])return;
    var cs=L.practice.core.filter(function(c){return c&&c.obs&&c.obs.id&&g.days.indexOf(c.day)>=0&&!/^hwq-/.test(c.obs.id)&&(function(){try{return mWhen({data:st.data||{}},c.obs.id);}catch(e){return true;}})();});
    if(!cs.length)return;if(cs.every(function(c){var r=st.log&&st.log[c.obs.id];return r&&r.answer!=null;}))st.done[n]=1;});}
pxInfer(S);
function extraIdx(id){for(var i=0;i<DAYS.length;i++)if(DAYS[i].extraId===id)return i+1;return 0;}
function openExtra(id){var n=extraIdx(id);if(!n)return;closeOv();if(S.day<=NVIS)S.retDay=S.day;startDay(n,S.beat&&S.beat[n]!=null&&!S.done[n]);}
function pgOpen(gi){var g=PG[gi];if(!g)return false;if(TMODE)return true;if(!L.practiceOpen)return false;var last=g.days[g.days.length-1];for(var n=last;n<=NVIS;n++)if(dayReached(n))return true;return false;}
function pgCur(){var base=S.day<=NVIS?S.day:S.retDay;if(!base||base>NVIS){base=1;for(var k=1;k<=NVIS;k++)if(dayReached(k)||(S.beat&&S.beat[k]!=null))base=k;}var gi=pgOf(base);if(gi<0)gi=0;for(var k=gi;k>=0;k--)if(pgOpen(k))return k;return gi;}
/* 11-24 练习、错题本里重做原题：诗人、作者、场景人物的第一人称回应，仍由他本人说（录音也是他的）；伴学的回应改由老师说 */function cloneKeep(w){return !!(w&&PEOPLE[w]&&w!=="me"&&(PEOPLE[w].fig||(w!==lead()&&w!==coach()&&w!=="zhou")));}function cloneStep(st,obs){var c=JSON.parse(JSON.stringify(st));delete c.day;delete c.wait;if(!cloneKeep(c.feedbackWho))delete c.feedbackWho;delete c.wrongFlag;delete c.ask;delete c.who;var k=c.key;delete c.key;if(c.t==="xstShang")c.key=k;(c.options||[]).forEach(function(o){if(!cloneKeep(o.who))delete o.who;});c.obs=obs;return c;}
function buildPractice(gi){var P=L.practice||{},g=PG[gi]||{days:[]},inG=function(n){return g.days.indexOf(n)>=0;},two=g.days.length>1;
  var cur="main",tx=function(arr,day){var w=PTXT(day);if(w!==cur){arr.push({t:"text",id:w});cur=w;}};var core=[{t:"text",id:PTXT(g.days[0])}];cur=core[0].id;(P.core||[]).filter(function(c){return inG(c.day);}).forEach(function(c){tx(core,c.day);core.push(cloneStep(c,c.obs));});
  var mine=[],n=0;cur="?";OBSORDER.forEach(function(id){if(n>=6)return;var o=OBS[id],r=S.log[id];if(!o||!tGrad(o)||!inG(o.day)||!r||!tMiss(r))return;var V=(P.variants||{})[id];if(!V)return;if(tFirst(S.log["pv-"+id]))return;n++;
    tx(mine,o.day);var st=STEPOF[id];if(st&&st.t==="mc"&&!/db/.test(id)){var cs=cloneStep(st,{id:"px-"+id,label:"重做："+o.label,skill:o.skill});cs.q="（第"+o.day+"天原题 · "+o.label+"）"+fill(cs.q||"");mine.push(cs);}
    mine.push(cloneStep(V,{id:"pv-"+id,label:"新题："+o.label,skill:o.skill}));});
  var beats=[{title:"基础检测",mood:"focus",steps:[{t:"say",who:L.cast.lead,text:"这是"+pgTitle(gi)+"。先做基础检测，人人都要做；再做你在这"+(two?"两":"一")+"天错过的题，每道后面跟一道相似的新题。"}].concat(core)}];
  beats.push({title:"旧题和新题",mood:"focus",steps:mine.length?[{t:"say",who:L.cast.lead,text:"下面是你自己错过的题。先把原题再做一次，再做一道相似的新题。"}].concat(mine):[{t:"say",who:L.cast.lead,text:"这"+(two?"两":"一")+"天你没有错过的题。基础检测做完，这一组练习就完成了。"}]});
  var idx=practiceIdx(gi);beats.forEach(function(b){b.steps.forEach(function(st){regObs(st,idx);});});return beats;}
function cuotiIdx(){for(var i=0;i<DAYS.length;i++)if(DAYS[i].cuoti)return i+1;return 0;}
function buildCuoti(){var ms=mStat(S.log),steps=[],n=0,cur="?";
  ms.todo.forEach(function(id){if(n>=10)return;var o=OBS[id],st=STEPOF[id],V=mVar(id),can=mRedo(id);n++;var w=typeof PTXT==="function"?PTXT(o.src||o.day):"main";if(w!==cur){steps.push({t:"text",id:w});cur=w;}
    if(can&&!tOk(S.log["px-"+id])){var cs=cloneStep(st,{id:"px-"+id,label:"重做："+o.label,skill:o.skill});delete cs.say;var nw=!(S.log[id]&&(S.log[id].answer!=null||tMiss(S.log[id])));cs.q="（"+(nw?"补做 · 第"+(o.src||o.day)+"天新加的题":o.src?"第"+o.src+"天基础检测":"第"+o.day+"天原题")+" · "+o.label+"）"+fill(cs.q||"");steps.push(cs);}
    if(V&&!tOk(S.log["pv-"+id]))steps.push(cloneStep(V,{id:"pv-"+id,label:"新题："+o.label,skill:o.skill}));});
  /* 11-24 课文里新加的问答题：那一天已经读完、还没写过的，也放进错题本“补做”（问答题不判分，不计入掌握率） */
  OBSORDER.forEach(function(id){if(n>=10)return;var o=OBS[id],st=STEPOF[id];if(!o||o.kind!=="xstShang"||o.src!=null||!st||/^p[xv]-/.test(id))return;var r=S.log[id];if(r&&r.answer!=null)return;if(!mPast(S,id))return;if(!tOk(S.log["px-"+id])&&!(S.log["px-"+id]&&S.log["px-"+id].answer!=null)){n++;var w=typeof PTXT==="function"?PTXT(o.src||o.day):"main";if(w!==cur){steps.push({t:"text",id:w});cur=w;}var cs=cloneStep(st,{id:"px-"+id,label:"补做："+o.label,skill:o.skill});cs.who=st.who;cs.q="（补做 · 第"+(o.src||o.day)+"天新加的问答题）"+fill(cs.q||"");steps.push(cs);}});
  var idx=cuotiIdx();steps.forEach(function(st){regObs(st,idx);});
  return [{title:"错题本",mood:"focus",steps:n?[{t:"say",who:L.cast.lead,text:"这是你的错题本：没有一次做对的题，还有课文里新加、你还没做过的题，都在这里。先重做原题，再做一道相似的新题；做对了，这道题就从错题本里划掉。这一轮有 "+n+" 道。"}].concat(steps):[{t:"say",who:L.cast.lead,text:"错题本里没有要重做的题了。"}]}];}
function openCuoti(){var n=cuotiIdx();if(!n)return;closeOv();if(S.day<=NVIS)S.retDay=S.day;DAYS[n-1].beats=buildCuoti();DAYS[n-1]._built=1;S.done[n]=0;startDay(n,false);}
function openMastery(){var o=hwOv(),sh=$("#hwSheet");sh.innerHTML="";var x=el("button",{class:"ghost x",type:"button",text:"关上"});x.addEventListener("click",closeOv);var f=mFinish(S,HWST),ms=f.ms,pc=Math.round(ms.p*100);
  sh.append(x,el("h3",{text:f.ok?"✓ 这篇课文学完了":"学完这篇课文"}),el("p",{class:"hwnote",text:"课上和练习里的判分题，一次没做对的都进错题本。在错题本里重做对了，就算掌握。掌握到 90%，天天读完、练习做完、作业都交了，才算学完。"}));
  sh.append(el("div",{class:"mbar"},[el("i",{style:"width:"+pc+"%"}),el("b",{style:"left:90%"})]),el("p",{class:"mnum",text:"掌握 "+ms.m+"/"+ms.g+" 道（"+pc+"%）"+(pc>=90?"，到 90% 了":"，还差 "+Math.max(0,Math.ceil(ms.g*.9)-ms.m)+" 道到 90%")}));
  var ul=el("ul",{class:"mchk"});[[f.days>=NVIS,"每一天读完（"+f.days+"/"+NVIS+"）"],[f.px>=PG.length,"每组练习做完（"+f.px+"/"+PG.length+"）"],[ms.p>=.9,"掌握率 90% 以上"],[f.hwGot>=f.hw&&!f.hwFix,"作业都交了"+(f.hwFix?"，有 "+f.hwFix+" 份要订正":"")+"（"+f.hwGot+"/"+f.hw+"）"]].forEach(function(c){if(c[1].indexOf("（0/0）")>0)return;ul.append(el("li",{class:c[0]?"y":"n",text:(c[0]?"✓ ":"○ ")+c[1]}));});sh.append(ul);
  var r=el("div",{class:"row"});if(ms.todo.length){var b=btn("做错题（还有 "+ms.todo.length+" 道，一轮最多 10 道）");b.addEventListener("click",openCuoti);r.append(b);}else r.append(el("p",{class:"note",text:"错题本里没有要重做的题。"+(ms.g>ms.m?"还没做到的题，读完那一天、做完练习就会有。":"")}));
  if(f.hwFix){var bh=el("button",{class:"ghost",type:"button",text:"去订正作业"});bh.addEventListener("click",function(){openHw();});r.append(bh);}sh.append(r);o.hidden=false;}
function openPractice(gi){if(typeof gi!=="number")gi=pgCur();var n=practiceIdx(gi);if(!n||!pgOpen(gi))return;closeOv();if(S.day<=NVIS)S.retDay=S.day;DAYS[n-1].beats=buildPractice(gi);DAYS[n-1]._built=1;startDay(n,false);}
/* 练习目录：每一组一行，开放的可以点 */
function pxStat(gi){var n=practiceIdx(gi),ok=0,g=0;OBSORDER.forEach(function(id){var o=OBS[id],r=S.log[id];if(o.day!==n||!r||r.answer==null)return;g++;if(!tMiss(r))ok++;});return {done:!!S.done[n],ok:ok,g:g};}
function openPxMenu(){var o=hwOv(),sh=$("#hwSheet");sh.innerHTML="";var x=el("button",{class:"ghost x",type:"button",text:"关上"});x.addEventListener("click",closeOv);sh.append(x,el("h3",{text:"练习"}),el("p",{class:"hwnote",text:(PG.length&&PG.every(function(g){return g.days.length===1;}))?"每天一组。读完这一天，这一天的练习就开放：基础检测人人都做，再加你课上错过的题和相似的新题。":"每两天一组。读完这一组的最后一天，这组练习就开放：基础检测人人都做，再加你自己错过的旧题和相似的新题。"}));
  var cur=pgCur(),ul=el("div",{class:"pxlist"});PG.forEach(function(g,gi){var open=pgOpen(gi),st=pxStat(gi),last=g.days[g.days.length-1];var b=el("button",{class:"pxrow"+(open?"":" lock")+(gi===cur?" cur":""),type:"button"},[el("b",{text:pgTitle(gi)}),el("span",{text:!open?"读完第"+last+"天后开放":st.done?"做完了 · 对 "+st.ok+"/"+st.g+" · 可以再练":st.g?"做了一半":"可以做了"})]);if(open)b.addEventListener("click",function(){openPractice(gi);});else b.disabled=true;ul.append(b);});sh.append(ul);o.hidden=false;}
function reviewIdx(day){for(var i=0;i<DAYS.length;i++)if(DAYS[i].reviewOf===day)return i+1;return 0;}
function openReview(day){var n=reviewIdx(day);if(!n)return;if(!hwOf(day)){openHw(day);return;}closeOv();S.retDay=S.day>NVIS?(S.retDay||1):S.day;startDay(n,false);}
DAYS.forEach(function(d,di){d.beats.forEach(function(b){b.steps.forEach(function(s){if(s.obs)STEPOF[s.obs.id]=s;regObs(s,di+1);});});});
/* 11-20 同一个题号可能有几步（如七、八年级各一版），每一步的 when 都记下：mWhen 里任何一步对这个学生成立，就算他那一版的题 */
var MWHEN={};DAYS.forEach(function(d){d.beats.forEach(function(b){b.steps.forEach(function(s){if(s.obs)(MWHEN[s.obs.id]=MWHEN[s.obs.id]||[]).push(s.when||null);});});});
(function(){var P=L.practice||{};if(!practiceIdx())return;PG.forEach(function(g,gi){var idx=practiceIdx(gi),inG=function(d){return g.days.indexOf(d)>=0;};(P.core||[]).forEach(function(c){if(inG(c.day)){regObs(c,idx);if(c.obs){STEPOF[c.obs.id]=c;if(OBS[c.obs.id])OBS[c.obs.id].src=c.day;}}});Object.keys(P.variants||{}).forEach(function(id){var o=STEPOF[id]&&STEPOF[id].obs,od=OBS[id]&&(OBS[id].src||OBS[id].day);if(P.variants[id]&&o&&inG(od)){regObs({t:STEPOF[id].t,obs:{id:"px-"+id,label:"重做："+o.label,skill:o.skill||""},options:STEPOF[id].options},idx);regObs({t:P.variants[id].t||"mc",obs:{id:"pv-"+id,label:"新题："+o.label,skill:o.skill||""},options:P.variants[id].options},idx);}});});})();
var TMODE=false;
function paintDays(){var nav=$("#days");nav.innerHTML="";setTimeout(paintPx,0);DAYS.forEach(function(d,i){var n=i+1;if(d.hidden)return;var b=el("button",{class:"dpad"+(S.done[n]?" done":""),type:"button","aria-current":String(n===S.day),title:d.title},[el("small",{text:"第"}),el("b",{text:String(n)}),el("small",{text:"天"}),el("span",{text:S.done[n]?"读完":d.short||""})]);b.addEventListener("click",function(){startDay(n,false);});nav.append(b);
    DAYS.forEach(function(x,xi){var t=x.tab,xn=xi+1;if(!x.extra||!t||t.after!==n||!forMe(x))return;if(!TMODE&&S.day!==xn&&!(S.beat&&S.beat[xn]!=null)&&(t.grade&&get("g")!==t.grade))return;var xb=el("button",{class:"dpad dtab"+(S.done[xn]?" done":""),type:"button","aria-current":String(xn===S.day),title:x.title},[el("small",{text:t.small||""}),el("b",{text:t.big||x.short}),el("span",{text:S.done[xn]?"读完":x.short||""})]);xb.addEventListener("click",function(){openExtra(x.extraId);});nav.append(xb);});});
  if(L.totalDays&&L.totalDays>NVIS)nav.append(el("span",{class:"more",text:"共 "+L.totalDays+" 天，已开放 "+NVIS+" 天"}));}
/* 环节条：做到过的环节（红色）都能点回去重看、重做；还没做到的要按顺序来（老师模式都能点） */
function paintStages(n,cur){var nav=$("#stages");nav.innerHTML="";var reach=Math.max((S.reach||{})[n]||0,cur||0);DAYS[n-1].beats.forEach(function(b,i){var open=TMODE||S.done[n]||i<=reach;var c=el("button",{class:"st"+(i===cur?" on":"")+(i<cur||S.done[n]||i<reach?" done":"")+(open?"":" lock"),type:"button","aria-current":String(i===cur),title:open?"点一下到这个环节":"先做完前面的环节"},[el("i",{"aria-hidden":"true"}),b.title]);c.addEventListener("click",function(){if(open&&i!==cur)runFrom(n,i);});nav.append(c);});
  var b=DAYS[n-1].beats[cur];$("#stTitle").textContent=b?b.title:(DAYS[n-1].title);$("#stWhen").textContent=(DAYS[n-1].hidden?"":"第 "+n+" 天 · ")+DAYS[n-1].title+(b?" · 环节 "+(cur+1)+"/"+DAYS[n-1].beats.length:"");}
function setTMode(on){setTimeout(paintPx,0);TMODE=on;app.classList.toggle("tmode",on);$("#bTMode").setAttribute("aria-pressed",String(on));bSkip.hidden=!on;}
$("#bTMode").addEventListener("click",function(){setTMode(!TMODE);});
bSkip.addEventListener("click",function(){var n=S.day,i=(S.beat[n]||0)+1;runFrom(n,i);});
function startDay(n,resume){document.body.classList.remove("cover-text");var dd=DAYS[n-1];if(dd&&dd.reviewOf&&!hwOf(dd.reviewOf)&&!TMODE){openHw(dd.reviewOf);return;}S.day=n;if(!resume)S.beat[n]=0;save();paintDays();runFrom(n,S.beat[n]||0);}
function resetUI(){KEEPQ=null;unstrike();unmaskParas();var c5=$("#cal5");if(c5)c5.remove();VOICE.stop();stopNarr();R.onPick=null;R.onMark=null;R.onCut=null;R.picks={};R.keys={};R.marks={};R.cuts={};setMode("none");clearTask();closePop();paintMarks();bCont.hidden=true;app.classList.remove("hush");bChat.disabled=false;TALK=false;}
/* 背景画：lesson 写 bg（默认），某天 / 某个环节也可以写 bg；淡淡铺在整个页面后面，换环节时渐变 */
/* 雨、玻璃上的水珠、水面涟漪：画在背景画上面、文字下面。lesson.rainfx = {byBg:{背景图:{rain,angle,speed,len,drops,ripples,alpha}}}；
   rain 每 1000×1000 像素多少根雨丝；drops 玻璃上的水珠数；ripples 每秒涟漪数。系统设置“减少动态效果”时只画静止的水珠。 */
var RAINFX=(function(){var cfg=L.rainfx||{},cv=null,cx=null,W=0,H=0,DPR=1,P=null,streaks=[],drops=[],rips=[],raf=0,last=0,still=false,lastDraw=0,SPR={},slowN=0,thin=1,SC=.67;   /* 雨按三分之二的分辨率画，再铺满屏幕：雨丝本来就虚，看不出差别 */
  /* 11-23 老师反映卡顿、微闪：雨丝和水滴改成先画好的小图反复贴（不再每帧每根新建渐变），每秒最多画 25 次，按普通分辨率画；电脑慢时自动减半雨丝。 */
  try{still=matchMedia("(prefers-reduced-motion: reduce)").matches;}catch(e){}
  function rnd(a,b){return a+Math.random()*(b-a);}
  function size(){DPR=1;W=innerWidth;H=innerHeight;cv.width=Math.round(W*SC);cv.height=Math.round(H*SC);cv.style.width=W+"px";cv.style.height=H+"px";cx.setTransform(SC,0,0,SC,0,0);}
  function mkStreak(top){var a=(P.angle||0)*Math.PI/180;return{x:rnd(-.2*W,1.2*W),y:top?rnd(-H,0):rnd(0,H),l:rnd(.6,1.3)*(P.len||22),v:rnd(.75,1.25)*(P.speed||900),o:rnd(.35,1)*(P.alpha||.32),a:a};}
  function mkDrop(){var r=Math.pow(Math.random(),1.6)*7.5+1.8;return{x:rnd(0,W),y:rnd(0,H),r:r,vy:0,slide:r>4.2&&Math.random()<.5,t:rnd(0,6)};}
  function build(){var area=W*H/1e6;streaks=[];drops=[];rips=[];SPR={};if(!P)return;var n=Math.round((P.rain||0)*area*thin);for(var i=0;i<n;i++)streaks.push(mkStreak(false));for(var j=0;j<(P.drops||0);j++)drops.push(mkDrop());}
  /* 一根竖直的雨丝小图（上淡下浓），贴的时候按角度旋转 */
  function streakSpr(len){var k="s"+len;if(SPR[k])return SPR[k];var c=document.createElement("canvas");c.width=4;c.height=len+2;var g=c.getContext("2d"),gr=g.createLinearGradient(0,0,0,len);gr.addColorStop(0,"rgba(240,246,250,0)");gr.addColorStop(1,"rgba(240,246,250,1)");g.strokeStyle=gr;g.lineWidth=1.1;g.lineCap="round";g.beginPath();g.moveTo(2,1);g.lineTo(2,len+1);g.stroke();return SPR[k]=c;}
  function dropSpr(r){var q=Math.round(r*2)/2,k="d"+q;if(SPR[k])return SPR[k];var s=Math.ceil(q*2+4),c=document.createElement("canvas");c.width=c.height=s;var g=c.getContext("2d"),x=s/2,y=s/2,gr=g.createRadialGradient(x-q*.35,y-q*.4,q*.1,x,y,q);gr.addColorStop(0,"rgba(255,255,255,.75)");gr.addColorStop(.35,"rgba(235,242,246,.18)");gr.addColorStop(.85,"rgba(60,70,80,.16)");gr.addColorStop(1,"rgba(40,50,60,.32)");
    g.beginPath();g.ellipse(x,y,q*.92,q,0,0,Math.PI*2);g.fillStyle=gr;g.fill();g.beginPath();g.arc(x-q*.3,y-q*.38,Math.max(.6,q*.22),0,Math.PI*2);g.fillStyle="rgba(255,255,255,.85)";g.fill();return SPR[k]=c;}
  function drawDrop(d){var s=dropSpr(d.r);cx.drawImage(s,d.x-s.width/2,d.y-s.height/2);}
  function frame(t){raf=0;if(!P||document.hidden)return;raf=requestAnimationFrame(frame);if(t-lastDraw<40)return;
    var gap=t-(lastDraw||t);lastDraw=t;if(gap>70){if(++slowN>20&&thin>.5){thin=.5;slowN=0;build();}}else slowN=Math.max(0,slowN-1);
    var dt=Math.min(.07,(t-(last||t))/1000);last=t;cx.clearRect(0,0,W,H);
    for(var i=0;i<streaks.length;i++){var s=streaks[i],dx=Math.sin(s.a),dy=Math.cos(s.a);s.x+=dx*s.v*dt;s.y+=dy*s.v*dt;if(s.y-s.l>H||s.x<-.3*W||s.x>1.3*W){streaks[i]=mkStreak(true);continue;}
      var sp=streakSpr(Math.round(s.l/4)*4);cx.globalAlpha=s.o;cx.setTransform(SC,0,0,SC,s.x*SC,s.y*SC);cx.rotate(-s.a);cx.drawImage(sp,-2,-sp.height+1);}
    cx.setTransform(SC,0,0,SC,0,0);cx.globalAlpha=1;
    if(P.ripples){if(Math.random()<P.ripples*dt)rips.push({x:rnd(.3*W,W),y:rnd(.72*H,.98*H),r:1,m:rnd(10,26)});
      for(var k=rips.length-1;k>=0;k--){var r=rips[k];r.r+=24*dt;var o=(1-r.r/r.m)*.5;if(o<=0){rips.splice(k,1);continue;}cx.strokeStyle="rgba(250,252,255,"+o+")";cx.lineWidth=1;cx.beginPath();cx.ellipse(r.x,r.y,r.r,r.r*.32,0,0,Math.PI*2);cx.stroke();}}
    cx.lineCap="round";for(var j=0;j<drops.length;j++){var d=drops[j];if(d.slide){d.t-=dt;if(d.t<=0){d.vy=Math.min(d.vy+30*dt,46);d.y+=d.vy*dt;cx.strokeStyle="rgba(230,238,244,.22)";cx.lineWidth=d.r*.55;cx.beginPath();cx.moveTo(d.x,d.y-d.r);cx.lineTo(d.x,d.y-d.r-Math.min(60,d.vy*1.4));cx.stroke();if(d.vy>=46&&Math.random()<.01){d.vy=0;d.t=rnd(1,5);}}if(d.y-d.r>H){drops[j]=mkDrop();drops[j].y=-8;}}drawDrop(d);}}
  function kick(){if(!raf&&P&&!still)raf=requestAnimationFrame(frame);}
  function stillDraw(){if(!P){cx.clearRect(0,0,W,H);return;}cx.clearRect(0,0,W,H);drops.forEach(drawDrop);}
  function set(src){var p=(cfg.byBg||{})[src]||cfg.def||null;if(p===P)return;P=p;if(!cv){if(!p)return;cv=el("canvas",{id:"rainfx","aria-hidden":"true"});document.body.prepend(cv);cx=cv.getContext("2d");size();addEventListener("resize",function(){size();build();if(still)stillDraw();});document.addEventListener("visibilitychange",function(){last=0;if(!document.hidden)kick();});}
    build();cv.style.opacity="0";cv.style.transition="opacity 1.2s";requestAnimationFrame(function(){cv.style.opacity="1";});if(still)stillDraw();else{if(!P)cx.clearRect(0,0,W,H);kick();}}
  return{set:set};})();
/* ===== 外观设置（11-20，老师：每篇课文要有自己的风格）=====
   L.theme={name:"yeyu",css:"theme-yeyu.css",def:"",byBg:{"img/x.webp":"warm"},intro:{bg,title,author,lines:[],btn}}
   name 加到 body 的 class（th-名字）；byBg 按当前背景图给 body 设 data-tint（不同情景换不同色调）；intro 是开场画面。 */
var THEME=L.theme||null;
function themeTint(src){if(!THEME)return;var k=String(src||"").split("?")[0],m=THEME.byBg||{},t=THEME.def||"";for(var x in m){if(x.split("?")[0]===k)t=m[x];}if(document.body.dataset.tint!==t)document.body.dataset.tint=t;}
function themeIntro(){var I=THEME.intro;if(!I||TMODE&&!I.teacher)return;if(sessionStorage&&(function(){try{return sessionStorage.getItem("thIntro:"+L.id);}catch(e){return null;}})())return;
  var ov=el("div",{id:"thIntro",role:"dialog","aria-label":L.title},[el("div",{class:"thi-bg",style:'background-image:url("'+(I.bg||L.bg)+'")'}),el("div",{class:"thi-in"},[el("h1",{class:"thi-t",text:I.title||L.textTitle}),el("p",{class:"thi-a",text:I.author||L.author||""}),el("div",{class:"thi-lines"},(I.lines||[]).map(function(t,k){return el("p",{text:t,style:"animation-delay:"+(1.2+k*.9)+"s"});})),el("button",{type:"button",class:"thi-go",text:I.btn||"进入 ▸",style:"animation-delay:"+(1.6+(I.lines||[]).length*.9)+"s"})])]);
  document.body.append(ov);var gone=false;function go(){if(gone)return;gone=true;try{sessionStorage.setItem("thIntro:"+L.id,"1");}catch(e){}ov.classList.add("out");setTimeout(function(){ov.remove();},1300);}
  ov.addEventListener("click",go);setTimeout(go,(I.auto||14)*1000);}
(function(){if(!THEME)return;document.body.classList.add("th-"+THEME.name);if(THEME.css){var lk=document.createElement("link");lk.rel="stylesheet";lk.href=THEME.css;document.head.append(lk);}setTimeout(themeIntro,0);})();
/* 讲解栏内容放不下时，底部提示“往下滑，还有”（滑到底就消失） */
(function(){var w=$(".work");if(!w)return;var tip=el("button",{type:"button",class:"moretip","aria-hidden":"true",text:"往下滑，还有 ▾"});tip.addEventListener("click",function(){w.scrollBy({top:w.clientHeight*.7,behavior:"smooth"});});w.append(tip);
  function chk(){var more=w.scrollHeight-w.clientHeight-w.scrollTop>24;tip.classList.toggle("on",more);}w.addEventListener("scroll",chk,{passive:true});setInterval(chk,600);})();
function setBg(src){RAINFX.set(src);themeTint(src);var d=$("#scenebg");if(!d){d=el("div",{id:"scenebg","aria-hidden":"true"});document.body.prepend(d);}if(!src){d.classList.remove("on");d.dataset.src="";return;}if(d.dataset.src===src)return;d.dataset.src=src;var im=new Image();im.onload=function(){if(d.dataset.src!==src)return;d.classList.remove("on");setTimeout(function(){d.style.backgroundImage='url("'+src+'")';d.classList.add("on");},d.style.backgroundImage?450:0);};im.src=src;}
function runFrom(n,b){var dP=DAYS[n-1];if(dP&&dP.cuoti&&!dP._built){dP.beats=buildCuoti();dP._built=1;b=0;}if(dP&&dP.practice&&!dP._built){if(!pgOpen(dP.pg)&&!TMODE){n=Math.min(S.retDay||1,NVIS);b=S.beat[n]||0;S.day=n;dP=null;}else{dP.beats=buildPractice(dP.pg);dP._built=1;if(b>=dP.beats.length)b=0;}}RUN.token++;var tok=RUN.token;resetUI();GUEST.who="";if(!S.data.name&&BK.tpw&&!BK.me)S.data.name="老师";var wantT=DAYS[n-1].text||"main";if(wantT!==CURTEXT)useText(wantT);
  var beats=DAYS[n-1].beats;(function loop(i){if(tok!==RUN.token)return;if(i>=beats.length){S.done[n]=1;setTimeout(paintHw,0);S.beat[n]=beats.length;commit();paintDays();paintStages(n,beats.length);endOfDay(n,tok);return;}S.beat[n]=i;S.reach=S.reach||{};if(!(S.reach[n]>=i))S.reach[n]=i;save();paintStages(n,i);clearTask();bCont.hidden=true;unmaskParas();var bt=beats[i];GUEST.who="";yyShowUpto(4);(function(){var d=$("#yydim");if(d)d.classList.remove("on");rbody.style.visibility="";})();setBg(bt.bg||DAYS[n-1].bg||L.bg);try{var strs=[];JSON.stringify(bt.steps,function(k,v){if(typeof v==="string")strs.push(v);return v;});if(beats[i+1])JSON.stringify(beats[i+1].steps,function(k,v){if(typeof v==="string")strs.push(v);return v;});VOICE.warm(strs);}catch(e){}SOUND.mood(bt.mood||(L.sound&&L.sound.mood)||"calm");SOUND.amb(bt.amb!=null?bt.amb:SOUND.ambFor(bt.bg||DAYS[n-1].bg||L.bg));
    if(bt.skipIf&&get(bt.skipIf)&&!TMODE){loop(i+1);return;}
    runSteps(bt.steps,tok).then(function(){loop(i+1);}).catch(function(e){if(e!==CANCEL)console.error(e);});})(b);}
/* 12-02 学生自己看到一次答对率：这一天（这组练习）有对错的题里，一次就对的有几道 */
function firstRateEl(n,word){var st=tDayStat(S,n);if(!st.g)return null;return el("p",{class:"note firstrate",text:(word||"这一天")+"一次答对 "+st.ok+" / "+st.g+" 题"+(st.ok<st.g?"。答错的选择题已经放进错题本，过后再做一遍。":"。")});}
function endOfDay(n,tok){clearTask();var d=DAYS[n-1],last=n===NVIS;
  if(d.cuoti){var ms=mStat(S.log);$("#stTitle").textContent="这一轮错题做完了";task.append(el("p",{class:"note",text:"现在掌握 "+Math.round(ms.p*100)+"%"+(ms.todo.length?"，错题本里还有 "+ms.todo.length+" 道。":"，错题本清空了。")}));say(ms.todo.length?"这一轮做完了。错题本里还有题，可以再做一轮。":"这一轮做完了。错题本清空了。",lead(),tok).then(function(){var r=el("div",{class:"row"});if(ms.todo.length){var b1=btn("再做一轮");b1.addEventListener("click",openCuoti);r.append(b1);}var b2=el("button",{class:"ghost",type:"button",text:"看学完进度"});b2.addEventListener("click",openMastery);var bb=el("button",{class:"ghost",type:"button",text:"回到第"+(S.retDay||1)+"天"});bb.addEventListener("click",function(){startDay(Math.min(S.retDay||1,NVIS),true);});r.append(b2,bb);task.append(r);paintPx();}).catch(function(){});return;}
  if(d.practice){$("#stTitle").textContent="练习做完了";say(fill(d.end||"练习做完了。"),lead(),tok).then(function(){var fr=firstRateEl(n,"这组练习");if(fr)task.append(fr);var r=el("div",{class:"row"}),b1=btn("再练一次");b1.addEventListener("click",function(){openPractice(d.pg);});var bb=el("button",{class:"ghost",type:"button",text:"回到第"+(S.retDay||1)+"天"});bb.addEventListener("click",function(){startDay(Math.min(S.retDay||1,NVIS),true);});var bm=el("button",{class:"ghost",type:"button",text:"错题本"});bm.addEventListener("click",openMastery);r.append(b1,bm,bb);task.append(r);}).catch(function(){});return;}
  if(d.extra){$("#stTitle").textContent=d.title+" · 做完了";say(fill(d.end||"做完了。"),d.endWho||lead(),tok).then(function(){if(d.after)task.append(el("div",{class:"banner hwb",html:fill(d.after)}));var r=el("div",{class:"row"}),bh=d.next?btn("去第"+d.next+"天"):btn("交"+d.title);bh.addEventListener("click",function(){if(d.next){S.retDay=d.next;startDay(d.next,false);}else openHw(n);});var bb=el("button",{class:"ghost",type:"button",text:"回到第"+Math.min(S.retDay||1,NVIS)+"天"});bb.addEventListener("click",function(){startDay(Math.min(S.retDay||1,NVIS),true);});if(d.next)r.append(bh);else if(!d.after)r.append(bb);else r.append(bh,bb);task.append(r);var hwt=d.next?"":todoLine("hw");if(hwt)say(hwt,lead(),tok).catch(function(){});}).catch(function(){});return;}
  if(d.hidden){$("#stTitle").textContent="讲评完了";say(fill(d.end||"讲评完了。"),d.endWho||lead(),tok).then(function(){var r=el("div",{class:"row"}),bh=btn("补交第"+d.reviewOf+"天的作业");bh.addEventListener("click",function(){openHw(d.reviewOf);});var bb=el("button",{class:"ghost",type:"button",text:"回到第"+(S.retDay||d.reviewOf+1)+"天"});bb.addEventListener("click",function(){startDay(Math.min(S.retDay||d.reviewOf+1,NVIS),true);});r.append(bh,bb);task.append(r);}).catch(function(){});return;}$("#stTitle").textContent=last?"读完了":"今天读完了";
  say(fill(d.end||(last?"读完了。":"第"+n+"天读完了。下次见。")),d.endWho||lead(),tok).then(function(){var fr=firstRateEl(n);if(fr)task.append(fr);if(d.after){task.append(el("div",{class:"banner"+(/课后作业/.test(d.after)?" hwb":""),html:fill(d.after)}));var hwt=/课后作业/.test(d.after)&&todoLine("hw");if(hwt)say(hwt,lead(),tok).catch(function(){});}var r=el("div",{class:"row"});if(hwList().some(function(h){return h.day===n;})){var bh=btn("交第"+n+"天的作业");bh.addEventListener("click",function(){openHw(n);});r.append(bh);}var pgi=pgOf(n);if(pgi>=0&&PG[pgi].days[PG[pgi].days.length-1]===n&&pgOpen(pgi)){var bx=btn("做"+pgTitle(pgi));bx.addEventListener("click",function(){openPractice(pgi);});r.append(bx);}var b1=btn("打开"+L.notebook.button);b1.addEventListener("click",openBook);r.append(b1);
    if(!last){var b2=el("button",{class:"ghost",type:"button",text:"去第"+(n+1)+"天"});b2.addEventListener("click",function(){startDay(n+1,false);});r.append(b2);}
    var b3=el("button",{class:"ghost",type:"button",text:"这一天从头再来"});b3.addEventListener("click",function(){startDay(n,false);});r.append(b3);task.append(r);}).catch(function(){});}

/* ================= 聊一聊（AI，可选） ================= */
var chatEl=null,CH={},chatWho=null,chatCtl=null;
function chatWhoList(){return C.left.concat(C.right).filter(function(w){return w!=="me"&&L.cast.sys&&L.cast.sys[w];});}
function openChat(who){if(bChat.disabled)return;who=who||(SPEAKER&&SPEAKER!=="me"&&L.cast.sys[SPEAKER]?SPEAKER:chatWhoList()[0]);
  if(!chatEl){chatEl=el("div",{class:"chat",role:"dialog","aria-label":"聊一聊"});chatEl.innerHTML='<div class="chat-h"><div class="seg" role="group" aria-label="和谁聊"></div><span class="sp"></span><button type="button" class="dbtn" data-x>关上</button></div><div class="chat-b" aria-live="polite"></div><div class="chat-f"><textarea id="in-chat" rows="2" placeholder="想问什么就问"></textarea><button type="button" class="btn">问</button></div>';document.body.append(chatEl);
    chatWhoList().forEach(function(w){var b=el("button",{type:"button","data-w":w,text:PEOPLE[w].name});b.addEventListener("click",function(){chatWho=w;paintChat();});$(".seg",chatEl).append(b);});
    $("[data-x]",chatEl).addEventListener("click",function(){if(chatCtl)chatCtl.abort();chatEl.hidden=true;});
    var ta=$("textarea",chatEl);$(".chat-f .btn",chatEl).addEventListener("click",sendChat);ta.addEventListener("keydown",function(e){if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendChat();}});}
  chatWho=who;chatEl.hidden=false;paintChat();$("textarea",chatEl).focus();}
function paintChat(){$$(".seg button",chatEl).forEach(function(b){b.setAttribute("aria-pressed",String(b.getAttribute("data-w")===chatWho));});var body=$(".chat-b",chatEl);body.innerHTML="";var h=CH[chatWho]||[];
  if(!h.length)body.append(el("div",{class:"cm sys",text:L.cast.hello&&L.cast.hello[chatWho]||("和"+PEOPLE[chatWho].name+"聊聊这篇文章。")}));
  h.forEach(function(m){body.append(el("div",{class:"cm "+(m.role==="user"?"u":"a"),text:m.content}));});body.scrollTop=body.scrollHeight;}
function sendChat(){var ta=$("textarea",chatEl),v=ta.value.trim();if(!v||chatCtl||!SAMPLE)return;var who=chatWho;CH[who]=CH[who]||[];CH[who].push({role:"user",content:v});ta.value="";paintChat();
  var body=$(".chat-b",chatEl),out=el("div",{class:"cm a",text:"……"});body.append(out);body.scrollTop=body.scrollHeight;
  var beat=(DAYS[S.day-1].beats[S.beat[S.day]||0]||{}).title||"";
  var rules=L.cast.sys[who]+"\n\n课文全文：\n"+PARAS.join("\n")+"\n\n学生现在在做：第"+S.day+"天「"+DAYS[S.day-1].title+"」的环节「"+beat+"」。学生的名字是"+(S.data.name||"（没写）")+"。";
  chatCtl=new AbortController();
  SAMPLE([{role:"user",content:rules}].concat(CH[who].slice(-10)),{signal:chatCtl.signal,modelTier:"quick",cache:false,onText:function(o){out.textContent=o.text;body.scrollTop=body.scrollHeight;}})
  .then(function(r){var a=(r.text||"").trim();out.textContent=a;CH[who].push({role:"assistant",content:a});S.chats=(S.chats||[]);S.chats.push({who:who,q:v,a:a,day:S.day,beat:beat,at:new Date().toISOString()});commit();})
  .catch(function(e){CH[who].pop();out.className="cm sys";out.textContent=e&&e.code==="rate_limited"?"现在问的人太多，等一会儿再问。":e&&e.code==="cancelled"?"已停止。":"这次没问成，可以再问一次，或者举手问老师。";})
  .then(function(){chatCtl=null;});}
bChat.addEventListener("click",function(){openChat();});

/* ================= 回看、学生的本子 ================= */
function closeOv(){$$(".ov").forEach(function(o){o.hidden=true;});}
$$(".ov").forEach(function(o){o.addEventListener("click",function(e){if(e.target===o)closeOv();});});
addEventListener("keydown",function(e){if(e.key==="Escape"){closeOv();if(chatEl)chatEl.hidden=true;}});
(function(){var t=$(".tools");if(!t||$("#bHw"))return;var b=el("button",{class:"tbtn",type:"button",id:"bHw",text:"作业"});b.addEventListener("click",function(){openHw();});var bk=$("#bBook");if(bk&&bk.parentNode===t)t.insertBefore(b,bk);else t.append(b);
  if(L.practice){var bp=el("button",{class:"tbtn",type:"button",id:"bPx",text:"练习"});bp.addEventListener("click",openPxMenu);t.insertBefore(bp,b);}var bm=el("button",{class:"tbtn",type:"button",id:"bMs",text:"错题本"});bm.addEventListener("click",openMastery);t.insertBefore(bm,b);})();
$("#bLog").addEventListener("click",function(){var sh=$("#logSheet");sh.innerHTML="";var x=el("button",{class:"ghost x",type:"button",text:"关上"});x.addEventListener("click",closeOv);sh.append(x,el("h3",{text:"刚才说过的话"}));DLOG.slice(-60).forEach(function(m){sh.append(el("p",{},[el("b",{text:nameOf(m.who)}),m.text]));});$("#ovLog").hidden=false;x.focus();});
/* ================= 作业：清单、提醒、交作业（打字或拍照） =================
   每天的 after 里写着“课后作业”；读完那一天就算布置了。交了的存在 S.data.hw[天]={text,photos,at}；
   照片先在本机压小，再一张张传到老师的云端硬盘（表格程序 hw_photo），最后整份交到表格的“作业”页（hw）。 */
function onlyFor(d,cls,name){if(!d.only)return true;return d.only.some(function(o){return o[0]===cls&&o[1]===name;});}
function forMe(d){if(!d.only||TMODE)return true;var m=BK.me||{};return onlyFor(d,m.cls,m.name);}
function hwList(){var out=[];DAYS.forEach(function(d,i){if(!d.after||!/课后作业/.test(d.after))return;if(!forMe(d))return;var parts=String(d.after).replace(/<b>课后作业<\/b>(<br>)?/,"").split(/<br\s*\/?>/).map(function(x){return x.replace(/<[^>]+>/g,"").trim();}).filter(Boolean);out.push({day:i+1,title:d.title,items:parts,open:!!d.extra,extra:d.extraId||null,first:+d.hwFirst||0,only:d.only||null});});out.sort(function(a,b){return b.first-a.first;});return out;}
var HWST={};
function hwFlag(n){var o=HWST[n];return o&&o.status&&o.status!=="通过"?o:null;}
function loadHwSt(){if(BK.mode!=="sheet"||!BK.me)return;HWOK=0;api("hw_status",cred()).then(function(j){HWST={};(j.rows||[]).forEach(function(r){HWST[r.day]=r;});HWOK=1;paintHw();}).catch(function(){});}
function hwOf(n){return ((S.data&&S.data.hw)||{})[n]||null;}
function hwDue(){var r=hwList().filter(function(h){return (S.done[h.day]||h.open)&&!hwOf(h.day);});if(!TMODE)DAYS.forEach(function(d,i){if(d.extra&&d.only&&!d.after&&forMe(d)&&!S.done[i+1])r.unshift({day:i+1,title:d.title,open:true,noHw:true});});return r;}
function paintPx(){var b=$("#bPx");if(!b)return;b.hidden=!(L.practiceOpen||TMODE);var gi=pgCur(),fresh=pgOpen(gi)&&!S.done[practiceIdx(gi)];b.textContent=pgTitle(gi)+(PG.length>1?" ▾":"");b.classList.toggle("due",!!fresh);paintMs();}
function paintMs(){var b=$("#bMs");if(!b)return;var f=mFinish(S,HWST),ms=f.ms;if(!ms.g){b.hidden=true;return;}b.hidden=false;b.textContent=f.ok?"✓ 学完了":"错题本"+(ms.todo.length?"（"+ms.todo.length+"）":"")+" · 掌握 "+Math.round(ms.p*100)+"%";b.classList.toggle("due",ms.todo.length>0);}
function paintHw(){paintPx();var b=$("#bHw");var n=hwDue().length,fl=Object.keys(HWST).filter(function(k){return hwFlag(k);});if(b){b.textContent=(fl.length?"⚠️ ":"")+(n?"作业（"+n+" 份没交）":"作业");b.classList.toggle("due",n>0);b.classList.toggle("warn",fl.length>0);b.title=fl.length?"AI 辅助作答警告：第"+fl.join("、")+"天的作业":"";}try{if(KEY)localStorage.setItem("hora-hwdue-"+KEY.replace(/^hora-/,""),JSON.stringify({due:n,days:hwDue().map(function(h){return h.day;}),at:Date.now()}));}catch(e){}}
function shrinkImg(file){return new Promise(function(res,rej){var fr=new FileReader();fr.onerror=rej;fr.onload=function(){var im=new Image();im.onerror=rej;im.onload=function(){var M=1600,sc=Math.min(1,M/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*sc);c.height=Math.round(im.height*sc);c.getContext("2d").drawImage(im,0,0,c.width,c.height);res(c.toDataURL("image/jpeg",.8));};im.src=fr.result;};fr.readAsDataURL(file);});}
function hwOv(){var o=$("#ovHw");if(!o){o=el("div",{class:"ov",id:"ovHw",hidden:""},[el("div",{class:"sheet hw",role:"dialog","aria-label":"作业",id:"hwSheet"})]);o.addEventListener("click",function(e){if(e.target===o)closeOv();});document.body.append(o);}return o;}
/* 11-20 回来补一补（弹窗标题写“补一补”：ZCOOL XiaoWei 的“回”字是实心方块）：学过的天里有老师新加的题、错题、没做的练习组、作业要订正或老师写了话，打开课文时提醒一次（每次打开浏览器一次） */
var HWOK=0,BACKN=0;
/* 老师的话看过没有（按学生记）：作业单里看到过、或弹窗里提过，就不再因为同一句话弹出来（订正时写的话，通过以后还留着） */
function hwNoteK(d){return "hora-hwnote-"+L.id+"-"+((BK.me&&(BK.me.cls||"")+(BK.me.name||""))||"")+"-"+d;}
function hwNoteSeen(d){try{return localStorage.getItem(hwNoteK(d));}catch(e){return null;}}
function hwNoteSee(d){var o=HWST[d];if(o&&o.note)try{localStorage.setItem(hwNoteK(d),String(o.note));}catch(e){}}
function backRemind(){if(TMODE||(BK.mode==="sheet"&&!BK.me))return;
  if(BK.mode==="sheet"&&!HWOK&&BACKN++<8){setTimeout(backRemind,1500);return;}
  if($$(".ov").some(function(o){return !o.hidden;})||document.body.classList.contains("staged")||document.getElementById("thIntro")){if(BACKN++<60)setTimeout(backRemind,3000);return;}
  var past=0;for(var n=1;n<=NVIS;n++)if(S.done[n])past++;if(!past)return;
  var who=(BK.me&&(BK.me.cls||"")+(BK.me.name||""))||"",sk="hora-back-"+L.id+"-"+who;try{if(sessionStorage.getItem(sk))return;}catch(e){}
  var ms=mStat(S.log,S),bz=0,cw=0;ms.todo.forEach(function(id){var r=S.log[id];if(r&&(r.answer!=null||tMiss(r)))cw++;else bz++;});
  var pxs=[];PG.forEach(function(g,gi){var last=g.days[g.days.length-1];if(S.done[last]&&pgOpen(gi)&&!S.done[practiceIdx(gi)])pxs.push(gi);});
  var fixes=[],notes=[],hwd={};hwList().forEach(function(h){hwd[h.day]=1;});Object.keys(HWST).forEach(function(k){var o=HWST[k],d=+k;if(!o||!o.status||!hwd[d])return;if(o.status==="要订正"||(o.status==="AI辅助"&&!o.appeal))fixes.push(d);else if(o.status==="通过"&&o.note&&hwNoteSeen(d)!==String(o.note))notes.push(d);});
  if(!bz&&!cw&&!pxs.length&&!fixes.length&&!notes.length)return;
  function dn(d){var dy=DAYS[d-1]||{};return dy.hidden&&dy.title?"“"+dy.title+"”":typeof dayName==="function"?dayName(d):"第"+d+"天";}
  try{sessionStorage.setItem(sk,"1");}catch(e){}
  var o=hwOv(),sh=$("#hwSheet");sh.innerHTML="";var x=el("button",{class:"ghost x",type:"button",text:"关上"});x.addEventListener("click",closeOv);
  var onlyN=!bz&&!cw&&!pxs.length&&!fixes.length;sh.append(x,el("h3",{text:onlyN?"老师看了你的作业":"补一补"}),el("p",{class:"hwnote",text:onlyN?"老师看过你的作业，给你写了几句话。":"这篇课文你学过的部分，还有下面几件事没做完。做完了，才算真的学完。"}));
  var box=el("div",{class:"backl"});
  function row(t,sub,b){box.append(el("div",{class:"backr"},[el("div",{class:"backt"},[el("b",{text:t}),sub?el("small",{text:sub}):""]),b]));}
  function go(t,f){var b=btn(t);b.addEventListener("click",function(){closeOv();f();});return b;}
  if(bz||cw)row([bz?"没做过的题 "+bz+" 道":"",cw?"错题 "+cw+" 道":""].filter(Boolean).join("，"),(bz?"没做过的题，大多是老师后来把作业做成的线上题。":"")+(cw?"错题要重做对，才算掌握。":"")+"都在错题本里。",go("去错题本",openCuoti));
  pxs.forEach(function(gi){row(pgTitle(gi)+"还没做",null,go("去做练习",function(){openPractice(gi);}));});
  fixes.forEach(function(d){var o=HWST[d]||{},ai=o.status==="AI辅助";hwNoteSee(d);row(dn(d)+"的作业："+(ai?"老师认为可能不是你自己写的":"要订正"),(o.note?"老师的话："+o.note+"　":"")+(ai?"可以申诉，也可以自己重新写一份补交。":"改好以后，重新交一次。"),go(ai?"去看看":"去订正",function(){openHw(d);}));});
  notes.forEach(function(d){var o=HWST[d]||{};hwNoteSee(d);row(dn(d)+"的作业：老师看过了，通过","老师的话："+o.note,go("看作业",function(){openHw(d);}));});
  sh.append(box);if(ms.g)sh.append(el("p",{class:"mnum",text:"现在掌握 "+Math.round(ms.p*100)+"%（"+ms.m+"/"+ms.g+" 道）"+(ms.p>=.9?"，已经过了 90%。":"，到 90% 才算学完。")}));
  var r=el("div",{class:"row"}),later=el("button",{class:"ghost",type:"button",text:onlyN?"知道了":"先接着学，等会儿再做"});later.addEventListener("click",closeOv);r.append(later);sh.append(r);o.hidden=false;}
/* 12-02 作业要照片：作业说明里有“拍照”（写着“拍照或打字都可以”的除外），或那一天配了 hwPhoto:true，就至少要 1 张照片才能交 */
function hwNeedPhoto(h){var d=DAYS[h.day-1]||{};if(d.hwPhoto!=null)return !!d.hwPhoto;var t=(h.items||[]).join(" ");return /拍照/.test(t)&&!/拍照或打字|打字或拍照|拍照或者打字|打字或者拍照/.test(t);}
function openHw(focusDay){var o=hwOv(),sh=$("#hwSheet");sh.innerHTML="";var x=el("button",{class:"ghost x",type:"button",text:"关上"});x.addEventListener("click",closeOv);
  sh.append(x,el("h3",{text:"作业"}),el("p",{class:"note",style:"margin:0 0 6px",text:"读完一天，那一天的作业就布置下来了。写在课本、作文本上的，拍照交；也可以直接打字交。交了还能再交，会换成新的。"}));
  var list=hwList(),cards={};
  list.forEach(function(h){var given=h.open||S.done[h.day]||(S.beat&&S.beat[h.day]!=null),got=hwOf(h.day);
    var card=el("section",{class:"hwc"+(got?" got":(S.done[h.day]||h.open)?" due":"")+(given?"":" later")});cards[h.day]=card;
    var st=got?"已交 · "+new Date(got.at).toLocaleString("zh-CN",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"}):(S.done[h.day]||h.open)?"没交":"读完第"+h.day+"天后布置";
    card.append(el("div",{class:"hwh"},[el("b",{text:h.open?h.title:"第"+h.day+"天 · "+h.title}),el("span",{class:"hws",text:st})]));
    if(h.extra){var dn=S.done[h.day],bx=btn(dn?"再做一遍":(S.beat&&S.beat[h.day]!=null?"接着做":"开始做")+"："+h.title);bx.classList.add("hwgo");bx.addEventListener("click",function(){openExtra(h.extra);});card.append(el("div",{class:"row"},[bx]),el("p",{class:"note",text:dn?"网站上的部分已经做完。下面交照片和文字。":"先点上面的按钮，在网站上做完；再在下面交照片和文字。"}));}
    var ol=el("ol");h.items.forEach(function(t){if(/^\d+[.．、]/.test(t))ol.append(el("li",{text:t.replace(/^\d+[.．、]\s*/,"")}));else card.append(el("p",{class:"note",text:t}));});if(ol.children.length)card.insertBefore(ol,card.children[1]||null);else if(h.items.length===1){card.append(el("p",{text:h.items[0]}));}
    if(!given){sh.append(card);return;}
    hwNoteSee(h.day);var fg=hwFlag(h.day);if(HWST[h.day]&&HWST[h.day].status==="通过")card.append(el("p",{class:"hwok",text:"✓ 老师看过了：通过"+(HWST[h.day].note?"。老师的话："+HWST[h.day].note:"")}));if(fg&&fg.status==="要订正"){var wb=el("div",{class:"hwwarn fix"});wb.append(el("b",{text:"✏️ 要订正"}),el("p",{text:(fg.note?"老师的话："+fg.note+"　":"")+"改好以后，在下面重新交一次（可以重新拍照）。重新交了，这个提醒就消失，老师会再看。"}));card.append(wb);fg=null;}if(fg){var wb=el("div",{class:"hwwarn"});wb.append(el("b",{text:"⚠️ AI 辅助作答警告"}),el("p",{text:"老师认为这份作业可能不是你自己写的（借助了 AI 或参考答案）。"+(fg.note?"老师的话："+fg.note:"")+" 你可以申诉，也可以重新写一份补交。补交以后，这个提醒就会消失。"}));
      if(fg.appeal)wb.append(el("p",{class:"note",text:"你已经申诉："+fg.appeal+"（等老师看）"}));
      var ap=el("button",{type:"button",class:"ghost",text:fg.appeal?"再写一次申诉":"申诉"}),re=el("button",{type:"button",class:"ghost",text:"补交新作业"});
      ap.addEventListener("click",function(){if(wb.querySelector("textarea"))return;var at=el("textarea",{rows:"3",placeholder:"说说这份作业是怎么写的：自己想的、参考了什么。老师会看。"}),go=btn("提交申诉"),m=el("p",{class:"note"});go.addEventListener("click",function(){var t=at.value.trim();if(t.length<5){m.textContent="多写几句。";return;}go.disabled=true;m.textContent="正在提交……";var p=(BK.mode==="sheet"&&BK.me)?api("hw_appeal",Object.assign(cred(),{day:h.day,text:t})):Promise.resolve();p.then(function(){HWST[h.day]=Object.assign({},HWST[h.day],{appeal:t});openHw(h.day);}).catch(function(){go.disabled=false;m.textContent="没提交上，等一下再试。";});});wb.append(at,el("div",{class:"row"},[go]),m);at.focus();});
      re.addEventListener("click",function(){ta.value="";ta.focus();bGo.textContent="交新作业";msg.textContent="重新写一份。原来那份老师那里还留着。";});
      wb.append(el("div",{class:"row"},[ap,re]));card.append(wb);}
    var ta=el("textarea",{rows:"3",placeholder:hwNeedPhoto(h)?"这一项要拍照交（至少一张照片）；想补充的话也可以在这里打字。":"可以在这里打字交（比如写的理由、一段话）；写在本子上的，就拍照。"});ta.value=(got&&got.text)||((S.data.hwDraft||{})[h.day])||"";
    ta.addEventListener("input",function(){S.data.hwDraft=S.data.hwDraft||{};S.data.hwDraft[h.day]=ta.value;clearTimeout(DRT);DRT=setTimeout(save,700);});
    var pick=[],thumbs=el("div",{class:"hwt"});
    function paintThumbs(){thumbs.innerHTML="";if(got&&got.photos&&got.photos.length){var na=got.photos.filter(function(p){return isAud(p.url);}).length,np=got.photos.length-na;thumbs.append(el("span",{class:"note",text:"已经交了 "+[np?np+" 张照片":"",na?na+" 段录音":""].filter(Boolean).join("、")+(pick.length?"，这次再加：":"")}));}pick.forEach(function(pk,i){var f=el("figure",{class:pk.audio?"aud":""},[pk.audio?el("audio",{src:pk.url,controls:"",preload:"metadata"}):el("img",{src:pk.url,alt:"要交的照片"+(i+1)})]);var del=el("button",{type:"button",class:"ghost",text:"去掉"});del.addEventListener("click",function(){pick.splice(i,1);paintThumbs();});f.append(del);thumbs.append(f);});}
    var fi=el("input",{type:"file",accept:"image/*",multiple:"",hidden:""});fi.addEventListener("change",function(){[].forEach.call(fi.files,function(f){pick.push({file:f,url:URL.createObjectURL(f)});});fi.value="";paintThumbs();});
    var bPic=el("button",{type:"button",class:"ghost",text:"拍照 / 选照片"});bPic.addEventListener("click",function(){fi.click();});
    var bGo=btn(got?"再交一次":"交作业"),msg=el("p",{class:"note hwm"});
    if(reviewIdx(h.day)){var bRv=el("button",{type:"button",class:got?"btn rv":"ghost",text:got?"看第"+h.day+"天作业讲评":"交了作业才能看讲评"});bRv.disabled=!got;bRv.addEventListener("click",function(){openReview(h.day);});setTimeout(function(){card.querySelector(".row")&&card.querySelector(".row").append(bRv);},0);}
    bGo.addEventListener("click",function(){var text=ta.value.trim();if(!text&&!pick.length){msg.textContent="打几个字，或者拍一张照片，再交。";return;}
      if(hwNeedPhoto(h)&&!(pick.filter(function(p){return !p.audio;}).length+((got&&got.photos)||[]).filter(function(p){return !isAud(p.url);}).length)){msg.textContent="这一项要拍照交：把课本上抄好的拍下来传上来。";try{bPic.focus();}catch(e){}return;}
      bGo.disabled=true;bPic.disabled=true;var photos=((got&&got.photos)||[]).slice(),i=0;
      function up(){if(i>=pick.length)return Promise.resolve();msg.textContent="正在传第 "+(i+1)+" / "+pick.length+" 张照片……";var pk=pick[i];if(pk.audio)msg.textContent="正在传录音（"+(i+1)+" / "+pick.length+"），录音大，要等一会儿……";return (pk.audio?readData(pk.file):shrinkImg(pk.file)).then(function(d){
          if(BK.mode!=="sheet"||!BK.me){photos.push({url:pk.audio?"#audio":"",local:1});return;}
          return api("hw_photo",Object.assign(cred(),{day:h.day,mime:pk.audio?audMime(pk.file):"image/jpeg",kind:pk.audio?"audio":"photo",n:photos.length+1,data:d.split(",")[1]})).then(function(j){if(pk.audio&&!j.mime){var e=new Error("oldsrv");e.code="oldsrv";throw e;}photos.push({url:j.url+(pk.audio?"#audio":""),id:j.id});});}).then(function(){i++;return up();});}
      up().then(function(){msg.textContent="正在交……";var rec={text:text,photos:photos,at:new Date().toISOString()};
        var p=(BK.mode==="sheet"&&BK.me)?api("hw",Object.assign(cred(),{day:h.day,task:h.items.join("\n"),text:text,photos:photos})):Promise.resolve();
        return p.then(function(){S.data.hw=S.data.hw||{};S.data.hw[h.day]=rec;if(HWST[h.day])HWST[h.day].status="";if(S.data.hwDraft)delete S.data.hwDraft[h.day];commit();paintHw();SOUND.sfx&&SOUND.sfx("ok");openHw(h.day);});})
      .catch(function(e){bGo.disabled=false;bPic.disabled=false;msg.textContent=e&&e.code==="oldsrv"?"录音没交上：老师那边的表格程序还要更新一下。先按“去掉”把录音拿掉，把别的交上；录音过一天再交。":e&&e.code==="big"?"没交上：录音太大。录短一点（3 分钟以内），再交。":e&&e.code==="pin"||e&&e.code==="roster"?"请重新签到。":"没交上：网络没连上，或者文件太大。等一下再按一次“交作业”。";});});
    var bRec=null,bAud=null,fa=null,recDay=DAYS[h.day-1]&&DAYS[h.day-1].rec;
    if(recDay){
      fa=el("input",{type:"file",accept:"audio/*,.m4a,.mp3,.wav,.aac",hidden:""});fa.addEventListener("change",function(){[].forEach.call(fa.files,function(f){if(f.size>5500000){msg.textContent="这段录音太大（超过 5 MB）。录短一点，3 分钟以内。";return;}pick.push({file:f,url:URL.createObjectURL(f),audio:true});});fa.value="";paintThumbs();});
      bAud=el("button",{type:"button",class:"ghost",text:"选录音文件"});bAud.addEventListener("click",function(){fa.click();});
      if(window.MediaRecorder&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia){var rec=null;
        bRec=el("button",{type:"button",class:"btn rec",text:"🎙 录朗读"});
        bRec.addEventListener("click",function(){if(rec&&rec.state==="recording"){rec.stop();return;}
          navigator.mediaDevices.getUserMedia({audio:true}).then(function(st){var chunks=[],mt=["audio/webm;codecs=opus","audio/mp4","audio/webm"].filter(function(t){return MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(t);})[0];
            try{rec=new MediaRecorder(st,mt?{mimeType:mt,audioBitsPerSecond:48000}:{});}catch(e){rec=new MediaRecorder(st);}
            var t0=Date.now(),tm=setInterval(function(){var sec=Math.round((Date.now()-t0)/1000);bRec.textContent="⏹ 读完了，停止 "+Math.floor(sec/60)+":"+("0"+sec%60).slice(-2);if(sec>=240&&rec.state==="recording")rec.stop();},500);
            rec.ondataavailable=function(e){if(e.data&&e.data.size)chunks.push(e.data);};
            rec.onstop=function(){clearInterval(tm);st.getTracks().forEach(function(t){t.stop();});var b=new Blob(chunks,{type:String(rec.mimeType||"audio/webm").split(";")[0]});bRec.classList.remove("on");bRec.textContent="🎙 再录一段";bGo.disabled=false;
              if(b.size<2000){msg.textContent="没录到声音。看看麦克风，再录一次。";return;}pick.push({file:b,url:URL.createObjectURL(b),audio:true});paintThumbs();msg.textContent="录好了。先听一遍：满意就按“交作业”；不满意，按“去掉”，再录一段。";};
            rec.start(1000);bRec.classList.add("on");bGo.disabled=true;msg.textContent="正在录音……读完了，按“停止”。（最长 4 分钟）";
          }).catch(function(){msg.textContent="打不开麦克风。请在浏览器里允许这个网页用麦克风；或者用手机录好，按“选录音文件”交。";});});}
    }
    [ta,el("div",{class:"row"},[bRec,bAud,bPic,bGo].filter(Boolean)),thumbs,fi,fa,msg].forEach(function(x){if(x)card.append(x);});paintThumbs();sh.append(card);});
  if(!list.length)sh.append(el("p",{text:"这篇课文没有布置课后作业。"}));
  o.hidden=false;var fc=focusDay&&cards[focusDay];if(fc)setTimeout(function(){fc.scrollIntoView({block:"start",behavior:"smooth"});},50);else x.focus();}
/* 作业里的录音（朗读）：网址末尾带 #audio 作记号 */
function isAud(u){return /#audio$/.test(String(u||""));}
function audMime(f){var t=String(f.type||"").split(";")[0];if(/^audio\//.test(t))return t;var n=String(f.name||"").toLowerCase();return /\.m4a$/.test(n)?"audio/mp4":/\.mp3$/.test(n)?"audio/mpeg":/\.wav$/.test(n)?"audio/wav":/\.aac$/.test(n)?"audio/aac":"audio/webm";}
function readData(f){return new Promise(function(ok,no){var r=new FileReader();r.onload=function(){ok(String(r.result));};r.onerror=no;r.readAsDataURL(f);});}
/* 进课时提醒一次：有读完的天还没交作业 */
function hwRemind(){if(TMODE||(BK.mode==="sheet"&&!BK.me))return;try{if(sessionStorage.getItem("hora-openhw")===L.id){sessionStorage.removeItem("hora-openhw");sessionStorage.setItem("hora-hwseen-"+L.id,"1");var h0=hwDue()[0]||{};if(h0.noHw)openExtra(DAYS[h0.day-1].extraId);else openHw(h0.day);return;}}catch(e){}var due=hwDue();if(!due.length)return;var fk="hora-hwseen-"+L.id;try{if(sessionStorage.getItem(fk))return;sessionStorage.setItem(fk,"1");}catch(e){}
  var sh=overlay("ovHwR");sh.innerHTML="";sh.append(el("h3",{text:"作业还没交"}),el("p",{text:due.map(function(h){return h.open?"“"+h.title+"”":"第"+h.day+"天（"+h.title+"）";}).join("、")+" 还没交。"}));
  var go=btn(due[0].noHw?"去做“"+due[0].title+"”":"去交作业"),later=el("button",{type:"button",class:"ghost",text:"待会儿再说"});go.addEventListener("click",function(){$("#ovHwR").hidden=true;if(due[0].noHw)openExtra(DAYS[due[0].day-1].extraId);else openHw(due[0].day);});later.addEventListener("click",function(){$("#ovHwR").hidden=true;});sh.append(el("div",{class:"row"},[go,later]));}
function openBook(){var NB=L.notebook,D=S.data,sh=$("#bookSheet");sh.innerHTML="";var x=el("button",{class:"ghost x",type:"button",text:"关上"});x.addEventListener("click",closeOv);
  sh.append(x,el("h3",{text:fill(NB.title)}),el("p",{class:"note",style:"margin:0",text:fill(NB.note)}));
  function pg(n,title,txt){var e=el("div",{class:"nbp"},[el("b",{text:String(n)}),el("h4",{text:title})]);e.append(el("p",{class:txt?"":"empty",text:txt||"还没写"}));return e;}
  var g=el("div",{class:"nbpages"});NB.pages.forEach(function(p){g.append(pg(p.n,p.title,p.get(D)));});
  var dt=NB.draft&&NB.draft(D);if(dt){var dr=el("div",{class:"nbp draft"},[el("h4",{text:NB.draftTitle||"我的小草稿"})]);dr.append(el("p",{text:dt}));if(NB.draftNote)dr.append(el("p",{class:"note",style:"margin-top:8px;font-family:var(--f-ui)",text:NB.draftNote}));g.append(dr);}
  sh.append(g);
  if(NB.records){var rec=el("div",{class:"nbpages"});NB.records.forEach(function(p){rec.append(pg(p.n,p.title,p.get(D)));});sh.append(el("h3",{style:"font-size:1.3rem;margin-top:18px",text:"课上的作答"}),rec);}
  sh.append(el("p",{class:"note",style:"margin-top:12px",text:syncOK?"已经交到老师那边。":"这些只存在这台设备上；需要时，把这一屏给老师看。"}));
  $("#ovBook").hidden=false;x.focus();}
$("#bBook").addEventListener("click",openBook);

/* ================= 老师端：卡在哪里 / 每人作答 / 课后小结 ================= */
var tUnsub=null,tDocs=[],tTab="class",tSum="",tFocus="",tHw={};
var tShares={};
function openTeacher(){$("#ovTeacher").hidden=false;
  if(BK.mode==="sheet"){tLoading=true;paintT();BK.teacherLoad().then(function(r){tDocs=r.docs;tShares=r.shares;tLoading=false;paintT();}).catch(function(e){tLoading=false;tErr=e.code==="pw"?"老师密码不对。":"没连上表格，稍后再试。";paintT();});return;}
  if(!tUnsub&&DB){tUnsub=DB.collection("answers").onSnapshot(function(snap){tDocs=snap.docs.map(function(d){var v=d.data();v._id=d.id;return v;});paintT();},function(){});DB.collection("shares").onSnapshot(function(snap){tShares={};snap.docs.forEach(function(d){tShares[d.id]=1;});paintT();},function(){});}paintT();}
var tLoading=false,tErr="",tCls="";
$("#bTeacher").addEventListener("click",openTeacher);
function SUMMARY_PROMPT(){return "你是一位初中语文老师的助手。下面是一个班的学生在网页上读"+L.author+"《"+L.textTitle+"》时的作答（已去掉姓名）。请用简洁的现代汉语，给老师写一份课后小结，分三部分：一、大多数学生已经做到的；二、普遍的卡点和误解，各举一两句学生原话；三、下节课值得拿出来讨论的两三个说法。不评价个人、不排名、不打分，不超过400字，不用Markdown符号。";}
/* 进度：每一天读完打 ✓；开始了没读完写“做到第几个环节/共几个”；没开始的不写 */
function progressText(d){d=d||S;var out=[];(L.days||[]).forEach(function(dy,i){var n=i+1;if(dy.hidden){if(dy.extra){if(d.done&&d.done[n])out.push(dy.title+"✓");else if(d.beat&&d.beat[n]!=null)out.push(dy.title+"("+(d.beat[n]+1)+"/"+dy.beats.length+")");return;}if(d.done&&d.done[n])out.push(dy.practice?"练"+((PG[dy.pg]||{days:[]}).days.join("-"))+"✓":dy.cuoti?"错题✓":"讲评"+dy.reviewOf+"✓");return;}if(d.done&&d.done[n])out.push(n+"✓");else if(d.beat&&d.beat[n]!=null){var rb=Math.max(d.beat[n],(d.reach||{})[n]||0);out.push(n+"("+Math.min(rb+1,dy.beats.length)+"/"+dy.beats.length+")");}});return (out.join(" ")||"还没开始")+(d.day?(DAYS[d.day-1]&&DAYS[d.day-1].hidden?"　现在在做"+DAYS[d.day-1].title:"　现在第"+d.day+"天"):"");}
function studentText(d){var lines=[(d.name||"未写名字")+"　进度："+progressText(d)];OBSORDER.forEach(function(id){var r=(d.log||{})[id];if(!r||r.answer==null)return;lines.push("【"+OBS[id].label+"】"+r.answer+(r.ai?"\n  （AI 的点评："+r.ai+"）":""));});var hw=(d.data||{}).hw||{};Object.keys(hw).forEach(function(k){var o=hw[k];lines.push("【作业·第"+k+"天】"+(o.text||"")+((o.photos||[]).length?"（照片 "+o.photos.length+" 张："+o.photos.map(function(p){return p.url;}).filter(Boolean).join(" ")+"）":""));});var dr=(d.data||{})._dr||{};Object.keys(dr).forEach(function(k){var o=dr[k],v=(o.v||[]).filter(function(x){return x&&String(x).trim();});if(!v.length)return;var ks=k.split("|");lines.push("【草稿·第"+ks[0]+"天】"+(o.q||"")+"："+v.join(" / "));});return lines.join("\n");}
/* ---------- 老师看板的小工具 ---------- */
function DNAME(n){var d=DAYS[n-1]||{};return d.hidden?d.title:"第 "+n+" 天";}
function tGrad(o){return o&&((o.kind==="mc"&&!o.stance)||o.kind==="ask"||o.kind==="pick"||o.kind==="layering"||o.kind==="order"||o.kind==="match"||o.kind==="cloze");}
function tMiss(r){var n=0;for(var k in (r&&r.misses)||{})n+=r.misses[k];return n;}
function tFirst(r){return r&&r.answer!=null&&!tMiss(r);}
/* 11-20 掌握率：这篇课文所有判分题（课上＋练习的基础检测）里，已经掌握的占多少。
   掌握＝一次就做对；或者错过以后，在错题本里把原题重做对（有相似新题的，新题也要做对）。到 90% 并且天天读完、练习做完、作业都交了没有“要订正”，才算学完。 */
function tOk(r){return !!(r&&r.answer!=null&&(r.last!=null?r.last===1:!tMiss(r)));}
function mRedo(id){var st=STEPOF[id];return !!(st&&(st.t==="mc"||st.t==="ask")&&!/db/.test(id));}
function mVar(id){return ((L.practice||{}).variants||{})[id];}
function mBase(){var out=[];OBSORDER.forEach(function(id){var o=OBS[id];if(!o||!tGrad(o)||/^p[xv]-/.test(id))return;var d=o.src||o.day;if(!(d>=1&&d<=NVIS))return;if(o.src==null&&DAYS[o.day-1]&&DAYS[o.day-1].hidden)return;out.push(id);});return out;}
function mDone(log,id){log=log||{};var r=log[id];if(tOk(r))return true;var V=mVar(id),can=mRedo(id);if(!can&&!V)return !!(r&&r.answer!=null);return (!can||tOk(log["px-"+id]))&&(!V||tOk(log["pv-"+id]));}
/* 11-20 课文改版后新加的题：学生已经读完的那一天（或做完的那组练习）里还没做过的题，进错题本“补做”；没法单独补做的题型（排序、配对等）不计入掌握率 */
function mPast(d,id){var o=OBS[id];return !!(d&&d.done&&d.done[o.day]);}
/* 11-20 分年级（when）的题：不是这个学生那一版、也没做过的，不算（七年级不会被要求补做八年级题） */
function mWhen(d,id){var ws=MWHEN[id];if(!ws||!d)return true;var D=d.data||{};return ws.some(function(w){if(!w)return true;var wv=get(w.key,D);return w.is!=null?wv===w.is:!!wv;});}
function mStat(log,d){log=log||{};d=d||(log===S.log?S:null);var g=0,m=0,todo=[];mBase().forEach(function(id){var r=log[id],can=mRedo(id)||mVar(id),fresh=!(r&&(r.answer!=null||tMiss(r)));if(fresh&&!mWhen(d,id))return;if(fresh&&!can&&mPast(d,id))return;g++;if(mDone(log,id))m++;else if(can&&(!fresh||mPast(d,id)))todo.push(id);});return {g:g,m:m,todo:todo,p:g?m/g:0};}
function mHwBad(st){return !!(st&&st.status&&st.status!=="通过");}
function mFinish(d,hwst){d=d||S;var days=0;for(var n=1;n<=NVIS;n++)if(d.done&&d.done[n])days++;var px=PG.filter(function(g,gi){return d.done&&d.done[practiceIdx(gi)];}).length;
  var hw=hwList().filter(function(h){return h.day<=NVIS;}),hg=(d.data||{}).hw||{},hwGot=hw.filter(function(h){return hg[h.day];}).length,hwFix=hw.filter(function(h){return mHwBad(hwst&&hwst[h.day]);}).length;
   var ms=mStat(d.log,d);return {days:days,px:px,hw:hw.length,hwGot:hwGot,hwFix:hwFix,ms:ms,ok:days>=NVIS&&px>=PG.length&&hwGot>=hw.length&&!hwFix&&ms.p>=.9};}
function tDayStat(d,n){var g=0,ok=0,w=0,wl=0;OBSORDER.forEach(function(id){var o=OBS[id];if(o.day!==n)return;var r=(d.log||{})[id];if(!r)return;if(tGrad(o)){if(r.answer!=null||tMiss(r)){g++;if(tFirst(r))ok++;}}else if(r.answer!=null){w++;wl+=String(r.answer).length;}});return {g:g,ok:ok,w:w,wl:wl};}
function tLevel(ok,g){if(!g)return "";var p=ok/g;return p>=.8?"lv-good":p>=.5?"lv-mid":"lv-low";}
function tDayCell(d,n){var dy=DAYS[n-1],done=d.done&&d.done[n],b=d.beat&&d.beat[n]!=null?Math.max(d.beat[n],(d.reach||{})[n]||0):null;return done?"✓":b!=null?(Math.min(b+1,dy.beats.length)+"/"+dy.beats.length):"";}
function tMissText(o,r){return Object.keys((r&&r.misses)||{}).map(function(k){return (o.misses&&o.misses[k])||k;}).join("；");}
function tTot(d){var t={g:0,ok:0,w:0,wl:0};DAYS.forEach(function(dy,i){var st=tDayStat(d,i+1);t.g+=st.g;t.ok+=st.ok;t.w+=st.w;t.wl+=st.wl;});return t;}
function tCopy(b,txt,out){var old=b.textContent;function done(m){b.textContent=m;setTimeout(function(){b.textContent=old;},2500);if(out)out.textContent=m==="已复制"?"已复制。打开你自己的 Claude，粘贴进去，发送。":txt;}try{navigator.clipboard.writeText(txt).then(function(){done("已复制");},function(){done("复制不了，请手动选中下面的文字");});}catch(e){done("复制不了，请手动选中下面的文字");}}
/* 给 Claude 看的一个学生的全部作答：按天，标明哪些是选择题（网页给的选项）、哪些是自己写的，最后是课后作业 */
function tText(d){var out=["【学生："+(d.name||"未写名字")+(d._cls?"（"+d._cls+"）":"")+"】进度："+progressText(d)],tot=tTot(d);out.push("选择题一次答对 "+tot.ok+"/"+tot.g+"；自己写了 "+tot.w+" 段");var lastDay=0;
  OBSORDER.forEach(function(id){var o=OBS[id],r=(d.log||{})[id];if(!r||(r.answer==null&&!tMiss(r)))return;if(o.day!==lastDay){lastDay=o.day;out.push((DAYS[o.day-1]||{}).hidden?"— "+DAYS[o.day-1].title+"（学生交了作业后做的讲评自查）":"— 第"+o.day+"天 课上（"+((DAYS[o.day-1]||{}).title||"")+"）");}
    if(tGrad(o))out.push("［选择题］"+o.label+"："+(tFirst(r)?"一次答对":"答错过（"+tMissText(o,r)+"）"+(r.answer==null?"，还没做对":"")));
    else if(o.kind==="mc")out.push("［表态，选项是网页给的］"+o.label+"：选了“"+r.answer+"”");
    else out.push("［自己写］"+o.label+(o.q?"（题目："+o.q+"）":"")+"："+r.answer);});
  var hw=(d.data||{}).hw||{};Object.keys(hw).forEach(function(k){var o=hw[k];out.push("— "+((DAYS[k-1]||{}).extra?DAYS[k-1].title:"第"+k+"天 课后作业")+"（在家写，交上来的）："+(o.text||"（只交了照片）")+((o.photos||[]).length?"［另有照片 "+o.photos.length+" 张］":""));});
  var dr=(d.data||{})._dr||{};Object.keys(dr).forEach(function(k){var o=dr[k],v=(o.v||[]).filter(function(x){return x&&String(x).trim();});if(v.length)out.push("［写了一半没交的草稿］"+(o.q||"")+"："+v.join(" / "));});
  return out.join("\n");}
function STUDENT_PROMPT(nm){return "你是一位初中语文老师的助手。下面是学生 "+nm+" 在网页上学"+L.author+"《"+L.textTitle+"》这个单元的全部记录：课上作答（标了［选择题］［表态］［自己写］）和课后作业。［选择题］［表态］里的文字是网页给的选项，不是学生自己写的；只有［自己写］和课后作业是学生的文字。\n请写一份只给老师看的个性化诊断，用简洁的中文，不用 Markdown 符号，600 字以内：\n一、总体水平：阅读理解、把握结构、理解修辞（比喻）、写作表达四方面，各用一两句判断，并引学生原话做依据；\n二、强项；\n三、主要问题和误解（具体到哪一天哪一题）；\n四、课上自己写的和课后作业，文风和水平是否一致；如果落差很大或有明显借助工具、抄参考答案的迹象，只列出迹象和依据，不下结论，并给一个可以当面问他、一问就能核实的问题；\n五、给这个学生的下一步建议两三条，要具体可做。";}
function CLASS_PROMPT(){return "你是一位初中语文老师的助手。下面是一个班的学生在网页上学"+L.author+"《"+L.textTitle+"》这个单元的记录，每个学生之间用 ========== 隔开，名字写在每段开头。［选择题］［表态］里的文字是网页给的选项，不是学生写的；只有［自己写］和课后作业是学生的文字。\n请按学生逐个写诊断，每人一段，开头写名字，再写：水平（好 / 中 / 需要帮助）和一句理由；最突出的优点；最需要补的一点（具体到哪一天哪一题）；课上自己写的和课后作业文风水平是否一致，有落差就列出依据（不下结论）。每人 120 字以内。\n全部写完后，再写全班部分：大多数人已经掌握的；普遍的卡点和误解（举一两句原话，说是谁的）；下节课最值得讲的两三点。不用 Markdown 符号。";}
/* 12-02 老师页：这一天用时＝这一天各题作答时间（log 的 at）最早到最晚，分钟取整；不到两道有时间的不算。
   偏快：比全班（读完这一天的人）中位数少一半以上，且至少 3 人有数据 */
function tDayTime(d,n){var a=null,b=null,c=0;OBSORDER.forEach(function(id){var o=OBS[id];if(!o||o.day!==n)return;var r=(d.log||{})[id];if(!r||!r.at)return;var t=Date.parse(r.at);if(isNaN(t))return;c++;if(a==null||t<a)a=t;if(b==null||t>b)b=t;});return c>=2?Math.round((b-a)/60000):null;}
function tDayMed(n){var ts=[];tDocs.forEach(function(d){if(!(d.done&&d.done[n]))return;var t=tDayTime(d,n);if(t!=null)ts.push(t);});if(ts.length<3)return null;ts.sort(function(a,b){return a-b;});var h=ts.length>>1;return ts.length%2?ts[h]:(ts[h-1]+ts[h])/2;}
function tFast(d,n,med){if(med==null||!(d.done&&d.done[n]))return false;var t=tDayTime(d,n);return t!=null&&t<med/2;}
function tTimeEl(d,n,med){var t=tDayTime(d,n);if(t==null)return null;var f=tFast(d,n,med);return el("small",{class:"ttime"+(f?" tfast":""),style:f?"color:#b3261e;font-weight:700":"",title:med!=null?"全班中位数 "+Math.round(med)+" 分":"",text:"用时 "+t+" 分"+(f?" · 偏快":"")});}
function paintT(){var sh=$("#teacherSheet");sh.innerHTML="";sh.classList.add("teach");var x=el("button",{class:"ghost x",type:"button",text:"关上"});x.addEventListener("click",closeOv);
  sh.append(x,el("h3",{text:"学生作答"}),el("p",{class:"note",style:"margin:0",text:(BK.mode==="sheet"?"只有知道老师密码的人看得到这里":"只有老师（编辑者）看得到这里")+"，学生之间互相看不到。现在 "+tDocs.length+" 人。"}));
  var tabs=el("div",{class:"tabs"});[["class","全班一览"],["q","按题看"],["each","每个学生"],["hw","作业"],["sum","课后小结"]].forEach(function(t){var b=el("button",{type:"button","aria-pressed":String(tTab===t[0]),text:t[1]});b.addEventListener("click",function(){tTab=t[0];paintT();});tabs.append(b);});sh.append(tabs);
  if(BK.mode==="sheet"){var rf=el("button",{class:"ghost",type:"button",text:tLoading?"正在读表格…":"刷新"});rf.addEventListener("click",openTeacher);var bar=el("div",{class:"row",style:"margin-top:6px"},[rf]);
    var clss=[];tDocs.forEach(function(d){if(d._cls&&clss.indexOf(d._cls)<0)clss.push(d._cls);});if(clss.length>1){var sel=el("select",{id:"in-tcls","aria-label":"只看一个班"});sel.append(el("option",{value:"",text:"全部班级"}));clss.sort().forEach(function(c2){var o=el("option",{value:c2,text:c2});if(c2===tCls)o.selected=true;sel.append(o);});sel.addEventListener("change",function(){tCls=sel.value;paintT();});bar.append(sel);}
    sh.append(bar);if(tErr){sh.append(el("p",{class:"banner",text:tErr}));tErr="";}}
  var list=el("div",{class:"tlist"});sh.append(list);
  var allDocs=tDocs;tDocs=tCls?allDocs.filter(function(d){return d._cls===tCls;}):allDocs;try{
  if(!tDocs.length){list.append(el("p",{class:"note",text:BK.mode==="sheet"?(tLoading?"正在读表格……":"还没有学生的作答。学生打开网站、输入班级码和名字开始做，点“刷新”就会出现。"):"还没有学生的作答。学生用自己的账号打开这个页面并开始做，这里就会出现。"}));return;}
  var NAME=function(d){return (d.name||"未写名字")+(tCls||!d._cls?"":"（"+d._cls+"）");};
  var sorted=tDocs.slice().sort(function(a,b){return String(a._cls||"").localeCompare(String(b._cls||""))||String(a.name).localeCompare(String(b.name),"zh");});
  if(tTab==="class"){
    list.append(el("p",{class:"note",text:"点名字看这个学生的全部作答。"}));
    var wrap=el("div",{class:"tgridw"}),tb=el("table",{class:"tgrid"}),hr=el("tr");hr.append(el("th",{text:"学生"}));DAYS.forEach(function(dy,i){if(dy.hidden&&!dy.extra)return;hr.append(el("th",{title:dy.title,class:dy.extra?"thx":""},[el("span",{text:dy.extra?dy.title:"第"+(i+1)+"天"}),el("small",{text:dy.extra?(dy.tab?(dy.tab.small||""):"不限进度"):(dy.short||dy.title)})]));});hr.append(el("th",{text:"总计"}));if(PG.length)hr.append(el("th",{text:"练习"}));hr.append(el("th",{text:"掌握"}),el("th",{text:"作业"}),el("th",{text:"最近"}));tb.append(hr);
    var hws=hwList(),TMED={};DAYS.forEach(function(dy,i){TMED[i+1]=tDayMed(i+1);});
    sorted.forEach(function(d){var tr=el("tr"),nb=el("button",{type:"button",class:"tname",text:NAME(d)});nb.addEventListener("click",function(){tTab="each";tFocus=d._id||d.name;paintT();});tr.append(el("td",{},[nb]));
      DAYS.forEach(function(dy,i){if(dy.hidden&&!dy.extra)return;var n=i+1,c=tDayCell(d,n),st=tDayStat(d,n),td=el("td",{class:"tc "+tLevel(st.ok,st.g)+(c==="✓"?" done":c?" part":"")});if(c||st.g||st.w){td.append(el("b",{text:c||"·"}));if(st.g)td.append(el("small",{text:"一次对 "+st.ok+"/"+st.g}));if(st.w)td.append(el("small",{text:"写 "+st.w+" 段"}));var te=tTimeEl(d,n,TMED[n]);if(te)td.append(te);}tr.append(td);});
      var tot={g:0,ok:0,w:0};DAYS.forEach(function(dy,i){var st=tDayStat(d,i+1);tot.g+=st.g;tot.ok+=st.ok;tot.w+=st.w;});tr.append(el("td",{class:"tc "+tLevel(tot.ok,tot.g)},[el("b",{text:tot.g?Math.round(tot.ok/tot.g*100)+"%":"—"}),el("small",{text:"一次对 "+tot.ok+"/"+tot.g}),el("small",{text:"写 "+tot.w+" 段"})]));
      if(PG.length){var pxd=0,pg=0,pok=0;PG.forEach(function(g,gi){var n=practiceIdx(gi),st=tDayStat(d,n);if(d.done&&d.done[n])pxd++;pg+=st.g;pok+=st.ok;});tr.append(el("td",{class:"tc "+tLevel(pok,pg)},[el("b",{text:pxd+"/"+PG.length+" 组"}),el("small",{text:pg?"对 "+pok+"/"+pg:"没做"})]));}
      var hst={};hws.forEach(function(h){hst[h.day]=tHw[(d._id||"")+"|"+h.day];});var fin=mFinish(d,hst),ms=fin.ms;tr.append(el("td",{class:"tc "+(ms.g&&(d.done&&Object.keys(d.done).length)?(ms.p>=.9?"lv-good":ms.p>=.6?"lv-mid":"lv-low"):"")},[el("b",{text:fin.ok?"✓ 学完":ms.g?Math.round(ms.p*100)+"%":"—"}),el("small",{text:"掌握 "+ms.m+"/"+ms.g}),el("small",{text:"错题 "+ms.todo.length+" 道"})]));
      var hg=(d.data||{}).hw||{},due=hws.filter(function(h){return (h.open&&(!h.only||onlyFor(h,d._cls||d.cls,d.name)))||(d.done&&d.done[h.day]);}),got=due.filter(function(h){return hg[h.day];}).length,fx=due.filter(function(h){return mHwBad(tHw[(d._id||"")+"|"+h.day]);}).length;tr.append(el("td",{class:"tc"+(due.length&&(got<due.length||fx)?" lv-low":due.length?" lv-good":"")},[el("b",{text:due.length?got+"/"+due.length:"—"})].concat(fx?[el("small",{text:"要订正 "+fx})]:[])));
      var at=d._at||d.savedAt;tr.append(el("td",{class:"tc small",text:at?new Date(at).toLocaleString("zh-CN",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"}):""}));tb.append(tr);});
    var fr=el("tr",{class:"tfoot"});fr.append(el("td",{text:"全班"}));DAYS.forEach(function(dy,i){if(dy.hidden&&!dy.extra)return;var n=i+1,dn=0,g=0,ok=0;tDocs.forEach(function(d){if(d.done&&d.done[n])dn++;var st=tDayStat(d,n);g+=st.g;ok+=st.ok;});fr.append(el("td",{class:"tc "+tLevel(ok,g)},[el("b",{text:dn+(dy.extra?"人做完":"人读完")}),g?el("small",{text:"一次对 "+Math.round(ok/g*100)+"%"}):"",TMED[n]!=null?el("small",{text:"用时中位 "+Math.round(TMED[n])+" 分"}):""]));});fr.append(el("td"),el("td"),el("td"));tb.append(fr);
    wrap.append(tb);list.append(el("div",{class:"tlegend"},[el("span",{class:"tl-t",text:"怎么看："}),el("span",{text:"上：学到第几个环节（✓ 学完）"}),el("span",{text:"对 ×/×：选择、填字一次答对几道 / 做过几道"}),el("span",{text:"写 × 段：自己写了几次"}),el("span",{text:"用时：这一天第一道到最后一道作答之间的分钟数；比全班（读完这一天的人，至少 3 人）中位数少一半以上，标红“偏快”"}),el("span",{class:"tl-c",text:"颜色看一次答对："}),el("span",{class:"tl-k lv-good",text:"绿 80% 以上"}),el("span",{class:"tl-k lv-mid",text:"黄 50–79%"}),el("span",{class:"tl-k lv-low",text:"红 50% 以下，要关注"})]),el("div",{class:"tlegend"},[el("span",{class:"tl-t",text:"练习："}),el("span",{text:"做完几组，基础检测和旧题新题一次答对几道"}),el("span",{class:"tl-t",text:"掌握："}),el("span",{text:"课上＋练习的判分题，已经掌握几道（一次做对，或在错题本里重做对）；绿 90% 以上。到 90%、天天读完、练习做完、作业都交且没有要订正，显示“✓ 学完”"})]),wrap);
    /* 最需要讲的题：至少 3 人做过、一次答对率最低的 6 道 */
    var hard=[];OBSORDER.forEach(function(id){var o=OBS[id];if(!tGrad(o))return;var rs=tDocs.map(function(d){return (d.log||{})[id];}).filter(function(r){return r&&(r.answer!=null||tMiss(r));});if(rs.length<3)return;var ok=rs.filter(tFirst).length;hard.push({o:o,n:rs.length,ok:ok,p:ok/rs.length});});hard.sort(function(a,b){return a.p-b.p;});hard=hard.filter(function(h){return h.p<.7;}).slice(0,6);
    if(hard.length){var hb=el("div",{class:"thard"});hb.append(el("h4",{text:"最需要课上讲的题（一次答对的人最少）"}));var ol=el("ol");hard.forEach(function(h){var li=el("li");var a=el("button",{type:"button",class:"tname",text:"第"+h.o.day+"天 · "+h.o.label});a.addEventListener("click",function(){tTab="q";tFocus=String(h.o.day);paintT();});li.append(a,el("span",{text:"　一次对 "+h.ok+"/"+h.n+" 人"}));ol.append(li);});hb.append(ol);list.append(hb);}}
  else if(tTab==="q"){var curD=0,dsel=el("select",{"aria-label":"看哪一天"});dsel.append(el("option",{value:"",text:"全部天数"}));DAYS.forEach(function(dy,i){var o2=el("option",{value:String(i+1),text:dy.extra?dy.title:"第"+(i+1)+"天 · "+dy.title});if(String(i+1)===String(tFocus))o2.selected=true;dsel.append(o2);});dsel.addEventListener("change",function(){tFocus=dsel.value;paintT();});list.append(el("div",{class:"row"},[dsel]),el("p",{class:"note",text:"每道题：多少人做了、多少人一次就对、错选了什么（谁选的）；写的题列出每个人的原话，方便比较水平。"}));
    var onlyDay=+tFocus||0;
    OBSORDER.forEach(function(id){var o=OBS[id];if(onlyDay&&o.day!==onlyDay)return;if(o.day!==curD){curD=o.day;list.append(el("h4",{class:"tday",text:DNAME(curD)+((DAYS[curD-1]||{}).hidden?"":" · "+(DAYS[curD-1]||{}).title)}));}
      var rs=sorted.map(function(d){return [d,(d.log||{})[id]];}).filter(function(x){return x[1]&&(x[1].answer!=null||tMiss(x[1]));});var c=el("details",{class:"tq"});
      var head=el("summary");head.append(el("b",{text:o.label}),el("small",{text:(o.skill?o.skill+"　":"")+"做了 "+rs.length+"/"+tDocs.length+" 人"}));
      if(tGrad(o)){var ok=rs.filter(function(x){return tFirst(x[1]);}).length;head.append(el("span",{class:"pill "+tLevel(ok,rs.length),text:rs.length?"一次对 "+ok+"/"+rs.length:"还没人做"}));}c.append(head);
      if(o.q)c.append(el("p",{class:"note",text:"题目："+o.q}));
      if(tGrad(o)){var by={};rs.forEach(function(x){for(var k in (x[1].misses||{})){(by[k]=by[k]||[]).push(x[0].name);}});var ks=Object.keys(by).sort(function(a,b){return by[b].length-by[a].length;});if(ks.length){var ul=el("ul",{class:"tmiss"});ks.forEach(function(k){ul.append(el("li",{},[el("b",{text:by[k].length+" 人 "}),el("span",{text:(o.misses[k]||k)+"："}),el("span",{class:"who",text:by[k].join("、")})]));});c.append(ul);}else if(rs.length)c.append(el("p",{class:"note",text:"做了的人都一次就对。"}));}
      else{var ul2=el("ul",{class:"tans"});rs.forEach(function(x){if(x[1].answer==null)return;ul2.append(el("li",{},[el("b",{text:x[0].name+"："}),el("span",{text:String(x[1].answer)})]));});c.append(ul2);}
      if(tGrad(o)&&rs.length&&rs.filter(function(x){return tFirst(x[1]);}).length/rs.length<.5)c.open=true;list.append(c);});}
  else if(tTab==="hw"){var hl=hwList();if(!hl.length){list.append(el("p",{class:"note",text:"这篇课文没有课后作业。"}));}
    hl.forEach(function(h){var c=el("details",{class:"tq"}),got=sorted.filter(function(d){return ((d.data||{}).hw||{})[h.day];});Object.keys(tHw).forEach(function(k){var x=tHw[k];if(x.day!==h.day||!x.name||(tCls&&x.cls!==tCls)||got.some(function(d){return d._id===x.sid;}))return;var hw={};hw[h.day]={text:x.text||"",photos:(x.photos||"").split("\n").filter(Boolean).map(function(u){return {url:u};}),at:x.at||new Date().toISOString()};got.push({name:x.name,_id:x.sid,_cls:x.cls,data:{hw:hw}});});var due=sorted.filter(function(d){return (h.open&&(!h.only||onlyFor(h,d._cls||d.cls,d.name)))||(d.done&&d.done[h.day]);});var sm=el("summary");sm.append(el("b",{text:h.open?h.title:"第"+h.day+"天作业 · "+h.title}),el("span",{class:"pill "+(due.length&&got.length<due.length?"lv-low":"lv-good"),text:"交了 "+got.length+" / 该交 "+due.length}));c.append(sm);
      c.append(el("p",{class:"note",text:h.items.join("　")}));var miss=due.filter(function(d){return got.indexOf(d)<0;});if(miss.length)c.append(el("p",{class:"banner",text:(h.open?"还没交：":"读完了还没交：")+miss.map(function(d){return d.name;}).join("、")}));
      var ul=el("ul",{class:"tans"});got.forEach(function(d){var o=d.data.hw[h.day],li=el("li");li.append(el("b",{text:d.name+"："}),el("span",{text:(o.text||"")+" "}));(o.photos||[]).forEach(function(ph,i){if(ph.url){var a=el("a",{href:ph.url,target:"_blank",rel:"noopener",text:(isAud(ph.url)?"录音":"照片")+(i+1)});li.append(a," ");}});li.append(el("small",{text:new Date(o.at).toLocaleString("zh-CN",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"})}));
        var hr2=tHw[d._id+"|"+h.day]||{};if(hr2.status==="通过")li.append(el("p",{class:"hwok",text:"✓ 通过"+(hr2.note?"：" +hr2.note:"")}));else if(hr2.status==="要订正")li.append(el("p",{class:"hwwarn fix",text:"✏️ 要订正"+(hr2.note?"："+hr2.note:"")+"　· 学生还没重交"}));else if(hr2.status)li.append(el("p",{class:"hwwarn",text:"⚠️ "+hr2.status+(hr2.appeal?"　· 学生申诉："+hr2.appeal:"　· 学生还没申诉、也没补交")}));else if(hr2.appeal)li.append(el("p",{class:"note",text:"学生申诉过："+hr2.appeal}));
        if(hr2.history){var dt2=el("details");dt2.append(el("summary",{text:"以前交的版本"}),el("p",{style:"white-space:pre-wrap",text:hr2.history}));li.append(dt2);}
        if(BK.mode==="sheet"&&d._id){var setSt=function(st,note,bt){bt.disabled=true;bt.textContent="正在改……";api("t_hwflag",{pw:BK.tpw,sid:d._id,day:h.day,status:st,note:note==null?undefined:note,name:d.name,cls:d._cls,title:L.title,text:o.text||"",photos:(o.photos||[]).map(function(p){return p.url;}).join("\n"),at:o.at}).then(function(){tHw[d._id+"|"+h.day]=Object.assign({},hr2,{status:st,note:note==null?hr2.note:note,appeal:st?hr2.appeal:""});paintT();}).catch(function(){bt.disabled=false;bt.textContent="没改成，再试一次";});};var row2=el("div",{class:"row"});
          if(hr2.status){var fb=el("button",{type:"button",class:"ghost",text:hr2.status==="AI辅助"?"取消警告":"取消标记"});fb.addEventListener("click",function(){setSt("","",fb);});row2.append(fb);}
          else{var bok=el("button",{type:"button",class:"ghost",text:"✓ 通过"});bok.addEventListener("click",function(){setSt("通过",null,bok);});var bfx=el("button",{type:"button",class:"ghost",text:"✏️ 要订正"});bfx.addEventListener("click",function(){if(li.querySelector("textarea.fixnote"))return;var tn=el("textarea",{class:"fixnote",rows:"2",placeholder:"写给学生：哪里错了、怎么改（学生能看到）"}),go=el("button",{type:"button",class:"ghost",text:"发给学生"});go.addEventListener("click",function(){if(!tn.value.trim()){tn.focus();return;}setSt("要订正",tn.value.trim(),go);});li.append(tn,el("div",{class:"row"},[go]));tn.focus();});var fb=el("button",{type:"button",class:"ghost",text:"⚠️ 标为 AI 辅助"});fb.addEventListener("click",function(){setSt("AI辅助",null,fb);});row2.append(bok,bfx,fb);}
          li.append(row2);}
        ul.append(li);});c.append(ul);if(got.length)c.open=true;list.append(c);});}
  else if(tTab==="stuck"){var curDay=0;OBSORDER.forEach(function(id){var o=OBS[id];if(o.day!==curDay){curDay=o.day;list.append(el("h4",{style:"margin:6px 0 0;font-size:.95rem;color:var(--muted)",text:"第 "+curDay+" 天"}));}
      var rs=tDocs.map(function(d){return (d.log||{})[id];}).filter(Boolean);var doneN=rs.filter(function(r){return r.answer!=null;}).length;var tr=rs.filter(function(r){return r.tries;});var avg=tr.length?(tr.reduce(function(a,r){return a+r.tries;},0)/tr.length):0;
      var mc={};rs.forEach(function(r){for(var k in (r.misses||{}))mc[k]=(mc[k]||0)+(r.misses[k]>0?1:0);});var mk=Object.keys(mc).sort(function(a,b){return mc[b]-mc[a];});
      var hot=mk.length&&mc[mk[0]]>=Math.max(2,tDocs.length*.3);
      var c=el("div",{class:"stat"+(hot?" hot2":"")});c.append(el("h4",{},[o.label,el("small",{text:o.skill})]));
      c.append(el("div",{class:"bar2"},[el("i",{style:"width:"+Math.round(doneN/tDocs.length*100)+"%"})]),el("p",{class:"note",style:"margin:0",text:"完成 "+doneN+" / "+tDocs.length+(avg?"　· 平均试 "+avg.toFixed(1)+" 次":"")}));
      if(mk.length){var m=el("div",{class:"miss"});mk.forEach(function(k){m.append(el("div",{},[el("b",{text:mc[k]+"人"}),el("span",{text:o.misses[k]||k})]));});c.append(m);}
      list.append(c);});
    var asked=tDocs.filter(function(d){return (d.chats||[]).length;});list.append(el("p",{class:"note",text:"用过“聊一聊”的学生："+asked.length+" 人，共 "+tDocs.reduce(function(a,d){return a+(d.chats||[]).length;},0)+" 次。问了什么见“每人作答”。"}));}
  else if(tTab==="each"){
    /* 一次只看一个学生：上面一排名字，点谁看谁；上一个 / 下一个 */
    var idx=0;sorted.forEach(function(d,i){if((d._id||d.name)===tFocus)idx=i;});var d=sorted[idx];tFocus=d._id||d.name;
    var chips=el("div",{class:"tchips"});sorted.forEach(function(x,i){var tot=tTot(x);var c2=el("button",{type:"button",class:"tchip "+tLevel(tot.ok,tot.g)+(i===idx?" on":""),text:x.name||"未写名字"});c2.addEventListener("click",function(){tFocus=x._id||x.name;paintT();});chips.append(c2);});list.append(chips);
    var prev=el("button",{class:"ghost",type:"button",text:"← 上一个"}),next=el("button",{class:"ghost",type:"button",text:"下一个 →"});prev.disabled=idx===0;next.disabled=idx===sorted.length-1;prev.addEventListener("click",function(){tFocus=sorted[idx-1]._id||sorted[idx-1].name;paintT();});next.addEventListener("click",function(){tFocus=sorted[idx+1]._id||sorted[idx+1].name;paintT();});
    var cp1=el("button",{class:"ghost",type:"button",text:"复制这个学生，拿去 Claude 诊断"});cp1.addEventListener("click",function(){tCopy(cp1,STUDENT_PROMPT(d.name)+"\n\n"+tText(d));});
    list.append(el("div",{class:"row"},[prev,el("b",{class:"tcount",text:(idx+1)+" / "+sorted.length}),next,cp1]));
    var c=el("div",{class:"tst"});c.append(el("h4",{text:NAME(d)+"　· 进度："+progressText(d)}));var tot=tTot(d);
      c.append(el("p",{class:"tsum "+tLevel(tot.ok,tot.g),text:"选择题一次答对 "+tot.ok+"/"+tot.g+(tot.g?"（"+Math.round(tot.ok/tot.g*100)+"%）":"")+"　· 写了 "+tot.w+" 段，平均每段 "+(tot.w?Math.round(tot.wl/tot.w):0)+" 字"}));var dl=el("dl"),lastDay=0;
      OBSORDER.forEach(function(id){var o=OBS[id],r=(d.log||{})[id];if(!r||(r.answer==null&&!tMiss(r)))return;if(o.day!==lastDay){lastDay=o.day;var st=tDayStat(d,o.day),tm=tDayTime(d,o.day),fs=tm!=null&&tFast(d,o.day,tDayMed(o.day));dl.append(el("dt",{class:"tdh",text:DNAME(o.day)}),el("dd",{class:"tdh",style:fs?"color:#b3261e":"",text:(DAYS[o.day-1]||{}).title+(st.g?"　· 选择题一次对 "+st.ok+"/"+st.g:"")+(st.w?"　· 写了 "+st.w+" 段":"")+(tm!=null?"　· 用时 "+tm+" 分"+(fs?"（偏快）":""):"")}));}
        var mark=tGrad(o)?(tFirst(r)?"✓ 一次对":"✗ 错过（"+tMissText(o,r)+"）"+(r.answer==null?"，还没做对":"")):"";
        dl.append(el("dt",{text:o.label}),el("dd",{class:tGrad(o)?(tFirst(r)?"ok":"bad"):""},[el("span",{text:r.answer!=null?String(r.answer):""}),mark?el("small",{class:"mk",text:"　"+mark}):""]));});
      var hw=(d.data||{}).hw||{};if(Object.keys(hw).length)dl.append(el("dt",{class:"tdh",text:"课后作业"}),el("dd",{class:"tdh",text:"交了 "+Object.keys(hw).length+" 份"}));Object.keys(hw).forEach(function(k){var o=hw[k],dd=el("dd",{text:(o.text||"")+" "});(o.photos||[]).forEach(function(ph,i){if(ph.url)dd.append(el("a",{href:ph.url,target:"_blank",rel:"noopener",text:(isAud(ph.url)?"录音":"照片")+(i+1)})," ");});dl.append(el("dt",{text:"第"+k+"天作业"}),dd);});
      if((d.chats||[]).length)dl.append(el("dt",{text:"聊一聊"}),el("dd",{text:d.chats.map(function(m){return "问"+(PEOPLE[m.who]?PEOPLE[m.who].name:"")+"："+m.q;}).join("\n")}));
      c.append(dl);if(d._id&&tShares[d._id]){var down=el("button",{class:"ghost",type:"button",text:"从同学互看中撤下TA的作答"});down.addEventListener("click",function(){BK.teacherHide(d._id).then(function(){down.textContent="已撤下";down.disabled=true;}).catch(function(){down.textContent="没撤下，请再试";});});c.append(el("div",{class:"row",style:"margin-top:6px"},[down]));}list.append(c);
    var bot=el("div",{class:"row"},[prev.cloneNode(true),next.cloneNode(true)]);bot.children[0].disabled=prev.disabled;bot.children[1].disabled=next.disabled;bot.children[0].addEventListener("click",function(){prev.click();});bot.children[1].addEventListener("click",function(){next.click();});list.append(bot);}
  else{
    list.append(el("p",{class:"note",text:"这里没有 AI。按下面的按钮，会把作答（带名字，按学生分开，课上作答和课后作业都在）连同诊断要求一起复制好；打开你自己的 Claude，粘贴进去就行。名字只在你自己的对话里出现。"}));
    var cpAll=btn("复制：全班逐人诊断"),out=el("div",{class:"sumout"});
    cpAll.addEventListener("click",function(){var body=sorted.map(tText).join("\n\n==========\n\n");tCopy(cpAll,CLASS_PROMPT()+"\n\n"+body,out);});
    var cpOne=el("button",{class:"ghost",type:"button",text:"只诊断一个学生：去“每个学生”页"});cpOne.addEventListener("click",function(){tTab="each";paintT();});
    list.append(el("div",{class:"row"},[cpAll,cpOne]),out);}}finally{tDocs=allDocs;}}

/* 测试与演示用：预览老师端、打开老师模式 */
window.HORA.previewTeacher=function(docs){tDocs=docs;$("#ovTeacher").hidden=false;paintT();};
window.HORA.teacherMode=function(on){setTMode(on!==false);};
window.HORA.pxCount=function(){var f=function(x){return x.steps.filter(function(s){return s.obs;}).length;};return PG.map(function(g,gi){var b=buildPractice(gi);return (pgOpen(gi)?"":"🔒")+f(b[0])+"+"+f(b[1]);});};
window.HORA.setHwSt=function(o){HWST=o||{};paintHw();};

function restart(){refreshMe();paintDays();paintHw();loadHwSt();setTimeout(hwRemind,1200);BACKN=0;setTimeout(backRemind,2600);if(S.day>DAYS.length)S.day=1;runFrom(S.day,Math.min(S.beat[S.day]||0,DAYS[S.day-1].beats.length));}
renderText();paintTabs();paintDays();
if(BK.mode==="sheet")sheetStart();
else{paintHw();loadHwSt();setTimeout(hwRemind,1200);BACKN=0;setTimeout(backRemind,2600);if(S.day>DAYS.length)S.day=1;runFrom(S.day,Math.min(S.beat[S.day]||0,DAYS[S.day-1].beats.length));}

/* ================= 网站版：登录（班级码＋名字＋4位数字）、换人、老师 ================= */
function normCls(v){return String(v||"").replace(/\s+/g,"").toUpperCase();}
function normName(v){return String(v||"").replace(/\s+/g," ").trim();}
var HOME;
function getSess(){try{var a=JSON.parse(sessionStorage.getItem("hora-session")||"null");if(a&&a.pin)return a;}catch(e){}return null;}
function dropSess(){try{sessionStorage.removeItem("hora-session");}catch(e){}try{var lm=JSON.parse(localStorage.getItem("hora-last")||"{}");delete lm.pin;localStorage.setItem("hora-last",JSON.stringify(lm));}catch(e){}}
function sheetStart(){
  HOME=SITE.home||"";var tools=$(".tools");
  if(HOME){var bMap=el("button",{class:"tbtn",type:"button",id:"bMap",text:"课文地图"});bMap.addEventListener("click",function(){leaveTo(HOME+"#map");});tools.prepend(bMap);}
  var bWho=el("button",{class:"tbtn",type:"button",id:"bWho",hidden:"",text:"换人"});bWho.addEventListener("click",function(){if(dirty&&!confirmLeave())return;if(HOME){dropSess();leaveTo(HOME);return;}BK.me=null;dropSess();RUN.token++;resetUI();showLogin();});
  var bT=el("button",{class:"tbtn",type:"button",id:"bTLogin",text:"老师"});bT.addEventListener("click",function(){if(BK.tpw){openTeacher();return;}showTeacherLogin();});
  tools.append(bWho,bT);
  if(location.hash==="#teacher")showTeacherLogin(true);
  else{var ss=getSess();if(ss)autoLogin(ss);else if(HOME)location.replace(HOME+"#login");else showLogin();}
  addEventListener("hashchange",function(){if(location.hash==="#teacher"&&!BK.tpw)showTeacherLogin(!BK.me);});}
function autoLogin(ss){var me={cls:normCls(ss.cls),name:normName(ss.name),pin:String(ss.pin)};var keep=false;try{keep=!!JSON.parse(localStorage.getItem("hora-last")||"{}").pin;}catch(e){}
  setSaveSt("正在连接……");var dt=$("#dTxt");if(dt)dt.textContent="正在打开你上次读到的地方，稍等几秒……";
  api("login",me).then(function(j){enter(me,j.state||false,keep);}).catch(function(e){if(e.code==="pin"||e.code==="cls"||e.code==="bad"||e.code==="new"||e.code==="roster"){dropSess();if(HOME){location.replace(HOME+"#login");return;}showLogin();return;}enter(me,null,keep);setSaveSt("没连上，稍后自动再存",true);});}
function confirmLeave(){return true;}
function overlay(id){var o=$("#"+id);if(!o){o=el("div",{class:"ov login",id:id},[el("div",{class:"sheet login-s",role:"dialog"})]);document.body.append(o);}o.hidden=false;return $(".sheet",o);}
function showLogin(){var sh=overlay("ovLogin");var last={};try{last=JSON.parse(localStorage.getItem("hora-last")||"{}");}catch(e){}
  sh.innerHTML='<h3>'+esc(L.title)+'</h3><p class="note">'+esc(L.sub||"")+'</p>'+
    '<label class="field"><span class="lab">班级码（老师给的）</span><input type="text" id="lg-cls" autocomplete="off" autocapitalize="characters" placeholder="比如 G8A"></label>'+
    '<label class="field"><span class="lab">名字或昵称</span><input type="text" id="lg-name" autocomplete="off" maxlength="12" placeholder="同学和老师认得出就行"></label>'+
    '<label class="field"><span class="lab">4 位数字（自己定，记住它）</span><input type="password" id="lg-pin" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" placeholder="••••"></label>'+
    '<label class="row note"><input type="checkbox" id="lg-keep" checked> 在这台设备上记住我（公用电脑请不要勾）</label>'+
    '<div class="row"><button type="button" class="btn" id="lg-go">开始</button></div><p class="note" id="lg-msg">第一次用：自己定一个 4 位数字。换电脑、换手机时，输入同样的班级码、名字和数字，就能从上次的地方接着做。</p>';
  var c=$("#lg-cls",sh),n=$("#lg-name",sh),p=$("#lg-pin",sh),msg=$("#lg-msg",sh),go=$("#lg-go",sh),keep=$("#lg-keep",sh);
  c.value=last.cls||"";n.value=last.name||"";p.value=last.pin||"";(c.value?(n.value?p:n):c).focus();
  [c,n,p].forEach(function(x){x.addEventListener("keydown",function(e){if(e.key==="Enter")go.click();});});
  go.addEventListener("click",function(){var me={cls:normCls(c.value),name:normName(n.value),pin:p.value.trim()};
    if(!me.cls){c.focus();msg.textContent="请写班级码。";return;}if(!me.name){n.focus();msg.textContent="请写名字或昵称。";return;}if(!/^\d{4}$/.test(me.pin)){p.focus();msg.textContent="请写 4 位数字。";return;}
    go.disabled=true;msg.textContent="正在连接……";
    api("login",me).then(function(j){enter(me,j.state||false,keep.checked);}).catch(function(e){go.disabled=false;
      if(e.code==="pin")msg.textContent="这个班里已经有人用了这个名字，数字对不上。是你的话，再想想当初定的数字；不是你，就换个名字（比如加上姓）。";
      else if(e.code==="cls")msg.textContent="没有这个班级码，请问一下老师。";
      else{msg.innerHTML="";msg.append("连不上老师的表格（可能是网络问题）。 ");var off=el("button",{type:"button",class:"ghost",text:"先在这台设备上做"});off.addEventListener("click",function(){enter(me,null,keep.checked);setSaveSt("没连上，稍后自动再存",true);});msg.append(off);}});});}
function enter(me,state,keep){BK.me=me;BK.pull=state===null?1:0;if(!HOME)try{localStorage.setItem("hora-last",JSON.stringify(keep?me:{cls:me.cls,name:me.name}));}catch(e){}try{sessionStorage.setItem("hora-session",JSON.stringify(me));}catch(e){}
  KEY="hora-"+L.id+"-"+me.cls+"|"+me.name;S={day:1,beat:{},done:{},data:{},log:{},chats:[]};try{var raw=localStorage.getItem(KEY);if(raw){var o=JSON.parse(raw);for(var k in o)S[k]=o[k];}}catch(e){}if(typeof fixXShift==="function")fixXShift(S);
  mergeRemote(state);pxInfer(S);S.data.name=me.name;save();if($("#ovLogin"))$("#ovLogin").hidden=true;$("#bWho").hidden=false;if(state!==null)setSaveSt("已连上");restart();}
function showTeacherLogin(fromHash){var sh=overlay("ovTLogin");
  sh.innerHTML='<h3>老师</h3><label class="field"><span class="lab">老师密码</span><input type="password" id="tl-pw" autocomplete="off"></label><div class="row"><button type="button" class="btn" id="tl-go">进入</button><button type="button" class="ghost" id="tl-x">'+(fromHash?"我是学生":"取消")+'</button></div><p class="note" id="tl-msg">密码是部署表格时你自己设的。</p>';
  var pw=$("#tl-pw",sh),msg=$("#tl-msg",sh);pw.focus();
  $("#tl-x",sh).addEventListener("click",function(){$("#ovTLogin").hidden=true;if(fromHash&&!BK.me){var ss=getSess();if(ss)autoLogin(ss);else if(HOME)location.href=HOME;else showLogin();}});
  function go(){msg.textContent="正在核对……";BK.tpw=pw.value;api("t_all",{pw:pw.value}).then(function(j){try{sessionStorage.setItem("hora-tpw",pw.value);}catch(e){}$("#ovTLogin").hidden=true;$("#bTMode").hidden=false;$("#bTeacher").hidden=false;$("#bTLogin").hidden=true;
      if(!BK.me){$("#ovLogin")&&($("#ovLogin").hidden=true);BK.me=null;KEY="hora-"+L.id+"-teacher-preview";setSaveSt("老师预览：不保存");restart();}
      tDocs=[];openTeacher();}).catch(function(e){BK.tpw=null;if(e.code==="pw"){try{sessionStorage.removeItem("hora-tpw");}catch(e2){}}msg.textContent=e.code==="pw"?"密码不对。":"连不上表格，稍后再试。";});}
  $("#tl-go",sh).addEventListener("click",go);pw.addEventListener("keydown",function(e){if(e.key==="Enter")go();});
  /* 同一个标签页里输过一次密码，换课文时自动填上（关掉标签页就忘） */
  var saved=null;try{saved=sessionStorage.getItem("hora-tpw");}catch(e){}if(saved){pw.value=saved;go();}}

}
})();
