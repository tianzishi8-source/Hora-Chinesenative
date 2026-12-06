// 生成 fuxi8/lesson-fuxi.js：从 lesson-fuxi.src.js 读骨架，把别的课里已经审过的练习题（小石潭记、孔孟、夜雨寄北、原野四首）按 obs id 抄进来。
// 用法（仓库根目录）：node fuxi8/tools/build.js
const fs=require('fs'),vm=require('vm'),path=require('path');
function load(f){const ctx={window:{},document:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync(f,'utf8'),ctx);return ctx.window.LESSON;}
function pool(L){const P=L.practice||{};const out={};(P.core||[]).forEach(q=>{if(q.obs)out[q.obs.id]=q;});Object.entries(P.variants||{}).forEach(([k,q])=>{out["var:"+k]=q;});return out;}
const XST=pool(load('xiaoshitan/lesson-xst.js')),KM=pool(load('kongmeng/lesson-kongmeng.js')),YY=pool(load('yeyu/lesson-yeyu.js')),YZ=pool(load('yuanye/lesson-yuanye.js'));
const KMP=load('kongmeng/lesson-kongmeng.js'),XSTP=load('xiaoshitan/lesson-xst.js');
function take(P,ids,pre){return ids.map((id,i)=>{const q=P[id];if(!q)throw new Error("缺题 "+id);const c=JSON.parse(JSON.stringify(q));delete c.day;c.t="mc";c.feedbackWho="hy";c.obs={id:pre+"-"+id.replace(/^var:/,"v-"),label:(q.obs&&q.obs.label||q.q.slice(0,16)).replace(/^练习：|^作业：/,"复习："),skill:(q.obs&&q.obs.skill)||"字词"};return c;});}
// 小石潭记：字词、虚词、句式（不考默写）
const xstIds=Object.keys(XST).filter(k=>{const s=XST[k].obs&&XST[k].obs.skill;return /词义|虚词|句式|词法|字音/.test(s||"")&&!/默写/.test(s||"");});
const kmIds=Object.keys(KM);
const yyIds=Object.keys(YY).filter(k=>/hwq-yy-2-[1-4]|yp1-zi|yp2-zi/.test(k));
const yzIds=Object.keys(YZ).filter(k=>/默写/.test((YZ[k].obs||{}).skill||""));
const G={
 XST_Q:take(XST,xstIds,"fx-xst"), KM_Q:take(KM,kmIds,"fx-km"), YY_Q:take(YY,yyIds,"fx-yy"), YZ_Q:take(YZ,yzIds,"fx-yz"),
 KM_PARAS:KMP.paras, XST_PARAS:XSTP.paras, XST_GLOSS:XSTP.gloss||{}, KM_GLOSS:KMP.gloss||{}
};
let src=fs.readFileSync('fuxi8/lesson-fuxi.src.js','utf8');
Object.entries(G).forEach(([k,v])=>{src=src.split("/*@"+k+"@*/").join(JSON.stringify(v));});
if(/\/\*@/.test(src))throw new Error("还有没替换的占位");
fs.writeFileSync('fuxi8/lesson-fuxi.js',"/* 自动生成（fuxi8/tools/build.js），改题请改 lesson-fuxi.src.js 或原课的练习 */\n"+src);
console.log("xst",G.XST_Q.length,"km",G.KM_Q.length,"yy",G.YY_Q.length,"yz",G.YZ_Q.length);
