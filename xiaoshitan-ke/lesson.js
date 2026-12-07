/* 《小石潭记》开篇课 · 课堂版（AI 主讲 + 助教老师 + 学生设备同步）
 * 依据：claude/G8小石潭记_开篇课_40分钟课堂流程_过审稿v1_20261129.md（v2）
 * 人物：hy 徽音老师（主讲）｜qx 清弦｜cg 长歌（伴学：可出常见错，不揭晓答案）
 * 步骤字段：
 *   who/say：谁说、屏幕字幕；v：朗读用的字（多音字、生僻字换同音字）
 *   vis：投屏主区域 {type:title|big|cards|text|quote|know|wall|dist|mood|list|path|img|dark|end, ...}
 *   bg：背景图；amb：背景音 brook|wind|off
 *   stu：学生设备 {type:wait|input|choice|choicetext|timer|read|path, qid, prompt, opts, frame}
 *   timer：{s, tense}（tense＝学生作答／发言，紧张型倒计时）；hold：说完等助教点“继续”；wait：说完停几秒自动往下
 *   invite：{from:qid|null, diff:qid, task}：系统选人，主讲说“请助教老师邀请××同学，”＋say
 *   judge：{opts:[{label, say}]}：主讲念完问题，助教老师在屏幕上点，主讲按所选回应
 *   opt：{key, name}：可跳过；时间不够时系统建议跳过（同 key 的连续几步一起跳）
 *   mood：往心情条上加一项
 */
window.LIVE_LESSON = {
  stuUrl: "xiaoshitan-ke/xue.html", liveTitle: "《小石潭记》",
  id: "g8-xst-open",
  title: "小石潭记",
  author: "柳宗元",
  klass: "g8",
  total: 2400,
  secs: [
    { name: "进入", s: 300 }, { name: "读", s: 300 }, { name: "讲明与追问", s: 960 },
    { name: "思辨", s: 480 }, { name: "写", s: 240 }, { name: "收束", s: 120 }
  ],
  core: "这么清、这么美的地方，他为什么待不下去？",
  img: "../xiaoshitan/img/",
  amb: { brook: "../xiaoshitan/amb/xst-brook.mp3", wind: "../xiaoshitan/amb/xst-wind.mp3", water: "../xiaoshitan/amb/xst-hear.mp3", stream: "../xiaoshitan/amb/xst-stream.mp3", cold: "../xiaoshitan/amb/xst-cold.mp3" },
  narr: "../xiaoshitan/voice/n",
  cast: {
    hy: { name: "徽音老师", img: ["../chars/teacher_outfit_ancient.webp", "../chars/teacher_outfit_daily.webp"], talk: "../chars/teacher_outfit_ancient_talk.webp" },
    qx: { name: "清弦", img: ["../chars/qingxian_outfit_ancient_idle.webp", "../chars/qingxian_outfit_ancient.webp"], talk: "../chars/qingxian_outfit_ancient_talk2.webp" },
    cg: { name: "长歌", img: ["../chars/changge_outfit_ancient.webp"], talk: "../chars/changge_outfit_ancient_talk2.webp" }
  },
  paras: [
    "从小丘西行百二十步，隔篁竹，闻水声，如鸣佩环，心乐之。伐竹取道，下见小潭，水尤清冽。全石以为底，近岸，卷石底以出，为坻，为屿，为嵁，为岩。青树翠蔓，蒙络摇缀，参差披拂。",
    "潭中鱼可百许头，皆若空游无所依。日光下澈，影布石上，佁然不动；俶尔远逝，往来翕忽，似与游者相乐。",
    "潭西南而望，斗折蛇行，明灭可见。其岸势犬牙差互，不可知其源。",
    "坐潭上，四面竹树环合，寂寥无人，凄神寒骨，悄怆幽邃。以其境过清，不可久居，乃记之而去。",
    "同游者：吴武陵，龚古，余弟宗玄。隶而从者，崔氏二小生：曰恕己，曰奉壹。"
  ],
  // 朗读用：只换读音，不改屏幕上的字
  voiceFix: [["心乐之", "心勒之"], ["相乐", "相勒"], ["差互", "疵互"], ["坻", "迟"], ["佁然", "以然"], ["俶尔", "触尔"], ["翕忽", "吸忽"], ["悄怆", "巧怆"], ["斗折", "陡折"], ["幽邃", "幽岁"], ["嵁", "堪"], ["篁", "黄"], ["清冽", "清烈"], ["“乐”", "“勒”"], ["长歌", "常歌"], ["待不下去", "呆不下去"], ["不想待了", "不想呆了"]],
  steps: [
    /* ───── 一、进入 ───── */
    { sec: 0, who: "hy", say: "同学们好！这节课我是主讲老师徽音。现场的老师，是我们的助教老师。", vis: { type: "title" }, bg: "xst-path.webp", stu: { type: "wait", prompt: "看投屏，听主讲老师说。" } },
    { sec: 0, who: "hy", say: "清弦和长歌也来了，和大家一起学。" },
    { sec: 0, who: "qx", say: "大家好！今天我们去一个很清、很静的地方。" },
    { sec: 0, who: "hy", say: "屏幕上面是这节课的进度，中间是总时间，右边是这一步还剩多久。", vis: { type: "title", pointTop: true } },
    { sec: 0, who: "hy", say: "轮到大家作答时，题目会出现在你的设备上。请把设备打开。" },
    { sec: 0, who: "hy", say: "先想一个问题：同一个地方，你的心情会变吗？是什么让它变的？", vis: { type: "big", text: "同一个地方，你的心情会变吗？\n是什么让它变的？" } },
    { sec: 0, who: "qx", say: "我先说一个。我晚上一个人在家，开始挺自在；后来越来越安静，就有点不想待了。" },
    { sec: 0, who: "hy", say: "在设备上写一句，照着句框写。九十秒，开始！",
      vis: { type: "wall", qid: "q0", text: "同一个地方，你的心情会变吗？是什么让它变的？" },
      stu: { type: "input", qid: "q0", prompt: "同一个地方，你的心情会变吗？是什么让它变的？", frame: "在＿＿，我本来＿＿，后来＿＿，因为＿＿。", max: 40 },
      timer: { s: 90, tense: true } },
    { sec: 0, who: "hy", invite: { from: "q0", k: 1, of: 2 }, say: "说一说你写的。", timer: { s: 30, tense: true } },
    { sec: 0, who: "hy", invite: { from: "q0", k: 2, of: 2 }, say: "也说一说你写的。", timer: { s: 30, tense: true }, opt: { key: "inv0", name: "再请一位同学说经验" } },
    { sec: 0, who: "hy", say: "天色、声音、安静，都会让同一个地方变得不一样。心情，会跟着环境变。", vis: { type: "wall", qid: "q0", text: "心情，会跟着环境变。" }, stu: { type: "wait", prompt: "看投屏。" } },
    { sec: 0, who: "hy", say: "一千二百年前，柳宗元在永州发现了一个小潭。", vis: { type: "dark" }, amb: "water" },
    { sec: 0, who: "hy", say: "他一开始很喜欢，后来却写下“不可久居”，走了。" },
    { sec: 0, vis: { type: "quote", lines: ["隔篁竹，闻水声，如鸣佩环，心乐之。"] }, wait: 4 },
    { sec: 0, vis: { type: "quote", lines: ["隔篁竹，闻水声，如鸣佩环，心乐之。", "……", "以其境过清，不可久居，乃记之而去。"] }, wait: 4 },
    { sec: 0, who: "hy", say: "这么清、这么美的地方，他为什么待不下去？这节课，我们一起找答案。", vis: { type: "big", text: "这么清、这么美的地方，\n他为什么待不下去？", core: true }, bg: "xst-pond.webp", amb: "brook" },

    /* ───── 二、读 ───── */
    { sec: 1, who: "hy", say: "先把难读的字读准。我读一个，大家跟一个。", vis: { type: "cards", cards: [["篁", "huáng"], ["冽", "liè"], ["坻", "chí"], ["嵁", "kān"], ["佁", "yǐ"], ["俶", "chù"], ["翕", "xī"], ["邃", "suì"]] }, stu: { type: "wait", prompt: "跟着读，读出声。" } },
    { sec: 1, who: "hy", say: "篁，huáng。", v: "黄。", vis: { type: "cards", cards: [["篁", "huáng"], ["冽", "liè"], ["坻", "chí"], ["嵁", "kān"], ["佁", "yǐ"], ["俶", "chù"], ["翕", "xī"], ["邃", "suì"]], on: 0 }, wait: 3 },
    { sec: 1, who: "hy", say: "冽，liè。", v: "烈。", vis: { type: "cards", cards: [["篁", "huáng"], ["冽", "liè"], ["坻", "chí"], ["嵁", "kān"], ["佁", "yǐ"], ["俶", "chù"], ["翕", "xī"], ["邃", "suì"]], on: 1 }, wait: 3 },
    { sec: 1, who: "hy", say: "坻，chí。", v: "迟。", vis: { type: "cards", cards: [["篁", "huáng"], ["冽", "liè"], ["坻", "chí"], ["嵁", "kān"], ["佁", "yǐ"], ["俶", "chù"], ["翕", "xī"], ["邃", "suì"]], on: 2 }, wait: 3 },
    { sec: 1, who: "hy", say: "嵁，kān。", v: "堪。", vis: { type: "cards", cards: [["篁", "huáng"], ["冽", "liè"], ["坻", "chí"], ["嵁", "kān"], ["佁", "yǐ"], ["俶", "chù"], ["翕", "xī"], ["邃", "suì"]], on: 3 }, wait: 3 },
    { sec: 1, who: "hy", say: "佁，yǐ。", v: "以。", vis: { type: "cards", cards: [["篁", "huáng"], ["冽", "liè"], ["坻", "chí"], ["嵁", "kān"], ["佁", "yǐ"], ["俶", "chù"], ["翕", "xī"], ["邃", "suì"]], on: 4 }, wait: 3 },
    { sec: 1, who: "hy", say: "俶，chù。", v: "触。", vis: { type: "cards", cards: [["篁", "huáng"], ["冽", "liè"], ["坻", "chí"], ["嵁", "kān"], ["佁", "yǐ"], ["俶", "chù"], ["翕", "xī"], ["邃", "suì"]], on: 5 }, wait: 3 },
    { sec: 1, who: "hy", say: "翕，xī。", v: "吸。", vis: { type: "cards", cards: [["篁", "huáng"], ["冽", "liè"], ["坻", "chí"], ["嵁", "kān"], ["佁", "yǐ"], ["俶", "chù"], ["翕", "xī"], ["邃", "suì"]], on: 6 }, wait: 3 },
    { sec: 1, who: "hy", say: "邃，suì。", v: "岁。", vis: { type: "cards", cards: [["篁", "huáng"], ["冽", "liè"], ["坻", "chí"], ["嵁", "kān"], ["佁", "yǐ"], ["俶", "chù"], ["翕", "xī"], ["邃", "suì"]], on: 7 }, wait: 3 },
    { sec: 1, who: "cg", say: "第一排第三个字“坻”，我知道，读 dǐ！", v: "第一排第三个字，我知道，读底！", vis: { type: "cards", cards: [["篁", "huáng"], ["冽", "liè"], ["坻", "chí"], ["嵁", "kān"], ["佁", "yǐ"], ["俶", "chù"], ["翕", "xī"], ["邃", "suì"]], on: 2, bad: true } },
    { sec: 1, who: "hy", say: "全班看第一排第三个字，长歌读对了吗？一起告诉他，读——", wait: 3 },
    { sec: 1, who: "hy", say: "对，读 chí。水中的高地，叫坻。", v: "对，读迟。水中的高地，叫迟。", vis: { type: "cards", cards: [["篁", "huáng"], ["冽", "liè"], ["坻", "chí"], ["嵁", "kān"], ["佁", "yǐ"], ["俶", "chù"], ["翕", "xī"], ["邃", "suì"]], on: 2 } },
    { paper: true, sec: 1, who: "hy", say: "这几个字容易读错。请在课本上，给它们标上拼音。", vis: { type: "cards", cards: [["篁", "huáng"], ["冽", "liè"], ["坻", "chí"], ["嵁", "kān"], ["佁", "yǐ"], ["俶", "chù"], ["翕", "xī"], ["邃", "suì"]] }, stu: { type: "timer", prompt: "在课本上给这几个字标上拼音：篁 huáng　冽 liè　坻 chí　嵁 kān　佁 yǐ　俶 chù　翕 xī　邃 suì" }, timer: { s: 45, tense: true } },
    { sec: 1, who: "hy", say: "现在听全文。眼睛跟着看，留意哪里停顿。", vis: { type: "text", hl: null }, stu: { type: "read", prompt: "跟着看原文，留意停顿。" } },
    { sec: 1, read: [0, 1, 2, 3, 4] },
    { sec: 1, who: "hy", say: "全班一起读，读出停顿。助教老师，请在教室里走一圈，听听谁还没开口。", vis: { type: "text", hl: null }, timer: { s: 120 }, hold: true, tip: "全班齐读全文，读完点“继续”。", opt: { key: "qidu", name: "齐读全文", alt: { say: "时间紧，我们只齐读第一、二段。助教老师，请听听谁还没开口。", vis: { type: "text", hl: [0, 1] }, timer: { s: 60 }, tip: "全班齐读第一、二段，读完点“继续”。" } } },

    /* ───── 三、讲明与追问 ───── */
    // 3.1 第 1 段
    { sec: 2, scene: { para: 0, amb: "water", shots: [
        { img: "xst-path.webp", line: "从小丘西行百二十步，" },
        { img: "xst-bamboo.webp", line: "隔篁竹，闻水声，如鸣佩环，心乐之。" },
        { img: "xst-cut-front.webp", line: "伐竹取道，下见小潭，水尤清冽。" },
        { img: "xst-stones.webp", line: "全石以为底，近岸，卷石底以出，为坻，为屿，为嵁，为岩。" },
        { img: "xst-vines.webp", line: "青树翠蔓，蒙络摇缀，参差披拂。" }] },
      stu: { type: "read", prompt: "听，看：跟着柳宗元走进小石潭。", paras: [0] } },
    { sec: 2, who: "hy", invite: { k: 1, of: 1 }, say: "朗读第一段。", vis: { type: "text", hl: [0] }, bg: "xst-bamboo.webp", stu: { type: "read", prompt: "听同学读第一段。", paras: [0] }, timer: { s: 40 } },
    { sec: 2, who: "hy", say: "在设备上选：作者是先听见，还是先看见？",
      vis: { type: "dist", qid: "q1", text: "作者是先听见，还是先看见？" },
      stu: { type: "choice", qid: "q1", prompt: "作者是先听见，还是先看见？", opts: ["先听见", "先看见"], paras: [0] }, timer: { s: 20, tense: true } },
    { sec: 2, who: "hy", say: "隔着竹林，先听见水声；“伐竹取道”，才看见小潭。先闻，后见。", vis: { type: "quote", lines: ["隔篁竹，闻水声……", "伐竹取道，下见小潭……"] }, stu: { type: "wait", prompt: "看投屏。" } },
    { sec: 2, who: "hy", say: "听见水声时，他是什么心情？在原文里找三个字，写在设备上。",
      vis: { type: "wall", qid: "q2", text: "听见水声时，他是什么心情？（原文三个字）" },
      stu: { type: "input", qid: "q2", prompt: "听见水声时，他是什么心情？找原文三个字。", max: 10, paras: [0] }, timer: { s: 40, tense: true }, opt: { key: "q2", name: "第一段第二问（心乐之）" } },
    { sec: 2, who: "hy", say: "心乐之——心里很快乐。", vis: { type: "quote", lines: ["心乐之"] }, opt: { key: "q2", name: "第一段第二问（心乐之）" } },
    { sec: 2, who: "hy", say: "这里只讲一个词：清冽，是清澈而寒冷。水很清，也很凉。", vis: { type: "know", k: "清冽", lines: ["清澈而寒冷"] }, mood: "心乐之", stu: { type: "wait", prompt: "看投屏。" } },
    // 3.2 第 2 段
    { sec: 2, scene: { para: 1, amb: "brook", shots: [
        { img: "xst-fish.webp", line: "潭中鱼可百许头，皆若空游无所依。" },
        { img: "xst-fish-floor.webp", line: "日光下澈，影布石上，" },
        { img: "xst-fish-one.webp", line: "佁然不动；俶尔远逝，往来翕忽，似与游者相乐。" }] },
      stu: { type: "read", prompt: "听，看：潭里的鱼。", paras: [1] } },
    { sec: 2, who: "hy", say: "第二段，全班一起读。", vis: { type: "text", hl: [1] }, bg: "xst-fish-floor.webp", stu: { type: "read", prompt: "全班齐读第二段。", paras: [1] }, timer: { s: 30 }, hold: true, tip: "全班读完第二段，点“继续”。" },
    { sec: 2, who: "cg", say: "这段写了水呀，“日光下澈”就是在写水！" },
    { sec: 2, who: "hy", say: "长歌说得对不对？在设备上选：第二段有没有一个字直接写水？",
      vis: { type: "dist", qid: "q3", text: "第二段有没有一个字直接写水？" },
      stu: { type: "choice", qid: "q3", prompt: "第二段有没有一个字直接写水？", opts: ["有", "没有"], paras: [1] }, timer: { s: 20, tense: true } },
    { sec: 2, who: "hy", say: "长歌说对了一半：阳光能一直照到潭底，说明水很清。可这一段没有一个字直接写水。", stu: { type: "wait", prompt: "看投屏。" } },
    { sec: 2, who: "qx", say: "没直接写水，那我们怎么知道水很清？" },
    { sec: 2, who: "hy", say: "好问题。在原文里找一句，说明水很清，写在设备上。",
      vis: { type: "wall", qid: "q4", text: "找一句：哪一句说明水很清？" },
      stu: { type: "input", qid: "q4", prompt: "第二段里，哪一句说明水很清？抄下来。", max: 30, paras: [1] }, timer: { s: 60, tense: true } },
    { sec: 2, who: "hy", invite: { from: "q4", k: 1, of: 1 }, say: "说说你为什么选这一句。", timer: { s: 40, tense: true } },
    { sec: 2, who: "hy", say: "鱼“皆若空游无所依”，好像在空中游，没有依靠——因为水清得像没有一样。", vis: { type: "quote", lines: ["皆若空游无所依"] }, stu: { type: "wait", prompt: "看投屏。" } },
    { sec: 2, who: "hy", say: "“日光下澈，影布石上”，连鱼的影子，都清清楚楚落在石头上。", vis: { type: "quote", lines: ["皆若空游无所依", "日光下澈，影布石上"] } },
    { sec: 2, who: "hy", say: "不写水，写鱼，水的清自己就显出来了。我们把它叫作——以鱼写水。", vis: { type: "know", k: "以鱼写水", lines: ["不写水，写鱼，水清自现"] }, bg: "xst-fish.webp" },
    { sec: 2, who: "cg", say: "我要是那条鱼，就在空中游泳！", vis: { type: "img", img: "xst-fish.webp" } },
    { sec: 2, who: "hy", say: "鱼“似与游者相乐”——好像在和游人互相逗乐。他看得多开心！", mood: "似与游者相乐" },
    // 3.3 第 3 段
    { sec: 2, scene: { para: 2, amb: "stream", dim: true, shots: [
        { img: "xst-pond.webp", line: "潭西南而望，斗折蛇行，明灭可见。" },
        { img: "xst-pond.webp", line: "其岸势犬牙差互，不可知其源。" }] },
      stu: { type: "read", prompt: "听：往潭的西南望去。先在心里想一想它的样子。", paras: [2] } },
    { sec: 2, who: "hy", invite: { k: 1, of: 1 }, say: "朗读第三段。", vis: { type: "text", hl: [2] }, bg: "xst-pond.webp", stu: { type: "read", prompt: "听同学读第三段。", paras: [2] }, timer: { s: 30 } },
    { sec: 2, who: "hy", say: "三个词：斗折，像北斗星那样曲折；蛇行，像蛇那样蜿蜒前行。", vis: { type: "cards", big: true, cards: [["斗折", "像北斗星那样曲折"], ["蛇行", "像蛇那样蜿蜒前行"], ["犬牙差互", "像狗的牙齿那样交错"]] }, stu: { type: "wait", prompt: "看投屏。" } },
    { sec: 2, who: "hy", say: "犬牙差互，像狗的牙齿那样交错。" },
    { paper: true, sec: 2, who: "hy", say: "在自己的纸上，画出小溪和两岸的样子。九十秒！助教老师，请看看大家的画。",
      vis: { type: "big", text: "在纸上画：\n潭西南的小溪，和两岸", small: "斗折蛇行　明灭可见　犬牙差互" },
      stu: { type: "timer", prompt: "在纸上画出小溪和两岸的样子。", paras: [2] }, timer: { s: 90, tense: true } },
    { sec: 2, who: "hy", invite: { k: 1, of: 1 }, say: "举起你的画，说说是怎么画的。", timer: { s: 40, tense: true } },
    { sec: 2, who: "hy", say: "助教老师，请看这位同学的画：画出弯弯折折了吗？画出时隐时现了吗？请在屏幕上选。",
      judge: { opts: [
        { label: "都画出了", say: "画得好，弯折和时隐时现都有了。" },
        { label: "只画出弯折", say: "弯折画出来了。还有一处，我们看图找一找。" },
        { label: "只画出时隐时现", say: "时隐时现画出来了。弯弯折折，我们看图找一找。" },
        { label: "都还没有", say: "没关系，我们一起看图对一对。" }] } },
    { sec: 2, who: "hy", say: "看，这就是潭西南的小溪。", vis: { type: "img", img: "xst-stream.webp" }, bg: "xst-stream.webp", stu: { type: "wait", prompt: "看投屏，对一对你的画。" } },
    { sec: 2, who: "hy", say: "“明灭可见”：时而看得见，时而看不见。你画出时隐时现了吗？", wait: 3 },
    // 3.4 第 4 段
    { sec: 2, scene: { para: 3, amb: "cold", shots: [
        { img: "xst-cold.webp", line: "坐潭上，四面竹树环合，寂寥无人，" },
        { img: "xst-cold.webp", line: "凄神寒骨，悄怆幽邃。" },
        { img: "xst-leave.webp", line: "以其境过清，不可久居，乃记之而去。" }] },
      stu: { type: "read", prompt: "听，看：坐在潭边。", paras: [3] } },
    { sec: 2, who: "hy", say: "第四段，全班一起读。", vis: { type: "text", hl: [3] }, bg: "xst-cold.webp", stu: { type: "read", prompt: "全班齐读第四段。", paras: [3] }, timer: { s: 30 }, hold: true, tip: "全班读完第四段，点“继续”。" },
    { sec: 2, who: "hy", say: "坐下来以后，他是什么感觉？在原文里找四个字，写在设备上。",
      vis: { type: "wall", qid: "q5", text: "坐下来以后，他是什么感觉？（原文四个字）" },
      stu: { type: "input", qid: "q5", prompt: "坐在潭上，他身上、心里是什么感觉？找原文四个字。", max: 10, paras: [3] }, timer: { s: 40, tense: true } },
    { sec: 2, who: "hy", say: "凄神寒骨——心神凄凉，寒气透骨。“悄怆幽邃”，也是他的感受。", vis: { type: "img", img: "xst-cold.webp" }, mood: "凄神寒骨", stu: { type: "wait", prompt: "看投屏。" } },
    { sec: 2, who: "qx", say: "我后背已经开始发凉了。" },
    { sec: 2, who: "cg", say: "同一个潭，怎么一下子就冷了？", vis: { type: "mood" } },
    { sec: 2, who: "hy", say: "这，就是我们开头的问题。" },

    /* ───── 四、思辨 ───── */
    { sec: 3, who: "hy", say: "同桌两人说一说：他为什么待不下去？一人说一半时间。一分钟，开始！", vis: { type: "big", text: "这么清、这么美的地方，\n他为什么待不下去？", core: true, small: "同桌互说，一人说一半" }, stu: { type: "timer", prompt: "同桌互说：他为什么待不下去？" }, timer: { s: 60, tense: true } },
    { sec: 3, who: "qx", say: "我觉得，他走，就是因为天黑了，冷了。" },
    { sec: 3, who: "hy", say: "清弦说了一种。你怎么看？在设备上选一个原因，再写一句依据，最好是原文。",
      vis: { type: "dist", qid: "q6", text: "他为什么待不下去？", quotes: true },
      stu: { type: "choicetext", qid: "q6", prompt: "他为什么待不下去？选一个，再写一句依据（最好是原文）。", opts: ["环境太清太静", "天黑了", "他心里本来就有事", "其他"], frame: "依据（原文，或你知道的）：", max: 40, paras: [3] }, timer: { s: 75, tense: true } },
    { sec: 3, who: "hy", invite: { diff: "q6", k: 1, of: 2 }, say: "说说你的理由。", timer: { s: 30, tense: true } },
    { sec: 3, who: "hy", say: "助教老师，这位同学说的有没有依据？请在屏幕上选。",
      judge: { opts: [
        { label: "有依据", say: "有依据，说得清楚。" },
        { label: "还没有依据", say: "请你再找一句原文：哪一句告诉你的？" }] } },
    { sec: 3, who: "hy", invite: { diff: "q6", k: 2, of: 2 }, say: "你选的不一样，说说你的理由。", timer: { s: 30, tense: true }, opt: { key: "inv6", name: "再请一位选得不同的同学" } },
    { sec: 3, who: "hy", say: "助教老师，这位同学说的有没有依据？请在屏幕上选。", opt: { key: "inv6", name: "再请一位选得不同的同学" },
      judge: { opts: [
        { label: "有依据", say: "有依据，说得清楚。" },
        { label: "还没有依据", say: "请你再找一句原文：哪一句告诉你的？" }] } },
    { sec: 3, who: "hy", say: "大家找一找，原文哪一句写了天黑？", vis: { type: "text", hl: [3] }, stu: { type: "wait", prompt: "看投屏。" } },
    { sec: 3, who: "qx", say: "嗯……好像没有。" },
    { sec: 3, who: "hy", say: "我们来看看柳宗元这个人。他参加改革失败，被贬到永州，一住就是十年。", vis: { type: "img", img: "xst-lzy.webp", cap: "柳宗元（想象画像）" } },
    { sec: 3, who: "hy", say: "他心里本来就有忧伤。这个小潭，四面竹树环合，寂寥无人。", vis: { type: "quote", lines: ["四面竹树环合，寂寥无人，", "凄神寒骨，悄怆幽邃。"] }, bg: "xst-cold.webp" },
    { sec: 3, who: "hy", say: "小潭太清太静，本来就凄清，又勾起了他心里的凄凉。所以，“不可久居”。", vis: { type: "quote", lines: ["以其境过清，不可久居，", "乃记之而去。"] } },
    { sec: 3, who: "hy", say: "“水尤清冽”的清，是清澈，让人快乐；“以其境过清”的清，是凄清，让人发冷。", vis: { type: "know", k: "同一个“清”", lines: ["水尤清冽 —— 清澈", "以其境过清 —— 凄清"] } },
    { sec: 3, who: "hy", say: "他写小潭的清冷，抒发的是自己心里的凄凉，这叫借景抒情。", vis: { type: "know", k: "借景抒情", lines: ["借写景，抒发心里的感情"] } },
    { sec: 3, who: "hy", say: "就像我们开头写的：心情会被环境改变。柳宗元，也一样。", vis: { type: "wall", qid: "q0", text: "心情，会跟着环境变。" } },

    /* ───── 五、写 ───── */
    { paper: true, sec: 4, who: "hy", say: "在纸上写一句：他待不下去，是因为……要引一句原文。两分钟！",
      vis: { type: "big", text: "他待不下去，是因为……", small: "保底：一句话，引一句原文\n提前完成：说说“清”字前后的两种意思" },
      stu: { type: "timer", prompt: "在纸上写：他待不下去，是因为……（引一句原文）" }, timer: { s: 120, tense: true } },
    { sec: 4, who: "hy", invite: { k: 1, of: 1 }, say: "读一读你写的。", timer: { s: 30, tense: true }, opt: { key: "w", name: "请一位同学读写的句子" } },
    { sec: 4, who: "hy", say: "助教老师，请判断：这位同学引了原文吗？是自己的话吗？请在屏幕上选。", opt: { key: "w", name: "请一位同学读写的句子" },
      judge: { opts: [
        { label: "引了原文，是自己的话", say: "引了原文，又是自己的话，这就是我们要的。" },
        { label: "引了原文，只是照抄", say: "原文引对了。再用自己的话，说说为什么。" },
        { label: "没引原文", say: "意思有了。再加一句原文，就更有说服力。" }] } },

    /* ───── 六、收束 ───── */
    { sec: 5, who: "hy", say: "回到开头的问题：这么清、这么美的地方，他为什么待不下去？", vis: { type: "big", text: "这么清、这么美的地方，\n他为什么待不下去？", core: true }, bg: "xst-leave.webp", amb: "brook", stu: { type: "wait", prompt: "看投屏。" } },
    { sec: 5, who: "hy", say: "答案是：环境凄清，又勾起了他本来就有的忧伤。景和情，连在了一起。" },
    { sec: 5, who: "hy", say: "今天我们学了四件事：读准字音，读出停顿；以鱼写水；", vis: { type: "list", n: 2, items: ["读准字音，读出停顿", "以鱼写水：不写水，水清自现", "斗折蛇行、犬牙差互：先画，再看", "从“乐”到“凄”：借景抒情"] } },
    { sec: 5, who: "hy", say: "斗折蛇行，先画后看；从“乐”到“凄”，借景抒情。", vis: { type: "list", n: 4, items: ["读准字音，读出停顿", "以鱼写水：不写水，水清自现", "斗折蛇行、犬牙差互：先画，再看", "从“乐”到“凄”：借景抒情"] } },
    { sec: 5, who: "hy", say: "这篇文章里，还有一处对不上。回去自己找。", vis: { type: "big", text: "还有一处对不上。\n回去自己找。" } },
    { sec: 5, who: "hy", say: "课后打开 HORA 网站，进入八年级，《小石潭记》，做自学版第一天，练习题也在里面。", v: "课后打开我们的学习网站，进入八年级，小石潭记，做自学版第一天，练习题也在里面。",
      vis: { type: "path", items: ["HORA 网站", "八年级", "《小石潭记》", "自学版 第 1 天"] }, stu: { type: "path", prompt: "课后：自学版第 1 天（练习题在里面）", href: "../xiaoshitan/" } },
    { sec: 5, who: "hy", say: "请助教老师收齐大家的纸。今天就到这里，下课！", vis: { type: "end" } }
  ],
  // 预览审课时，用这些示例作答填答案墙和选项分布（不会存进课堂）
  samples: {
    q0: ["在晚上的操场，本来很开心，后来人走光了，因为太安静", "在雨天的教室，本来很困，后来听着雨声很舒服", "在医院走廊，本来不怕，后来太安静，有点紧张"],
    q1: ["先听见", "先听见", "先看见", "先听见"],
    q2: ["心乐之", "心乐之", "如鸣佩环"],
    q3: ["没有", "有", "没有", "没有"],
    q4: ["皆若空游无所依", "日光下澈，影布石上", "皆若空游无所依"],
    q5: ["凄神寒骨", "凄神寒骨", "悄怆幽邃"],
    q6: [["环境太清太静", "以其境过清"], ["他心里本来就有事", "凄神寒骨，悄怆幽邃"], ["天黑了", "四面竹树环合"], ["环境太清太静", "寂寥无人"]]
  },
  // 系统台词（点名、时间提醒、计时结束）
  sys: {
    invitePre: "请助教老师邀请",
    inviteSuf: "同学，",
    prep: ["同学们好，还有三分钟上课。", "请助教老师提醒大家：拿出课本、笔记本和笔。", "再用自己的设备打开课堂链接，选自己的名字。"],
    paperDone: "时间到。助教老师，请看看大家是否都完成了；都完成了，请点继续。",
    holdRead: "读完后，请助教老师点继续。",
    tight: "时间有点紧。我建议这一步留到课后。助教老师，请在屏幕上选：继续，或者跳过。",
    timeUp: "时间到。",
    next: "我们进入下一个环节。"
  }
};
