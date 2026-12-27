/* ============================================================
   人物行迹 · 年份横切面 / 同载同城 / 专题路线
   与 journey-app.js 共用一幅舆图；所有结论只取已录入的确载站点，
   不推断未见记载的会面、驻留或路线。
   ============================================================ */
(function () {
  "use strict";

  var APP = window.JourneyApp;
  if (!APP) return;
  var figs = APP.figures, GEO = window.GEO_DATA;
  var ERA = window.ERA_DATA || { packs: {}, meta: [] };
  var PACKS = ERA.packs || {}, META = ERA.meta || [];
  var byId = function (id) { return document.getElementById(id); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  var clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  var yearShort = function (y) { return y < 0 ? "前" + Math.abs(y) : "" + y; };
  var yearLong = function (y) { return y < 0 ? "前 " + Math.abs(y) + " 年" : y + " 年"; };

  /* ---------- 独立 SVG 覆盖层（与单人行迹的 #jr-svg 解耦） ---------- */
  var stage = byId("jr-stage");
  var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("id", "jr-alt-svg");
  svg.setAttribute("class", "jr-svg jr-alt-svg hidden");
  svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
  stage.appendChild(svg);

  var BOX = { w: 1000, h: 620, lngMin: 73, lngMax: 135, latMin: 17, latMax: 54 };
  function pr(lat, lng) {
    return {
      x: (lng - BOX.lngMin) / (BOX.lngMax - BOX.lngMin) * BOX.w,
      y: (BOX.latMax - lat) / (BOX.latMax - BOX.latMin) * BOX.h
    };
  }
  var REF_CITIES = [
    "北京", "上海", "天津", "重庆", "广州", "成都", "西安", "兰州", "西宁", "银川", "乌鲁木齐",
    "喀什", "拉萨", "昆明", "贵阳", "南宁", "海口", "长沙", "武汉", "郑州", "济南", "南京",
    "杭州", "福州", "厦门", "台北", "沈阳", "长春", "哈尔滨", "呼和浩特", "太原", "石家庄",
    "合肥", "南昌", "青岛", "大连", "中国香港", "中国澳门"
  ];

  /* ---------- 年份索引 ---------- */
  var byYear = {};
  figs.forEach(function (f) {
    f.steps.forEach(function (s) {
      if (!byYear[s.y]) byYear[s.y] = [];
      byYear[s.y].push({ f: f, s: s });
    });
  });
  var years = Object.keys(byYear).map(Number).sort(function (a, b) { return a - b; });
  var yIdx = {};
  years.forEach(function (y, i) { yIdx[y] = i; });
  var minY = years[0], maxY = years[years.length - 1];

  // 在世人物截至 y 年的最近可考站（不外推、不假定一直驻留）
  function snapAt(y, mode) {
    var alive = [], exact = [];
    figs.forEach(function (f) {
      if (mode === "alive" && (f.born > y || f.died < y)) return;
      var last = null;
      for (var i = 0; i < f.steps.length; i++) {
        if (f.steps[i].y <= y) last = f.steps[i];
        else break;
      }
      if (!last) return;
      var item = { f: f, s: last, exact: last.y === y, gap: y - last.y };
      alive.push(item);
      if (last.y === y) exact.push(item);
    });
    if (mode === "exact") return { items: exact, exact: exact, alive: alive };
    return { items: alive, exact: exact, alive: alive };
  }
  // 同载同城：同一年在同一今城市均有确切行迹记录（不等于必然相见）
  function meetsAt(y) {
    var list = byYear[y] || [], groups = {}, order = [];
    list.forEach(function (it) {
      var k = it.s.b;
      if (!groups[k]) { groups[k] = []; order.push(k); }
      groups[k].push(it);
    });
    return order.map(function (k) { return { city: k, items: groups[k] }; })
      .filter(function (g) { return g.items.length >= 2; })
      .sort(function (a, b) { return b.items.length - a.items.length; });
  }
  var meetYears = [];
  years.forEach(function (y) { var m = meetsAt(y); if (m.length) meetYears.push({ y: y, groups: m }); });
  var meetYearSet = {};
  meetYears.forEach(function (m) { meetYearSet[m.y] = m; });

  /* ---------- 专题路线（全部取自已录入站点，按主题城市 + 核心人物组织） ---------- */
  var ROUTES = [
    {
      id: "silk", name: "丝路西行", sub: "出使 · 求法 · 经略西域",
      desc: "自长安西出，经河西走廊至西域诸城。只点亮已有确切记载的相关站点，核心人物为张骞、班超、法显、玄奘等。",
      cities: ("西安 咸阳 兰州 武威 张掖 酒泉 敦煌 吐鲁番 喀什 和田 库车 乌鲁木齐 西宁 银川 洛阳 楼兰 伊犁 哈密 宝鸡 天水 陇南 定西 灵州 固原 榆林").split(" "),
      core: "张骞 班超 法显 玄奘 霍去病 司马迁 裴矩 汉武帝".split(" "),
      years: null
    },
    {
      id: "canal", name: "大运河", sub: "南北漕脉 · 605—1911",
      desc: "以隋唐大运河与京杭大运河沿线今城市为轴，串起隋炀帝、白居易、苏轼、李清照、岳飞、文天祥等人的真实行迹。",
      cities: ("北京 天津 沧州 德州 济宁 聊城 淮安 扬州 南京 苏州 杭州 镇江 常州 洛阳 开封 商丘 郑州 嘉兴 绍兴 湖州 无锡 徐州 宿迁 蚌埠 滁州 马鞍山").split(" "),
      core: "隋炀帝 宇文恺 白居易 苏轼 李清照 岳飞 文天祥 林则徐 鲁迅".split(" "),
      years: [605, 1911]
    },
    {
      id: "south", name: "贬谪南行", sub: "逐客 · 流寓 · 江湖之远",
      desc: "黄州、惠州、儋州、永州、柳州、潮州……以苏轼、柳宗元、韩愈、欧阳修、王安石、林则徐等确载贬谪流寓经历的人物为主线。",
      cities: ("黄州 惠州 儋州 潮州 九江 永州 柳州 桂林 海口 三亚 眉山 宜宾 奉节 忠县 万州 郴州 岳阳 常德 衡阳 湘潭 遵义 贵阳 雷州 阳山 连州 南充 乐山 广元 荆州 襄阳").split(" "),
      core: "苏轼 柳宗元 韩愈 白居易 欧阳修 王安石 林则徐 文天祥 陆游 辛弃疾".split(" "),
      years: null
    },
    {
      id: "war", name: "烽火年代", sub: "1931—1945 · 山河未改",
      desc: "抗战十四年间有确切行迹记载的人物与城市。仅标注史料载明的当年站点，不作行军路线或避难路径的推定。",
      cities: ("北京 上海 南京 武汉 长沙 重庆 成都 昆明 贵阳 西安 延安 桂林 广州 福州 厦门 兰州 遵义 赣州 南昌 杭州 苏州 天津 济南 郑州 太原 沈阳 哈尔滨 长春 中国香港 中国澳门 台北 保定 石家庄 青岛 徐州 开封 洛阳 岳阳 宜昌 衡阳 柳州 南宁 肇庆 汕头 泉州 温州 宁波 九江").split(" "),
      core: "毛泽东 周恩来 朱德 邓小平 宋庆龄 鲁迅 蔡元培 胡适 陈独秀 李大钊 华罗庚 李四光 邓稼先 钱学森 袁隆平".split(" "),
      years: [1931, 1945]
    },
    {
      id: "exam", name: "游学与仕途", sub: "从曲阜到京师",
      desc: "以孔子、李白、杜甫、欧阳修、王安石、朱熹、王阳明、张居正、梁启超、胡适等人的游学、应试与任职行迹，看士人如何穿过帝国与近代的城市网络。",
      cities: ("西安 洛阳 开封 南京 杭州 北京 成都 苏州 扬州 曲阜 兖州 太原 镇江 湖州 绍兴 嘉兴 福州 济南 长沙 南昌 武汉 武昌 保定 天津 徐州 汉中 襄阳 荆州 安庆 南昌 金华 温州 泉州 漳州").split(" "),
      core: "孔子 李白 杜甫 白居易 韩愈 欧阳修 苏轼 王安石 司马光 朱熹 王阳明 张居正 徐霞客 林则徐 梁启超 胡适".split(" "),
      years: null
    }
  ];

  function routeData(r) {
    var citySet = {};
    r.cities.forEach(function (c) { citySet[c] = 1; });
    var coreSet = {};
    r.core.forEach(function (n) { coreSet[n] = 1; });
    var people = [];
    figs.forEach(function (f) {
      var hits = f.steps.filter(function (s) {
        return citySet[s.b] && (!r.years || (s.y >= r.years[0] && s.y <= r.years[1]));
      });
      if (!hits.length) return;
      if (!coreSet[f.name] && hits.length < 2) return;
      people.push({ f: f, hits: hits, core: !!coreSet[f.name] });
    });
    people.sort(function (a, b) {
      return (b.core ? 1 : 0) - (a.core ? 1 : 0) || b.hits.length - a.hits.length || a.f.born - b.f.born;
    });
    return people;
  }
  ROUTES.forEach(function (r) { r.people = routeData(r); });

  /* 浅色深链接（?theme=light），便于截图与分享 */
  try {
    if (new URLSearchParams(location.search).get("theme") === "light") {
      document.body.classList.add("light");
      var tb = byId("btn-theme");
      if (tb) tb.textContent = "☀";
    }
  } catch (e) {}

  /* ---------- 状态 ---------- */
  var st = {
    mode: "journey",
    yi: Math.max(0, yIdx[753] != null ? yIdx[753] : Math.floor(years.length / 2)),
    sliceMode: "alive",
    focusCity: "",
    routeId: ROUTES[0].id,
    focusRouteCity: "",
    playing: false,
    playTimer: null
  };
  var view = { cx: 500, cy: 310, w: 1000, h: 620 };
  var camTarget = { cx: 500, cy: 310, w: 1000, h: 620 };
  var raf = null, altScene = null, onlineLayers = null;

  /* ---------- 在线图层（复用同一张 TMap.Map） ---------- */
  function ensureOnline() {
    if (onlineLayers || !APP.isOnline()) return onlineLayers;
    var map = APP.getMap(), TMap = window.TMap;
    if (!map || !TMap) return null;
    function pin(color, ring) {
      var s = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="-20 -20 40 40">' +
        '<circle cx="0" cy="0" r="15" fill="' + color + '" fill-opacity=".16"/>' +
        (ring ? '<circle cx="0" cy="0" r="11" fill="none" stroke="' + color + '" stroke-width="1.4" stroke-opacity=".7"/>' : "") +
        '<circle cx="0" cy="0" r="5.5" fill="' + color + '" stroke="#fff" stroke-width="1.4"/></svg>';
      return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);
    }
    var styles = {}, palette = { gold: "#d4af5f", red: "#ff7a5c", blue: "#8fd0c8" };
    Object.keys(palette).forEach(function (k) {
      styles[k] = new TMap.MarkerStyle({ width: 40, height: 40, anchor: { x: 20, y: 20 }, src: pin(palette[k], k === "red") });
    });
    try {
      onlineLayers = {
        line: new TMap.MultiPolyline({ map: map, styles: {
          trail: new TMap.PolylineStyle({ color: "#9fc0b8", width: 2, borderWidth: 0, lineCap: "round" }),
          main: new TMap.PolylineStyle({ color: "#ffd98a", width: 3.4, borderWidth: 1, borderColor: "#ffffff", lineCap: "round" })
        }, geometries: [] }),
        node: new TMap.MultiMarker({ map: map, styles: styles, geometries: [] }),
        lab: new TMap.MultiLabel({ map: map, styles: {
          c: new TMap.MultiLabelStyle({ color: "#ffe6ae", size: 14, offset: { x: 0, y: -20 }, alignment: "center", verticalAlignment: "bottom", strokeColor: "#0f1115", strokeWidth: 3 })
        }, geometries: [] })
      };
    } catch (e) { onlineLayers = null; }
    return onlineLayers;
  }
  function clearOnlineAlt() {
    if (!onlineLayers) return;
    Object.keys(onlineLayers).forEach(function (k) {
      try { onlineLayers[k].setGeometries([]); } catch (e) {}
    });
  }

  /* ---------- SVG 基础底图（经纬网格 / 山川 / 今城市参照） ---------- */
  function baseSvg() {
    var PHYS = (window.JOURNEY_DATA || {}).phys || { rivers: [], mountains: [] };
    var s = '<g class="jr-grid">';
    for (var lng = 75; lng <= 135; lng += 5) {
      var gx = pr(30, lng).x;
      s += '<line class="jr-grid-line" x1="' + gx.toFixed(1) + '" y1="0" x2="' + gx.toFixed(1) + '" y2="' + BOX.h + '" stroke-dasharray="2 8"/>' +
        '<text class="jr-grid-text" x="' + (gx + 3).toFixed(1) + '" y="14">' + lng + "°E</text>";
    }
    for (var lat = 20; lat <= 50; lat += 5) {
      var gy = pr(lat, 100).y;
      s += '<line class="jr-grid-line" x1="0" y1="' + gy.toFixed(1) + '" x2="' + BOX.w + '" y2="' + gy.toFixed(1) + '" stroke-dasharray="2 8"/>' +
        '<text class="jr-grid-text" x="5" y="' + (gy - 4).toFixed(1) + '">' + lat + "°N</text>";
    }
    s += "</g>";
    s += '<g class="jr-phys" id="alt-phys"><g class="jr-phys-rivers">';
    PHYS.rivers.forEach(function (r) {
      var rd = r.path.map(function (p, i) { var q = pr(p[0], p[1]); return (i ? "L" : "M") + q.x.toFixed(1) + " " + q.y.toFixed(1); }).join(" ");
      s += '<path class="jr-river" d="' + rd + '"/>';
    });
    s += '</g><g class="jr-phys-mtns">';
    PHYS.mountains.forEach(function (m) {
      var q = pr(m.lat, m.lng);
      s += '<g class="jr-mtn" data-x="' + q.x.toFixed(1) + '" data-y="' + q.y.toFixed(1) + '">' +
        '<path class="jr-mtn-icon" d="M -9 4 L -4.5 -4 L -1.5 0.5 L 3 -7 L 9 4"/>' +
        '<text class="jr-mtn-name" x="0" y="-9">' + esc(m.name) + "</text></g>";
    });
    s += "</g></g>";
    s += '<g class="jr-refs" id="alt-refs">';
    REF_CITIES.forEach(function (name) {
      var city = GEO.city[name];
      if (!city) return;
      var g = GEO.toGCJ02(city[0], city[1]), q = pr(g[0], g[1]);
      s += '<circle class="jr-ref-dot" cx="' + q.x.toFixed(1) + '" cy="' + q.y.toFixed(1) + '" r="2"/>' +
        '<text class="jr-ref-name" data-x="' + q.x.toFixed(1) + '" data-y="' + q.y.toFixed(1) + '" x="' + (q.x + 5).toFixed(1) + '" y="' + (q.y + 3.4).toFixed(1) + '">' + esc(name) + "</text>";
    });
    s += "</g>";
    return s;
  }
  function geoOf(city) {
    var c = GEO.city[city];
    if (!c) return null;
    var g = GEO.toGCJ02(c[0], c[1]);
    return { lat: g[0], lng: g[1], x: pr(g[0], g[1]).x, y: pr(g[0], g[1]).y };
  }

  /* ---------- 通用相机（SVG viewBox 作相机，屏幕像素恒定） ---------- */
  function applyAltView() {
    if (st.mode === "journey" || st.mode === "atlas" || !altScene) return;
    var x = view.cx - view.w / 2, y = view.cy - view.h / 2;
    svg.setAttribute("viewBox", x.toFixed(2) + " " + y.toFixed(2) + " " + view.w.toFixed(2) + " " + view.h.toFixed(2));
    var rc = svg.getBoundingClientRect(), wpx = rc.width || 960;
    var u = view.w / wpx;
    altScene.refDots.forEach(function (d) { d.setAttribute("r", (u * 2).toFixed(2)); });
    altScene.refNames.forEach(function (t) {
      t.el.setAttribute("font-size", (u * 10).toFixed(2));
      t.el.setAttribute("x", (t.x + u * 5).toFixed(2));
      t.el.setAttribute("y", (t.y + u * 3.4).toFixed(2));
    });
    altScene.gridTexts.forEach(function (t) { t.setAttribute("font-size", (u * 10).toFixed(2)); });
    altScene.mtns.forEach(function (g) {
      g.setAttribute("transform", "translate(" + g.getAttribute("data-x") + "," + g.getAttribute("data-y") + ") scale(" + u.toFixed(4) + ")");
    });
    altScene.clusters.forEach(function (c) {
      c.dot.setAttribute("r", (u * (c.meet ? 7.5 : (c.n > 1 ? 6 : 4.6))).toFixed(2));
      if (c.ring) c.ring.setAttribute("r", (u * (c.meet ? 12 : 9.5)).toFixed(2));
      if (c.lab) {
        c.lab.setAttribute("font-size", (u * (c.meet ? 13 : 11.5)).toFixed(2));
        c.lab.setAttribute("stroke-width", (u * 2.6).toFixed(2));
      }
    });
    altScene.counts.forEach(function (t) { t.setAttribute("font-size", (u * 9).toFixed(2)); });
    layoutAltLabels(u);
  }
  function layoutAltLabels(u) {
    var ox = view.cx - view.w / 2, oy = view.cy - view.h / 2;
    var boxes = altScene.clusters.map(function (c) {
      return { l: (c.x - ox) / u - 7, r: (c.x - ox) / u + 7, t: (c.y - oy) / u - 7, b: (c.y - oy) / u + 7 };
    });
    function hit(b) {
      for (var i = 0; i < boxes.length; i++) {
        var o = boxes[i];
        if (b.l < o.r + 3 && b.r + 3 > o.l && b.t < o.b + 2 && b.b + 2 > o.t) return true;
      }
      return false;
    }
    var list = altScene.clusters.filter(function (c) { return c.lab; }).sort(function (a, b) {
      return (b.meet ? 1 : 0) - (a.meet ? 1 : 0) || b.n - a.n;
    });
    list.forEach(function (c) {
      var sx = (c.x - ox) / u, sy = (c.y - oy) / u;
      var txt = c.lab.textContent || "", w = txt.length * 12.6 + 8, h = 19;
      var cands = [-15, 22, -31, 38, -47, 54];
      var off = cands[0];
      for (var i = 0; i < cands.length; i++) {
        var b = { l: sx - w / 2, r: sx + w / 2, t: sy + cands[i] - h * 0.82, b: sy + cands[i] + h * 0.26 };
        if (!hit(b)) { off = cands[i]; boxes.push(b); break; }
      }
      c.lab.setAttribute("y", (c.y + u * off).toFixed(2));
    });
  }
  function requestAltFrame() {
    if (raf) return;
    raf = window.requestAnimationFrame(function tick() {
      raf = null;
      var moved = false;
      if (Math.abs(view.cx - camTarget.cx) > 0.2 || Math.abs(view.cy - camTarget.cy) > 0.2 || Math.abs(view.w - camTarget.w) > 0.2) {
        view.cx += (camTarget.cx - view.cx) * 0.12;
        view.cy += (camTarget.cy - view.cy) * 0.12;
        view.w += (camTarget.w - view.w) * 0.12;
        view.h = view.w / ((svg.getBoundingClientRect().width || 960) / (svg.getBoundingClientRect().height || 620));
        moved = true;
      }
      applyAltView();
      if (moved) requestAltFrame();
    });
  }
  function resetCamera() {
    view = { cx: 500, cy: 310, w: 1000, h: 620 };
    camTarget = { cx: 500, cy: 310, w: 1000, h: 620 };
    var map = APP.getMap();
    if (APP.isOnline() && map) {
      try { if (map.easeTo) map.easeTo({ center: new window.TMap.LatLng(34.3, 108.5), zoom: 4.2, duration: 700 });
        else { map.setCenter && map.setCenter(new window.TMap.LatLng(34.3, 108.5)); map.setZoom && map.setZoom(4.2); } } catch (e) {}
    }
    requestAltFrame();
  }
  function focusCity(city) {
    var g = geoOf(city);
    if (!g) return;
    camTarget = { cx: g.x, cy: g.y, w: 320, h: 320 / ((svg.getBoundingClientRect().width || 960) / (svg.getBoundingClientRect().height || 620)) };
    requestAltFrame();
    var map = APP.getMap();
    if (APP.isOnline() && map) {
      try { if (map.easeTo) map.easeTo({ center: new window.TMap.LatLng(g.lat, g.lng), zoom: 6.5, duration: 800 });
        else { map.setCenter && map.setCenter(new window.TMap.LatLng(g.lat, g.lng)); map.setZoom && map.setZoom(6.5); } } catch (e) {}
    }
  }

  /* ---------- 离线交互：滚轮 / 拖拽 ---------- */
  svg.addEventListener("wheel", function (ev) {
    if (st.mode === "journey" || st.mode === "atlas" || APP.isOnline()) return;
    ev.preventDefault();
    var r = svg.getBoundingClientRect();
    var fx = (ev.clientX - r.left) / r.width, fy = (ev.clientY - r.top) / r.height;
    var wx = view.cx - view.w / 2 + fx * view.w, wy = view.cy - view.h / 2 + fy * view.h;
    var nw = clamp(view.w * Math.exp(ev.deltaY * 0.0016), 60, 2400);
    var ratio = r.width / r.height;
    view.w = nw; view.h = nw / ratio;
    view.cx = wx + (0.5 - fx) * view.w; view.cy = wy + (0.5 - fy) * view.h;
    camTarget = { cx: view.cx, cy: view.cy, w: view.w, h: view.h };
    applyAltView();
  }, { passive: false });
  var drag = null;
  svg.addEventListener("mousedown", function (ev) {
    if (APP.isOnline() || ev.target.closest(".alt-cluster")) return;
    var r = svg.getBoundingClientRect();
    drag = { x: ev.clientX, y: ev.clientY, cx: view.cx, cy: view.cy, w: r.width, h: r.height };
  });
  window.addEventListener("mousemove", function (ev) {
    if (!drag) return;
    view.cx = drag.cx - (ev.clientX - drag.x) / drag.w * view.w;
    view.cy = drag.cy - (ev.clientY - drag.y) / drag.h * view.h;
    camTarget = { cx: view.cx, cy: view.cy, w: view.w, h: view.h };
    applyAltView();
  });
  window.addEventListener("mouseup", function () { drag = null; });

  /* ---------- 渲染：年份横切面 ---------- */
  function renderSlice() {
    var y = years[st.yi], data = snapAt(y, st.sliceMode), meets = meetsAt(y);
    var meetCities = {};
    meets.forEach(function (g) { meetCities[g.city] = g; });

    byId("jr-slice-year").textContent = yearLong(y);
    var eraLabel = "";
    META.forEach(function (m) {
      if ((m.start == null || m.start <= y) && (m.end == null || y <= m.end)) eraLabel = m.name;
    });
    byId("jr-slice-stat").innerHTML =
      (eraLabel ? '<span class="alt-era-tag">' + esc(eraLabel) + "</span>" : "") +
      "在世可考 <b>" + data.alive.length + "</b> 人 · 当年确载 <b>" + data.exact.length + "</b> 人 · 同载同城 <b>" + meets.length + "</b> 处";
    byId("jr-station-badge").textContent = yearShort(y) + " · 在世 " + data.alive.length + " 人";
    byId("jr-fig-name").textContent = "年份横切面";
    byId("jr-fig-title").textContent = "同一年，谁在何处";
    byId("jr-map-sub").textContent = "拖动年份轴 · 点城市看人物 · 滚轮缩放";
    byId("jr-alt-rail-title").textContent = "同载同城";
    byId("jr-alt-rail-sub").textContent = yearShort(y) + " 年 · " + meets.length + " 处";

    // 侧栏：当年交汇 + 全局交汇年份入口
    var side = byId("jr-alt-side");
    var h = '<div class="alt-note">「同载同城」指同一年在同一今城市均有确切行迹记载，<b>不等于必然相见</b>；「最近可考」指截至该年最后一次有记载的站点，不推定持续驻留。</div>';
    h += '<div class="alt-side-head">当年交汇 <small>' + meets.length + "</small></div>";
    if (!meets.length) {
      h += '<div class="alt-empty">该年暂无两人以上同载同城。</div>';
    } else {
      meets.forEach(function (g) {
        var a0 = g.items[0].s.a, same = g.items.every(function (it) { return it.s.a === a0; });
        h += '<button class="alt-meet-card' + (st.focusCity === g.city ? " active" : "") + '" data-city="' + esc(g.city) + '">' +
          '<div class="alt-meet-top"><b>' + esc(g.city) + '</b><span>' + g.items.length + ' 人</span></div>' +
          '<div class="alt-meet-names">' + g.items.map(function (it) {
            return '<i style="background:' + esc(it.f.color) + '"></i>' + esc(it.f.name) + (it.s.a === a0 ? "" : "（" + esc(it.s.a) + "）");
          }).join("、") + "</div>" +
          (same ? '<div class="alt-meet-a">古 ' + esc(a0) + "</div>" : "") + "</button>";
      });
    }
    /* 事件锚点：当年天下大事（接 eras.js 全史事件） */
    var NH = window.NavHub;
    if (NH) {
      var evs = NH.eventsAtYear(y), exactEv = evs.length > 0;
      if (!exactEv) evs = NH.eventsNearYear(y, 4).slice(0, 4);
      else evs = evs.slice(0, 8);
      h += '<div class="alt-side-head">当年天下 <small>' +
        (exactEv ? yearLong(y) + " · " + evs.length + " 件" : "近邻 ±4 年 · " + evs.length + " 件") + "</small></div>";
      if (!evs.length) h += '<div class="alt-empty">该年附近暂无收录史事。</div>';
      evs.forEach(function (e) {
        var off = e.year - y;
        h += '<div class="alt-event-card" data-ev="' + esc(e.uid) + '">' +
          '<div class="alt-ev-top" data-ev-toggle="' + esc(e.uid) + '" title="点击展开历史意义"><b>' + esc(e.title) + '</b>' +
          '<span class="alt-ev-y">' + esc(yearShort(e.year)) + (off ? (off > 0 ? " 后" : " 前") + Math.abs(off) + " 年" : "") + '</span></div>' +
          '<div class="alt-ev-sub">' + esc(e.era) + (e.location ? " · " + esc(e.location) : "") + "</div>" +
          '<div class="alt-ev-links">' + NH.eventLinks(e) + "</div>" +
          '<div class="alt-event-detail hidden">' + esc(e.significance || e.hook || "") +
          '<div class="alt-ev-src">史料出处：' + esc(e.source || "见本传") + "</div></div></div>";
      });
    }
    var near = meetYears.filter(function (m) { return m.y >= y - 120 && m.y <= y + 120 && m.y !== y; }).slice(0, 12);
    h += '<div class="alt-side-head">前后交汇年份 <small>点击直达</small></div><div class="alt-year-chips">';
    near.forEach(function (m) {
      h += '<button class="alt-ychip" data-y="' + m.y + '">' + esc(yearShort(m.y)) + '<em>' + m.groups.length + "</em></button>";
    });
    h += "</div>";
    side.innerHTML = h;

    // 底部列表：当年确载人物（按城聚合）
    var list = byId("jr-alt-list");
    var ordered = data.items.slice().sort(function (a, b) {
      return (b.exact ? 1 : 0) - (a.exact ? 1 : 0) || a.f.name.localeCompare(b.f.name, "zh");
    });
    list.innerHTML = '<div class="alt-list-head">当年人物 · <small>点击人名看其一生行迹</small></div>' +
      '<div class="alt-list-grid">' + ordered.map(function (it) {
        return '<button class="alt-person' + (it.exact ? " exact" : "") + '" data-pf="' + esc(it.f.id) + '" data-pc="' + esc(it.s.b) + '">' +
          '<i style="background:' + esc(it.f.color) + '"></i>' +
          '<b>' + esc(it.f.name) + "</b>" +
          '<span>' + esc(it.s.b) + " · " + esc(it.s.a) + "</span>" +
          '<em>' + (it.exact ? "当年确载" : "最近可考·" + yearShort(it.s.y)) + "</em></button>";
      }).join("") + "</div>";

    // 按今城市聚合点位
    var clusters = {}, order = [];
    data.items.forEach(function (it) {
      var k = it.s.b;
      if (!clusters[k]) { clusters[k] = { city: k, items: [], exact: false, meet: !!meetCities[k] }; order.push(k); }
      clusters[k].items.push(it);
      if (it.exact) clusters[k].exact = true;
    });
    var pts = order.map(function (k) {
      var c = clusters[k], g = geoOf(k);
      if (!g) return null;
      c.x = g.x; c.y = g.y; c.lat = g.lat; c.lng = g.lng;
      return c;
    }).filter(Boolean);

    // 事件绑定
    $$("[data-city]", side).forEach(function (el) {
      el.addEventListener("click", function () {
        showCityCard(el.getAttribute("data-city"), clusters, meets, y);
        focusCity(el.getAttribute("data-city"));
      });
    });
    $$("[data-y]", side).forEach(function (el) {
      el.addEventListener("click", function () { setYear(parseInt(el.getAttribute("data-y"), 10)); });
    });
    $$("[data-pf]", list).forEach(function (el) {
      el.addEventListener("click", function () {
        if (el.getAttribute("data-pc")) showCityCard(el.getAttribute("data-pc"), clusters, meets, y);
      });
    });
    $$("[data-ev-toggle]", side).forEach(function (el) {
      el.addEventListener("click", function () {
        var card = el.closest(".alt-event-card");
        var d = card && card.querySelector(".alt-event-detail");
        if (d) d.classList.toggle("hidden");
      });
    });
    $$("[data-goto-fig]", byId("jr-slice-city")).forEach(function (el) {
      el.addEventListener("click", function () {
        APP.select(el.getAttribute("data-goto-fig"));
        APP.mode("journey");
      });
    });

    drawAltScene(pts, data, meets, y, "slice");
    if (st.focusCity && clusters[st.focusCity]) showCityCard(st.focusCity, clusters, meets, y);
  }

  function showCityCard(city, clusters, meets, y) {
    var c = clusters[city], box = byId("jr-slice-city");
    if (!c) { box.classList.add("hidden"); return; }
    st.focusCity = city;
    byId("jr-slice-year").textContent = yearLong(y);
    var g = meets.filter(function (m) { return m.city === city; })[0];
    var html = '<div class="alt-card-head"><b>' + esc(city) + '</b><span>' + c.items.length + " 人" +
      (g ? ' · <em>同载同城</em>' : "") + '</span><button class="alt-card-x" title="关闭">×</button></div>';
    html += '<div class="alt-card-list">' + c.items.map(function (it) {
      return '<button class="alt-card-person" data-goto-fig="' + esc(it.f.id) + '">' +
        '<i style="background:' + esc(it.f.color) + '"></i><b>' + esc(it.f.name) + "</b>" +
        '<span>' + esc(yearShort(it.s.y)) + " · " + esc(it.s.a) + "</span>" +
        '<em>' + (it.exact ? "确载" : "最近可考") + "</em></button>";
    }).join("") + "</div>";
    box.innerHTML = html;
    box.classList.remove("hidden");
    var x = box.querySelector(".alt-card-x");
    if (x) x.addEventListener("click", function () { box.classList.add("hidden"); st.focusCity = ""; });
    $$("[data-goto-fig]", box).forEach(function (el) {
      el.addEventListener("click", function () { APP.select(el.getAttribute("data-goto-fig")); APP.mode("journey"); });
    });
    $$(".alt-meet-card").forEach(function (el) { el.classList.toggle("active", el.getAttribute("data-city") === city); });
  }

  /* ---------- 渲染：专题路线 ---------- */
  function renderRoutes() {
    var r = ROUTES.filter(function (x) { return x.id === st.routeId; })[0] || ROUTES[0];
    byId("jr-fig-name").textContent = r.name;
    byId("jr-fig-title").textContent = r.sub;
    byId("jr-map-sub").textContent = "点城市或人物看沿途站点 · 滚轮缩放";
    byId("jr-routes-name").textContent = r.name;
    byId("jr-routes-stat").textContent = r.people.length + " 位相关人物 · " +
      r.people.reduce(function (a, p) { return a + p.hits.length; }, 0) + " 个专题站点";
    byId("jr-station-badge").textContent = r.name + " · " + r.people.length + " 人";
    byId("jr-alt-rail-title").textContent = "路线人物";
    byId("jr-alt-rail-sub").textContent = r.people.length + " 人";

    var side = byId("jr-alt-side");
    side.innerHTML = '<div class="alt-note">' + esc(r.desc) + "</div>" +
      '<div class="alt-side-head">核心人物 <small>点击看其一生</small></div>' +
      r.people.filter(function (p) { return p.core; }).map(function (p) {
        return '<button class="alt-route-person" data-goto-fig="' + esc(p.f.id) + '">' +
          '<i style="background:' + esc(p.f.color) + '"></i><b>' + esc(p.f.name) + "</b>" +
          '<span>' + p.hits.map(function (s) { return esc(s.b); }).join(" → ") + "</span></button>";
      }).join("") +
      '<div class="alt-side-head">同代过客 <small>路线城市内亦有载</small></div>' +
      '<div class="alt-guest-list">' + r.people.filter(function (p) { return !p.core; }).map(function (p) {
        return '<button class="alt-ychip" data-goto-fig="' + esc(p.f.id) + '">' + esc(p.f.name) + "<em>" + p.hits.length + "</em></button>";
      }).join("") + "</div>";

    var list = byId("jr-alt-list");
    list.innerHTML = '<div class="alt-list-head">专题站点 · <small>点击人物看其完整一生</small></div>' +
      '<div class="alt-list-grid">' + r.people.map(function (p) {
        return '<button class="alt-person' + (p.core ? " exact" : "") + '" data-goto-fig="' + esc(p.f.id) + '">' +
          '<i style="background:' + esc(p.f.color) + '"></i><b>' + esc(p.f.name) + "</b>" +
          '<span>' + p.hits.slice(0, 4).map(function (s) { return esc(s.b); }).join(" → ") + (p.hits.length > 4 ? " …" : "") + "</span>" +
          "<em>" + p.hits.length + " 站</em></button>";
      }).join("") + "</div>";

    // 按今城市聚合专题站点
    var clusters = {}, order = [];
    r.people.forEach(function (p) {
      p.hits.forEach(function (s) {
        if (!clusters[s.b]) { clusters[s.b] = { city: s.b, items: [], exact: true, meet: false }; order.push(s.b); }
        clusters[s.b].items.push({ f: p.f, s: s, exact: true });
      });
    });
    var pts = order.map(function (k) {
      var c = clusters[k], g = geoOf(k);
      if (!g) return null;
      c.x = g.x; c.y = g.y; c.lat = g.lat; c.lng = g.lng;
      c.meet = c.items.length >= 2;
      return c;
    }).filter(Boolean);

    $$("[data-goto-fig]", side).concat($$("[data-goto-fig]", list)).forEach(function (el) {
      el.addEventListener("click", function () {
        APP.select(el.getAttribute("data-goto-fig"));
        APP.mode("journey");
      });
    });
    $$("[data-rcity]", byId("jr-routes-card")).forEach(function (el) {
      el.addEventListener("click", function () {
        APP.select(el.getAttribute("data-rcity"));
        APP.mode("journey");
      });
    });

    drawAltScene(pts, { items: r.people, exact: r.people, alive: r.people }, [], 0, "routes", r);
  }

  function showRouteCard(city, clusters) {
    var c = clusters[city], box = byId("jr-routes-card");
    if (!c) { box.classList.add("hidden"); return; }
    box.innerHTML = '<div class="alt-card-head"><b>' + esc(city) + '</b><span>' + c.items.length + " 位人物</span>" +
      '<button class="alt-card-x" title="关闭">×</button></div>' +
      '<div class="alt-card-list">' + c.items.map(function (it) {
        return '<button class="alt-card-person" data-rcity="' + esc(it.f.id) + '">' +
          '<i style="background:' + esc(it.f.color) + '"></i><b>' + esc(it.f.name) + "</b>" +
          "<span>" + esc(yearLong(it.s.y)) + " · " + esc(it.s.a) + "</span><em>看一生</em></button>";
      }).join("") + "</div>";
    box.classList.remove("hidden");
    var x = box.querySelector(".alt-card-x");
    if (x) x.addEventListener("click", function () { box.classList.add("hidden"); });
    $$("[data-rcity]", box).forEach(function (el) {
      el.addEventListener("click", function () { APP.select(el.getAttribute("data-rcity")); APP.mode("journey"); });
    });
  }

  /* ---------- 绘制场景（离线 SVG + 在线 TMap 双引擎） ---------- */
  function drawAltScene(pts, data, meets, y, kind, route) {
    var clusters = {};
    pts.forEach(function (p) { clusters[p.city] = p; });
    // 标签策略：相遇点 / 多人簇 / 当年确载 / 焦点城市；避免全图糊成一片
    var labelled = {};
    pts.forEach(function (p) {
      labelled[p.city] = !!(p.meet || p.n > 1 || p.exact || (kind === "slice" && st.focusCity === p.city));
    });

    if (APP.isOnline()) {
      var L = ensureOnline();
      if (L) {
        var TMap = window.TMap, lines = [], nodes = [], labels = [];
        if (kind === "slice") {
          // 在世人物截至该年的已行轨迹（淡色背景）
          data.items.forEach(function (it, pi) {
            var path = it.f.steps.filter(function (s) { return s.y <= y; }).map(function (s) {
              return new TMap.LatLng(s.lat, s.lng);
            });
            if (path.length >= 2) lines.push({ id: "t" + pi, styleId: "trail", paths: path });
          });
        } else if (route) {
          route.people.forEach(function (p, pi) {
            if (p.hits.length >= 2) lines.push({ id: "r" + pi, styleId: "main", paths: p.hits.map(function (s) { return new TMap.LatLng(s.lat, s.lng); }) });
          });
        }
        pts.forEach(function (p, i) {
          nodes.push({ id: "p" + i, styleId: p.meet ? "red" : (p.n > 1 ? "gold" : "blue"), position: new TMap.LatLng(p.lat, p.lng) });
          if (labelled[p.city]) labels.push({ id: "l" + i, styleId: "c", position: new TMap.LatLng(p.lat, p.lng), content: p.city + (p.n > 1 ? " · " + p.n : "") });
        });
        try {
          L.line.setGeometries(lines); L.node.setGeometries(nodes); L.lab.setGeometries(labels);
        } catch (e) {}
      }
      altScene = { clusters: [] };
      return;
    }

    var s = baseSvg();
    s += '<g id="alt-trails">';
    if (kind === "slice") {
      data.items.forEach(function (it) {
        var path = it.f.steps.filter(function (sp) { return sp.y <= y; });
        if (path.length < 2) return;
        var d = path.map(function (sp, i) { var q = pr(sp.lat, sp.lng); return (i ? "L" : "M") + q.x.toFixed(1) + " " + q.y.toFixed(1); }).join(" ");
        s += '<path class="alt-trail" d="' + d + '"/>';
      });
    } else if (route) {
      route.people.forEach(function (p) {
        if (p.hits.length < 2) return;
        var d = p.hits.map(function (sp, i) { var q = pr(sp.lat, sp.lng); return (i ? "L" : "M") + q.x.toFixed(1) + " " + q.y.toFixed(1); }).join(" ");
        s += '<path class="alt-route-line' + (p.core ? " core" : "") + '" d="' + d + '"/>';
      });
    }
    s += "</g>";
    s += '<g id="alt-pts">';
    pts.forEach(function (p, i) {
      var cls = "alt-cluster" + (p.meet ? " meet" : "") + (p.n > 1 ? " multi" : "") + (labelled[p.city] ? " labelled" : "");
      s += '<g class="' + cls + '" data-city="' + esc(p.city) + '">' +
        (p.meet || p.n > 1 ? '<circle class="alt-c-ring" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="9.5"/>' : "") +
        '<circle class="alt-c-dot" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="4.6"/>' +
        (labelled[p.city] ? '<text class="alt-c-lab" x="' + p.x.toFixed(1) + '" y="' + (p.y - 15).toFixed(1) + '" font-size="11.5">' + esc(p.city) + "</text>" : "") +
        (p.n > 1 ? '<text class="alt-c-count" x="' + p.x.toFixed(1) + '" y="' + (p.y + 3.2).toFixed(1) + '" font-size="9">' + p.n + "</text>" : "") +
        "</g>";
    });
    s += "</g>";
    svg.innerHTML = s;
    svg.classList.remove("hidden");

    altScene = {
      clusters: pts.map(function (p, i) {
        var g = svg.querySelector('[data-city="' + p.city.replace(/"/g, '\\"') + '"]');
        return {
          city: p.city, x: p.x, y: p.y, n: p.n, meet: p.meet, g: g,
          dot: g ? g.querySelector(".alt-c-dot") : null,
          ring: g ? g.querySelector(".alt-c-ring") : null,
          lab: g ? g.querySelector(".alt-c-lab") : null
        };
      }),
      counts: $$(".alt-c-count", svg),
      refDots: $$("#alt-refs .jr-ref-dot", svg),
      refNames: $$("#alt-refs .jr-ref-name", svg).map(function (t) {
        return { el: t, x: parseFloat(t.getAttribute("data-x")), y: parseFloat(t.getAttribute("data-y")) };
      }),
      mtns: $$("#alt-phys .jr-mtn", svg),
      gridTexts: $$(".jr-grid-text", svg)
    };
    altScene.clusters.forEach(function (c) {
      if (!c.g) return;
      c.g.addEventListener("click", function (ev) {
        ev.stopPropagation();
        if (kind === "slice") { showCityCard(c.city, clusters, meets, y); focusCity(c.city); }
        else showRouteCard(c.city, clusters);
      });
    });
    svg.onclick = function () {
      byId("jr-slice-city").classList.add("hidden");
      byId("jr-routes-card").classList.add("hidden");
    };
    applyAltView();
  }

  /* ---------- 年份轴 ---------- */
  function buildYearBar() {
    var range = byId("jr-slice-range");
    range.min = 0; range.max = years.length - 1;
    range.value = st.yi;
    var bands = byId("jr-slice-bands"), bh = "";
    META.forEach(function (m) {
      var ys = years.filter(function (y) { return (m.start == null || m.start <= y) && (m.end == null || y <= m.end); });
      if (!ys.length) return;
      var a = yIdx[ys[0]] / (years.length - 1) * 100;
      var b = yIdx[ys[ys.length - 1]] / (years.length - 1) * 100;
      bh += '<i style="left:' + a.toFixed(2) + "%;width:" + Math.max(0.4, b - a).toFixed(2) + "%;background:" + esc(m.color || "#d4af5f") + '" title="' + esc(m.name) + '"></i>';
    });
    bands.innerHTML = bh;
    var dots = byId("jr-slice-meets");
    dots.innerHTML = meetYears.map(function (m) {
      return '<i data-myi="' + yIdx[m.y] + '" style="left:' + (yIdx[m.y] / (years.length - 1) * 100).toFixed(2) + '%" title="' + esc(yearShort(m.y) + " 年 · " + m.groups.length + " 处同载同城") + '"></i>';
    }).join("");
    $$("[data-myi]", dots).forEach(function (el) {
      el.addEventListener("click", function (ev) {
        ev.stopPropagation();
        setYear(parseInt(el.getAttribute("data-myi"), 10));
      });
    });
    range.addEventListener("input", function () { setYear(parseInt(this.value, 10), true); });
  }
  function setYear(i, fromSlider) {
    st.yi = clamp(i, 0, years.length - 1);
    byId("jr-slice-range").value = st.yi;
    byId("jr-slice-city").classList.add("hidden");
    st.focusCity = "";
    if (!fromSlider) resetCamera();
    renderSlice();
  }
  function toggleSlicePlay() {
    st.playing = !st.playing;
    byId("jr-slice-play").textContent = st.playing ? "❚❚ 暂停" : "▶ 时间推演";
    if (st.playTimer) { clearInterval(st.playTimer); st.playTimer = null; }
    if (st.playing) {
      if (st.yi >= years.length - 1) setYear(0);
      st.playTimer = setInterval(function () {
        if (st.yi >= years.length - 1) { toggleSlicePlay(); return; }
        setYear(st.yi + 1, true);
      }, 280);
    }
  }
  function jumpMeet(dir) {
    var target = dir > 0
      ? meetYears.filter(function (m) { return years[st.yi] < m.y; })[0]
      : meetYears.filter(function (m) { return years[st.yi] > m.y; }).reverse()[0];
    if (target) setYear(yIdx[target.y]);
  }

  /* ---------- 顶部条 / 侧栏切换 ---------- */
  function renderAltStrip() {
    var box = byId("jr-alt-strip");
    if (st.mode === "slice") {
      box.innerHTML = '<span class="tool-label">锚点</span>' +
        '<button class="chip" data-ay="-551">前 551 · 孔子生</button>' +
        '<button class="chip" data-ay="-221">前 221 · 秦统一</button>' +
        '<button class="chip" data-ay="208">208 · 赤壁</button>' +
        '<button class="chip" data-ay="753">753 · 安史前夕</button>' +
        '<button class="chip" data-ay="1086">1086 · 元祐</button>' +
        '<button class="chip" data-ay="1918">1918 · 新文化</button>' +
        '<button class="chip" data-ay="1949">1949 · 开国</button>' +
        '<span class="tool-label" style="margin-left:auto">共 ' + years.length + " 个有载年份 · " + meetYears.length + " 个交汇年份</span>";
      $$("[data-ay]", box).forEach(function (el) {
        el.addEventListener("click", function () {
          var y = parseInt(el.getAttribute("data-ay"), 10);
          if (yIdx[y] != null) setYear(yIdx[y]);
        });
      });
    } else if (st.mode === "routes") {
      box.innerHTML = '<span class="tool-label">专题</span>' + ROUTES.map(function (r) {
        return '<button class="chip' + (r.id === st.routeId ? " active" : "") + '" data-route="' + r.id + '">' +
          esc(r.name) + "<small>" + r.people.length + "</small></button>";
      }).join("") + '<span class="tool-label" style="margin-left:auto">用现有可考站点重组 · 不新增推定行迹</span>';
      $$("[data-route]", box).forEach(function (el) {
        el.addEventListener("click", function () {
          st.routeId = el.getAttribute("data-route");
          byId("jr-routes-card").classList.add("hidden");
          resetCamera();
          renderAltStrip();
          renderRoutes();
        });
      });
    }
  }

  /* ---------- 模式进入 / 退出 ---------- */
  function setClass(id, hide) { var el = byId(id); if (el) el.classList.toggle("hidden", hide); }
  function onMode(m) {
    st.mode = m;
    APP.pause();
    if (st.playing) toggleSlicePlay();
    var alt = (m === "slice" || m === "routes");
    setClass("jr-era-strip", alt);
    setClass("jr-alt-strip", !alt);
    setClass("jr-rail-figs", alt);
    setClass("jr-alt-rail", !alt);
    setClass("jr-timeline-wrap", alt);
    setClass("jr-alt-list-wrap", !alt);
    setClass("jr-blend-wrap", alt);
    setClass("jr-now", alt);
    setClass("jr-playbar", alt);
    setClass("jr-stage-hint", alt);
    setClass("jr-slice-head", !(m === "slice"));
    setClass("jr-slice-bar", !(m === "slice"));
    setClass("jr-slice-city", true);   // 点城市后由 showCityCard 显示
    setClass("jr-routes-head", !(m === "routes"));
    setClass("jr-routes-card", true);  // 点城市后由 showRouteCard 显示
    byId("jr-era-strip").classList.toggle("hidden", alt || !byId("jr-era-strip").querySelector(".jr-era-chip"));
    byId("jr-dist-toggle").classList.toggle("hidden", alt);

    if (alt) {
      APP.clearOnline();
      clearOnlineAlt();
      APP.getSvg().classList.add("hidden");
      byId("jr-map-canvas").style.filter = "none";
      var stageEl = byId("jr-stage");
      stageEl.classList.remove("anc");
      stageEl.classList.add("anc");  // 横切面统一用青绿淡彩底
      byId("jr-ink").style.opacity = document.body.classList.contains("light") ? "0.5" : "0.62";
      byId("jr-stage-hint").textContent = "";
      renderAltStrip();
      if (m === "slice") { renderSlice(); }
      else { renderRoutes(); }
    } else {
      svg.classList.add("hidden");
      clearOnlineAlt();
      byId("jr-ink").style.opacity = "";
      if (m === "journey") {
        if (APP.isOnline()) APP.rebuildOnline();
        else APP.getSvg().classList.remove("hidden");
      }
    }
  }

  /* ---------- 绑定 ---------- */
  byId("jr-slice-play").addEventListener("click", toggleSlicePlay);
  byId("jr-slice-prev").addEventListener("click", function () { setYear(st.yi - 1); });
  byId("jr-slice-next").addEventListener("click", function () { setYear(st.yi + 1); });
  byId("jr-slice-meet-jump").addEventListener("click", function () { jumpMeet(1); });
  $$("#jr-slice-mode button").forEach(function (b) {
    b.addEventListener("click", function () {
      st.sliceMode = b.getAttribute("data-sm");
      $$("#jr-slice-mode button").forEach(function (x) { x.classList.toggle("active", x === b); });
      renderSlice();
    });
  });
  document.addEventListener("keydown", function (ev) {
    if (/INPUT|TEXTAREA/.test(ev.target.tagName) || st.mode === "journey" || st.mode === "atlas") return;
    if (st.mode === "slice") {
      if (ev.key === "ArrowRight") { ev.preventDefault(); setYear(st.yi + 1); }
      else if (ev.key === "ArrowLeft") { ev.preventDefault(); setYear(st.yi - 1); }
      else if (ev.key === " ") { ev.preventDefault(); toggleSlicePlay(); }
      else if (ev.key === "m" || ev.key === "M") { ev.preventDefault(); jumpMeet(1); }
    }
  });
  buildYearBar();

  window.JourneyAlt = {
    onMode: onMode,
    years: years,
    meets: meetYears,
    routes: ROUTES,
    state: st,
    setYear: setYear,
    render: function () { if (st.mode === "slice") renderSlice(); else if (st.mode === "routes") renderRoutes(); }
  };

  /* 深链接：?mode=slice&year=208 / ?mode=routes&route=war */
  try {
    var qs = new URLSearchParams(location.search);
    var qm = qs.get("mode");
    if (qm === "slice" || qm === "routes") {
      var qy = parseInt(qs.get("year"), 10);
      if (!isNaN(qy) && yIdx[qy] != null) st.yi = yIdx[qy];
      var qr = qs.get("route");
      if (qr && ROUTES.some(function (r) { return r.id === qr; })) st.routeId = qr;
      if (qm === "slice" && qs.get("city")) st.focusCity = qs.get("city");
      APP.mode(qm);
    }
  } catch (e) {}
})();
