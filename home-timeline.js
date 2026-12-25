/* 华夏史脉 · 首页公元纪年主轴（原生 JS，离线可用）
   主轴 = 公元纪年；彩色带 = 朝代；星点 = 精选重大节点。
   滚轮缩放 / 拖动平移 / 点击节点平滑定位 + 聚焦卡 / 领域分层 / 搜索定位。 */
(function () {
  "use strict";

  var ERA = window.ERA_DATA || { packs: {}, meta: [] };
  var META = (ERA.meta || []).slice();
  var PACKS = ERA.packs || {};

  var MIN_YEAR = -2080, MAX_YEAR = 2026;
  var PAD = 64, H = 520, AXIS_Y = 260;
  var MIN_PX = 0.25, MAX_PX = 34;

  // 领域 → 纵向轨道（相对主轴）；上 = 权力与冲突，下 = 创造与生计
  var LANES = {
    "军事": -116, "政治": -70, "制度": -70,
    "经济": 70, "文化": 116, "科技": 116
  };
  var GCOLOR = {
    "军事": "#e8604c", "政治": "#e8b84b", "制度": "#d9a24a",
    "经济": "#4ec9a0", "文化": "#c08be8", "科技": "#62a9ec"
  };
  var GNAME = {
    "军事": "战争", "政治": "政治", "制度": "制度",
    "经济": "经济", "文化": "文化", "科技": "科技"
  };
  var GRP = {
    "军事": ["军事"], "政治": ["政治", "外交"], "制度": ["制度"],
    "经济": ["经济"], "文化": ["文化", "艺术"], "科技": ["科技"]
  };
  var GROUPS = ["军事", "政治", "制度", "经济", "文化", "科技"];
  var TARGET = { "军事": .22, "政治": .19, "制度": .16, "经济": .16, "文化": .16, "科技": .11 };
  var QUOTA = {
    xia: 5, shang: 7, xizhou: 7, chunqiu: 8,
    zhanguo: 12, qin: 8, xihan: 9, xin: 4, donghan: 9, sanguo: 14,
    xijin: 5, dongjin: 5, nanbei: 6, sui: 7, tang: 11, wudai: 4,
    beisong: 8, nansong: 8, yuan: 7, ming: 11, qing: 12,
    minguo: 15, xinzhongguo: 17
  };
  // 各朝标志性节点：命中即优先入选（顺序即权重）
  var CORE = {
    xia: ["禹建立夏朝", "大禹治水", "启继承王位", "少康中兴", "商汤灭夏与鸣条之战", "二里头文化"],
    shang: ["商汤建商", "盘庚迁殷", "武丁盛世", "妇好", "甲骨文", "青铜文明", "牧野之战", "商末政治腐败"],
    xizhou: ["武王伐纣", "周公摄政", "分封制", "宗法制", "礼乐制度", "井田制", "国人暴动", "共和行政", "宣王中兴", "犬戎破镐京"],
    chunqiu: ["平王东迁", "齐桓公称霸", "管仲改革", "城濮之战", "问鼎中原", "卧薪尝胆", "子产铸刑书", "孔子创儒", "老子著道德经"],
    zhanguo: ["三家分晋", "李悝变法", "吴起变法", "商鞅变法", "胡服骑射", "长平之战", "秦灭六国", "都江堰", "百家争鸣", "庄子", "韩非", "屈原", "甘德石申", "扁鹊"],
    qin: ["秦统一称帝", "郡县制", "统一度量衡", "书同文", "焚书坑儒", "陈胜吴广", "巨鹿之战", "刘邦入关", "秦长城"],
    xihan: ["刘邦称帝", "七国之乱", "推恩令", "张骞", "丝绸之路", "盐铁官营", "史记", "太学", "九章算术", "王莽篡汉"],
    xin: ["王莽篡汉建新", "五均六筦", "绿林", "赤眉", "昆阳"],
    donghan: ["东汉建立", "光武中兴", "度田令", "班固", "蔡伦", "张衡", "说文解字", "黄巾起义", "党锢"],
    sanguo: ["许下屯田", "官渡之战", "隆中对", "赤壁之战", "建安七子", "伤寒杂病", "出师表", "夷陵之战", "北伐", "曹丕称帝", "刘备称帝", "孙权称帝", "孙吴开发江南", "高平陵之变"],
    xijin: ["西晋建立", "八王之乱", "永嘉之乱", "占田制", "裴秀", "竹林七贤"],
    dongjin: ["东晋建立", "王羲之", "淝水之战", "北府兵", "刘裕"],
    nanbei: ["统一北方", "祖冲之", "均田制", "文心雕龙", "孝文帝改革", "水经注", "府兵制"],
    sui: ["隋朝建立", "隋灭陈", "均田", "赵州桥", "科举", "大运河"],
    tang: ["唐朝建立", "玄武门", "贞观之治", "玄奘", "开元盛世", "唐诗", "怛罗斯", "安史之乱", "两税法", "藩镇", "僧一行"],
    wudai: ["朱温", "吴越", "李煜", "后周世宗"],
    beisong: ["陈桥兵变", "澶渊之盟", "交子", "毕昇", "庆历新政", "王安石变法", "资治通鉴", "清明上河图", "靖康之变"],
    nansong: ["南宋建立", "海外贸易", "黄天荡", "岳飞", "朱熹", "陆游", "襄阳之战", "崖山"],
    yuan: ["蒙古帝国", "元曲", "元朝建立", "行省制度", "马可波罗", "纸币", "黄道婆"],
    ming: ["明朝建立", "废丞相", "郑和下西洋", "永乐大典", "土木堡", "戚继光", "张居正", "天工开物", "努尔哈赤", "李自成"],
    qing: ["清军入关", "康乾盛世", "郑成功", "文字狱", "摊丁入亩", "军机处", "红楼梦", "四库全书", "鸦片战争", "洋务运动", "甲午战争", "戊戌变法", "辛亥革命"],
    minguo: ["中华民国临时政府成立", "清帝退位与帝制终结", "新文化运动兴起", "五四运动", "中国共产党成立", "北伐战争", "南昌起义", "秋收起义与井冈山根据地", "九一八事变", "红军长征", "遵义会议", "西安事变", "七七事变与全面抗战", "南京大屠杀", "台儿庄大捷", "抗战胜利与台湾光复", "重庆谈判与双十协定", "渡江战役与南京解放"],
    xinzhongguo: ["中华人民共和国开国大典", "西藏和平解放", "抗美援朝", "土地改革法颁布", "第一届全国人大与五四宪法", "三大改造完成与社会主义制度建立", "两弹一星与航天奠基", "第一颗原子弹爆炸成功", "文化大革命", "恢复联合国合法席位", "尼克松访华与中美关系正常化", "十一届三中全会与改革开放", "经济特区设立", "邓小平南方谈话", "社会主义市场经济体制确立", "香港回归祖国", "澳门回归祖国", "加入世界贸易组织", "神舟五号载人飞行成功", "北京奥运会成功举办", "脱贫攻坚全面胜利与全面建成小康社会", "中国空间站建成", "一带一路倡议提出", "国产大飞机商业首航"]
  };

  var W = 1000;
  var viewStart = MIN_YEAR, pxPerYear = 0.35;
  var targetStart = MIN_YEAR, targetPx = 0.35, animating = false, lastInputT = 0;
  var ready = false, fullView = true, dragging = false, dragged = false;
  var dragX = 0, mouseX = -1, mouseY = -1, cursorYear = null, lastHovKey = "";
  var events = [], eraLayout = [], visible = [];
  var focus = null, activeGroup = "全部";
  var stage, svg, tip, searchBox, searchList, focusCard;

  function byId(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function yearLabel(y) { return y < 0 ? "前" + (-y) : String(y); }
  function tickLabel(y) { return y < 0 ? "前" + (-y) + "年" : y + "年"; }
  function yearFull(y) { return y < 0 ? "公元前 " + (-y) + " 年" : "公元 " + y + " 年"; }
  function xOf(y) { return PAD + (y - viewStart) * pxPerYear; }
  function yearAt(px) { return viewStart + (px - PAD) / pxPerYear; }
  function spanYears() { return (W - 2 * PAD) / pxPerYear; }
  function groupOf(e) {
    for (var g in GRP) if (GRP[g].indexOf(e.domain) >= 0) return g;
    return "政治";
  }
  function gcolor(g) { return GCOLOR[g] || "#b9a37a"; }
  function gname(g) { return GNAME[g] || g; }

  /* ---------- 重大节点精选 ---------- */
  function coreRank(e, keys) {
    for (var i = 0; i < keys.length; i++) if (e.title.indexOf(keys[i]) >= 0) return keys.length - i;
    return 0;
  }
  function core(t) {
    return String(t || "").replace(/[·、，：].*$/, "").replace(/与.+$/, "").trim();
  }
  function weight(e) {
    var t = e.title || "", c = e.category || "", s = e.significance || "";
    var v = 0;
    if (/统一|灭亡|建国|建立|称帝|开国|篡|入关|复国/.test(t)) v += 6;
    if (/之战|之役|战役|起义|革命|叛乱|之乱|之变/.test(t)) v += 5;
    if (/变法|改革|新政|改制|废|设|制度|令|制|科举/.test(t)) v += 5;
    if (/发明|著|修|建|凿|开|编|成书|运河|长城/.test(t)) v += 4;
    if (/贸易|货币|税|赋|田|市|商|经济/.test(t)) v += 3;
    if (/诗|文|赋|史|经|学|艺术|画|书/.test(t)) v += 2;
    if (/战役|起义|叛乱|政变/.test(c)) v += 3;
    if (/改革|制度|经济制度|经济改革|政权建立|政权更替/.test(c)) v += 3;
    if (/科技|工程|科技著作/.test(c)) v += 2;
    v += Math.min(4, (e.effect || []).length);
    v += Math.min(3, Math.floor((e.people || []).length / 2));
    if (/标志|开创|首次|第一|转折|奠定|促进|推动|改变|决定/.test(s)) v += 2;
    var g = groupOf(e);
    if (g === "文化" || g === "科技") v += 2;
    return v;
  }
  function dedupe(list) {
    var out = [];
    list.forEach(function (e) {
      var c = core(e.title);
      var dup = out.some(function (o) {
        if (core(o.title) === c) return true;
        if (Math.abs(o.year - e.year) <= 4 && o.title.indexOf(c) >= 0) return true;
        if (Math.abs(o.year - e.year) <= 4 && e.title.indexOf(core(o.title)) >= 0) return true;
        return false;
      });
      if (!dup) out.push(e);
    });
    return out;
  }

  function buildEvents() {
    var used = {}, coreSet = {}, all = [];
    META.forEach(function (m) {
      if (m.flag === "soon") return;
      var keys = CORE[m.key] || [];
      var raw = (PACKS[m.key].events || []).filter(function (e) { return !used[e.title]; });
      raw.forEach(function (e) {
        e._w = weight(e);
        e._g = groupOf(e);
        e._core = coreRank(e, keys);
      });
      var pool = dedupe(raw.filter(function (e) { return e._w >= 7 || e._core; })
        .sort(function (a, b) { return (b._core - a._core) || (b._w - a._w); }));
      var quota = QUOTA[m.key] || 5;
      var picked = [], yearCount = {}, groupCount = {};

      function add(e) {
        picked.push(e);
        yearCount[e.year] = (yearCount[e.year] || 0) + 1;
        groupCount[e._g] = (groupCount[e._g] || 0) + 1;
      }
      // 每个领域保底一个代表，确保文化/科技/经济不断档
      GROUPS.forEach(function (g) {
        var list = pool.filter(function (e) { return e._g === g; });
        if (!list.length) return;
        var best = list.filter(function (e) { return e._core; })[0] || list[0];
        if ((yearCount[best.year] || 0) < 3) add(best);
      });
      // 核心节点优先填充至配额一半
      pool.forEach(function (e) {
        if (picked.length < Math.ceil(quota * .5) && e._core && picked.indexOf(e) < 0 && (yearCount[e.year] || 0) < 3) add(e);
      });
      function take(g, n) {
        var got = 0;
        for (var i = 0; i < pool.length && got < n && picked.length < quota; i++) {
          var e = pool[i];
          if (e._g !== g || picked.indexOf(e) >= 0) continue;
          if ((yearCount[e.year] || 0) >= 2) continue;
          add(e); got++;
        }
        return got;
      }
      GROUPS.forEach(function (g) { take(g, Math.max(1, Math.round(quota * TARGET[g]))); });
      var guard = 0;
      while (picked.length < quota && guard++ < 100) {
        var gs = GROUPS.slice().sort(function (a, b) {
          return (groupCount[a] || 0) / TARGET[a] - (groupCount[b] || 0) / TARGET[b];
        });
        if (!take(gs[0], 1)) break;
      }
      picked.sort(function (a, b) { return a.year - b.year; });
      picked.forEach(function (e) {
        used[e.title] = 1;
        coreSet[m.key + "|" + e.title] = true;
      });
    });
    // 第二遍：全量事件入库并分层。
    // tier1 = 核心精选（全景显示）；tier2 = 标志性事件（中等缩放显示）；
    // tier3 = 其余事件（深度缩放显示）。所有层都带完整字段，供搜索/详情使用。
    META.forEach(function (m) {
      if (m.flag === "soon") return;
      (PACKS[m.key].events || []).forEach(function (e) {
        var w = weight(e);
        var isCore = !!coreSet[m.key + "|" + e.title];
        var tier = isCore ? 1 : (w >= 7 || coreRank(e, CORE[m.key] || []) ? 2 : 3);
        all.push({
          title: e.title, year: e.year, end_year: e.end_year, era: m.name, key: m.key,
          domain: e.domain, group: groupOf(e), category: e.category, location: e.location,
          people: e.people || [], cause: e.cause || [], effect: e.effect || [],
          hook: e.hook || "", significance: e.significance || "", body: e.body || "",
          source: e.source || "", idioms: e.idioms || [], star: isCore,
          weight: w, tier: tier,
          file: e.file || "", id: e.id || ""
        });
      });
    });
    events = all.sort(function (a, b) { return a.year - b.year; });
    buildPersonIndex();
  }

  // 人物索引：人物名 → 相关事件（跨全量），供搜索定位
  var personIndex = {};
  function buildPersonIndex() {
    personIndex = {};
    events.forEach(function (e) {
      (e.people || []).forEach(function (p) {
        if (!personIndex[p]) personIndex[p] = [];
        if (personIndex[p].indexOf(e) < 0) personIndex[p].push(e);
      });
    });
    Object.keys(personIndex).forEach(function (p) {
      personIndex[p].sort(function (a, b) { return a.year - b.year; });
    });
  }

  function buildLayout() {
    var sorted = META.slice().sort(function (a, b) { return a.start - b.start; });
    var lastTrack = 0, lastEnd = -1e9;
    eraLayout = sorted.map(function (m) {
      var track = (m.start < lastEnd) ? (1 - lastTrack) : lastTrack;
      lastTrack = track; lastEnd = Math.max(lastEnd, m.end);
      return { meta: m, track: track };
    });
  }

  /* ---------- 绘制 ---------- */
  function tickStep() {
    var steps = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];
    for (var i = 0; i < steps.length; i++) if (steps[i] * pxPerYear >= 66) return steps[i];
    return 1000;
  }
  function eraTrack(key) {
    var lay = eraLayout.filter(function (it) { return it.meta.key === key; })[0];
    return lay ? (lay.track ? AXIS_Y + 34 : AXIS_Y - 34) : AXIS_Y;
  }

  function draw() {
    if (!ready || !svg) return;
    var step = tickStep(), last = viewStart + spanYears();
    var h = "";

    h += '<defs>' +
      '<linearGradient id="ht-axis-g" x1="0" x2="1"><stop offset="0" stop-color="var(--gold)" stop-opacity="0"/>' +
      '<stop offset=".1" stop-color="var(--gold)" stop-opacity=".8"/><stop offset=".9" stop-color="var(--gold)" stop-opacity=".8"/>' +
      '<stop offset="1" stop-color="var(--gold)" stop-opacity="0"/></linearGradient>' +
      '<clipPath id="ht-clip"><rect x="0" y="0" width="' + W + '" height="' + H + '"/></clipPath></defs>';
    h += '<g id="ht-world" clip-path="url(#ht-clip)">';

    // 领域泳道（同轨领域合并标注）
    var LANE_LABELS = [
      { g: "军事", text: "战争" },
      { g: "政治", text: "政治 · 制度" },
      { g: "经济", text: "经济" },
      { g: "文化", text: "文化 · 科技" }
    ];
    LANE_LABELS.forEach(function (item) {
      var y = AXIS_Y + LANES[item.g];
      h += '<line x1="0" y1="' + y + '" x2="' + W + '" y2="' + y + '" stroke="' + gcolor(item.g) +
        '" stroke-opacity=".13" stroke-width="1" stroke-dasharray="2 7"/>';
      if (pxPerYear > 0.45) {
        h += '<text x="8" y="' + (y - 7) + '" class="ht-lane" style="fill:' + gcolor(item.g) + '">' + item.text + '</text>';
      }
    });

    // 年份网格
    var first = Math.floor(viewStart / step) * step;
    for (var y = first; y <= last + step; y += step) {
      var x = xOf(y);
      if (x < -60 || x > W + 60) continue;
      var zero = y === 0;
      h += '<line x1="' + x.toFixed(1) + '" y1="46" x2="' + x.toFixed(1) + '" y2="' + (H - 34) +
        '" stroke="' + (zero ? 'var(--gold)' : 'var(--border)') + '" stroke-opacity="' + (zero ? '.6' : '.26') +
        '" stroke-width="' + (zero ? 1.5 : 1) + '"' + (zero ? '' : ' stroke-dasharray="2 6"') + '/>';
      h += '<text x="' + (x + 5).toFixed(1) + '" y="' + (AXIS_Y + 5) + '" class="ht-tick' + (zero ? ' zero' : '') + '">' + esc(tickLabel(y)) + '</text>';
    }

    // 朝代带
    var current = (window.HistoryApp && window.HistoryApp.currentEra) || "sanguo";
    eraLayout.forEach(function (item) {
      var m = item.meta, x1 = xOf(m.start), x2 = xOf(m.end);
      var w = Math.max(7, x2 - x1);
      if (x1 > W + 20 || x2 < -20) return;
      var by = eraTrack(m.key) - 12;
      var cls = "ht-band" + (m.flag === "soon" ? " soon" : "") + (m.key === current ? " current" : "");
      h += '<g class="' + cls + '" data-era="' + esc(m.key) + '">' +
        '<rect x="' + x1.toFixed(1) + '" y="' + by + '" width="' + w.toFixed(1) + '" height="24" rx="11" ' +
        'fill="' + m.color + '" fill-opacity="' + (m.key === current ? ".42" : ".24") +
        '" stroke="' + m.color + '" stroke-width="1.2"' + (m.flag === "soon" ? ' stroke-dasharray="3 3"' : '') + '/>';
      if (w > 30) {
        h += '<text x="' + (x1 + w / 2).toFixed(1) + '" y="' + (by + 17) +
          '" class="ht-band-text">' + esc(m.name) + (w > 128 ? "  " + yearLabel(m.start) + "–" + yearLabel(m.end) : "") + '</text>';
      }
      h += '</g>';
    });

    // 主轴
    h += '<line x1="0" y1="' + AXIS_Y + '" x2="' + W + '" y2="' + AXIS_Y + '" stroke="url(#ht-axis-g)" stroke-width="2.2"/>';
    h += '<polygon points="' + (W - 10) + ',' + (AXIS_Y - 5) + ' ' + W + ',' + AXIS_Y + ' ' + (W - 10) + ',' + (AXIS_Y + 5) +
      '" fill="var(--gold)" opacity=".85"/>';
    h += '<text x="12" y="' + (AXIS_Y - 13) + '" class="ht-cap">公元前</text>';
    h += '<text x="' + (W - 62) + '" y="' + (AXIS_Y - 13) + '" class="ht-cap">公元后</text>';

    // 重大节点星点：按缩放级别放开层级——全景精简，放大后逐步加载标志性事件
    var maxTier = pxPerYear < .9 ? 1 : pxPerYear < 2.6 ? 2 : 3;
    var gap = pxPerYear < .8 ? 14 : pxPerYear < 2 ? 9 : pxPerYear < 4 ? 6 : 3.5;
    var cand = [];
    events.forEach(function (p, idx) {
      if (activeGroup !== "全部" && p.group !== activeGroup) return;
      var isFocus = focus && focus.title === p.title;
      if (p.tier > maxTier && !isFocus) return;
      var x = xOf(p.year);
      if (x < -14 || x > W + 14) return;
      cand.push({ p: p, idx: idx, x: x });
    });
    cand.sort(function (a, b) {
      var as = (a.p.tier === 1 ? 200 : a.p.tier === 2 ? 80 : 0) + (a.p.star ? 60 : 0) + a.p.weight;
      var bs = (b.p.tier === 1 ? 200 : b.p.tier === 2 ? 80 : 0) + (b.p.star ? 60 : 0) + b.p.weight;
      return bs - as || a.x - b.x;
    });
    var chosen = [];
    cand.forEach(function (c) {
      // 各领域分处不同泳道，只有同一泳道内的节点才需要按距离去重，
      // 否则同一年的战争/政治/经济事件会互相挤掉（如 1950 抗美援朝被开国大典挤掉）。
      for (var i = 0; i < chosen.length; i++) {
        if (chosen[i].p.group !== c.p.group) continue;
        if (Math.abs(chosen[i].x - c.x) < gap) return;
      }
      chosen.push(c);
    });
    // 焦点节点始终可见（即使被密度过滤）
    if (focus) {
      var fx = xOf(focus.year);
      if (fx >= 0 && fx <= W && !chosen.some(function (c) { return c.p.title === focus.title; })) {
        chosen.push({ p: focus, idx: events.indexOf(focus), x: fx });
      }
    }
    chosen.sort(function (a, b) { return a.x - b.x; });
    visible = chosen;

    chosen.forEach(function (c) {
      var p = c.p, x = c.x, cy = AXIS_Y + LANES[p.group];
      var col = gcolor(p.group);
      var r = p.tier === 1 ? (p.star ? 8.5 : 6.5) : p.tier === 2 ? 5 : 3.6;
      var isFocus = focus && focus.title === p.title;
      var hov = !focus && mouseX >= 0 && Math.abs(x - mouseX) < 13 && Math.abs(cy - mouseY) < 15;
      var op = focus && !isFocus ? .32 : 1;
      h += '<g class="ht-node" data-node="' + c.idx + '" opacity="' + op + '">';
      h += '<line x1="' + x.toFixed(1) + '" y1="' + (cy + (cy < AXIS_Y ? r : -r)) + '" x2="' + x.toFixed(1) +
        '" y2="' + (AXIS_Y + (cy < AXIS_Y ? -9 : 9)) + '" stroke="' + col + '" stroke-opacity="' + (isFocus ? ".75" : ".3") + '" stroke-width="1"/>';
      if (p.star) {
        h += '<circle class="ht-pulse" cx="' + x.toFixed(1) + '" cy="' + cy + '" r="' + (r + 4) +
          '" fill="none" stroke="' + col + '" stroke-width="1.6" style="animation-delay:' + ((p.year % 7) * .35).toFixed(2) + 's"/>';
      }
      if (isFocus) {
        h += '<circle class="ht-focus-ring" cx="' + x.toFixed(1) + '" cy="' + cy + '" r="' + (r + 14) +
          '" fill="none" stroke="var(--gold)" stroke-width="1.8" stroke-dasharray="5 4"/>';
      }
      h += '<circle cx="' + x.toFixed(1) + '" cy="' + cy + '" r="' + (r + (hov ? 11 : 5)) +
        '" fill="' + col + '" opacity="' + (hov || isFocus ? ".24" : ".1") + '"/>';
      h += '<circle cx="' + x.toFixed(1) + '" cy="' + cy + '" r="' + (r + (hov ? 3 : 0)) +
        '" fill="' + (p.star ? col : "var(--panel)") + '" stroke="' + col + '" stroke-width="' + (p.star ? 1.2 : 2) + '"/>';
      if (p.star) h += '<circle cx="' + x.toFixed(1) + '" cy="' + cy + '" r="2.4" fill="#fff" opacity=".92"/>';
      if ((pxPerYear > 1.8 || isFocus || hov) && x > 70 && x < W - 210) {
        h += '<text x="' + (x + r + 9).toFixed(1) + '" y="' + (cy + 5) +
          '" class="ht-node-label' + (isFocus ? " focus" : "") + (hov ? " hov" : "") + '">' +
          esc(yearLabel(p.year) + " · " + p.title) + '</text>';
      }
      h += '</g>';
    });

    // 年份游标
    if (cursorYear !== null && mouseX >= 0) {
      var cx = xOf(cursorYear);
      h += '<line x1="' + cx.toFixed(1) + '" y1="38" x2="' + cx.toFixed(1) + '" y2="' + (H - 30) +
        '" stroke="var(--gold)" stroke-width="1" stroke-opacity=".7" stroke-dasharray="3 4"/>';
      h += '<rect x="' + (cx - 40).toFixed(1) + '" y="14" width="80" height="22" rx="5" fill="var(--gold)"/>' +
        '<text x="' + cx.toFixed(1) + '" y="30" text-anchor="middle" class="ht-cursor-text">' + esc(yearFull(cursorYear)) + '</text>';
    }

    h += '</g>';
    svg.innerHTML = h;
    bindSvg();
    updateStatus();
  }

  function bindSvg() {
    svg.querySelectorAll("[data-era]").forEach(function (el) {
      el.addEventListener("click", function (ev) {
        if (dragged) return;
        ev.stopPropagation();
        enterEra(el.getAttribute("data-era"));
      });
    });
    svg.querySelectorAll("[data-node]").forEach(function (el) {
      el.addEventListener("click", function (ev) {
        if (dragged) return;
        ev.stopPropagation();
        var p = events[parseInt(el.getAttribute("data-node"), 10)];
        if (p) focusNode(p);
      });
    });
  }

  function updateStatus() {
    var el = byId("ht-scale");
    if (el) {
      var span = Math.round(spanYears());
      el.textContent = span > 1000 ? "视野 " + (span / 1000).toFixed(2) + " 千年" : "视野 " + span + " 年";
    }
    var st = byId("ht-status");
    if (st) st.textContent = yearFull(Math.round(viewStart)) + "  —  " + yearFull(Math.round(viewStart + spanYears()));
    var fl = byId("ht-focus-label");
    if (fl) fl.textContent = focus ? (yearLabel(focus.year) + " · " + focus.title) : "点击星点定位事件";
  }

  /* ---------- 动画：滚轮缩放 / 定位 ---------- */
  function clampView(v, px) {
    var span = (W - 2 * PAD) / (px || pxPerYear);
    var min = MIN_YEAR - 10, max = MAX_YEAR - span + 10;
    if (max < min) max = min;
    return clamp(v, min, max);
  }
  // 目标值持续追踪：每次滚轮只更新目标，动画循环用指数逼近持续跟随。
  // 连续滚轮时目标不断累加，视图平滑追随，不会像固定补间那样被"吞掉"或打断重来。
  function animateTo(start, px) {
    targetPx = clamp(px, MIN_PX, MAX_PX);
    targetStart = clampView(start, targetPx);
    lastInputT = performance.now();
    if (animating) return;
    animating = true;
    requestAnimationFrame(animFrame);
    // 保底：即使某些环境不推进动画帧，也能落到目标视图
    setTimeout(function () {
      if (animating && Date.now() - lastInputT > 400 && (Math.abs(pxPerYear - targetPx) > 1e-6 || Math.abs(viewStart - targetStart) > 1e-3)) {
        viewStart = targetStart; pxPerYear = targetPx; animating = false; draw();
      }
    }, 700);
  }
  function animFrame(now) {
    // 基于时间的指数逼近：约 120ms 收敛 90%，连续滚轮时目标累加仍平滑跟随
    var ds = targetStart - viewStart, dp = targetPx - pxPerYear;
    if (Math.abs(ds) < 1e-4 && Math.abs(dp) < 1e-6) {
      viewStart = targetStart; pxPerYear = targetPx; animating = false; draw(); return;
    }
    var k = 0.22;
    viewStart += ds * k;
    pxPerYear += dp * k;
    draw();
    requestAnimationFrame(animFrame);
  }

  function zoomAt(factor, px) {
    // 锚点与倍率都基于「目标视图」累加：连续滚轮时目标不断叠加，
    // 鼠标位置下的年份保持不动，视图用指数逼近平滑追随，不丢帧不顿挫。
    var anchor = targetStart + (px - PAD) / targetPx;
    var nextPx = clamp(targetPx * factor, MIN_PX, MAX_PX);
    fullView = false;
    animateTo(anchor - (px - PAD) / nextPx, nextPx);
  }

  /* ---------- 聚焦与跳转 ---------- */
  function focusNode(p, keepView) {
    focus = p;
    var wantPx = Math.max(pxPerYear, p.star ? 7 : 4.5);
    if (!keepView) animateTo(p.year - (W * .42 - PAD) / wantPx, wantPx);
    renderFocusCard();
    draw();
  }
  function stepNode(dir) {
    var list = events.filter(function (e) { return activeGroup === "全部" || e.group === activeGroup; });
    if (!list.length) return;
    var i = focus ? list.indexOf(focus) : -1;
    focusNode(list[(i + dir + list.length) % list.length]);
  }
  function renderFocusCard() {
    if (!focusCard) return;
    if (!focus) { focusCard.classList.add("hidden"); return; }
    var p = focus, col = gcolor(p.group);
    var h = '<div class="fc-top"><span class="fc-era" style="color:' + (eraColor(p.key) || col) + '">' + esc(p.era) + '</span>' +
      '<span class="fc-year">' + yearFull(p.year) + '</span>' +
      '<span class="fc-group" style="color:' + col + '">' + gname(p.group) + ' · ' + esc(p.category) + '</span></div>' +
      '<h3 class="fc-title fc-link" id="fc-title">' + esc(p.title) + '</h3>' +
      '<p class="fc-hook">' + esc(p.hook || p.significance) + '</p>' +
      '<div class="fc-cols"><div><h4>历史意义</h4><p>' + esc(String(p.significance).slice(0, 220)) + '</p></div>' +
      '<div><h4>关键人物</h4><div class="fc-people">' +
      ((p.people || []).slice(0, 8).map(function (n) { return '<button class="fc-person" data-person="' + esc(n) + '">' + esc(n) + '</button>'; }).join("") || '<span style="color:var(--text-dim)">—</span>') +
      '</div></div></div>';
    if (p.cause && p.cause.length) {
      h += '<div class="fc-chain"><span>因</span>' + esc(p.cause.slice(0, 3).join(" → ")) + '<b> ⇒ ' + esc(p.title) + '</b></div>';
    }
    h += '<div class="fc-actions"><button class="fc-btn" id="fc-open">展开完整事件档案 →</button>' +
      '<button class="fc-btn ghost" id="fc-era">进入' + esc(p.era) + '朝代</button>' +
      '<button class="fc-x" id="fc-close" title="关闭">×</button></div>';
    focusCard.innerHTML = h;
    focusCard.classList.remove("hidden");
    function goDetail() {
      var app = window.HistoryApp;
      if (!app) return;
      app.applyEra(p.key);
      var hit = app.events.filter(function (e) { return e.title === p.title; })[0];
      if (hit) app.openEvent(hit.title); else app.switchView("timeline");
    }
    byId("fc-open").addEventListener("click", goDetail);
    byId("fc-title").addEventListener("click", goDetail);
    focusCard.querySelectorAll("[data-person]").forEach(function (el) {
      el.addEventListener("click", function () {
        var name = el.getAttribute("data-person");
        if (searchBox) { searchBox.value = name; renderSearch(name); searchBox.focus(); }
      });
    });
    byId("fc-era").addEventListener("click", function () { enterEra(p.key); });
    byId("fc-close").addEventListener("click", function () {
      focus = null; focusCard.classList.add("hidden"); draw();
    });
  }
  function eraColor(key) {
    var m = META.filter(function (x) { return x.key === key; })[0];
    return m ? m.color : null;
  }
  function enterEra(key) {
    var app = window.HistoryApp;
    if (!app) return;
    var m = META.filter(function (x) { return x.key === key; })[0] || {};
    if (m.flag === "soon") {
      alert("「" + m.name + "」资料整理中。当前已收录战国至清的完整朝代。");
      return;
    }
    app.applyEra(key);
    app.switchView("timeline");
    draw();
  }

  /* ---------- 悬停提示 ---------- */
  function currentEraAt(year) {
    for (var i = 0; i < META.length; i++) if (year >= META[i].start && year <= META[i].end) return META[i];
    return null;
  }
  function showTip(mx, my, html) {
    if (!tip) return;
    tip.innerHTML = html;
    tip.classList.remove("hidden");
    var tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.left = clamp(mx + 16, 6, W - tw - 8) + "px";
    tip.style.top = clamp(my - th - 14, 6, H - th - 8) + "px";
  }
  function refreshHover(year) {
    var hit = hitNode(mouseX, mouseY);
    if (hit) {
      showTip(mouseX, mouseY, '<div class="ht-tip-year">' + esc(hit.title) + '</div>' +
        '<div class="ht-tip-era" style="color:' + gcolor(hit.group) + '">' + yearFull(hit.year) +
        ' · ' + esc(hit.era) + ' · ' + gname(hit.group) + '</div>' +
        '<div class="ht-tip-list"><div>' + esc(String(hit.significance || "").slice(0, 70)) + '…</div></div>' +
        '<div class="ht-tip-hint">单击定位此节点</div>');
      return;
    }
    var em = null;
    eraLayout.forEach(function (item) {
      var m = item.meta, x = xOf(m.start), w = Math.max(7, xOf(m.end) - x);
      var by = eraTrack(m.key) - 12;
      if (mouseX >= x - 2 && mouseX <= x + w + 2 && mouseY >= by - 3 && mouseY <= by + 27) em = m;
    });
    if (em) {
      showTip(mouseX, mouseY, '<div class="ht-tip-year" style="color:' + em.color + '">' + esc(em.name) + '</div>' +
        '<div class="ht-tip-era">' + yearLabel(em.start) + '—' + yearLabel(em.end) + ' · ' + esc(em.note || "") + '</div>' +
        '<div class="ht-tip-hint">单击色带 · 进入该朝代</div>');
      return;
    }
    var m2 = currentEraAt(year);
    var near = events.filter(function (p) { return Math.abs(p.year - year) <= Math.max(1, 6 / pxPerYear); }).slice(0, 5);
    var html = '<div class="ht-tip-title gold">' + yearFull(year) + '</div>' +
      '<div class="ht-tip-meta"' + (m2 ? ' style="color:' + m2.color + '"' : '') + '>' +
      (m2 ? esc(m2.name) + ' · ' + esc(m2.note || "") : "朝代更替间隙") + '</div>';
    if (near.length) {
      html += '<div class="ht-tip-list">';
      near.forEach(function (p) {
        html += '<div><i style="background:' + gcolor(p.group) + '"></i>' + esc(p.title) +
          ' <span>' + esc(yearLabel(p.year)) + '</span></div>';
      });
      html += '</div>';
    }
    html += '<div class="ht-tip-hint">滚轮缩放 · 拖动平移 · 单击星点定位</div>';
    showTip(mouseX, mouseY, html);
  }
  function hitNode(mx, my) {
    var best = null, bestD = 16;
    visible.forEach(function (c) {
      var cy = AXIS_Y + LANES[c.p.group];
      var d = Math.sqrt((c.x - mx) * (c.x - mx) + (cy - my) * (cy - my));
      if (d < bestD) { bestD = d; best = c.p; }
    });
    return best;
  }

  /* ---------- 搜索：人物 / 事件 / 朝代，关联定位与详情 ---------- */
  function initSearch() {
    searchBox = byId("ht-search");
    searchList = byId("ht-search-list");
    if (!searchBox || !searchList) return;
    searchBox.addEventListener("input", function () {
      renderSearch(searchBox.value.trim());
    });
    searchBox.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") {
        var first = searchList.querySelector("[data-i]");
        if (first) first.click();
      } else if (ev.key === "Escape") { searchList.classList.add("hidden"); searchBox.blur(); }
    });
    document.addEventListener("click", function (ev) {
      if (searchList && !searchList.contains(ev.target) && ev.target !== searchBox) searchList.classList.add("hidden");
    });
  }

  function renderSearch(q) {
    if (!q) { searchList.classList.add("hidden"); return; }
    var evHits = events.filter(function (e) {
      return e.title.indexOf(q) >= 0 || e.era.indexOf(q) >= 0 || e.category.indexOf(q) >= 0;
    });
    var personHits = Object.keys(personIndex).filter(function (p) { return p.indexOf(q) >= 0; });
    // 人物 → 相关事件（最多列 6 人，每人取最多 4 件代表事件）
    var personGroups = personHits.slice(0, 6).map(function (name) {
      return { name: name, evs: personIndex[name].slice(0, 4) };
    });
    if (!evHits.length && !personGroups.length) { searchList.classList.add("hidden"); return; }

    var html = "", emitted = {};
    function evRow(e, label) {
      if (emitted[e.title]) return "";
      emitted[e.title] = 1;
      return '<div class="ht-suggest" data-i="' + events.indexOf(e) + '">' +
        (label ? '<span class="ht-sug-tag">' + esc(label) + '</span>' : '<i style="background:' + gcolor(e.group) + '"></i>') +
        '<span class="ht-sug-title">' + esc(e.title) + '</span>' +
        '<small>' + yearLabel(e.year) + ' · ' + esc(e.era) + '</small></div>';
    }
    if (personGroups.length) {
      html += '<div class="ht-sug-head">人物 · 相关事件</div>';
      personGroups.forEach(function (g) {
        html += '<div class="ht-sug-person">◆ ' + esc(g.name) + '<small>' + personIndex[g.name].length + ' 件</small></div>';
        g.evs.forEach(function (e) { html += evRow(e, ""); });
      });
    }
    if (evHits.length) {
      var rest = evHits.filter(function (e) { return !emitted[e.title]; }).slice(0, 8);
      if (rest.length) {
        html += '<div class="ht-sug-head">事件 / 朝代</div>';
        rest.forEach(function (e) { html += evRow(e, ""); });
      }
    }
    searchList.innerHTML = html;
    searchList.classList.remove("hidden");
    searchList.querySelectorAll("[data-i]").forEach(function (el) {
      el.addEventListener("click", function () {
        var e = events[parseInt(el.getAttribute("data-i"), 10)];
        if (e) focusNode(e);
        searchList.classList.add("hidden");
        searchBox.value = "";
      });
    });
  }

  /* ---------- 交互绑定 ---------- */
  function bindStage() {
    svg.addEventListener("mousemove", function (ev) {
      var rect = svg.getBoundingClientRect();
      mouseX = ev.clientX - rect.left;
      mouseY = ev.clientY - rect.top;
      if (dragging) {
        var dx = mouseX - dragX;
        if (Math.abs(dx) > 3) dragged = true;
        dragX = mouseX;
        if (animating) { animating = false; }
        viewStart = clampView(viewStart - dx / pxPerYear);
        targetStart = viewStart; targetPx = pxPerYear;
        fullView = false;
        var g = svg.querySelector("#ht-world");
        if (g) g.removeAttribute("transform");
        draw();
        return;
      }
      var y = Math.round(yearAt(mouseX));
      var hit = hitNode(mouseX, mouseY);
      var hovKey = hit ? hit.title : "";
      if (cursorYear === null || y !== cursorYear || hovKey !== lastHovKey) {
        cursorYear = y; lastHovKey = hovKey; draw();
      }
      refreshHover(y);
    });
    svg.addEventListener("mouseleave", function () {
      dragging = false; dragged = false;
      mouseX = -1; mouseY = -1; cursorYear = null; lastHovKey = "";
      if (tip) tip.classList.add("hidden");
      draw();
    });
    svg.addEventListener("mousedown", function (ev) {
      var rect = svg.getBoundingClientRect();
      dragging = true; dragged = false; dragX = ev.clientX - rect.left;
      svg.classList.add("dragging");
    });
    window.addEventListener("mouseup", function () {
      if (dragging) { dragging = false; svg.classList.remove("dragging"); setTimeout(function () { dragged = false; }, 0); }
    });
    svg.addEventListener("wheel", function (ev) {
      ev.preventDefault();
      var rect = svg.getBoundingClientRect();
      zoomAt(ev.deltaY < 0 ? 1.22 : 1 / 1.22, ev.clientX - rect.left);
    }, { passive: false });
    svg.addEventListener("dblclick", function (ev) {
      var rect = svg.getBoundingClientRect();
      zoomAt(ev.shiftKey ? 1 / 1.8 : 1.8, ev.clientX - rect.left);
    });

    document.querySelectorAll("[data-act]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var act = btn.getAttribute("data-act");
        if (act === "in") zoomAt(1.6, W / 2);
        else if (act === "out") zoomAt(1 / 1.6, W / 2);
        else if (act === "reset") {
          focus = null; if (focusCard) focusCard.classList.add("hidden");
          fullView = true;
          animateTo(MIN_YEAR, (W - 2 * PAD) / (MAX_YEAR - MIN_YEAR));
        } else if (act === "prev") stepNode(-1);
        else if (act === "next") stepNode(1);
      });
    });
    document.querySelectorAll("[data-group]").forEach(function (chip) {
      chip.addEventListener("click", function () {
        activeGroup = chip.getAttribute("data-group");
        document.querySelectorAll("[data-group]").forEach(function (c) { c.classList.toggle("active", c === chip); });
        draw();
      });
    });
    document.addEventListener("keydown", function (ev) {
      var home = byId("view-home");
      if (!home || home.classList.contains("hidden")) return;
      var tag = (ev.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea") return;
      if (ev.key === "+" || ev.key === "=") { zoomAt(1.5, W / 2); ev.preventDefault(); }
      else if (ev.key === "-") { zoomAt(1 / 1.5, W / 2); ev.preventDefault(); }
      else if (ev.key === "ArrowLeft") { stepNode(-1); ev.preventDefault(); }
      else if (ev.key === "ArrowRight") { stepNode(1); ev.preventDefault(); }
    });
    window.addEventListener("resize", function () {
      measure();
      if (fullView) animateTo(MIN_YEAR, (W - 2 * PAD) / (MAX_YEAR - MIN_YEAR)); else draw();
    });
  }

  function measure() {
    if (!stage) return;
    W = Math.max(320, stage.clientWidth);
    svg.setAttribute("width", W);
    svg.setAttribute("height", H);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    stage.style.height = H + "px";
  }

  function render() {
    var first = !ready;
    if (first) {
      stage = byId("ht-stage"); svg = byId("ht-svg"); tip = byId("ht-tip"); focusCard = byId("ht-focus-card");
      if (!stage || !svg) return;
      ready = true;
      buildEvents(); buildLayout();
      bindStage(); initSearch();
    }
    measure();
    if (first || fullView) {
      pxPerYear = (W - 2 * PAD) / (MAX_YEAR - MIN_YEAR);
      viewStart = MIN_YEAR;
    }
    draw();
  }

  window.HomeTimeline = {
    render: render,
    focusNode: function (title) {
      var p = events.filter(function (e) { return e.title === title; })[0];
      if (p) focusNode(p);
    },
    focusYear: function (year, zoom) {
      if (!ready) render();
      fullView = false;
      animateTo(year - (W * .42 - PAD) / (zoom || 8), zoom || 8);
    },
    focusEra: function (key) {
      if (!ready) render();
      var m = META.filter(function (x) { return x.key === key; })[0];
      if (!m) return;
      var span = Math.max(30, (m.end - m.start) * 2.4);
      fullView = false;
      animateTo(m.start - (span - (m.end - m.start)) / 2, clamp((W - 2 * PAD) / span, MIN_PX, MAX_PX));
    },
    stats: function () {
      return { events: events.length, groups: events.reduce(function (a, e) { a[e.group] = (a[e.group] || 0) + 1; return a; }, {}) };
    }
  };
})();
