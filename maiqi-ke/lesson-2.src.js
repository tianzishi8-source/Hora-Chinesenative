/* 《麦琪的礼物》第 2 天 · 课堂版 · 情景版（12-06 晚老师定：太课堂化，要让学生进到故事里）
 * 学生身份：先在炉边听讲故事的人讲，门开那一刻走进故事，成了德拉家隔壁的邻居（伴学长歌、清弦也是邻居）。
 * 课由故事里的人带：讲故事的人、德拉、吉姆各用自己的声音；徽音老师只做主持和笔记。考点、写课本、小测、表扬不变。
 * 依据：claude/G9麦琪的礼物_第1天课后反馈与第2天改法_老师已定_20261206.md
 * 老师 12-06 定：不分队、不计队分，只有个人表扬；不向学生显示“交了几人”；伴学只用对话把学生带进处境；
 *   问人物放进课件里（回答事先写好、录好，德拉、讲故事的人各用自己的声音）；只讲三件期末要考的事，每件都写到课本上；结尾当堂小测。
 * 新字段：vis.type "note"（写到课本上）、"ask"（问人物：点卡片，人物作答）、"stars"（今天的好答案）；
 *   vis dist 的 ans（揭晓正确选项）、cmp（和开头那次投票对比）；judge 选项 star（亮出名字表扬）；step.ifStars（有人被表扬才放）。
 * 原文 paras 由 tools/build-2.js 从 lesson-1.js 复制过来，一字不改。改台词请改 lesson-2.src.js，再运行 node tools/build-2.js。
 */
window.LIVE_LESSON = {
  stuUrl: "maiqi-ke/xue.html?d=2", liveTitle: "《麦琪的礼物》第 2 天",
  id: "g9-maiqi-2",
  title: "麦琪的礼物",
  author: "欧·亨利",
  era: "美国",
  klass: "g9",
  total: 2400,
  teams: false,
  hideCount: true,
  hostHide: true,
  startBg: "mq-cover.webp",
  secs: [
    { name: "炉边", s: 150 }, { name: "门开了", s: 330 }, { name: "找伏笔", s: 480 }, { name: "傻还是聪明", s: 690 },
    { name: "略写吉姆·串门", s: 420 }, { name: "小测·回答题目", s: 330 }
  ],
  core: "德拉问邻居们：我们俩，是不是很傻？",
  img: "../maiqi/img/",
  amb: {},
  narr: "../maiqi/voice/n",
  cast: {
    hy: { name: "徽音老师", img: ["../chars/teacher_outfit_daily.webp"], talk: "../chars/teacher_outfit_daily_talk.webp" },
    qx: { name: "清弦", img: ["../chars/qingxian_outfit_daily_idle.webp", "../chars/qingxian_outfit_daily.webp"], talk: "../chars/qingxian_outfit_daily_talk.webp" },
    cg: { name: "长歌", img: ["../chars/changge_outfit_daily_base.webp", "../chars/changge_outfit_daily.webp"], talk: "../chars/changge_outfit_daily_talk.webp" },
    della: { name: "德拉", img: ["../chars/della_outfit_1905_full_idle.webp", "../chars/della_outfit_1905_idle.webp"], talks: ["../chars/della_outfit_1905_full_talk.webp", "../chars/della_outfit_1905_talk.webp"], face: "../chars/della_outfit_1905_idle.webp" },
    jim: { name: "吉姆", img: ["../chars/jim_outfit_1905_idle.webp", "../chars/jim_silhouette.webp"], talks: ["../chars/jim_outfit_1905_talk.webp", null], face: "../chars/jim_outfit_1905_idle.webp" },
    teller: { name: "讲故事的人", img: ["../chars/teller_outfit_1905_idle.webp"], talk: "../chars/teller_outfit_1905_talk.webp", face: "../chars/teller_outfit_1905_idle.webp" }
  },
  paras: __PARAS__,
  voiceFix: [["欧·亨利", "欧亨利"], ["长歌", "常歌"], ["没药", "莫药"], ["似的", "是的"], ["长得飞快", "涨得飞快"], ["倒在睡椅上", "捣在睡椅上"], ["内行", "内杭"]],
  steps: [
    /* ───── 一、炉边：听讲故事的人接着讲 ───── */
    { sec: 0, who: "hy", say: "同学们好！今天这节课，我们去听讲故事的人，把《麦琪的礼物》接着讲完。", vis: { type: "title" }, bg: "mq-teller.webp", stu: { type: "wait", prompt: "拿出课本和笔。今天要翻课本，也要在课本上写笔记。" } },
    { sec: 0, who: "teller", say: "亲爱的朋友们，又见面了。上回，我讲到哪儿了？" },
    { sec: 0, who: "cg", say: "讲到吉姆推开门，死死地盯着德拉！" },
    { sec: 0, who: "qx", say: "他那眼神，到底是什么意思啊？我想了两天了。" },
    { sec: 0, who: "teller", say: "上回，好几位朋友问德拉：值得吗？这个问题，今晚你们自己去看。" },
    { sec: 0, who: "teller", say: "还有一个问题：这个故事，为什么叫《麦琪的礼物》？听完，你们来告诉我。", vis: { type: "big", text: "为什么叫《麦琪的礼物》？", small: "今天听完，你来回答", core: true } },
    { sec: 0, who: "teller", say: "今晚，你们就是德拉家隔壁的邻居。门开着一条缝，进去吧。" },
    { sec: 0, scene: { brief: true, shots: [
      { img: "mq-door.webp", line: "门开了，吉姆步入，随手关上了门。" },
      { img: "mq-door.webp", line: "他仅仅是面带这种神情死死地盯着德拉。" }] }, stu: { type: "wait", prompt: "看投屏：你是德拉家隔壁的邻居。" } },

    /* ───── 二、门开了：分角色读，猜吉姆的心情，打开纸包 ───── */
    { sec: 1, who: "hy", say: "我们把这一段演出来：女生读德拉，男生读吉姆，旁白请助教老师读。翻开课本第三十二段。", bg: "mq-door.webp",
      vis: { type: "roles", lines: [
        ["德拉", "“吉姆，亲爱的，”……“别那样盯着我……”（第32段）"],
        ["吉姆", "“你已经把头发剪掉了？”（第33段）"],
        ["德拉", "“剪掉卖了，”……“没了长发，我还是我嘛，对吗？”（第34段）"],
        ["旁白", "吉姆古怪地四下望望这房间。（第35段）"],
        ["吉姆", "“你说你的头发没有了吗？”（第36段）"],
        ["德拉", "“别找啦，”……“我做肉排吗，吉姆？”（第37段）"]] },
      stu: { type: "read", prompt: "分角色朗读：女生读德拉的话，男生读吉姆的话，旁白由助教老师读。看课本。", paras: [31, 36] }, hold: true, tip: "全班读完第32–37段，点“继续”。" },
    { sec: 1, who: "cg", say: "隔着墙我都听见了：吉姆问了两遍头发。他这是怎么了？" },
    { sec: 1, who: "hy", say: "你是邻居，你怎么看：吉姆这会儿，到底是什么心情？",
      vis: { type: "dist", qid: "v0", text: "吉姆这会儿，是什么心情？" },
      stu: { type: "choice", qid: "v0", prompt: "你是邻居，你怎么看：吉姆这会儿，是什么心情？", opts: ["生气了", "吓了一跳", "心里有一件别的事", "说不清"] }, timer: { s: 25, tense: true } },
    { sec: 1, who: "teller", say: "先别急着下结论。看看他从大衣口袋里，掏出了什么。" },
    { sec: 1, scene: { brief: true, shots: [
      { img: "mq-gifts.webp", line: "吉姆从大衣口袋里掏出一个小包，扔在桌上。" },
      { img: "mq-gifts.webp", line: "白皙的手指灵巧地解开绳子，打开纸包。" },
      { img: "mq-gifts.webp", line: "……可惜那有资格佩戴这垂涎已久的装饰品的美丽长发已无影无踪了。" }] }, stu: { type: "wait", prompt: "看投屏：纸包打开了。" } },
    { sec: 1, who: "della", say: "我的头发长得飞快，吉姆！", bg: "mq-gifts.webp" },
    { sec: 1, who: "della", say: "漂亮吗，吉姆？我搜遍了全城才找到了它。……把表给我，我要看看它配在表上的样子。" },
    { sec: 1, who: "jim", say: "德尔，让我们把圣诞礼物放在一边，保存一会儿吧。它们实在太好了，目前尚不宜用。", bg: "mq-couch.webp" },
    { sec: 1, who: "jim", say: "我卖掉金表，换钱为你买了发梳。现在，你作肉排吧。" },
    { sec: 1, who: "qx", say: "啊？！两件礼物，一件也用不上了……" },

    /* ───── 三、找伏笔：讲故事的人喊“停” ───── */
    { sec: 2, who: "teller", say: "停！你们是邻居，天天见着他们。就一点苗头都没看出来？", bg: "mq-window.webp",
      vis: { type: "big", text: "回头找线索", small: "结局之前，作者早就埋好了线：这叫伏笔" }, stu: { type: "wait", prompt: "看投屏。准备翻课本。" } },
    { sec: 2, who: "teller", say: "翻开课本，从第一段到第三十七段，找一处我早就埋好的线。",
      vis: { type: "wall", qid: "f1", text: "找一处伏笔：段号＋原文＋它埋下了什么" },
      stu: { type: "input", qid: "f1", min: 12, prompt: "在课本第 1–37 段里，找一处为结局埋下的伏笔。", frame: "第＿段：“＿＿＿”。它埋下了：＿＿＿＿", max: 80, paras: [0, 36] }, timer: { s: 120, tense: true } },
    { sec: 2, who: "hy", invite: { from: "f1", k: 1, of: 2 }, say: "读你找的那一句，说说它埋下了什么。", timer: { s: 40, tense: true } },
    { sec: 2, who: "hy", say: "助教老师，请判断：这位同学找到了原文，也说清它埋下了什么吗？", judge: { opts: [
      { label: "都有（表扬）", star: "找到伏笔，说清了埋下什么", who: "teller", say: "好眼力！这条线，我可是埋了好久了。" },
      { label: "有原文，没说清", who: "teller", say: "原文找对了。它和结局哪里连上了？再想一步。" },
      { label: "还没有", who: "teller", say: "没关系，我们接着找。" }] } },
    { sec: 2, who: "hy", invite: { from: "f1", k: 2, of: 2 }, say: "你找的是哪一句？读一读，说说它埋下了什么。", timer: { s: 40, tense: true }, opt: { key: "f1b", name: "再请一位同学说伏笔" } },
    { sec: 2, who: "hy", say: "助教老师，请判断：原文和埋下了什么，都说清了吗？", opt: { key: "f1b", name: "再请一位同学说伏笔" }, judge: { opts: [
      { label: "都有（表扬）", star: "找到伏笔，说清了埋下什么", who: "teller", say: "又被你找到一条！这一处，也连上了结局。" },
      { label: "有原文，没说清", who: "teller", say: "原文找对了。再想想：它和结局哪里连上了？" },
      { label: "还没有", who: "teller", say: "没关系，我们一起来看。" }] } },
    { sec: 2, who: "teller", say: "刚才你们投票：吉姆是不是生气了？他口袋里装着一套发梳，她的头发却没了。",
      vis: { type: "quote", lines: ["“你已经把头发剪掉了？”吉姆吃力地问道……（第33段）", "“你说你的头发没有了吗？”他差不多是白痴似地问道。（第36段）"] } },
    { sec: 2, who: "teller", say: "他不是生气，是一时转不过弯来。这也是我埋的一条线。" },
    { sec: 2, who: "hy", say: "大家找的，加上讲故事的人埋的，放在一起看：结局里的每一样，前面都交代过。", vis: { type: "know", compact: true, k: "这些伏笔，连起来看", lines: [
      "第12段　两件宝贝：金表、秀发——后来卖掉的，正是它们",
      "第22、23段　表链配金表；金表只配旧皮带——德拉买表链的理由",
      "第29段　他需要新大衣，连手套也没有——买梳子的钱从哪儿来？",
      "第30、33、36段　盯着她的神情、一再问头发——他心里有一件德拉不知道的事"] } },
    { sec: 2, who: "hy", say: "结局出人意料，这是意料之外；回头看样样有交代，这是情理之中。", vis: { type: "big", text: "意料之外，情理之中", small: "意料之外：结局出人意料\n情理之中：前文有伏笔，结局合乎情理" } },
    { sec: 2, who: "hy", say: "把这一条写到课本上：一处写在第十二段旁边，一处写在结尾旁边。",
      vis: { type: "note", lines: ["第12段旁：伏笔——两件宝贝（金表、秀发）", "结尾旁：意料之外，情理之中——前文有伏笔，结局合乎情理"] },
      stu: { type: "wait", prompt: "写到课本上：①第12段旁：伏笔——两件宝贝（金表、秀发）；②结尾旁：意料之外，情理之中——前文有伏笔，结局合乎情理。" }, timer: { s: 60 }, paper: true },

    /* ───── 四、德拉问邻居：傻还是聪明 ───── */
    { sec: 3, who: "della", say: "邻居们，你们都看见了。表链用不上，梳子也用不上……", bg: "mq-couch.webp", stu: { type: "wait", prompt: "看投屏：德拉有话问你。" } },
    { sec: 3, who: "della", say: "你们说，我们俩，是不是很傻？", vis: { type: "big", text: "德拉问你：\n“我们俩，是不是很傻？”", core: true } },
    { sec: 3, who: "hy", say: "回答德拉：傻，还是聪明？写出你的依据：第几段，哪一句。",
      vis: { type: "dist", qid: "v1", text: "回答德拉：傻，还是聪明？依据是哪一句？", quotes: true },
      stu: { type: "choicetext", qid: "v1", min: 8, prompt: "回答德拉：你们俩是傻，还是聪明？选一个，再写出课本上的依据。", opts: ["傻", "聪明", "又傻又聪明"], frame: "依据：第＿段，“＿＿＿”", max: 80, paras: [36, 48] }, timer: { s: 90, tense: true } },
    { sec: 3, who: "qx", say: "我觉得有点傻：先问一句对方想要什么，不就两全其美了？" },
    { sec: 3, who: "cg", say: "可是先问了，还算惊喜吗？我有点站“聪明”这边。" },
    { sec: 3, who: "hy", say: "邻居们小声商量：同桌两个人，说说你选什么，凭的是哪一句。每个人都要开口！",
      vis: { type: "big", text: "同桌互说　1 分钟", small: "我选＿＿，因为第＿段写了“＿＿”" },
      stu: { type: "wait", prompt: "同桌互说：你选什么，凭的是哪一句。每个人都要开口。" }, timer: { s: 60 } },
    { sec: 3, who: "hy", invite: { from: "v1", diff: "v1", k: 1, of: 2 }, say: "你来回答德拉：你选的是哪一个？依据是哪一句？", timer: { s: 40, tense: true } },
    { sec: 3, who: "hy", say: "助教老师，请判断：这位同学选的是哪一边？有原文依据吗？", judge: { opts: [
      { label: "说“傻”，有依据（表扬）", star: "回答德拉，有原文依据", who: "della", say: "傻？也许吧。可是，我一点也不后悔。" },
      { label: "说“聪明”，有依据（表扬）", star: "回答德拉，有原文依据", who: "della", say: "聪明？我只是想，送他一件配得上他的礼物。" },
      { label: "又傻又聪明，有依据（表扬）", star: "回答德拉，有原文依据", who: "jim", say: "说我们傻，我认。可我还是想让她用上那套梳子。" },
      { label: "还没有依据", say: "想法有了，再到课本里找一句来撑住它。" }] } },
    { sec: 3, who: "hy", invite: { from: "v1", diff: "v1", k: 2, of: 2 }, say: "你和上一位选得不一样。先复述上一位同学的意思，再回答德拉。", timer: { s: 45, tense: true } },
    { sec: 3, who: "hy", say: "助教老师，请判断：复述了上一位的意思，又有原文依据吗？", judge: { opts: [
      { label: "说“傻”，有依据（表扬）", star: "先复述对方，再拿原文回应", who: "jim", say: "那块金表，是祖父传给父亲，父亲又传给我的。说我傻，也不算冤枉。" },
      { label: "说“聪明”，有依据（表扬）", star: "先复述对方，再拿原文回应", who: "della", say: "我只知道，他把金表卖了，就为了给我买梳子。" },
      { label: "又傻又聪明，有依据（表扬）", star: "先复述对方，再拿原文回应", who: "della", say: "又傻又聪明……邻居，你这话，说到我心里去了。" },
      { label: "还没有依据", say: "你的想法很好，再找一句原文，就站得更稳了。" }] } },
    { sec: 3, who: "teller", say: "傻还是聪明，我在故事的最后，说过自己的看法。", bg: "mq-teller.webp" },
    { sec: 3, who: "hy", say: "翻开课本，读第四十九段，也就是最后一段。",
      vis: { type: "quote", lines: ["……住公寓套间的两个傻孩子……", "他们极不明智地为了对方而牺牲了他们家最最宝贵的东西。", "……在一切馈赠礼品的人当中，那两个人是最聪明的。"] },
      stu: { type: "read", prompt: "翻开课本，读第 49 段（最后一段）。", paras: [48, 48] } },
    { sec: 3, who: "teller", say: "我先说他们是傻孩子、极不明智，又说他们最聪明。我自相矛盾了吗？" },
    { sec: 3, who: "teller", say: "说他们傻，是按买东西的算账法：钱花光了，东西一样也用不上。" },
    { sec: 3, who: "teller", say: "说他们最聪明，换了一种算账法：两个人，都把自己最宝贵的东西，给了对方。" },
    { sec: 3, who: "teller", say: "梳子和表链用不上了，可他们都知道了：对方把自己，看得比宝贝还重。" },
    { sec: 3, who: "teller", say: "故事里说的“麦琪”，就是最早送圣诞礼物的聪明人。", vis: { type: "big", text: "麦琪", small: "《圣经》里，从东方来给初生的耶稣送礼物的博士" } },
    { sec: 3, scene: { brief: true, shots: [
      { img: "mq-magi.webp", line: "麦琪：从东方来的博士，给刚出生的耶稣送来礼物。" },
      { img: "mq-magi.webp", line: "“……揭开宝盒，拿黄金、乳香、没药为礼物献给他。”（马太福音 2:11，和合本）" }] }, stu: { type: "wait", prompt: "看投屏：麦琪是谁。" } },
    { sec: 3, who: "teller", say: "所以我说，这两个傻孩子，才是最聪明的送礼人。题目的意思，最后请你们来说。", bg: "mq-gifts.webp" },
    { sec: 3, who: "hy", say: "这一条写在最后一段旁边。三行，慢慢写。",
      vis: { type: "note", lines: ["“傻”：按有没有用算，两件礼物都落空了", "“最聪明”：两人都为对方献出最宝贵的东西——“聪明”换了意思", "麦琪：给初生耶稣送礼物的东方博士；题目把两人比作麦琪"] },
      stu: { type: "wait", prompt: "写在第49段旁：①“傻”：按有没有用算，两件礼物都落空了；②“最聪明”：两人都为对方献出最宝贵的东西——“聪明”换了意思；③麦琪：给初生耶稣送礼物的东方博士，题目把两人比作麦琪。" }, timer: { s: 75 }, paper: true },

    /* ───── 五、略写吉姆，然后串门问人物 ───── */
    { sec: 4, who: "teller", say: "你们发现没有？德拉卖头发，我讲了好几段；吉姆卖表，我一个字也没讲。为什么？", bg: "mq-teller.webp",
      vis: { type: "wall", qid: "j1", text: "德拉卖头发讲了好几段，吉姆卖表一个字没讲。为什么？" },
      stu: { type: "input", qid: "j1", min: 8, prompt: "讲故事的人问你：德拉卖头发讲了好几段，吉姆卖表一个字也没讲。为什么？写一句。", max: 60 }, timer: { s: 60, tense: true } },
    { sec: 4, who: "hy", invite: { from: "j1", k: 1, of: 1 }, say: "念一念你写的，说说你的理由。", timer: { s: 35, tense: true } },
    { sec: 4, who: "hy", say: "助教老师，请判断：这位同学说到“结局”了吗？", judge: { opts: [
      { label: "说到了（表扬）", star: "看出了略写吉姆的用意", who: "teller", say: "说到点子上了：这一半藏起来，是为了结局。" },
      { label: "还没说到", who: "teller", say: "想一想：要是先写了吉姆卖表，结局还会让人吃惊吗？" }] } },
    { sec: 4, who: "teller", say: "要是我把吉姆那个下午也讲出来：他怎样摘下金表，怎样把它卖掉……" },
    { sec: 4, who: "teller", say: "德拉打开纸包那一刻，你们还会吃惊吗？我故意藏起一半，结局才有意外。" },
    { sec: 4, who: "hy", say: "详写德拉，略写吉姆。这一条，写在第四十八段旁边。",
      vis: { type: "note", lines: ["第48段旁：详写德拉，略写吉姆——藏起吉姆卖表，结局才出人意料"] },
      stu: { type: "wait", prompt: "写在第48段旁：详写德拉，略写吉姆——藏起吉姆卖表，结局才出人意料。" }, timer: { s: 40 }, paper: true },
    { sec: 4, who: "hy", say: "先说说怎么提问。上节课很多人问“你为什么这样写”，这样问，问不出东西。",
      vis: { type: "big", text: "好问题：指着原文的一处", small: "✗ 你为什么这样写？\n✓ 为什么卖头发写了好几段，卖表一个字也没写？\n✓ 第12段写两件宝贝，是不是早就在为结局铺路？" }, stu: { type: "wait", prompt: "好问题：指着原文里具体的一处。先找到那一句，再问为什么。" } },
    { sec: 4, who: "hy", say: "“为什么写吉姆这么少”，就是好问题：它指着原文里具体的一处。提问前，先找到那一句。" },
    { sec: 4, who: "hy", say: "邻居们，可以串串门了：问问德拉、问问吉姆，也可以问讲故事的人。", bg: "mq-room.webp",
      vis: { type: "ask", text: "串门 · 点一张问题卡", qs: [
        { who: "della", q: "值得吗？你后悔卖掉头发吗？", from: "上节课四位同学问", a: [
          "后悔？打开纸包那会儿，我是哭了。可那是为了那套梳子。",
          "我的头发长得飞快。吉姆却把他的金表卖了，就为了给我买梳子。",
          "我还是那句话：我非这么做不可。"] },
        { who: "della", q: "为什么一定要卖头发？没有别的办法弄钱吗？", from: "上节课同学问", a: [
          "我一分一分地攒了好几个月，才攒下一元八角七。",
          "明天就是圣诞节了。我身上最值钱的，只有那一头长发。"] },
        { who: "della", q: "头发怎么能卖二十美元这么多？", from: "上节课同学问", a: [
          "我的头发一直垂到膝下，像一件长袍。",
          "索弗罗妮夫人一把抓起来，就说：二十美元。"] },
        { who: "jim", q: "你一进门，为什么那样死死地盯着德拉？", a: [
          "我口袋里装着一套梳子，是配她那头长发的。",
          "可她的头发，已经没了。我一时转不过弯来。"] },
        { who: "jim", q: "金表是传家宝，你舍得卖吗？", a: [
          "那块表，是祖父传给父亲，父亲又传给我的。",
          "今天下午的事，我不想多说。",
          "你们替我想一想吧。"] },
        { who: "teller", q: "他们俩怎么这么心有灵犀？是不是太巧了？", from: "上节课同学问", a: [
          "巧，是巧。可你翻回第十二段看看：他们俩最宝贵的，就是这两样。",
          "一个想给金表配条链子，一个想给长发配套梳子。",
          "两颗心都想着对方，才撞到了一起。"] },
        { who: "teller", q: "你为什么老是跳出来跟我们说话？", a: [
          "我就像坐在炉边、给你们讲故事的人。",
          "讲到要紧的地方，我忍不住停下来，跟你们说两句。",
          "第三十八段，我还卖了个关子：这句晦涩的话，下文将有所交待。"] }] },
      stu: { type: "wait", prompt: "串门：德拉、吉姆、讲故事的人来回答问题。你有新问题，先在课本上找到那一句，再举手说给助教老师。" },
      hold: true, holdSay: false, tip: "在屏幕上点问题卡，人物会用自己的声音回答。挑 3–4 张；学生举手提新问题，意思接近哪张就点哪张。问完点“继续”。" },
    { sec: 4, who: "hy", say: "他们的回答，你可以回到原文去对一对。读小说，就是要句句回到原文。" },

    /* ───── 六、当堂小测与收束 ───── */
    { sec: 5, who: "hy", say: "最后，五道小题，看看今天学会了没有。每题二十秒。", vis: { type: "big", text: "当堂小测　5 题" }, bg: "mq-cover.webp", stu: { type: "wait", prompt: "当堂小测：看投屏，在这里选答案。" } },
    { sec: 5, who: "hy", say: "第一题。", vis: { type: "dist", qid: "z1", text: "1．“意料之外，情理之中”，“情理之中”指的是：" },
      stu: { type: "choice", qid: "z1", prompt: "1．“意料之外，情理之中”，“情理之中”指的是：", opts: ["A．结局出人意料", "B．前文有伏笔，结局合乎情理", "C．作者跳出来发议论", "D．两件礼物都很贵重"] }, timer: { s: 20, tense: true } },
    { sec: 5, who: "hy", say: "选 B。意料之外，说的是结局；情理之中，说的是前文的伏笔。", vis: { type: "dist", qid: "z1", text: "1．“情理之中”指的是：", ans: "B．前文有伏笔，结局合乎情理" }, wait: 1 },
    { sec: 5, who: "hy", say: "第二题。", vis: { type: "dist", qid: "z2", text: "2．下列句子中，为结局埋下伏笔的是：" },
      stu: { type: "choice", qid: "z2", prompt: "2．下列句子中，为结局埋下伏笔的是：", opts: ["A．七点钟，她煮好了咖啡，把煎锅置于热炉上，随时都可做肉排。", "B．现在，詹姆斯·迪林厄姆·杨夫妇俩各有一件特别引以自豪的东西。", "C．她穿上那件褐色的旧外衣，戴上褐色的旧帽子……", "D．楼下的门道里有个信箱，可从来没有装过信……"] }, timer: { s: 25, tense: true } },
    { sec: 5, who: "hy", say: "选 B。两件宝贝，金表和秀发，后来卖掉的正是它们。", vis: { type: "dist", qid: "z2", text: "2．为结局埋下伏笔的是：", ans: "B．现在，詹姆斯·迪林厄姆·杨夫妇俩各有一件特别引以自豪的东西。" }, wait: 1 },
    { sec: 5, who: "hy", say: "第三题。", vis: { type: "dist", qid: "z3", text: "3．作者说他们“最聪明”，这里的“聪明”指的是：" },
      stu: { type: "choice", qid: "z3", prompt: "3．作者说他们“最聪明”，这里的“聪明”指的是：", opts: ["A．会算账，花钱最省", "B．事先商量好了送什么", "C．为对方献出自己最宝贵的东西", "D．挑到了最贵的礼物"] }, timer: { s: 20, tense: true } },
    { sec: 5, who: "hy", say: "选 C。“聪明”换了意思：不是会算计，而是肯为对方献出最宝贵的。", vis: { type: "dist", qid: "z3", text: "3．这里的“聪明”指的是：", ans: "C．为对方献出自己最宝贵的东西" }, wait: 1 },
    { sec: 5, who: "hy", say: "第四题。", vis: { type: "dist", qid: "z5", text: "4．作者不写吉姆卖表的经过，主要是为了：" },
      stu: { type: "choice", qid: "z5", prompt: "4．作者不写吉姆卖表的经过，主要是为了：", opts: ["A．吉姆这个人物不重要", "B．篇幅不够，只好省略", "C．藏起这一半，结局才出人意料", "D．表现吉姆不爱德拉"] }, timer: { s: 20, tense: true } },
    { sec: 5, who: "hy", say: "选 C。详写德拉，略写吉姆，藏起这一半，结局才有意外。", vis: { type: "dist", qid: "z5", text: "4．不写吉姆卖表，主要是为了：", ans: "C．藏起这一半，结局才出人意料" }, wait: 1 },
    { sec: 5, who: "hy", say: "第五题。", vis: { type: "dist", qid: "z4", text: "5．题目中的“麦琪”是：" },
      stu: { type: "choice", qid: "z4", prompt: "5．题目中的“麦琪”是：", opts: ["A．德拉的好朋友", "B．卖头发的索弗罗妮夫人", "C．给初生的耶稣送礼物的东方博士", "D．欧·亨利的笔名"] }, timer: { s: 20, tense: true } },
    { sec: 5, who: "hy", say: "选 C。题目把这两个“傻孩子”，比作最聪明的送礼人。", vis: { type: "dist", qid: "z4", text: "5．题目中的“麦琪”是：", ans: "C．给初生的耶稣送礼物的东方博士" }, wait: 1 },
    { sec: 5, who: "della", say: "邻居们，临走前再告诉我一次：我们俩，是傻，还是聪明？",
      vis: { type: "dist", qid: "v2", text: "下课前，再回答德拉：傻，还是聪明？", cmp: "v1" },
      stu: { type: "choice", qid: "v2", prompt: "下课前，再回答德拉：你们俩是傻，还是聪明？", opts: ["傻", "聪明", "又傻又聪明"] }, timer: { s: 20, tense: true } },
    { sec: 5, who: "teller", say: "最后，回到开头那个问题：这个故事，为什么叫《麦琪的礼物》？每人写一句。", bg: "mq-teller.webp",
      vis: { type: "wall", qid: "t1", text: "为什么叫《麦琪的礼物》？" },
      stu: { type: "input", qid: "t1", min: 10, prompt: "用一句话回答：这个故事为什么叫《麦琪的礼物》？", frame: "因为＿＿＿＿", max: 80 }, timer: { s: 60, tense: true } },
    { sec: 5, who: "hy", invite: { from: "t1", k: 1, of: 1 }, say: "念一念你写的那一句。", timer: { s: 30, tense: true } },
    { sec: 5, who: "hy", say: "助教老师，请判断：说到“麦琪”和“最宝贵的给了对方”了吗？", judge: { opts: [
      { label: "都说到了（表扬）", star: "说清了题目的意思", who: "teller", say: "说得好。这个题目，你读懂了。" },
      { label: "只说到一半", who: "teller", say: "说到了一半。再想想：麦琪是谁？他们俩送出的，又是什么？" }] } },
    { sec: 5, who: "hy", say: "题目的意思，写在课本的题目旁边。",
      vis: { type: "note", lines: ["题目旁：两个“傻孩子”像麦琪一样，送出了最聪明的礼物——把自己最宝贵的，给了对方"] },
      stu: { type: "wait", prompt: "写在课本题目旁：两个“傻孩子”像麦琪一样，送出了最聪明的礼物——把自己最宝贵的，给了对方。" }, timer: { s: 40 }, paper: true },
    { sec: 5, who: "hy", say: "今天这几位同学，回答有原文、有理由。给他们鼓鼓掌！", vis: { type: "stars", text: "今天的好答案" }, ifStars: true, wait: 2 },
    { sec: 5, who: "hy", say: "读一篇小说，可以问这四个问题。今天，我们都回答了。", vis: { type: "list", n: 4, items: [
      "题目是什么意思？——两个“傻孩子”像麦琪，送出了最聪明的礼物",
      "作者为什么说他们聪明？——为对方献出自己最宝贵的东西",
      "作者为什么这样写？——详写德拉，略写吉姆；只写动作，不说破",
      "作者为什么这样安排？——伏笔在前，结局意料之外、情理之中"] } },
    { sec: 5, who: "jim", say: "今天下午的事，就请你们替我想一想吧。", bg: "mq-couch.webp" },
    { sec: 5, who: "hy", say: "作业：写“吉姆卖表的那个下午”，一百到两百字。只用原文线索，写他做了什么，不说破。",
      vis: { type: "path", items: ["写“吉姆卖表的那个下午”（100–200 字）", "只用原文线索：金表、旧皮带、没手套、一贯准时回家", "写他做了什么，不说破他的心情"] },
      stu: { type: "wait", prompt: "作业：写“吉姆卖表的那个下午”，100–200 字。只用原文线索（金表、旧皮带、没手套、一贯准时回家），写他做了什么，不说破他的心情。写在本子上，下次语文课交。" } },
    { sec: 5, who: "hy", say: "写在本子上，下次语文课交。今天就到这里，下课！", vis: { type: "end" } }
  ],
  samples: {
    v0: ["生气了", "心里有一件别的事", "吓了一跳", "心里有一件别的事"], j1: ["为了结局让人意外", "吉姆不重要"], t1: ["因为他们像麦琪一样，把最宝贵的给了对方", "因为礼物是圣诞节送的"], z5: ["C．藏起这一半，结局才出人意料", "A．吉姆这个人物不重要"],
    f1: ["第12段：“一件是吉姆的金表……另一件则是德拉的秀发”。它埋下了：两人最宝贵的东西", "第23段：“用的是旧皮带取代表链”。它埋下了：德拉买表链", "第30段：“其神情使她无法理解”。它埋下了：吉姆有事瞒着"],
    v1: [["聪明", "第49段“那两个人是最聪明的”"], ["傻", "第49段“极不明智”"], ["又傻又聪明", "礼物用不上，可是爱是真的"]],
    z1: ["B．前文有伏笔，结局合乎情理", "B．前文有伏笔，结局合乎情理", "A．结局出人意料"],
    z2: ["B．现在，詹姆斯·迪林厄姆·杨夫妇俩各有一件特别引以自豪的东西。", "A．七点钟，她煮好了咖啡，把煎锅置于热炉上，随时都可做肉排。"],
    z3: ["C．为对方献出自己最宝贵的东西", "C．为对方献出自己最宝贵的东西", "B．猜中了对方想要什么"],
    z4: ["C．给初生的耶稣送礼物的东方博士", "C．给初生的耶稣送礼物的东方博士"],
    v2: ["聪明", "聪明", "又傻又聪明", "聪明"]
  },
  sys: {
    invitePre: "",
    inviteSuf: "同学，",
    prep: ["同学们好，还有三分钟上课。", "请拿出课本和笔，今天有几处要写到课本上。", "再用自己的设备打开课堂，选自己的名字。"],
    paperDone: "时间到。助教老师，请看看大家写好了没有；写好了，请点继续。",
    holdRead: "读完后，请助教老师点继续。",
    tight: "时间有点紧。我建议这一步留到课后。助教老师，请在屏幕上选：继续，或者跳过。"
  }
};
// 句子编号：sP-K（第 P 段的第 K 句，P 从 0 数）。投屏和学生端用同一个切法
window.LIVE_SENT = function (L, a, b) {
  var out = [];
  for (var p = a; p <= b; p++) {
    var parts = L.paras[p].match(/[^。！？]*[。！？]+[”’]?|[^。！？]+$/g) || [L.paras[p]];
    parts.forEach(function (t, k) { if (t.trim()) out.push({ id: "s" + p + "-" + k, p: p, text: t.trim() }); });
  }
  return out;
};
