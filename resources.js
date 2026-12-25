/* 文脉藏阁 · 文史数字资源数据（2026-12 核验） */
window.RESOURCES_DATA = {
  updated: "2026-12",
  categories: [
    { id: "classics", name: "典籍原文", en: "CLASSICS", color: "#d4af5f", desc: "经史子集与诗文全文，读原典的第一入口" },
    { id: "lexicon", name: "字词辞书", en: "LEXICON", color: "#c08be8", desc: "训诂、字典、百科，把字句训释清楚" },
    { id: "geo", name: "历史地理", en: "GEOGRAPHY", color: "#4ec9a0", desc: "政区沿革、标准底图与山川形胜" },
    { id: "academic", name: "学术检索", en: "ACADEMIA", color: "#62a9ec", desc: "期刊、学位论文与开源社科文献" },
    { id: "museum", name: "文博档案", en: "ARCHIVES", color: "#e8604c", desc: "善本、文物、甲骨与数字馆藏" },
    { id: "tools", name: "治学工具", en: "WORKBENCH", color: "#e8b84b", desc: "笔记、文献管理、字体与图谱" }
  ],
  routes: [
    {
      id: "r-classic", name: "考据一篇古文", en: "READ A CLASSIC",
      desc: "从原文到训诂，再到研究综述：一篇古文该这样读透。",
      steps: ["ctext", "guwendao", "guoxue123", "zdic", "ncpssd"]
    },
    {
      id: "r-dynasty", name: "还原一个朝代", en: "RECONSTRUCT AN ERA",
      desc: "纪年、政区、文物、论文四路并进，把一个时代立起来。",
      steps: ["zgbk", "wikipedia", "chgis", "digicol", "cnki"]
    },
    {
      id: "r-map", name: "查一方舆图", en: "TRACE A MAP",
      desc: "历史政区叠合现代底图，再以标准地图校订边界。",
      steps: ["chgis", "tianditu", "bzdt", "earth", "dunhuang"]
    },
    {
      id: "r-workbench", name: "搭个人文史库", en: "BUILD YOUR ATLAS",
      desc: "从双链笔记、文献管理到古籍排版字体，一套趁手的书房。",
      steps: ["obsidian", "obsidian-plugins", "zotero", "anki", "source-han"]
    }
  ],
  items: [
    /* ---------- 典籍原文 ---------- */
    {
      id: "ctext", name: "中国哲学书电子化计划", en: "Chinese Text Project", cat: "classics", tier: 3,
      url: "https://ctext.org/zh", access: "免费开放", tags: ["全文", "校勘", "先秦两汉"],
      brief: "先秦两汉典籍全文数据库，支持按字词、篇章、版本交叉检索。",
      why: "核对原典的第一站。经部、子部与史部早期文献覆盖最扎实，还带英译与异文对照。",
      tip: "站点对自动化抓取有限制，正常浏览器阅读即可；机构订阅可解锁 API。"
    },
    {
      id: "wikisource", name: "维基文库", en: "Wikisource", cat: "classics", tier: 3,
      url: "https://zh.wikisource.org/wiki/%E9%A6%96%E9%A1%B5", access: "免费开放", tags: ["全文", "公有领域", "校对本"],
      brief: "自由图书馆，五百余万篇公有领域文献，含大量古籍与近现代诗文。",
      why: "胜在开放与可校订，许多冷门别集、方志、民国文献只有这里能直接读到全文。",
      tip: "注意区分「校对完成」与「待校对」标记，引用前最好回查影印本。"
    },
    {
      id: "guwendao", name: "古文岛（原古诗文网）", en: "Guwendao", cat: "classics", tier: 3,
      url: "https://www.guwendao.net/", access: "免费开放", tags: ["诗文", "注释", "赏析"],
      brief: "古诗文全文、注释、译文、赏析与名句索引，按朝代作者体裁编排。",
      why: "读单篇名篇最顺手，注释和赏析适合快速入门；原 gushiwen.cn 已跳转至此。",
      tip: "适合做初读与检索，严谨引用仍建议对照 ctext 或中华书局点校本。"
    },
    {
      id: "guoxue123", name: "国学导航", en: "Guoxue Navigation", cat: "classics", tier: 2,
      url: "http://www.guoxue123.com/", access: "免费开放", tags: ["经史子集", "手机友好", "目录式"],
      brief: "按经史子集分类的古典文献在线阅读站，页面极简、手机端友好。",
      why: "没有花哨弹窗，目录结构清楚，适合顺着「十三经」「二十四史」逐卷翻读。",
      tip: "以 http 为主，部分老页面排版朴素，重在内容可达性。"
    },
    {
      id: "shuge", name: "书格", en: "Shuge Digital Library", cat: "classics", tier: 3,
      url: "https://shuge.org/", access: "免费开放", tags: ["善本", "影印", "高清 PDF"],
      brief: "自由开放的数字图书馆，精选古籍善本、字画的高清影印与下载。",
      why: "想看书的「本来面目」就来这里：版式、刻工、题跋、钤印都保留得极好。",
      tip: "资源多为大体积 PDF，下载前看清说明；站点接受捐赠支持。"
    },
    {
      id: "wikipedia", name: "中文维基百科", en: "Wikipedia ZH", cat: "classics", tier: 2,
      url: "https://zh.wikipedia.org/", access: "免费开放", tags: ["词条", "索引", "参考书目"],
      brief: "人物、事件、制度的快速查证入口，条目末尾常附可靠参考书目。",
      why: "最适合作为「第一张地图」：先摸清脉络和名词，再顺着参考文献钻进原始史料。",
      tip: "涉史条目版本差异较大，遇到争议表述请回查条目历史与引用来源。"
    },
    {
      id: "guoxue", name: "国学大师", en: "Guoxue Master", cat: "classics", tier: 1,
      url: "https://www.guoxue.com/", access: "免费·需验证", tags: ["古籍", "辞典", "专题"],
      brief: "老牌国学资料站，含古籍库、字词辞典与书画金石专题。",
      why: "资料面广，查一些冷门典故与人名索引时偶有奇效。",
      tip: "进站有人机验证，属正常防护；作为补充源使用即可。"
    },

    /* ---------- 字词辞书 ---------- */
    {
      id: "zdic", name: "汉典", en: "ZDIC", cat: "lexicon", tier: 3,
      url: "https://www.zdic.net/", access: "免费开放", tags: ["字典", "说文", "康熙"],
      brief: "汉字字形、读音、释义与《说文解字》《康熙字典》引证一站式查询。",
      why: "读古文遇到一字不确定，先查汉典；字源、异体、古义给得又快又全。",
      tip: "站内还有「中国历史朝代公元对照简表」，做时间轴时很实用。"
    },
    {
      id: "zgbk", name: "中国大百科全书（中国百科网）", en: "Encyclopedia of China", cat: "lexicon", tier: 3,
      url: "https://www.zgbk.com/", access: "免费开放", tags: ["百科", "权威", "历史学"],
      brief: "《中国大百科全书》网络版，历史学、文学、语言文字等学科条目权威可引。",
      why: "比通用百科更适合做严肃引用，人物生卒、制度定义、学派脉络都有定本式表述。",
      tip: "条目偏学术，适合用来给笔记里的关键概念「定名」。"
    },
    {
      id: "wiktionary", name: "维基词典", en: "Wiktionary ZH", cat: "lexicon", tier: 1,
      url: "https://zh.wiktionary.org/", access: "免费开放", tags: ["词义", "古音", "多语"],
      brief: "开放词典，收古汉语词义、方言读音与多月字对照。",
      why: "查一字在不同时代的音义流变，或需要日韩越汉字对照时特别顺手。",
      tip: "与维基文库同属维基媒体，可联动查证。"
    },
    {
      id: "cnki-tools", name: "汉语大词典 · 康熙字典（知网工具书）", en: "CNKI Reference", cat: "lexicon", tier: 2,
      url: "https://www.cnki.net/", access: "机构权限", tags: ["工具书", "辞典", "校勘"],
      brief: "知网工具书总库收录《汉语大词典》《康熙字典》及商务印书馆精品辞书。",
      why: "需要辞书级权威义项与书证时，这里比免费字典更完备。",
      tip: "通常需学校或图书馆机构账号，个人可按篇购买。"
    },

    /* ---------- 历史地理 ---------- */
    {
      id: "chgis", name: "CHGIS 中国历史地理信息系统", en: "China Historical GIS", cat: "geo", tier: 3,
      url: "https://chgis.fas.harvard.edu/", access: "免费开放", tags: ["政区", "地名", "GIS 数据"],
      brief: "哈佛与复旦合作项目，免费提供历代地名与行政区的时空数据库。",
      why: "把「某年某县属某郡」变成可计算、可制图的数据，做历史地图的底层骨架。",
      tip: "页面朴素但数据极硬核，可下载 Shapefile 等格式导入 QGIS。"
    },
    {
      id: "bzdt", name: "标准地图服务系统", en: "Standard Map Service", cat: "geo", tier: 3,
      url: "https://bzdt.ch.mnr.gov.cn/", access: "免费开放", tags: ["标准底图", "审图号", "规范"],
      brief: "自然资源部官方标准地图下载，含中国全图、世界地图与分省底图。",
      why: "任何对外发布的地图配图都该以它为底，自带审图号，合规又省心。",
      tip: "下载时留意审图号与适用范围，使用时不得擅自改动国界。"
    },
    {
      id: "tianditu", name: "天地图", en: "Tianditu", cat: "geo", tier: 2,
      url: "https://www.tianditu.gov.cn/", access: "免费·需注册", tags: ["在线地图", "影像", "底图"],
      brief: "国家地理信息公共服务平台，提供矢量、影像与地形在线地图服务。",
      why: "把历史政区叠到现代山川与地形上，一眼看懂「为什么城池建在这里」。",
      tip: "开发者调用需申请 Key，普通浏览可直接使用。"
    },
    {
      id: "earth", name: "Google Earth", en: "Google Earth", cat: "geo", tier: 2,
      url: "https://earth.google.com/", access: "免费开放", tags: ["卫星", "地形", "三维"],
      brief: "全球卫星影像与三维地形，可叠加历史路线与古地图做空间对照。",
      why: "看关隘、古道、河谷、城址的地貌关系，比任何平面地图都直观。",
      tip: "国内访问不稳定，建议与天地图、标准地图配合备用。"
    },

    /* ---------- 学术检索 ---------- */
    {
      id: "ncpssd", name: "国家哲学社会科学文献中心", en: "NCPSSD", cat: "academic", tier: 3,
      url: "https://www.ncpssd.cn/", access: "免费开放", tags: ["公益", "期刊", "古籍"],
      brief: "国家级公益学术库，社科期刊、古籍、集刊与外文图书免费在线阅读下载。",
      why: "个人文史研究者的头号福利：不用机构账号就能下《历史研究》《近代史研究》等核心刊。",
      tip: "含「古籍」频道与「历史地理」分类表，注册后体验更完整。"
    },
    {
      id: "cnki", name: "中国知网", en: "CNKI", cat: "academic", tier: 3,
      url: "https://www.cnki.net/", access: "部分付费", tags: ["期刊", "学位论文", "引文"],
      brief: "中文学术文献总库，覆盖期刊、硕博论文、报纸、年鉴与方志。",
      why: "查某位人物、某场战役的既有研究成果，知网的引文网络仍是国内最全的入口。",
      tip: "善用「参考文献」顺藤摸瓜；无机构权限时可用国家哲社文献中心替代。"
    },
    {
      id: "wanfang", name: "万方数据", en: "Wanfang Data", cat: "academic", tier: 2,
      url: "https://www.wanfangdata.com.cn/", access: "部分付费", tags: ["期刊", "学位论文", "地方志"],
      brief: "综合学术数据库，学位论文与部分地方文献、法律法规收藏有特色。",
      why: "与知网互补，某些地方史、近现代史料论文在万方反而更好找。",
      tip: "不少高校同时订阅知网与万方，可两边交叉检索。"
    },
    {
      id: "cqvip", name: "维普", en: "CQVIP", cat: "academic", tier: 1,
      url: "https://www.cqvip.com/", access: "部分付费", tags: ["期刊", "中文科技"],
      brief: "中文期刊数据库，覆盖大量社科与综合类期刊。",
      why: "做文献查全率补漏时的第三道检索，偶尔能捞到前两家没有的篇目。",
      tip: "作为补充源，不必作为主入口。"
    },
    {
      id: "scholar", name: "Google Scholar", en: "Google Scholar", cat: "academic", tier: 2,
      url: "https://scholar.google.com/", access: "免费开放", tags: ["引文", "外文学术", "追溯"],
      brief: "全球学术检索，看引用次数、追溯经典论文与海外汉学研究。",
      why: "想知道一个题目在国际学界被怎么讨论，从这里起步最快。",
      tip: "国内访问受限，可配合 Semantic Scholar / JSTOR 使用。"
    },
    {
      id: "jstor", name: "JSTOR", en: "JSTOR", cat: "academic", tier: 2,
      url: "https://www.jstor.org/", access: "部分开放", tags: ["过刊", "海外汉学", "原始文献"],
      brief: "人文社科过刊与原始文献库，大量早期汉学、历史学期刊已开放阅读。",
      why: "查民国以来海外中国研究的脉络，JSTOR 的过刊回溯无可替代。",
      tip: "免费账号每月有一定量免费阅读额度，优先挑高相关文献。"
    },
    {
      id: "cssn", name: "中国社会科学网", en: "CSSN", cat: "academic", tier: 1,
      url: "https://www.cssn.cn/", access: "免费开放", tags: ["社科资讯", "专题", "学人"],
      brief: "中国社会科学院主办的学术门户，含学科频道、专题与学者访谈。",
      why: "跟进学界动态与争论比数据库快，适合作为「今天读什么」的入口。",
      tip: "文章质量参差，优先看各学科频道首发与转载自顶刊的内容。"
    },

    /* ---------- 文博档案 ---------- */
    {
      id: "digicol", name: "故宫博物院数字文物库", en: "Digital Collection · Palace Museum", cat: "museum", tier: 3,
      url: "https://digicol.dpm.org.cn/", access: "免费开放", tags: ["高清文物", "甲骨文", "专题"],
      brief: "故宫藏品高清影像与专题库，可按年代、分类、颜色检索。",
      why: "看器物、书画、铭文的细节，比任何文字描述都准确；还设殷墟甲骨文、古文字专题。",
      tip: "「藏品总目」与「古文字数字平台」是两个隐藏入口，值得单独收藏。"
    },
    {
      id: "chnmuseum", name: "中国国家博物馆", en: "National Museum of China", cat: "museum", tier: 3,
      url: "https://www.chnmuseum.cn/", access: "免费开放", tags: ["藏品总目", "古代中国", "展讯"],
      brief: "国博官网，含藏品总目、「古代中国」常设展数字展厅与各时期专题展。",
      why: "从后母戊鼎到溥仪退位诏书，一条「古代中国」展线就是实物版通史。",
      tip: "「藏品」→「藏品总目」可按朝代逐件查，配展览说明一起看效果最好。"
    },
    {
      id: "nlc-read", name: "中华古籍资源库 · 读者云门户", en: "NLC Digital Library", cat: "museum", tier: 3,
      url: "https://read.nlc.cn/", access: "免费·需注册", tags: ["古籍", "方志", "甲骨", "民国"],
      brief: "国家图书馆数字化资源总入口，含 2 万余部数字古籍、方志、拓片与民国文献。",
      why: "找善本影印、清代方志、民国报刊与甲骨拓片，这是国内最权威的公开库之一。",
      tip: "部分资源需馆内或读者卡权限，注册后先试「古籍」「民国」两个频道。"
    },
    {
      id: "dunhuang", name: "数字敦煌", en: "Digital Dunhuang", cat: "museum", tier: 3,
      url: "https://www.e-dunhuang.com/", access: "免费开放", tags: ["洞窟全景", "壁画", "开放素材"],
      brief: "敦煌研究院出品，洞窟虚拟漫游、壁画高清与开放素材库。",
      why: "足不出户进莫高窟看壁画与彩塑，还能顺带查敦煌学研究文献库。",
      tip: "「开放素材库」可供非商业学习与创作，注意署名与授权范围。"
    },
    {
      id: "ncha", name: "国家文物局", en: "National Cultural Heritage Administration", cat: "museum", tier: 2,
      url: "https://www.ncha.gov.cn/", access: "免费开放", tags: ["考古简报", "法规", "公告"],
      brief: "官方文博主管站点，发布考古发现、文物保护政策与年度抽查报告。",
      why: "想追最新考古发现、确认出土文物与年代，看官方一手通报最可靠。",
      tip: "重大考古成果常以「考古中国」系列发布，可按关键词站内检索。"
    },
    {
      id: "nlc", name: "中国国家图书馆", en: "National Library of China", cat: "museum", tier: 1,
      url: "https://www.nlc.cn/", access: "免费开放", tags: ["馆藏目录", "数字资源", "展览"],
      brief: "国图主站，馆藏目录检索、数字资源总览与线上讲座展览。",
      why: "查某本书有没有馆藏、有哪些版本，再从目录跳进读者云门户读全文。",
      tip: "与 read.nlc.cn 配合使用，一个找目录、一个读原文。"
    },
    {
      id: "dpm", name: "故宫博物院官网", en: "Palace Museum", cat: "museum", tier: 1,
      url: "https://www.dpm.org.cn/", access: "免费开放", tags: ["展览", "学术", "院刊"],
      brief: "故宫主站，展览档案、故宫学研究与藏品总目入口。",
      why: "配合数字文物库看策展叙事，理解一件文物在宫殿与制度中的原位。",
      tip: "官网与 digicol.dpm.org.cn 互为表里，可一起收藏。"
    },

    /* ---------- 治学工具 ---------- */
    {
      id: "obsidian", name: "Obsidian", en: "Obsidian", cat: "tools", tier: 3,
      url: "https://obsidian.md/", access: "免费·个人可用", tags: ["双链笔记", "图谱", "本地 Markdown"],
      brief: "本地 Markdown 双链笔记，关系图谱与 Canvas 白板，个人知识库首选。",
      why: "「华夏史脉」这套系统的原型就在 Obsidian 里长出来：事件、人物、名篇互相锚定。",
      tip: "个人非商业使用免费；多设备同步可选官方 Sync 或自选网盘。"
    },
    {
      id: "obsidian-plugins", name: "Obsidian 社区插件目录", en: "Community Plugins", cat: "tools", tier: 2,
      url: "https://obsidian.md/plugins", access: "免费开放", tags: ["插件", "时间线", "图谱"],
      brief: "官方社区插件索引，涵盖 Dataview、Excalidraw、Templater、日历与图谱增强。",
      why: "把纯笔记改造成「历史数据库 + 可视化工作台」的武器库。",
      tip: "装插件前看最近更新日期与维护状态，避免依赖停更项目。"
    },
    {
      id: "zotero", name: "Zotero", en: "Zotero", cat: "tools", tier: 3,
      url: "https://www.zotero.org/", access: "免费开源", tags: ["文献管理", "引文", "PDF 批注"],
      brief: "开源文献管理工具，抓取网页与数据库元数据、管理 PDF 并自动生成参考文献。",
      why: "读论文做批注、写笔记时一键插入规范引文，长期积累不会乱。",
      tip: "搭配 Better BibTeX 插件与 Obsidian 联动，学术笔记体验会质的提升。"
    },
    {
      id: "anki", name: "Anki", en: "Anki", cat: "tools", tier: 2,
      url: "https://apps.ankiweb.net/", access: "免费开源", tags: ["间隔重复", "记忆卡", "年代"],
      brief: "间隔重复记忆卡工具，适合年号、人物、官职、名篇字句的长久记忆。",
      why: "「看过」和「记得」之间差一套复习机制，Anki 就是把历史事实钉进脑子里的钉子。",
      tip: "卡片要短、一次只问一个点；可从本系统的自测演武场导出题目制作。"
    },
    {
      id: "source-han", name: "思源宋体", en: "Source Han Serif", cat: "tools", tier: 2,
      url: "https://github.com/adobe-fonts/source-han-serif", access: "免费开源", tags: ["字体", "古籍排版", "多字重"],
      brief: "Adobe 与 Google 联合开发的开源泛 CJK 宋体，七档字重、收字完备。",
      why: "做历史页面与典籍排版时，宋体的书卷气是黑体给不了的；本页面标题亦用宋体。",
      tip: "Github 仓库可下载 OTF/子集版本；商用亦遵循 SIL OFL 许可。"
    },
    {
      id: "noto-cjk", name: "Noto CJK", en: "Noto CJK Fonts", cat: "tools", tier: 1,
      url: "https://github.com/notofonts/noto-cjk", access: "免费开源", tags: ["字体", "黑体", "异体字"],
      brief: "覆盖中日韩的开源黑体家族，含简繁、日文字形与大量扩展汉字。",
      why: "遇到生僻人名、地名不显示豆腐块时，换 Noto CJK 基本都能救回来。",
      tip: "与思源宋体搭配使用：正文黑体、标题与引文宋体。"
    },
    {
      id: "excalidraw", name: "Excalidraw", en: "Excalidraw", cat: "tools", tier: 2,
      url: "https://excalidraw.com/", access: "免费开源", tags: ["手绘图", "关系图", "白板"],
      brief: "手绘风格在线白板，画人物关系、战役态势与制度流程都很顺手。",
      why: "手绘质感天然适合历史笔记，比规整流程图更有「笺注」味道。",
      tip: "可导出 SVG / PNG 嵌入 Obsidian，也可离线使用。"
    },
    {
      id: "mermaid", name: "Mermaid Live", en: "Mermaid Live Editor", cat: "tools", tier: 1,
      url: "https://mermaid.live/", access: "免费开放", tags: ["代码制图", "时序", "流程图"],
      brief: "用几行文本生成流程图、时序图、甘特图与状态图。",
      why: "梳理朝代更迭、事件因果链时，代码化图表改起来比拖框快得多。",
      tip: "Obsidian 原生支持 Mermaid 代码块，写好直接渲染进笔记。"
    },
    {
      id: "diagrams", name: "diagrams.net", en: "draw.io", cat: "tools", tier: 1,
      url: "https://app.diagrams.net/", access: "免费开源", tags: ["关系图", "时间线", "离线"],
      brief: "功能完整的免费绘图工具，支持本地保存、离线桌面版与多种导出格式。",
      why: "需要画精细的疆域变迁或复杂谱系图时，比轻量白板更可控。",
      tip: "图可存为 PNG/SVG 直接嵌入 Markdown，避免外链失效。"
    },
    {
      id: "obsidian-forum", name: "Obsidian 官方论坛", en: "Obsidian Forum", cat: "tools", tier: 1,
      url: "https://forum.obsidian.md/", access: "免费开放", tags: ["玩法", "模板", "答疑"],
      brief: "全球用户交流插件、图谱玩法、CSS 片段与工作流的地方。",
      why: "想找「时间线 + 关系图谱」类灵感，这里的 Share & Showcase 版块是宝库。",
      tip: "搜索时加关键词 graph / timeline / CSS snippet，命中率更高。"
    }
  ]
};
