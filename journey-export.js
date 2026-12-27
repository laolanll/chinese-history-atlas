/* ============================================================
   人物行迹 · 导出能力
   纯前端零依赖：Obsidian 笔记卡片(.md) / SVG 舆图海报(.svg) / GeoJSON(.geojson)
   适用四种模式：一生行迹 / 年份横切面 / 专题路线 / 群像年表
   ============================================================ */
(function () {
  "use strict";

  var APP = window.JourneyApp, ALT = window.JourneyAlt;
  if (!APP) return;
  var figs = APP.figures;
  var GEO = window.GEO_DATA;
  var ERA = window.ERA_DATA || { packs: {}, meta: [] };
  var PACKS = ERA.packs || {}, META = ERA.meta || [];
  var PHYS = (window.JOURNEY_DATA || {}).phys || { rivers: [], mountains: [] };
  var byId = function (id) { return document.getElementById(id); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  var yearShort = function (y) { return y < 0 ? "前" + Math.abs(y) : "" + y; };
  var yearLong = function (y) { return y < 0 ? "前 " + Math.abs(y) + " 年" : y + " 年"; };
  function havKm(a, b) {
    var R = 6371, dLat = (b.lat - a.lat) * Math.PI / 180, dLng = (b.lng - a.lng) * Math.PI / 180;
    var la1 = a.lat * Math.PI / 180, la2 = b.lat * Math.PI / 180;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  function fmtKm(km) {
    if (km == null || isNaN(km)) return "—";
    if (km < 5) return "同城";
    return String(Math.round(km / 10) * 10).replace(/\B(?=(\d{3})+(?!\d))/g, ",") + " km";
  }
  function isoNow() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function safeName(s) { return String(s || "行迹").replace(/[\\/:*?"<>|#^\[\]]/g, "_").trim() || "行迹"; }
  function cell(s) { return String(s == null ? "" : s).replace(/\|/g, "\\|").replace(/\r?\n/g, " "); }
  function yq(s) { return '"' + String(s == null ? "" : s).replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"'; }
  function eraOf(y) {
    var name = "";
    META.forEach(function (m) {
      if ((m.start == null || m.start <= y) && (m.end == null || y <= m.end)) name = m.name;
    });
    return name;
  }
  function sumSeg(steps) {
    var n = 0;
    for (var i = 0; i < steps.length - 1; i++) n += havKm(steps[i], steps[i + 1]);
    return Math.round(n);
  }

  /* ---------- 统一上下文：把四种模式归一成 people + 元信息 ---------- */
  function context() {
    var mode = (ALT && ALT.state.mode) || "journey";
    var c = {
      mode: mode, people: [], meets: [], rows: [], title: "", subtitle: "", tag: "",
      eraName: "", subject: "", fileBase: "", kindLabel: "", note: "",
      totalKm: 0, totalStops: 0, generated: isoNow()
    };

    if (mode === "journey") {
      var f = APP.state.fig || figs[0];
      c.people = [{ f: f, steps: f.steps, segKm: f.segKm, core: true }];
      c.title = f.name + " · 一生行迹";
      c.subject = f.name;
      c.subtitle = f.title;
      c.eraName = f.eraName;
      c.tag = "JOURNEY OF LIVES · " + yearShort(f.born) + "—" + yearShort(f.died);
      c.kindLabel = "一生行迹 · " + f.name;
      c.fileBase = "人物行迹-" + safeName(f.name);
      c.totalKm = Math.round((f.segKm || []).reduce(function (a, b) { return a + b; }, 0));
      c.totalStops = f.steps.length;
      c.note = "站间里程为球面大圆直线距离，非实际道路里程；古今地名对照以今城市坐标定位。";
      c.rows = f.steps.map(function (s, i) {
        return [i + 1, yearLong(s.y), f.modern ? "—" : s.a, s.b, s.title, i ? fmtKm(f.segKm[i - 1]) : "起点", s.src || "—", s.grade || "B"];
      });
      c.extra = { fig: f, phases: f.phases || [], source: f.source || "", modern: f.modern };
    }

    else if (mode === "slice" && ALT) {
      var y = ALT.years[ALT.state.yi];
      var snapMode = ALT.state.sliceMode;
      var items = [], exact = [];
      figs.forEach(function (g) {
        if (snapMode === "alive" && (g.born > y || g.died < y)) return;
        var last = null;
        for (var i = 0; i < g.steps.length; i++) {
          if (g.steps[i].y <= y) last = g.steps[i]; else break;
        }
        if (!last) return;
        var it = { f: g, s: last, exact: last.y === y, gap: y - last.y };
        items.push(it);
        if (it.exact) exact.push(it);
      });
      var groups = {}, order = [];
      exact.forEach(function (it) {
        var k = it.s.b;
        if (!groups[k]) { groups[k] = []; order.push(k); }
        groups[k].push(it);
      });
      c.meets = order.map(function (k) { return { city: k, items: groups[k] }; })
        .filter(function (g) { return g.items.length >= 2; })
        .sort(function (a, b) { return b.items.length - a.items.length; });
      c.people = items.map(function (it) {
        return { f: it.f, steps: [it.s], exact: it.exact, gap: it.gap, core: it.exact };
      });
      c.subject = yearLong(y);
      c.title = yearLong(y) + " · 年份横切面";
      c.subtitle = "同一年，谁在何处";
      c.eraName = eraOf(y);
      c.tag = "TIME SLICE · " + (snapMode === "alive" ? "在世可考" : "仅当年确载");
      c.kindLabel = "年份横切面 · " + yearShort(y) + " 年";
      c.fileBase = "人物行迹-横切面-" + safeName(yearShort(y) + "年");
      c.totalStops = exact.length;
      c.note = "「同载同城」指同一年在同一今城市均有确切行迹记载，不等于必然相见；「最近可考」指截至该年最后一次有记载的站点，不推定持续驻留。";
      c.extra = { year: y, snapMode: snapMode, alive: items.length, exact: exact.length, meets: c.meets };
      items.slice().sort(function (a, b) {
        return (b.exact ? 1 : 0) - (a.exact ? 1 : 0) || a.f.name.localeCompare(b.f.name, "zh");
      }).forEach(function (it, i) {
        c.rows.push([i + 1, it.f.name, it.s.b, it.s.a, yearLong(it.s.y), it.exact ? "当年确载" : "最近可考·" + yearShort(it.s.y), it.s.src || "—"]);
      });
    }

    else if (mode === "routes" && ALT) {
      var r = ALT.routes.filter(function (x) { return x.id === ALT.state.routeId; })[0] || ALT.routes[0];
      c.people = r.people.map(function (p) { return { f: p.f, steps: p.hits, core: p.core }; });
      c.subject = r.name;
      c.title = r.name + " · 专题路线";
      c.subtitle = r.sub;
      c.eraName = r.years ? r.years[0] + "—" + r.years[1] : "跨代";
      c.tag = "THEMED ROUTE · " + c.people.length + " 人";
      c.kindLabel = "专题路线 · " + r.name;
      c.fileBase = "人物行迹-专题-" + safeName(r.name);
      c.totalStops = c.people.reduce(function (a, p) { return a + p.steps.length; }, 0);
      c.note = r.desc + " 仅收录已录入的确载站点，不补推路线。";
      c.extra = { route: r };
      var seq = 0;
      c.people.forEach(function (p) {
        p.steps.forEach(function (s) {
          seq++;
          c.rows.push([seq, p.f.name, yearLong(s.y), p.f.modern ? "—" : s.a, s.b, s.title, s.src || "—"]);
        });
      });
    }

    else {
      var eraKey = APP.state.atlasEra || "";
      var list = figs.filter(function (g) { return !eraKey || g.era === eraKey; });
      c.people = list.map(function (g) { return { f: g, steps: g.steps, core: true }; });
      var em = META.filter(function (m) { return m.key === eraKey; })[0];
      c.subject = em ? em.name : "历代群像";
      c.title = (em ? em.name + " · " : "") + "群像年表";
      c.subtitle = "按朝代排列的关键人物与一生站点";
      c.eraName = em ? em.name : "全朝代";
      c.tag = "THE ASSEMBLY · " + list.length + " 人";
      c.kindLabel = "群像年表 · " + c.subject;
      c.fileBase = "人物行迹-群像-" + safeName(c.subject);
      c.totalStops = c.people.reduce(function (a, p) { return a + p.steps.length; }, 0);
      c.note = "按朝代分期，只收正史本传、一手文献或考古铭文可考的关键人物；每站均有明确出处。";
      c.extra = { eraKey: eraKey };
      list.forEach(function (g, i) {
        c.rows.push([i + 1, g.name, yearShort(g.born) + "—" + yearShort(g.died), g.eraName, g.title, g.steps.length + " 站", g.steps.map(function (s) { return s.a; }).join(" → ")]);
      });
    }
    return c;
  }

  /* ============================================================
     1. Obsidian 笔记卡片（Markdown）
     ============================================================ */
  function fm(c, extra) {
    var lines = [
      "---",
      'title: ' + yq(c.title),
      'tags:',
      '  - 历史/人物行迹',
      '  - 历史/' + safeName(c.eraName || "历代"),
      'created: ' + c.generated,
      'source: ' + yq("人物行迹 · 一生舆图"),
      'mode: ' + yq(c.mode),
      'subject: ' + yq(c.subject),
      'period: ' + yq(c.eraName),
      'stops: ' + c.totalStops
    ];
    if (extra) extra.forEach(function (kv) { lines.push(kv); });
    lines.push("---", "");
    return lines.join("\n");
  }
  function headMd(c) {
    return "# " + c.title + "\n\n" +
      (c.subtitle ? "> " + c.subtitle + "\n\n" : "") +
      "**" + c.tag + "** · 生成于 " + c.generated + "\n\n";
  }
  function tailMd(c) {
    var out = "\n---\n\n## 溯源与使用说明\n\n" + c.note + "\n\n" +
      "- 今地名坐标采国内合规底图一致的 GCJ-02，仅作历史地理示意；不绘国界、海岸线与行政区划，不作测绘依据。\n" +
      "- 站间距离为球面大圆直线距离（km），非实际道路或驿道里程。\n" +
      "- 相关人物以 `[[人物名]]` 形式留出 Obsidian 双链，可按需建卡互联。\n";
    return out;
  }
  function linksMd(names) {
    var uniq = [], seen = {};
    names.forEach(function (n) { if (n && !seen[n]) { seen[n] = 1; uniq.push(n); } });
    return uniq.length ? uniq.map(function (n) { return "[[" + n + "]]"; }).join(" · ") : "—";
  }

  function personMd(c) {
    var f = c.extra.fig, md = fm(c, [
      "figure_id: " + yq(f.id),
      "born: " + yq(yearLong(f.born)),
      "died: " + yq(yearLong(f.died)),
      "distance_km: " + c.totalKm,
      "deep: " + (f.deep ? "true" : "false")
    ]);
    md += headMd(c);
    md += (f.sum ? f.sum + "\n\n" : "");
    md += "## 概况\n\n" +
      "| 项目 | 内容 |\n| --- | --- |\n" +
      "| 朝代 | " + cell(f.eraName) + " |\n" +
      "| 生卒 | " + cell(yearLong(f.born) + " — " + yearLong(f.died)) + " |\n" +
      "| 行迹站点 | " + f.steps.length + " 站 |\n" +
      "| 累计直线距离 | " + c.totalKm.toLocaleString("zh-CN") + " km |\n" +
      "| 标注方式 | " + (f.modern ? "现代 · 只标今天的地名" : "古今地名并标") + " |\n" +
      "| 精编程度 | " + (f.deep ? "精编（逐站史料出处与人生阶段）" : "基础行迹") + " |\n" +
      "| 证据分级 | A 逐站明载 " + (f.evidence ? f.evidence.A : 0) + " 站 · B 本传编年 " +
        (f.evidence ? f.evidence.B : 0) + " 站 · 区间走向示意 " + (f.evidence ? f.evidence.sketch : 0) + " 段 |\n\n";

    if (c.extra.phases.length) {
      md += "## 人生阶段\n\n";
      c.extra.phases.forEach(function (p, i) {
        var end = c.extra.phases[i + 1] ? c.extra.phases[i + 1].at - 1 : f.steps.length - 1;
        var st = f.steps[p.at], en = f.steps[end];
        md += "- **" + cell(p.name) + "** · " + cell(yearShort(st.y)) + "—" + cell(yearShort(en.y)) +
          "（" + cell(st.b) + " → " + cell(en.b) + "）\n";
      });
      md += "\n";
    }

    md += "## 一生行迹\n\n";
    md += (f.modern
      ? "| # | 年份 | 今地名 | 站题 | 事迹 | 距上站 | 史料出处 | 证据 |\n| --- | --- | --- | --- | --- | --- | --- | --- |\n"
      : "| # | 年份 | 古地名 | 今地名 | 站题 | 事迹 | 距上站 | 史料出处 | 证据 |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- |\n");
    f.steps.forEach(function (s, i) {
      var dist = i ? fmtKm(f.segKm[i - 1]) + ((f.segKind && f.segKind[i - 1] === "sketch") ? "（区间示意）" : "") : "起点";
      var row = [i + 1, yearLong(s.y)];
      if (!f.modern) row.push(s.same ? "—" : s.a);
      row.push(s.b);
      row.push(s.title || "—", s.text || "—", dist, s.src || "—",
        (s.grade === "A" ? "A 逐站明载" : "B 本传编年") + (s.stay ? " · 停留约 " + s.stay + " 年" : ""));
      md += "| " + row.map(cell).join(" | ") + " |\n";
    });

    var pairs = {}, pairOrder = [];
    f.steps.forEach(function (s) {
      if (s.same || !s.a) return;
      var k = s.a + "|" + s.b;
      if (!pairs[k]) { pairs[k] = s.y; pairOrder.push(k); }
      else if (Math.abs(s.y) < Math.abs(pairs[k])) pairs[k] = s.y;
    });
    if (pairOrder.length) {
      md += "\n## 古今地名对照\n\n| 古地名 | 今地名 | 首见年份 |\n| --- | --- | --- |\n";
      pairOrder.forEach(function (k) {
        var p = k.split("|");
        md += "| " + cell(p[0]) + " | " + cell(p[1]) + " | " + cell(yearLong(pairs[k])) + " |\n";
      });
    }

    var coEra = figs.filter(function (x) { return x.era === f.era && x.id !== f.id; })
      .slice(0, 24).map(function (x) { return x.name; });
    var coMeet = [];
    f.steps.forEach(function (s) {
      figs.forEach(function (g) {
        if (g.id === f.id) return;
        g.steps.forEach(function (t) {
          if (t.y === s.y && t.b === s.b) coMeet.push(g.name);
        });
      });
    });
    md += "\n## 相关人物\n\n- 同代：" + linksMd(coEra) + "\n- 同载同城：" + linksMd(coMeet) + "\n";

    var srcs = [];
    if (c.extra.source) srcs.push(c.extra.source);
    f.steps.forEach(function (s) { if (s.src && srcs.indexOf(s.src) < 0) srcs.push(s.src); });
    if (srcs.length) {
      md += "\n## 史料依据\n\n" + srcs.map(function (s) { return "- " + s; }).join("\n") + "\n";
    }
    md += tailMd(c);
    return md;
  }

  function sliceMd(c) {
    var e = c.extra;
    var md = fm(c, [
      "year: " + e.year,
      "view: " + yq(e.snapMode),
      "alive_count: " + e.alive,
      "exact_count: " + e.exact,
      "meet_cities: " + e.meets.length
    ]);
    md += headMd(c);
    md += "在世可考 **" + e.alive + "** 人 · 当年确载 **" + e.exact + "** 人 · 同载同城 **" + e.meets.length + "** 处。\n\n";
    md += "## 当年人物\n\n" +
      "| # | 人物 | 今城市 | 古地名 | 记载年份 | 性质 | 史料出处 |\n| --- | --- | --- | --- | --- | --- | --- |\n";
    c.rows.forEach(function (r) { md += "| " + r.map(cell).join(" | ") + " |\n"; });

    md += "\n## 同载同城\n\n";
    if (!e.meets.length) md += "该年暂无两人以上同载同城。\n";
    else {
      md += "仅表示同一年在同一今城市均有确切记载，**不等于必然相见**。\n\n";
      e.meets.forEach(function (g) {
        md += "- **" + g.city + "**（" + g.items.length + " 人）：" +
          g.items.map(function (it) {
            return "[[" + it.f.name + "]]" + (it.s.a === g.items[0].s.a ? "" : "（" + it.s.a + "）");
          }).join("、") + "\n";
      });
    }
    md += tailMd(c);
    return md;
  }

  function routesMd(c) {
    var r = c.extra.route;
    var md = fm(c, [
      "route_id: " + yq(r.id),
      "people_count: " + c.people.length,
      "route_stops: " + c.totalStops
    ]);
    md += headMd(c) + r.desc + "\n\n";
    md += "## 核心人物\n\n" + linksMd(c.people.filter(function (p) { return p.core; }).map(function (p) { return p.f.name; })) + "\n\n";
    md += "## 路线人物\n\n| 人物 | 朝代 | 相关性 | 命中站点 | 累计直线距离 |\n| --- | --- | --- | --- | --- |\n";
    c.people.forEach(function (p) {
      md += "| [[" + cell(p.f.name) + "]] | " + cell(p.f.eraName) + " | " +
        (p.core ? "核心" : "同代过客") + " | " + p.steps.length + " | " + sumSeg(p.steps).toLocaleString("zh-CN") + " km |\n";
    });
    md += "\n## 沿途站点\n\n| # | 人物 | 年份 | 古地名 | 今地名 | 站题 | 史料出处 |\n| --- | --- | --- | --- | --- | --- | --- |\n";
    c.rows.forEach(function (row) { md += "| " + row.map(cell).join(" | ") + " |\n"; });
    md += tailMd(c);
    return md;
  }

  function atlasMd(c) {
    var md = fm(c, ["people_count: " + c.people.length]);
    md += headMd(c) + c.note + "\n\n";
    var byEra = {}, order = [];
    c.people.forEach(function (p) {
      var k = p.f.eraName;
      if (!byEra[k]) { byEra[k] = []; order.push(k); }
      byEra[k].push(p.f);
    });
    order.forEach(function (k) {
      md += "## " + k + "（" + byEra[k].length + " 人）\n\n";
      md += "| 人物 | 生卒 | 行迹题 | 站点 | 起点 → 终点 |\n| --- | --- | --- | --- | --- |\n";
      byEra[k].forEach(function (f) {
        md += "| [[" + cell(f.name) + "]] | " + cell(yearShort(f.born) + "—" + yearShort(f.died)) +
          " | " + cell(f.title) + " | " + f.steps.length + " | " +
          cell(f.steps[0].b + " → " + f.steps[f.steps.length - 1].b) + " |\n";
      });
      md += "\n";
    });
    md += tailMd(c);
    return md;
  }

  function buildMarkdown(c) {
    c = c || context();
    if (c.mode === "journey") return personMd(c);
    if (c.mode === "slice") return sliceMd(c);
    if (c.mode === "routes") return routesMd(c);
    return atlasMd(c);
  }

  /* ============================================================
     2. SVG 舆图海报（离线自包含，不依赖外链与字体文件）
     ============================================================ */
  var MAP = { x: 52, y: 204, w: 1096, h: 704 };
  var BOX = { lngMin: 73, lngMax: 135, latMin: 17, latMax: 54 };
  var SCALE = Math.min(MAP.w / (BOX.lngMax - BOX.lngMin), MAP.h / (BOX.latMax - BOX.latMin));
  var PW = (BOX.lngMax - BOX.lngMin) * SCALE, PH = (BOX.latMax - BOX.latMin) * SCALE;
  var OX = MAP.x + (MAP.w - PW) / 2, OY = MAP.y + (MAP.h - PH) / 2;
  function pr(lat, lng) { return { x: OX + (lng - BOX.lngMin) * SCALE, y: OY + (BOX.latMax - lat) * SCALE }; }
  var REF = ["北京", "上海", "重庆", "广州", "成都", "西安", "兰州", "乌鲁木齐", "喀什", "拉萨", "昆明", "长沙", "武汉", "郑州", "济南", "南京", "杭州", "福州", "沈阳", "哈尔滨", "太原", "中国香港", "中国澳门", "中国台湾"];

  function buildSvg(c) {
    c = c || context();
    var light = document.body.classList.contains("light");
    var P = light ? {
      bg: "#eef5f3", panel: "#f7faf8", ink: "#1c3338", sub: "#48636a", dim: "#789096",
      gold: "#a8792c", goldSoft: "#c79a4a", red: "#b8432e", grid: "#c9dcd8",
      land: "#dfece7", land2: "#d2e6e1", river: "#6aa8b8", mtn: "#5f8d80", line: "#b99456"
    } : {
      bg: "#0d1d27", panel: "#122735", ink: "#f2e7d0", sub: "#b7c9c9", dim: "#7c9a9e",
      gold: "#e2c17a", goldSoft: "#d4af5f", red: "#ff7a5c", grid: "#2b4c55",
      land: "#173b42", land2: "#1b4a4e", river: "#5ba7ba", mtn: "#63a392", line: "#e2c17a"
    };
    var W = 1200, out = [];
    var maxRows = 40, perCol = Math.ceil(Math.min(c.rows.length, maxRows) / 2);
    var tableTop = 938;
    var H = Math.max(1220, tableTop + 34 + perCol * 28 + 92);
    function a(s) { out.push(s); }
    function txt(x, y, s, size, fill, anchor, weight, serif) {
      a('<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" font-size="' + size +
        '" fill="' + fill + '" text-anchor="' + (anchor || "start") + '"' +
        (weight ? ' font-weight="' + weight + '"' : "") +
        ' font-family="' + (serif ? "'Noto Serif SC','Songti SC','SimSun',serif" : "'PingFang SC','Microsoft YaHei',sans-serif") + '">' +
        esc(s) + "</text>");
    }

    a('<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">');
    a('<defs>');
    a('<linearGradient id="p-land" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="' + P.land + '"/><stop offset="60%" stop-color="' + P.land2 + '"/><stop offset="100%" stop-color="' + P.bg + '"/></linearGradient>');
    a('<linearGradient id="p-gold" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="' + P.goldSoft + '"/><stop offset="100%" stop-color="' + P.red + '"/></linearGradient>');
    a('<clipPath id="p-mapclip"><rect x="' + MAP.x + '" y="' + MAP.y + '" width="' + MAP.w + '" height="' + MAP.h + '" rx="14"/></clipPath>');
    a('</defs>');
    a('<rect width="' + W + '" height="' + H + '" fill="' + P.bg + '"/>');
    a('<rect x="20" y="20" width="' + (W - 40) + '" height="' + (H - 40) + '" rx="18" fill="none" stroke="' + P.gold + '" stroke-opacity=".45" stroke-width="1.4"/>');
    a('<rect x="28" y="28" width="' + (W - 56) + '" height="' + (H - 56) + '" rx="14" fill="none" stroke="' + P.grid + '" stroke-opacity=".55" stroke-width=".8"/>');

    /* 顶栏 */
    a('<rect x="52" y="56" width="62" height="62" rx="10" fill="#9b3628"/>');
    a('<rect x="55" y="59" width="56" height="56" rx="8" fill="none" stroke="#f3d7a8" stroke-opacity=".55"/>');
    txt(83, 99, c.subject.slice(0, 1), 32, "#f7e8c8", "middle", 700, true);
    txt(132, 84, c.title, 34, P.ink, "start", 600, true);
    txt(134, 110, (c.subtitle ? c.subtitle + "  ·  " : "") + c.eraName, 15, P.sub, "start", 0, true);
    txt(W - 54, 70, "人物行迹 · 一生舆图", 15, P.gold, "end", 600, true);
    txt(W - 54, 94, c.tag, 11, P.dim, "end");
    txt(W - 54, 112, c.generated, 11, P.dim, "end");
    a('<line x1="52" y1="138" x2="' + (W - 52) + '" y2="138" stroke="' + P.gold + '" stroke-opacity=".45"/>');
    txt(52, 168, "▤  " + (c.mode === "journey" ? "一生行迹" : c.mode === "slice" ? "年份横切面" : c.mode === "routes" ? "专题路线" : "群像年表"), 13, P.gold, "start", 600, true);
    txt(W - 52, 168, "今地名按现代城市定位 · 不绘国界与行政区划", 11, P.dim, "end");

    /* 地图区 */
    a('<g clip-path="url(#p-mapclip)">');
    a('<rect x="' + MAP.x + '" y="' + MAP.y + '" width="' + MAP.w + '" height="' + MAP.h + '" rx="14" fill="url(#p-land)"/>');
    for (var lng = 80; lng <= 130; lng += 10) {
      var gx = pr(30, lng).x;
      a('<line x1="' + gx.toFixed(1) + '" y1="' + MAP.y + '" x2="' + gx.toFixed(1) + '" y2="' + (MAP.y + MAP.h) + '" stroke="' + P.grid + '" stroke-opacity=".45" stroke-width=".8"/>');
      txt(gx, MAP.y + MAP.h - 10, lng + "°E", 10, P.dim, "middle");
    }
    for (var lat = 20; lat <= 50; lat += 10) {
      var gy = pr(lat, 100).y;
      a('<line x1="' + MAP.x + '" y1="' + gy.toFixed(1) + '" x2="' + (MAP.x + MAP.w) + '" y2="' + gy.toFixed(1) + '" stroke="' + P.grid + '" stroke-opacity=".45" stroke-width=".8"/>');
      txt(MAP.x + 10, gy - 5, lat + "°N", 10, P.dim);
    }
    /* 河流 */
    PHYS.rivers.forEach(function (r) {
      var d = r.path.map(function (p, i) {
        var q = pr(p[0], p[1]);
        return (i ? "L" : "M") + q.x.toFixed(1) + " " + q.y.toFixed(1);
      }).join(" ");
      a('<path d="' + d + '" fill="none" stroke="' + P.river + '" stroke-opacity=".55" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>');
    });
    /* 名山 */
    PHYS.mountains.forEach(function (m) {
      var q = pr(m.lat, m.lng);
      a('<path d="M' + (q.x - 5).toFixed(1) + ' ' + (q.y + 4).toFixed(1) + ' L' + q.x.toFixed(1) + ' ' + (q.y - 5).toFixed(1) +
        ' L' + (q.x + 5).toFixed(1) + ' ' + (q.y + 4).toFixed(1) + ' Z" fill="' + P.mtn + '" fill-opacity=".5"/>');
      txt(q.x, q.y + 16, m.name, 9, P.mtn, "middle");
    });
    /* 今城市参照 */
    var geoOf = function (name) { var r = GEO.resolve(name); return r && r.points[0] ? r.points[0] : null; };
    REF.forEach(function (name) {
      var g = geoOf(name); if (!g) return;
      var q = pr(g.lat, g.lng);
      a('<circle cx="' + q.x.toFixed(1) + '" cy="' + q.y.toFixed(1) + '" r="2" fill="' + P.dim + '" fill-opacity=".7"/>');
      txt(q.x + 4, q.y - 4, name, 9, P.dim);
    });

    /* 行迹线 */
    c.people.forEach(function (p, pi) {
      var st = p.steps || [];
      if (st.length < 2) return;
      var pts = st.map(function (s) { return pr(s.lat, s.lng); });
      var d = pts.map(function (q, i) { return (i ? "L" : "M") + q.x.toFixed(1) + " " + q.y.toFixed(1); }).join(" ");
      var color = p.core ? P.gold : P.line;
      a('<path d="' + d + '" fill="none" stroke="' + color + '" stroke-opacity="' + (p.core ? ".9" : ".42") +
        '" stroke-width="' + (p.core ? "3" : "1.6") + '" stroke-linecap="round" stroke-linejoin="round"' +
        (p.core ? "" : ' stroke-dasharray="5 5"') + "/>");
      /* 可信度：区间走向示意段叠加虚线 */
      if (c.mode === "journey" && p.core && p.f && p.f.segKind) {
        p.f.segKind.forEach(function (kd, i) {
          if (kd !== "sketch") return;
          var q0 = pts[i], q1 = pts[i + 1];
          a('<line x1="' + q0.x.toFixed(1) + '" y1="' + q0.y.toFixed(1) + '" x2="' + q1.x.toFixed(1) +
            '" y2="' + q1.y.toFixed(1) + '" stroke="' + P.red + '" stroke-opacity=".85" stroke-width="2.6" stroke-dasharray="5 6"/>');
        });
      }
      /* 距离胶囊 */
      if (c.mode === "journey" && p === c.people[0]) {
        for (var i = 0; i < st.length - 1; i++) {
          var km = p.segKm ? p.segKm[i] : havKm(st[i], st[i + 1]);
          if (km < 5) continue;
          var mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2;
          var label = fmtKm(km), tw = label.length * 6.2 + 12;
          a('<rect x="' + (mx - tw / 2).toFixed(1) + '" y="' + (my - 10).toFixed(1) + '" width="' + tw.toFixed(1) + '" height="17" rx="8" fill="' + P.panel + '" stroke="' + P.gold + '" stroke-opacity=".7" stroke-width=".8"/>');
          txt(mx, my + 2, label, 9.5, P.gold, "middle");
        }
      }
    });

    /* 站点与标签避让（同城聚簇，避免重叠糊成一团） */
    var boxes = [], labels = [], seenCity = {}, seenLabel = {}, seenLabCity = {}, cityCount = {};
    if (c.mode === "slice" || c.mode === "atlas") {
      c.people.forEach(function (p) {
        (p.steps || []).forEach(function (s) { cityCount[s.b] = (cityCount[s.b] || 0) + 1; });
      });
    }
    c.people.forEach(function (p) {
      (p.steps || []).forEach(function (s, i) {
        if ((c.mode === "slice" || c.mode === "atlas") && seenCity[s.b]) return;
        seenCity[s.b] = 1;
        var q = pr(s.lat, s.lng);
        var core = !!p.core;
        var r = c.mode === "journey" ? (i === 0 || i === p.steps.length - 1 ? 6.5 : 5) : (core ? 4.5 : 3);
        var fill = c.mode === "slice" ? (p.exact ? P.red : P.dim) : (core ? P.gold : P.line);
        var haloR = r + 3 + (c.mode === "journey" ? Math.min(6, (s.stay || 0) * 0.35) : 0);
        a('<circle cx="' + q.x.toFixed(1) + '" cy="' + q.y.toFixed(1) + '" r="' + haloR.toFixed(1) + '" fill="' + fill + '" fill-opacity=".18"/>');
        a('<circle cx="' + q.x.toFixed(1) + '" cy="' + q.y.toFixed(1) + '" r="' + r + '" fill="' + fill + '" stroke="' + P.panel + '" stroke-width="1.4"/>');
        if (c.mode === "slice" && cityCount[s.b] > 1) {
          a('<circle cx="' + q.x.toFixed(1) + '" cy="' + q.y.toFixed(1) + '" r="' + (r + 6) + '" fill="none" stroke="' + P.red + '" stroke-width="1.4" stroke-opacity=".8"/>');
        }
        var lab = "";
        if (c.mode === "journey") lab = p.f.modern ? s.b : (s.same ? s.a : s.a + "/" + s.b);
        else if (c.mode === "slice") lab = s.b + (cityCount[s.b] > 1 ? " · " + cityCount[s.b] + "人" : "");
        else if (core) lab = s.b;
        if (!lab || seenLabel[lab] || seenLabCity[s.b]) return;
        seenLabel[lab] = 1; seenLabCity[s.b] = 1;
        var w = lab.length * 9.6 + 10, h = 19, lx = q.x + 8, ly = q.y - 8;
        var hit = function () {
          return boxes.some(function (b) {
            return lx < b.x + b.w && lx + w > b.x && ly < b.y + b.h && ly + h > b.y;
          });
        };
        var tries = 0;
        while (tries < 8 && hit()) { ly -= 20; tries++; }
        if (hit() || ly < MAP.y + 12) {
          ly = q.y + 12; tries = 0;
          while (tries < 8 && hit()) { ly += 20; tries++; }
        }
        if (ly + h > MAP.y + MAP.h - 10) ly = MAP.y + MAP.h - h - 10;
        lx = Math.min(lx, MAP.x + MAP.w - w - 8);
        labels.push({ x: lx, y: ly, w: w, h: h, s: lab, importance: core || c.mode === "journey" });
        boxes.push({ x: lx, y: ly, w: w, h: h });
      });
    });
    labels.forEach(function (L) {
      a('<rect x="' + L.x.toFixed(1) + '" y="' + L.y.toFixed(1) + '" width="' + L.w.toFixed(1) + '" height="' + L.h +
        '" rx="5" fill="' + P.panel + '" fill-opacity=".9" stroke="' + P.grid + '" stroke-opacity=".7" stroke-width=".7"/>');
      txt(L.x + 5, L.y + 13.5, L.s, 9.5, L.importance ? P.ink : P.sub, "start", L.importance ? 600 : 0);
    });
    a('</g>');
    a('<rect x="' + MAP.x + '" y="' + MAP.y + '" width="' + MAP.w + '" height="' + MAP.h + '" rx="14" fill="none" stroke="' + P.gold + '" stroke-opacity=".5" stroke-width="1.2"/>');
    /* 图例 */
    var lx = MAP.x + 16, ly = MAP.y + 16;
    a('<rect x="' + lx + '" y="' + ly + '" width="230" height="30" rx="7" fill="' + P.panel + '" fill-opacity=".92" stroke="' + P.grid + '"/>');
    a('<line x1="' + (lx + 12) + '" y1="' + (ly + 15) + '" x2="' + (lx + 32) + '" y2="' + (ly + 15) + '" stroke="' + P.gold + '" stroke-width="3"/>');
    txt(lx + 38, ly + 19, c.mode === "journey" ? "确载行迹" : c.mode === "routes" ? "核心人物" : "当年确载", 10, P.sub);
    a('<circle cx="' + (lx + 130) + '" cy="' + (ly + 15) + '" r="4" fill="' + P.river + '"/>');
    txt(lx + 139, ly + 19, "河流山脉示意", 10, P.sub);

    /* 下方年表 */
    var top = tableTop;
    var secTitle = c.mode === "journey" ? "行迹年表" : c.mode === "slice" ? "当年人物" : c.mode === "routes" ? "沿途站点" : "人物索引";
    txt(52, top, "▤  " + secTitle, 15, P.gold, "start", 600, true);
    txt(W - 52, top, "共 " + c.totalStops + (c.mode === "journey" ? " 站 · 累计直线 " + c.totalKm.toLocaleString("zh-CN") + " km" : " 条"), 11, P.dim, "end");
    a('<line x1="52" y1="' + (top + 10) + '" x2="' + (W - 52) + '" y2="' + (top + 10) + '" stroke="' + P.grid + '"/>');

    for (var ci = 0; ci < 2; ci++) {
      var rx = 52 + ci * 556, ry = top + 34;
      for (var ri = 0; ri < perCol; ri++) {
        var idx = ci * perCol + ri;
        if (idx >= c.rows.length) break;
        var row = c.rows[idx];
        var line = c.mode === "journey"
          ? row[0] + "  ·  " + row[1] + "  ·  " + (row[2] === "—" ? row[3] : row[2] + " → " + row[3]) + "  ·  " + row[4]
          : row.map(function (v) { return String(v == null ? "" : v); }).join("  ·  ");
        if (line.length > 52) line = line.slice(0, 51) + "…";
        if (ri % 2 === 0) a('<rect x="' + (rx - 4) + '" y="' + (ry - 16) + '" width="544" height="25" rx="4" fill="' + P.panel + '" fill-opacity=".5"/>');
        txt(rx, ry, line, 11, ri % 2 === 0 ? P.ink : P.sub, "start", 0, false);
        ry += 28;
      }
    }
    if (c.rows.length > maxRows) {
      txt(52, top + 34 + perCol * 28 + 18, "余 " + (c.rows.length - maxRows) + " 条见 Markdown 卡片或 GeoJSON 导出", 11, P.gold);
    }

    /* 底栏 */
    a('<line x1="52" y1="' + (H - 92) + '" x2="' + (W - 52) + '" y2="' + (H - 92) + '" stroke="' + P.gold + '" stroke-opacity=".45"/>');
    var foot1 = c.mode === "journey"
      ? "站点 " + c.people[0].steps.length + " · 直线总里程 " + c.totalKm.toLocaleString("zh-CN") + " km · " + (c.extra.source || "正史本传及一手文献")
      : "人物 " + c.people.length + " · 收录站点 " + c.totalStops;
    txt(52, H - 66, foot1, 11, P.sub, "start", 0, true);
    if (c.mode === "journey" && c.extra.fig && c.extra.fig.evidence) {
      var ev = c.extra.fig.evidence;
      txt(W - 52, H - 66, "证据 A 逐站明载 " + ev.A + " · B 本传编年 " + ev.B + " · 朱砂虚线＝区间走向示意 " + ev.sketch + " 段",
        10, P.gold, "end");
    }
    txt(52, H - 44, "山川水系为示意，不绘国界/海岸线/行政区划；直线距离非实际道路里程；站点光晕＝停留年数；坐标 GCJ-02，不作测绘依据。", 10, P.dim);
    txt(W - 52, H - 44, "GENERATED " + c.generated, 10, P.gold, "end");
    a("</svg>");
    return out.join("\n");
  }

  /* ============================================================
     3. GeoJSON（RFC 7946 FeatureCollection，GCJ-02）
     ============================================================ */
  function buildGeoJSON(c) {
    c = c || context();
    var features = [], seq = 0;
    c.people.forEach(function (p) {
      var f = p.f, st = p.steps || [];
      if (st.length >= 2) {
        features.push({
          type: "Feature",
          id: "route-" + f.id,
          geometry: { type: "LineString", coordinates: st.map(function (s) { return [+s.lng.toFixed(6), +s.lat.toFixed(6)]; }) },
          properties: {
            kind: "route", figure_id: f.id, figure: f.name, era: f.eraName,
            title: f.title, born: f.born, died: f.died,
            stops: st.length, straight_line_km: sumSeg(st),
            core: !!p.core, modern_only: !!f.modern,
            evidence: f.evidence || null,
            inferred_legs: (f.segKind || []).filter(function (k) { return k === "sketch"; }).length,
            source: f.source || ""
          }
        });
      }
      st.forEach(function (s, i) {
        seq++;
        var prev = i ? st[i - 1] : null;
        features.push({
          type: "Feature",
          id: "stop-" + f.id + "-" + seq,
          geometry: { type: "Point", coordinates: [+s.lng.toFixed(6), +s.lat.toFixed(6)] },
          properties: {
            kind: "station", seq: i + 1, figure_id: f.id, figure: f.name, era: f.eraName,
            year: s.y, age: s.age, ancient_name: f.modern ? null : s.a,
            modern_name: s.b, station_title: s.title || "", account: s.text || "",
            source: s.src || "", phase: s.phase || "",
            exact_in_mode: c.mode === "slice" ? !!p.exact : true,
            leg_km: prev ? Math.round(havKm(prev, s)) : null,
            evidence_grade: s.grade || (s.src ? "A" : "B"),
            stay_years: s.stay || 0,
            leg_kind: i ? ((f.segKind && f.segKind[i - 1]) || "direct") : null,
            modern_only: !!f.modern,
            same_name: !!s.same,
            note: c.mode === "slice" ? (p.exact ? "当年确载" : "最近可考（截至该年最后一次有记载的站点）") : "确载行迹"
          }
        });
      });
    });
    return JSON.stringify({
      type: "FeatureCollection",
      name: c.fileBase,
      metadata: {
        generator: "人物行迹 · 一生舆图",
        generated_at: new Date().toISOString(),
        mode: c.mode, subject: c.subject, era: c.eraName,
        people_count: c.people.length, station_count: c.totalStops,
        coordinate_system: "GCJ-02",
        distance_method: "球面大圆直线距离（km），非实际道路里程",
        evidence_method: "A=逐站明载出处；B=本传编年可考（无逐站注）；leg_kind=sketch 表示相邻记载间隔 ≥15 年或跨距 ≥1200 km，中间路线走向为示意而非推定站点",
        compliance: "只标今城市坐标与站点连线，不绘国界、海岸线、行政区划或历史疆界；仅供历史地理研究示意，不作测绘依据。",
        disclaimer: c.note
      },
      features: features
    }, null, 2);
  }

  /* ---------- 下载 / 复制 / 提示 ---------- */
  function download(name, content, mime) {
    var blob = new Blob([content], { type: mime + ";charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 800);
  }
  var toastTimer = null;
  function toast(msg) {
    var el = byId("jr-export-toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2800);
  }
  function copyText(s) {
    var ta = document.createElement("textarea");
    ta.value = s; ta.style.cssText = "position:fixed;left:-9999px;top:0";
    document.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
    toast(ok ? "已复制 Markdown，可直接粘贴进 Obsidian" : "复制失败，请改用下载 .md");
  }

  /* ---------- 菜单交互 ---------- */
  var menu = byId("jr-export-menu");
  function openMenu(trigger) {
    var c = context();
    byId("jr-export-target").textContent = c.subject;
    byId("jr-export-kind").textContent = c.kindLabel;
    menu.classList.remove("hidden");
    var r = (trigger || document.querySelector("[data-jexport-trigger]")).getBoundingClientRect();
    var mw = menu.offsetWidth || 288, mh = menu.offsetHeight || 260;
    var left = Math.max(12, Math.min(window.innerWidth - mw - 12, r.right - mw));
    var top = r.bottom + 8 + mh > window.innerHeight ? Math.max(12, r.top - mh - 8) : r.bottom + 8;
    menu.style.left = left + "px";
    menu.style.top = top + "px";
  }
  function closeMenu() { if (menu) menu.classList.add("hidden"); }

  $$("[data-jexport-trigger]").forEach(function (b) {
    b.addEventListener("click", function (ev) {
      ev.stopPropagation();
      if (!menu.classList.contains("hidden") && menu._trigger === b) closeMenu();
      else { menu._trigger = b; openMenu(b); }
    });
  });
  if (menu) {
    menu.addEventListener("click", function (ev) {
      ev.stopPropagation();
      var btn = ev.target.closest("[data-jexport]");
      if (!btn) return;
      var kind = btn.getAttribute("data-jexport");
      var c = context();
      closeMenu();
      if (kind === "copy") { copyText(buildMarkdown(c)); return; }
      var ext = kind === "md" ? "md" : kind === "svg" ? "svg" : "geojson";
      var mime = kind === "md" ? "text/markdown" : kind === "svg" ? "image/svg+xml" : "application/geo+json";
      var content = kind === "md" ? buildMarkdown(c) : kind === "svg" ? buildSvg(c) : buildGeoJSON(c);
      download(c.fileBase + "." + ext, content, mime);
      toast("已导出 " + c.fileBase + "." + ext);
    });
  }
  document.addEventListener("click", function (ev) {
    if (menu && !menu.classList.contains("hidden") && !ev.target.closest("#jr-export-menu")) closeMenu();
  });
  document.addEventListener("keydown", function (ev) {
    if (/INPUT|TEXTAREA/.test(ev.target.tagName)) return;
    if ((ev.key === "e" || ev.key === "E") && !ev.ctrlKey && !ev.altKey && !ev.metaKey) {
      var trig = document.querySelector("#jmode-atlas:not(.hidden) [data-jexport-trigger]") || document.querySelector("#jmode-journey:not(.hidden) [data-jexport-trigger]");
      if (trig) { ev.preventDefault(); menu._trigger = trig; openMenu(trig); }
    } else if (ev.key === "Escape") closeMenu();
  });

  /* ---------- 对外接口（调试、深链接与二次开发） ---------- */
  window.JourneyExport = {
    context: context,
    build: function (type, c) {
      if (type === "md" || type === "markdown") return buildMarkdown(c);
      if (type === "svg") return buildSvg(c);
      if (type === "geojson") return buildGeoJSON(c);
      return null;
    },
    download: function (type, c) {
      c = c || context();
      var ext = type === "md" ? "md" : type === "svg" ? "svg" : "geojson";
      var mime = type === "md" ? "text/markdown" : type === "svg" ? "image/svg+xml" : "application/geo+json";
      download(c.fileBase + "." + ext, build(type, c), mime);
    }
  };

  /* 深链接：?mode=atlas 等切模式；?export=md|svg|geojson 将结果挂到隐藏 textarea，便于 headless 校验 */
  try {
    var qm = new URLSearchParams(location.search).get("mode");
    if (qm === "atlas" || qm === "journey") APP.mode(qm);
    var q = new URLSearchParams(location.search).get("export");
    if (q === "md" || q === "svg" || q === "geojson") {
      var txt = window.JourneyExport.build(q);
      var pre = document.createElement("textarea");
      pre.id = "jr-export-dump"; pre.style.display = "none"; pre.textContent = txt;
      document.body.appendChild(pre);
      document.title += " [EXPORT " + q.toUpperCase() + " " + txt.length + "]";
    }
  } catch (e) {}
})();
