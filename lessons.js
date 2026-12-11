/* 课文目录：网站首页（开场 → 签到 → 十二册 → 册页）从这里读。
 * 每加一篇课文，在下面加一项，并把课文文件夹传到仓库里。
 *   id      课文配置里的 id（lesson-*.js 的 id），不要改
 *   folder  仓库里的文件夹名，学生点进去就打开 文件夹名/
 *   grade   年级 1–12
 *   title   课文名（长卷上竖着写）；author 作者
 *   blurb   一句话介绍
 *   open    已开放几天；total 一共几天；unit 单位（默认“天”，《岳阳楼记》是“课时”）
 *   choose  （可选）点开时让学生二选一：[{label, folder, desc}]，见《岳阳楼记》
 *   pic     册页上的小画（图片路径）；picAlt 图片的文字说明；picText 叠在日历图上的字（只有《日历》用）
 */
window.HORA_LESSONS = [
  { id: "g8-rili-v3", folder: "rili", grade: 8, title: "日历", author: "冯骥才",
    blurb: "一页 1976 年 7 月 28 日的日历。作者为什么只用日历，不用月历？后半单元同读周涛《每天诞生一次》。",
    open: 8, total: 8, hwReq: 7,
    pic: "rili/img/page1976-sm.webp", picAlt: "1976 年 7 月 28 日那一页日历：撕下来的，发黄，有水渍和折痕",
    picText: { top: "一九七六年　七月", day: "28", lunar: "丙辰年七月初二", week: "星期三" } },
  { id: "g78-xinzhuang", folder: "xinzhuang", grade: 7, title: "皇帝的新装", author: "安徒生",
    blurb: "先当一回老大臣，站进织布间。童话明明是假的，为什么能说出真话？同读哈谢克《黑信》，最后写一篇自己的童话。（七、八年级共用）",
    open: 6, total: 6,
    pic: "xinzhuang/img/cover.webp", picAlt: "一架空空的织布机，旁边椅子上放着王冠和一个空衣架" },
  { id: "g78-xinzhuang", folder: "xinzhuang", grade: 8, title: "皇帝的新装", author: "安徒生",
    blurb: "先当一回老大臣，站进织布间。童话明明是假的，为什么能说出真话？再同读哈谢克《黑信》，比一比两篇的写法。（八年级学三天）",
    open: 3, total: 3,
    pic: "xinzhuang/img/cover.webp", picAlt: "一架空空的织布机，旁边椅子上放着王冠和一个空衣架" },
  { id: "yuedu-g8", folder: "yuedu", grade: 8, title: "课外阅读", author: "老人与海",
    blurb: "读你自己的纸书或 Kindle。每读完一段，回来做一个小测验（随机 5 题，对 4 题算过），再写 60—100 字复述。全班进度一起看：阅读王、阅读新星。",
    open: 7, total: 7, unit: "段",
    pic: "yuedu/img/card.webp", picAlt: "示意画：清晨的海上，一位老渔夫坐在小帆船上，船边的水下有一条大鱼的影子" },
  { id: "g8-xiayutian", folder: "xiayu", grade: 8, title: "下雨天，真好", author: "琦君",
    blurb: "先把全文听一遍，再一颗一颗看她记得的下雨天：母亲、童年的小春、父亲的声音、西湖的笛声。题目说“真好”，为什么读完心里有点酸？每天的笔记卡抄到课本上。",
    open: 3, total: 3,
    pic: "xiayu/img/xy-window.webp", picAlt: "窗玻璃上的雨" },
  { id: "g8-yeyujibei", folder: "yeyu", grade: 8, title: "夜雨寄北", author: "李商隐",
    blurb: "穿过琦君的雨，回到一千多年前巴山的秋夜。李商隐自己讲：她问我哪天回家，我答不出……读懂、背下，再和《下雨天，真好》对读。",
    open: 2, total: 2,
    pic: "yeyu/img/yy-bashan.webp?v=2", picAlt: "示意画：巴山秋夜，雨中一盏烛光" },
  { id: "g8-xiaoshitan", folder: "xiaoshitan", grade: 8, title: "小石潭记", author: "柳宗元",
    blurb: "跟着柳先生，从小丘往西走一百二十步：先听见水声，再砍开竹子看见小潭、潭底的石头、空中游的鱼。第一天读懂、背第2段；后两天看他为什么越坐越冷。",
    open: 3, total: 3,
    /* 11-30：加课堂版。点开时三选一：课堂（学生）、课堂（投屏，老师用）、自学版 */
    chooseLead: "上课时选“课堂”；课后选“自学版”。",
    choose: [
      { label: "课堂 · 学生", folder: "xiaoshitan-ke/xue.html", desc: "上课时用：选自己的名字，跟着投屏作答。" },
      { teacher: true, label: "课堂 · 投屏（老师用）", folder: "xiaoshitan-ke/index.html", desc: "老师在投屏电脑上打开：课前准备、上课、预览审课。" },
      { label: "自学版", folder: "xiaoshitan", desc: "课后自学三天：读懂、背诵、练习题都在这里。" }
    ],
    pic: "xiaoshitan/img/xst-pond.webp?v=2", picAlt: "示意画：竹林环绕的一个清澈小潭" },
  { id: "g8-dushu", folder: "dushu", grade: 8, title: "读书的三种姿势", author: "孙绍振",
    blurb: "读书有三种姿势：躺着读、坐着读、站着读。读懂它，复述它，最后站起来，读孙先生自己。",
    open: 1, total: 1, unit: "课时",
    /* 11-23 老师定：八年级期末前按价值选篇，第四单元“读书妙语”先上这一篇，11/27 一节自学（《读书杂谈》不上，免得一节塞两篇） */
    pic: "dushu/img/scene-study.webp", picAlt: "示意画：一间书房" },
  { id: "g8-kongmeng", folder: "kongmeng", grade: 8, title: "孔孟论学习", author: "《论语》《孟子》",
    blurb: "两千多年前，孔子和孟子怎样谈学习：学的乐趣、学和思、不知为不知、专心和恒心、不尽信书。读懂九则，背下来。",
    open: 1, total: 1, unit: "课时",
    /* 11-23 老师定：12/7 一节，课本十三则课上读九则（都要背），其余四则课后读懂 */
    pic: "kongmeng/img/scene-yard.webp", picAlt: "示意画：院中设席读书" },
  { id: "g8-huangsheng-ke", folder: "huangsheng-ke", grade: 8, title: "黄生借书说", author: "袁枚",
    blurb: "你就是来随园借书的黄生。袁枚把书交给你，开口就说：“书非借不能读也。”这话怪在哪里？他是怎么一步一步说通的？",
    open: 1, total: 1, unit: "课时",
    /* 12-06：一节课堂投屏（例课）。课后作业在“期末复习”第 1 天 */
    chooseLead: "上课时选“课堂”；课后去“期末复习”第 1 天。",
    choose: [
      { label: "课堂 · 学生", folder: "huangsheng-ke/xue.html", desc: "上课时用：选自己的名字，跟着投屏作答。" },
      { teacher: true, label: "课堂 · 投屏（老师用）", folder: "huangsheng-ke/index.html", desc: "老师在投屏电脑上打开：课前准备、上课、预览审课。" },
      { label: "课后：期末复习", folder: "fuxi8", desc: "第 1 天：《黄生借书说》理解题，还有选做的可辩问题和仿写。" }
    ],
    pic: "huangsheng-ke/img/hs-garden.webp", picAlt: "示意画：院中竹席上摊着书" },
  { id: "g8-gushi-ke", folder: "gushi-ke", grade: 8, title: "古诗课", author: "敕勒歌 · 使至塞上 · 凉州词 · 从军行",
    blurb: "两节课，每人用自己的设备，各走各的；走到“小组关”停下，等组员到齐一起讨论，合写一份交上大屏。",
    open: 1, total: 1, unit: "课时",
    /* 12-07 老师定：第 2、3 节古诗课改成“个人设备＋小组讨论”；老师开课后学生在弦歌会自动弹出“进入课堂” */
    chooseLead: "上课时老师开了大屏，弦歌会自动弹出“进入课堂”；也可以在这里选。",
    choose: [
      { label: "第一节 · 学生", folder: "gushi-ke/xue.html?d=1", desc: "《敕勒歌》《使至塞上》" },
      { label: "第二节 · 学生", folder: "gushi-ke/xue.html?d=2", desc: "《凉州词》《从军行》" },
      { teacher: true, label: "大屏 · 第一节（老师用）", folder: "gushi-ke/index.html?d=1", desc: "分组、开始上课、看进度、放行、看各组答案。" },
      { teacher: true, label: "大屏 · 第二节（老师用）", folder: "gushi-ke/index.html?d=2", desc: "同上。" }
    ],
    pic: "yuanye/img/cl-grass.webp", picAlt: "示意画：阴山下的草原" },
  { id: "g8-yuanye", folder: "yuanye", grade: 8, title: "原野放歌", author: "古诗四首",
    blurb: "第五单元的四首诗：《敕勒歌》《使至塞上》《凉州词》《从军行》。天地这么大，人在里面是什么感觉？守在玉门关外的人，心里是豪迈还是悲愤？每天一首，读懂、背下、默写。",
    open: 4, total: 4,
    /* 12-06 老师定：第 2、3 节做成自学；第 1、2 天＝敕勒歌、使至塞上，第 3、4 天＝凉州词、从军行 */
    pic: "yuanye/img/sz-desert.webp", picAlt: "示意画：大漠上一缕直烟，长河上一轮落日" },
  { id: "g8-fuxi-ye", folder: "fuxi8y", grade: 8, title: "期末复习", author: "八年级",
    blurb: "12 月 14 日考试。一页看清考试范围、要背的和答题方法，点一下直接去学过的课里复习。",
    open: 1, total: 1, unit: "页", static: true, pin: true,
    /* 12-11 老师：“仿照九年级请给八年级出复习栏目”。跳转为主，只新写范围、背诵、答题方法 */
    pic: "xiaoshitan/img/xst-fish.webp", picAlt: "示意画：小石潭里的鱼" },
  { id: "g8-fuxi", folder: "fuxi8", grade: 8, title: "期末复习练习", author: "四天",
    blurb: "四天：①《黄生借书说》理解题 ②五首古诗默写 ③文言字词（小石潭记、孔孟九则）④考试范围。错题进错题本，随时回来刷。",
    open: 4, total: 4,
    pic: "fuxi8/img/fx-desk.webp", picAlt: "示意画：书房窗前的书桌" },
  { id: "g8-zhizhu", folder: "zhizhu", grade: 8, title: "蜘蛛", author: "哥尔斯密",
    blurb: "墙角的蜘蛛小八不服气：两百多年前那个英国人写的，哪句是看见的，哪句是猜的？你来当核查员。最后回头看上个单元的蚂蚁。",
    open: 3, total: 3,
    pic: "zhizhu/img/cover.webp", picAlt: "示意画：墙角一张平铺的蛛网，网中间的洞口趴着一只小蜘蛛" },
  { id: "g9-yueyanglou", folder: "yueyanglou", grade: 9, title: "岳阳楼记", author: "范仲淹",
    blurb: "《岳阳楼记》与杜甫《登岳阳楼》。一悲一喜之外，范仲淹想要的是哪一种？",
    open: 8, total: 8, unit: "课时", static: true,   // 独立页面（原课件），不走引擎、不连表格
    /* 点开时二选一（学生）：课堂版＝配合课堂 11 节的课后单机版；自学版＝原来 8 课时的旧课件（folder 不变）。老师点开也二选一：课堂版里能预览、看全班作答。 */
    choose: [
      { label: "课堂版", folder: "yueyanglou-ke", desc: "配合课堂上的 11 节课，课后每次 20 分钟：沉浸剧情、背诵、字词、模拟测验，分数存给老师。" },
      { label: "自学版", folder: "yueyanglou", desc: "原来的 8 课时课件，自己从头读一遍全文和讲解。" }
    ],
    pic: "yueyanglou/img/tower.webp", picAlt: "水墨岳阳楼，城墙上的三层楼阁，远处是洞庭湖与帆船" },
  { id: "g9-zuiweng-zx", folder: "zuiweng", grade: 9, title: "醉翁亭记", author: "欧阳修",
    blurb: "滁州四面是山。一个被贬的太守，为什么满篇都在写“乐”？他乐的到底是什么？",
    open: 4, total: 4, unit: "课时",
    /* 课堂版：课后单机（沉浸剧情《琅琊山的一年》、背诵、字词、测验），引擎 ke/；自学版（11-12 改版）：4 天，剧场式引擎（同《皇帝的新装》《蜘蛛》），山雀领读。id 跟自学版走（首页进度读它）。 */
    choose: [
      { label: "课堂版", folder: "zuiweng-ke", desc: "配合课堂上的 4 节课，课后每次 20 分钟：沉浸剧情、背诵、字词、模拟测验，分数存给老师。" },
      { label: "自学版", folder: "zuiweng", desc: "4 天，跟着一只山雀上琅琊山：镜头推近、一亭四季、逐句翻译、三层乐、找出 21 个“也”，还有仿写和背诵。" }
    ],
    pic: "zuiweng/img/cover.webp", picAlt: "示意画：秋天，琅琊山中泉水上的一座亭子，檐角高高翘起" },
  { id: "g9-dongting", folder: "dongting", grade: 9, title: "洞庭三诗", author: "杜甫 · 孟浩然 · 李白",
    blurb: "《登岳阳楼》与《诗两首》。同一片洞庭湖：一个哭了，一个想过湖没有船，一个要把君山铲平。",
    open: 3, total: 3, unit: "课时",
    choose: [
      { label: "课堂版", folder: "dongting-ke", desc: "配合课堂上的 3 节课，课后每次 20 分钟：沉浸剧情、背诵、字词、模拟测验，分数存给老师。" },
      { label: "自学版", folder: "dongting", desc: "3 个课时：杜甫、孟浩然、李白各一课时，最后三诗比较。" }
    ],
    pic: "dongting/img/cover.webp", picAlt: "示意画：夕阳下的洞庭湖，湖心有君山，远处有帆" },
  { id: "g9-youyyl", folder: "youyyl", grade: 9, title: "游岳阳楼记", author: "袁中道",
    blurb: "明朝人登岳阳楼：上午风平浪静，傍晚风浪大作，他扔下筷子哭了。哭滕子京，还是哭自己？含单元写作“感悟性游记”。",
    open: 4, total: 4, unit: "课时",
    choose: [
      { label: "课堂版", folder: "youyyl-ke", desc: "配合课堂上的 3 节课，课后每次 20 分钟：沉浸剧情、熟读、字词、模拟测验，分数存给老师。" },
      { label: "自学版", folder: "youyyl", desc: "4 个课时：读懂全文、比较《岳阳楼记》，最后写一篇有自己感悟的游记。" }
    ],
    pic: "youyyl/img/cover.webp", picAlt: "示意画：楼上的酒席，窗外洞庭湖风浪大作" },
  { id: "g8-jiangping", folder: "jp8zy", grade: 8, title: "考试讲评", author: "试卷 · 作文",
    blurb: "八年级第一、二单元检测：试卷逐题讲评（先亮答案、红笔批改，再讲怎样答完整）；作文讲评（最好的细节放对位置、结尾不说破、动作替人说话）。课堂投屏，助教点“继续”。",
    open: 5, total: 5, unit: "项", static: true, chooseLead: "选一个：",
    choose: [
      { label: "试卷讲评", folder: "ketang/jp-g8-1.html", desc: "课堂投屏，40 分钟：积累与运用、《绿》、《行是知之始》、仿写；每题先亮答案再讲。" },
      { label: "作文讲评", folder: "ketang/jp-g8-2.html", desc: "课堂投屏，40 分钟：三件事，每件都是看原句 → 回答 → 看示范 → 用铅笔改自己的。" },
      { label: "讲评（续）", folder: "ketang/jp-g8-3.html", desc: "课堂投屏，40 分钟：试卷第8—16题（只对答案、讲方法）＋作文三件事（当堂只改结尾）。" },
      { label: "交作业（学生）", folder: "jp8zy", desc: "课后自己做：抄笔记卡、练笔（扩写细节、拆动作、新结尾）、改作文二稿、练笔总结自查，拍照交作业。" },
      { label: "错别字闯关（学生）", folder: "cuozi", desc: "游戏：每题四个词，先点出藏着的错字，再选出正确的写法。错过的字要在后面再对 3 次，全部清零才过关；错字在纸上写三遍拍照交。全屏玩，中途退出这一局作废。" }
    ] },
  { id: "g9-jiangping", folder: "ketang/jp-g9-1.html", grade: 9, title: "考试讲评", author: "试卷 · 作文",
    blurb: "九上第三单元考试：试卷逐题讲评（先看答案，再讲为什么）；作文讲评（结尾不说破、高潮写慢、别人替你说）。课堂投屏，助教点“继续”。",
    open: 2, total: 2, unit: "节", static: true, chooseLead: "讲哪一个：",
    choose: [
      { label: "试卷讲评", folder: "ketang/jp-g9-1.html", desc: "课堂投屏，40 分钟：先给答案，再逐题讲；现代文阅读讲细。剧本可以在投屏目录里打印。" },
      { label: "作文讲评", folder: "ketang/jp-g9-2.html", desc: "课堂投屏：用同学作文里的句子讲三招，当堂改写。" }
    ] },
  { id: "g9-kule", folder: "kule", grade: 9, title: "最苦与最乐 · 谈生命", author: "梁启超 · 冰心",
    blurb: "人生什么事最苦，什么事最乐？生命又像什么？两位先生，一个讲道理，一个打比方。一节课读完两篇。",
    open: 1, total: 1, unit: "课时",
    /* 11-23 老师定：期末前都上自学课，本篇一节；不再让学生在课堂版/自学版之间选（课堂版 kule-ke 仍在，老师可直接开网址） */
    pic: "kule/img/cover.webp", picAlt: "示意画：春天的江流，两岸桃花" },
  { id: "g9-huibian", folder: "huibian", grade: 9, title: "悔的边缘", author: "刘心武",
    blurb: "地铁站里，一位老人热心给问路的年轻人带路，不知道钱包早被他偷走了。跟着两个人的心一层一层走，停在“悔的边缘”：没有结局，好不好？",
    open: 1, total: 1, unit: "课时",
    pic: "huibian/img/hb-platform.webp", picAlt: "示意画：地铁站台像一只巨大的鱼缸" },
  { id: "g9-maiqi", folder: "maiqi", grade: 9, title: "麦琪的礼物", author: "欧·亨利",
    blurb: "一元八角七，第二天就是圣诞节。德拉卖了长发，吉姆推门进来，死死地盯着她……先听故事，再看两件礼物：作者为什么说这两个“傻孩子”最聪明？",
    open: 2, total: 2,
    /* 12-01：两天课堂版。12-06 加入第 2 天课堂版 */
    chooseLead: "课前作业和课堂在同一个入口；老师开课时，课堂也会自动弹出来。",
    choose: [
      { label: "第1天 · 阅读单与课堂", folder: "maiqi-ke/xue.html", desc: "上课前：在这里做课前阅读单（读第 1–30 段，点疑问句，填三道题）。上课时：老师开课后，这里自动变成课堂。" },
      { teacher: true, label: "课堂第1天 · 投屏（老师用）", folder: "maiqi-ke/index.html", desc: "老师在投屏电脑上打开：课前阅读、分队、上课、预览审课。" },
      { label: "第2天 · 课堂", folder: "maiqi-ke/xue.html?d=2", desc: "上课时：老师开课后，这里自动变成第 2 天的课堂。" },
      { teacher: true, label: "课堂第2天 · 投屏（老师用）", folder: "maiqi-ke/day2.html", desc: "老师在投屏电脑上打开：上课、预览审课。不分队；问人物在课件里。" },
      { label: "自学版", folder: "maiqi", desc: "课后自学与练习。" }
    ],
    pic: "maiqi/img/mq-cover.webp?v=2", picAlt: "示意画：圣诞前夜，煤气灯亮着的旧公寓小窗，篱笆上一只灰白色的猫" },
  { id: "g9-jiayun-ke", folder: "jiayun-ke", grade: 9, title: "贾芸谋差", author: "曹雪芹",
    blurb: "你就是贾府的穷亲戚贾芸，想谋一份差事。求舅舅、遇倪二、见凤姐——每个人嘴上说的，和心里想的，一样吗？",
    open: 2, total: 2, unit: "课时",
    /* 12-09：两课时连上，课堂投屏（全班看大屏）。第五单元“话里有话” */
    chooseLead: "上课时老师开了大屏，弦歌会自动弹出“进入课堂”；也可以在这里选。",
    choose: [
      { label: "第1课时 · 课堂", folder: "jiayun-ke/xue.html", desc: "求舅舅、遇倪二。上课时用：选自己的名字，跟着投屏作答。" },
      { teacher: true, label: "第1课时 · 投屏（老师用）", folder: "jiayun-ke/index.html", desc: "走进贾府 → 宝玉认儿子 → 差事给了芹儿 → 求舅舅 → 遇倪二。" },
      { label: "第2课时 · 课堂", folder: "jiayun-ke/xue.html?d=2", desc: "见凤姐。上课时用：选自己的名字，跟着投屏作答。" },
      { teacher: true, label: "第2课时 · 投屏（老师用）", folder: "jiayun-ke/day2.html", desc: "送礼见凤姐 → 隔窗过招 → 二百两 → 本事还是毛病 → 动笔。" },
      /* 12-11 老师：第2课时只上到“隔窗过招”，剩下的放假完成 */
      { label: "放假作业", folder: "jiayun-ke/zuoye.html", desc: "读完课文最后一段；想一想“本事还是毛病”；写一段不把话说破的对话。" }
    ],
    pic: "jiayun-ke/img/jy-mansion.webp?v=2", picAlt: "示意画：贾府全景" },
  { id: "g9-fuxi", folder: "fuxi9", grade: 9, title: "期末复习", author: "九年级",
    blurb: "重点复习、背诵《岳阳楼记》《醉翁亭记》。一页看清考试范围和答题方法，点一下直接去学过的课里复习。",
    open: 1, total: 1, unit: "页", static: true, pin: true,
    /* 12-09 老师：复习不必复杂，跳转到已有的课就行，不重复做。只新写了考试范围和答题方法 */
    pic: "yueyanglou/img/5b-tower.webp", picAlt: "示意画：洞庭湖边的岳阳楼" }
];
