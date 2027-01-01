/* ============================================================
   史脉织机 · 经纬因果推演
   经＝公元纪年与朝代，纬＝事件间 556 条结构化因果
   纯静态、离线 file:// 可用，数据直接复用 data.js / eras.js
   ============================================================ */
(function () {
  "use strict";

  var byId = function (id) { return document.getElementById(id); };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  var yearText = function (y) {
    if (y == null) return "";
    return y < 0 ? "公元前 " + Math.abs(y) + " 年" : "公元 " + y + " 年";
  };

  /* ---------- 主题与全局快捷键（沿用主站风格） ---------- */
  try {
    var saved = localStorage.getItem("hy-theme");
    if (saved === "light") document.body.classList.add("light");
  } catch (e) {}
  function syncTheme() {
    var b = byId("btn-theme");
    if (b) b.textContent = document.body.classList.contains("light") ? "☀" : "☾";
  }
  syncTheme();
  if (byId("btn-theme")) byId("btn-theme").addEventListener("click", function () {
    document.body.classList.toggle("light");
    try { localStorage.setItem("hy-theme", document.body.classList.contains("light") ? "light" : "dark"); } catch (e) {}
    syncTheme();
  });

  /* ---------- 构建因果图 ---------- */
  var ERA = window.ERA_DATA || { packs: {}, meta: [] };
  var PACKS = ERA.packs || {};
  var META = (ERA.meta || []).filter(function (m) { return PACKS[m.key]; });
  if (!META.length) META = Object.keys(PACKS).map(function (k) { return { key: k, name: PACKS[k].name }; });

  var LANES = ["政治", "军事", "文化", "经济", "科技", "其他"];
  var LANE_COLOR = {
    "政治": "#d4af5f", "军事": "#e0604c", "文化": "#7aa8e6",
    "经济": "#6bbf9b", "科技": "#b48ce0", "其他": "#9aa4b2"
  };
  var DOMAIN_COLOR = {
    "政治": "#d4af5f", "军事": "#e0604c", "外交": "#e0604c",
    "文化": "#7aa8e6", "艺术": "#7aa8e6", "经济": "#6bbf9b", "科技": "#b48ce0"
  };

  var events = [], byTitle = {}, byIdMap = {};
  META.forEach(function (m, ei) {
    var p = PACKS[m.key];
    (p.events || []).forEach(function (e, idx) {
      var o = Object.assign({}, e, { _eraKey: m.key, _era: p.name || m.name, _ei: ei, _idx: idx });
      o._lane = LANES.indexOf(o.domain) >= 0 ? o.domain : "其他";
      events.push(o);
      byTitle[o.title] = o;
      if (!byIdMap[o.id]) byIdMap[o.id] = o;
    });
  });

  var out = {}, inn = {};
  events.forEach(function (e) { out[e.title] = []; inn[e.title] = []; });
  var edgeSet = {}, edges = [];
  events.forEach(function (e) {
    (e.cause || []).forEach(function (t) {
      var s = byTitle[t];
      if (!s || s.title === e.title) return;
      var k = s.title + ">>" + e.title;
      if (edgeSet[k]) return;
      edgeSet[k] = 1;
      out[s.title].push(e.title);
      inn[e.title].push(s.title);
      edges.push({ from: s.title, to: e.title, key: k });
    });
  });
  events.forEach(function (e) { e._in = inn[e.title].length; e._out = out[e.title].length; e._hub = e._in + e._out; });

  byId("cs-count").textContent = events.length;
  byId("cs-edge-count").textContent = edges.length;
  byId("cs-hero-edges").textContent = edges.length;
  byId("cs-hero-events").textContent = events.length;

  /* ---------- 布局：经＝朝代/年份，纬＝领域泳道 ---------- */
  var LX = 46, TOP = 78, LANE_H = 126, PAD = 26, GAP = 18;
  var eraBox = [], totalW = 0;
  var H = TOP + LANES.length * LANE_H + 34;

  META.forEach(function (m, ei) {
    var list = events.filter(function (e) { return e._ei === ei; });
    var w = Math.max(108, Math.min(420, list.length * 3.5 + 44));
    eraBox[ei] = { key: m.key, name: (PACKS[m.key].name || m.name), x: totalW, w: w, list: list, ei: ei };
    totalW += w + GAP;
  });
  totalW += 30;
  var W = totalW;

  // 朝代内 x 按年份铺开，同泳道做最小间距推开
  events.forEach(function (e) {
    var b = eraBox[e._ei];
    var li = b.list;
    var ys = li.map(function (x) { return x.year; });
    var ymin = Math.min.apply(null, ys), ymax = Math.max.apply(null, ys);
    var span = Math.max(1, ymax - ymin);
    var u = (e.year - ymin) / span;
    e._x = b.x + 24 + u * Math.max(1, b.w - 48);
    e._y = TOP + LANES.indexOf(e._lane) * LANE_H + LANE_H * 0.56;
  });
  LANES.forEach(function (lane) {
    var li = events.filter(function (e) { return e._lane === lane; });
    for (var ei = 0; ei < META.length; ei++) {
      var group = li.filter(function (e) { return e._ei === ei; }).sort(function (a, b) { return a._x - b._x; });
      var minGap = 12;
      for (var i = 1; i < group.length; i++) {
        if (group[i]._x - group[i - 1]._x < minGap) group[i]._x = group[i - 1]._x + minGap;
      }
      var b = eraBox[ei];
      var overflow = group.length ? group[group.length - 1]._x - (b.x + b.w - 16) : 0;
      if (overflow > 0) group.forEach(function (e) { e._x -= overflow; });
    }
  });
  // 同坐标微扰
  var seenPos = {};
  events.forEach(function (e) {
    var k = Math.round(e._x) + "," + Math.round(e._y);
    var n = seenPos[k] || 0;
    seenPos[k] = n + 1;
    if (n) e._y += (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 11;
  });

  function edgePath(a, b) {
    var dx = b._x - a._x;
    var c = Math.max(22, Math.min(110, Math.abs(dx) * 0.45));
    var dir = dx >= 0 ? 1 : -1;
    return "M " + a._x.toFixed(1) + " " + a._y.toFixed(1) +
      " C " + (a._x + c * dir).toFixed(1) + " " + a._y.toFixed(1) +
      ", " + (b._x - c * dir).toFixed(1) + " " + b._y.toFixed(1) +
      ", " + b._x.toFixed(1) + " " + b._y.toFixed(1);
  }
  edges.forEach(function (ed) {
    var a = byTitle[ed.from], b = byTitle[ed.to];
    ed.d = a && b ? edgePath(a, b) : "";
    ed.a = a; ed.b = b;
  });

  /* ---------- SVG 背景：经线、泳道、朝代色带 ---------- */
  var svg = byId("cs-svg"), stage = byId("cs-stage"), nodesBox = byId("cs-nodes"), tip = byId("cs-tip");
  var inner = document.createElementNS("http://www.w3.org/2000/svg", "g");
  inner.setAttribute("class", "cs-svg-inner");
  svg.appendChild(inner);

  function buildScenery() {
    var s = '<defs>';
    s += '<marker id="cs-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="var(--gold)"/></marker>';
    s += '<marker id="cs-arrow-dim" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="var(--text-dim)"/></marker>';
    s += '</defs>';

    // 泳道横带
    LANES.forEach(function (lane, li) {
      var y = TOP + li * LANE_H;
      s += '<rect x="0" y="' + y + '" width="' + W + '" height="' + LANE_H + '" fill="' + LANE_COLOR[lane] + '" opacity=".018"/>';
      s += '<line x1="0" y1="' + (y + LANE_H - 1) + '" x2="' + W + '" y2="' + (y + LANE_H - 1) + '" stroke="var(--border)" stroke-opacity=".55" stroke-width="1"/>';
      s += '<text x="10" y="' + (y + 22) + '" class="cs-lane-label" fill="' + LANE_COLOR[lane] + '">' + lane + '</text>';
    });
    // 朝代色带与经线
    eraBox.forEach(function (b) {
      s += '<rect x="' + b.x + '" y="20" width="' + b.w + '" height="4" rx="2" fill="' + (PACKS[b.key].color || "var(--gold)") + '" opacity=".75"/>';
      s += '<line x1="' + b.x + '" y1="24" x2="' + b.x + '" y2="' + H + '" stroke="var(--border)" stroke-opacity=".6" stroke-width="1" stroke-dasharray="2 6"/>';
      s += '<text x="' + (b.x + 8) + '" y="62" class="cs-era-band">' + esc(b.name) + '</text>';
      var ys = b.list.map(function (e) { return e.year; });
      var a = Math.min.apply(null, ys), z = Math.max.apply(null, ys);
      var yr = a === z ? yearText(a) : (a < 0 ? "前" + Math.abs(a) : a) + " — " + (z < 0 ? "前" + Math.abs(z) : z);
      s += '<text x="' + (b.x + 8) + '" y="76" class="cs-era-year">' + yr + ' · ' + b.list.length + ' 事</text>';
    });
    s += '<g id="cs-edges-layer"></g>';
    s += '<g id="cs-flow-layer"></g>';
    inner.innerHTML = s;
    var el = byId("cs-edges-layer");
    var frag = document.createDocumentFragment();
    edges.forEach(function (ed) {
      if (!ed.d) return;
      var p = document.createElementNS("http://www.w3.org/2000/svg", "path");
      p.setAttribute("d", ed.d);
      p.setAttribute("fill", "none");
      p.setAttribute("stroke", "var(--text-dim)");
      p.setAttribute("stroke-width", "1");
      p.setAttribute("stroke-opacity", ".17");
      p.setAttribute("marker-end", "url(#cs-arrow-dim)");
      p.setAttribute("data-key", ed.key);
      frag.appendChild(p);
      ed._el = p;
    });
    el.appendChild(frag);
  }
  buildScenery();

  var flowLayer = byId("cs-flow-layer");

  // 节点 DOM
  var nodeEls = {};
  events.forEach(function (e) {
    var d = document.createElement("div");
    var r = 4 + Math.min(7, Math.sqrt(e._hub) * 2.2);
    d.className = "cs-node" + (e._hub >= 5 ? " big" : "") + (e._in === 0 ? " root" : "");
    d.style.left = e._x + "px";
    d.style.top = e._y + "px";
    d.style.width = (r * 2) + "px";
    d.style.height = (r * 2) + "px";
    d.style.setProperty("--node-color", DOMAIN_COLOR[e.domain] || "var(--gold)");
    d.setAttribute("data-id", e.id || e.title);
    d.innerHTML = '<span class="node-name">' + esc(e.title) + '</span>';
    d.addEventListener("click", function (ev) {
      ev.stopPropagation();
      if (!state.moved) selectEvent(e, true);
    });
    d.addEventListener("mouseenter", function (ev) { showTip(e, ev); });
    d.addEventListener("mousemove", function (ev) { moveTip(ev); });
    d.addEventListener("mouseleave", hideTip);
    nodesBox.appendChild(d);
    nodeEls[e.id || e.title] = d;
  });

  function showTip(e, ev) {
    tip.innerHTML = '<b>' + esc(e.title) + '</b><small>' + yearText(e.year) + ' · ' + esc(e._era) + ' · ' + esc(e.domain) +
      '</small><small>前因 ' + e._in + ' · 后果 ' + e._out + '</small>';
    tip.classList.remove("hidden");
    moveTip(ev);
  }
  function moveTip(ev) {
    var r = stage.getBoundingClientRect();
    var x = ev.clientX - r.left + 14, y = ev.clientY - r.top + 14;
    if (x + 310 > r.width) x = ev.clientX - r.left - 314;
    if (y + 90 > r.height) y = ev.clientY - r.top - 94;
    tip.style.left = x + "px"; tip.style.top = y + "px";
  }
  function hideTip() { tip.classList.add("hidden"); }

  /* ---------- 视图变换 ---------- */
  var state = {
    tx: 0, ty: 0, tk: 0.5, txT: 0, tyT: 0, tkT: 0.5,
    moved: false, focus: null, causal: "ripple", depth: 2,
    route: null, routeStep: 0, routeTimer: null, era: null,
    _pathNodes: {}, mode: "map"
  };

  function clampTk(k) { return Math.max(0.18, Math.min(3.2, k)); }
  function applyTransform() {
    var tr = "translate(" + state.tx.toFixed(2) + "px," + state.ty.toFixed(2) + "px) scale(" + state.tk.toFixed(4) + ")";
    nodesBox.style.transform = tr;
    inner.setAttribute("transform", "translate(" + state.tx.toFixed(2) + "," + state.ty.toFixed(2) + ") scale(" + state.tk.toFixed(4) + ")");
    stage.classList.toggle("zoomed", state.tk > 0.85);
    byId("cs-scale").textContent = state.tk < 0.7 ? "全史经纬" : (state.tk < 1.4 ? "朝代细览" : "史事微观 " + Math.round(state.tk * 100) + "%");
    // 标签层级
    var showAll = state.tk >= 1.35, showBig = state.tk >= 0.72, showPillar = state.tk >= 0.34;
    events.forEach(function (e) {
      var el = nodeEls[e.id || e.title];
      var nm = el.firstChild;
      if (state.focus && (e.title === state.focus.title || state._pathNodes[e.title])) nm.style.display = "";
      else nm.style.display = (e._hub >= 7 ? showPillar : (e._hub >= 5 ? showBig : showAll)) ? "" : "none";
    });
  }
  function tick() {
    var d = 0.16;
    state.tx += (state.txT - state.tx) * d;
    state.ty += (state.tyT - state.ty) * d;
    state.tk += (state.tkT - state.tk) * d;
    if (Math.abs(state.txT - state.tx) < 0.05) state.tx = state.txT;
    if (Math.abs(state.tyT - state.ty) < 0.05) state.ty = state.tyT;
    if (Math.abs(state.tkT - state.tk) < 0.0004) state.tk = state.tkT;
    applyTransform();
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  function fitView() {
    var sw = stage.clientWidth, sh = stage.clientHeight;
    var k = Math.min((sw - 20) / W, (sh - 20) / H);
    state.tkT = clampTk(k);
    state.txT = (sw - W * state.tkT) / 2;
    state.tyT = (sh - H * state.tkT) / 2;
  }
  function zoomAt(cx, cy, factor) {
    var k2 = clampTk(state.tkT * factor);
    var r = k2 / state.tkT;
    state.txT = cx - (cx - state.txT) * r;
    state.tyT = cy - (cy - state.tyT) * r;
    state.tkT = k2;
  }
  function focusXY(x, y, k) {
    state.tkT = clampTk(k || Math.max(1.15, state.tkT));
    state.txT = stage.clientWidth / 2 - x * state.tkT;
    state.tyT = stage.clientHeight / 2 - y * state.tkT;
  }
  function focusEra(ei) {
    var b = eraBox[ei];
    if (!b) return;
    state.era = b.key;
    var k = Math.max(0.95, Math.min(1.7, (stage.clientWidth - 60) / b.w));
    focusXY(b.x + b.w / 2, TOP + LANES.length * LANE_H / 2, k);
    $$("#cs-era-chips .chip").forEach(function (c) { c.classList.toggle("active", c.getAttribute("data-era") === b.key); });
  }

  stage.addEventListener("wheel", function (ev) {
    ev.preventDefault();
    var r = stage.getBoundingClientRect();
    var f = Math.exp(-ev.deltaY * 0.0016);
    zoomAt(ev.clientX - r.left, ev.clientY - r.top, f);
  }, { passive: false });

  var drag = null;
  stage.addEventListener("mousedown", function (ev) {
    state.moved = false;
    if (ev.target.closest(".cs-node")) return;
    drag = { x: ev.clientX, y: ev.clientY, tx: state.txT, ty: state.tyT };
  });
  window.addEventListener("mousemove", function (ev) {
    if (!drag) return;
    var dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) state.moved = true;
    state.txT = drag.tx + dx; state.tyT = drag.ty + dy;
    state.tx = state.txT; state.ty = state.tyT;
  });
  window.addEventListener("mouseup", function () { drag = null; });
  stage.addEventListener("click", function () { if (!state.moved && state.focus) clearPath(); });

  $$(".res-map-ctrl [data-act]").forEach(function (b) {
    b.addEventListener("click", function () {
      var a = b.getAttribute("data-act");
      if (a === "in") zoomAt(stage.clientWidth / 2, stage.clientHeight / 2, 1.32);
      else if (a === "out") zoomAt(stage.clientWidth / 2, stage.clientHeight / 2, 1 / 1.32);
      else { state.era = null; fitView(); clearPath(); }
    });
  });

  /* ---------- 因果推演 ---------- */
  function bfs(start, dir, depth) {
    var visited = {}, level = { start: 0 }, q = [start];
    while (q.length) {
      var cur = q.shift(), d = level[cur];
      if (d >= depth) continue;
      var next = dir === "back" ? inn[cur] : out[cur];
      (next || []).forEach(function (n) {
        if (level[n] == null) { level[n] = d + 1; visited[n] = 1; q.push(n); }
      });
    }
    return level;
  }
  function clearPath() {
    state.focus = null;
    state._pathNodes = {};
    events.forEach(function (e) { nodeEls[e.id || e.title].classList.remove("dim", "on-path", "focus"); });
    edges.forEach(function (ed) {
      if (!ed._el) return;
      ed._el.setAttribute("stroke", "var(--text-dim)");
      ed._el.setAttribute("stroke-opacity", ".17");
      ed._el.setAttribute("stroke-width", "1");
      ed._el.setAttribute("marker-end", "url(#cs-arrow-dim)");
      ed._el.classList.remove("cs-edge-flow");
    });
    flowLayer.innerHTML = "";
    applyTransform();
  }
  function drawPath(e, opts) {
    clearPath();
    state.focus = e;
    var mode = (opts && opts.causal) || state.causal;
    var depth = (opts && opts.depth) || state.depth;
    var lvl = {};
    if (mode === "all") {
      events.forEach(function (x) { lvl[x.title] = 0; });
    } else if (mode === "back") {
      lvl = bfs(e.title, "back", depth);
      lvl[e.title] = 0;
    } else if (mode === "forward") {
      lvl = bfs(e.title, "forward", depth);
      lvl[e.title] = 0;
    } else {
      var a = bfs(e.title, "back", depth), b = bfs(e.title, "forward", depth);
      Object.keys(a).forEach(function (k) { lvl[k] = a[k]; });
      Object.keys(b).forEach(function (k) { lvl[k] = Math.min(lvl[k] == null ? 99 : lvl[k], b[k]); });
      lvl[e.title] = 0;
    }
    state._pathNodes = lvl;
    var activeEdges = edges.filter(function (ed) {
      if (mode === "back") return lvl[ed.to] != null && lvl[ed.from] != null && lvl[ed.from] === lvl[ed.to] + 1;
      if (mode === "forward") return lvl[ed.from] != null && lvl[ed.to] != null && lvl[ed.to] === lvl[ed.from] + 1;
      return lvl[ed.from] != null && lvl[ed.to] != null &&
        (Math.abs(lvl[ed.from] - lvl[ed.to]) === 1 || lvl[ed.from] === 0 || lvl[ed.to] === 0);
    });
    var activeKey = {};
    activeEdges.forEach(function (ed) { activeKey[ed.key] = 1; });

    events.forEach(function (x) {
      var el = nodeEls[x.id || x.title];
      var on = lvl[x.title] != null;
      el.classList.toggle("dim", !on);
      el.classList.toggle("on-path", on && x.title !== e.title);
      el.classList.toggle("focus", x.title === e.title);
    });
    edges.forEach(function (ed) {
      if (!ed._el) return;
      var on = activeKey[ed.key];
      ed._el.setAttribute("stroke", on ? "var(--gold)" : "var(--text-dim)");
      ed._el.setAttribute("stroke-opacity", on ? ".92" : ".06");
      ed._el.setAttribute("stroke-width", on ? "1.9" : "1");
      ed._el.setAttribute("marker-end", on ? "url(#cs-arrow)" : "url(#cs-arrow-dim)");
      if (on) {
        var p = document.createElementNS("http://www.w3.org/2000/svg", "path");
        p.setAttribute("d", ed.d); p.setAttribute("fill", "none");
        p.setAttribute("stroke", "var(--gold-soft)"); p.setAttribute("stroke-width", "1.8");
        p.setAttribute("stroke-opacity", ".9");
        p.setAttribute("class", "cs-edge-flow");
        flowLayer.appendChild(p);
      }
    });
    applyTransform();
  }
  function selectEvent(e, zoom) {
    stopRoute();
    hideTip();
    drawPath(e);
    openDrawer(e);
    if (zoom) focusXY(e._x, e._y, Math.max(1.25, state.tkT));
  }

  $$("[data-causal]").forEach(function (b) {
    b.addEventListener("click", function () {
      state.causal = b.getAttribute("data-causal");
      $$("[data-causal]").forEach(function (x) { x.classList.toggle("active", x === b); });
      if (state.focus) drawPath(state.focus);
    });
  });
  $$("[data-depth]").forEach(function (b) {
    b.addEventListener("click", function () {
      state.depth = parseInt(b.getAttribute("data-depth"), 10);
      $$("[data-depth]").forEach(function (x) { x.classList.toggle("active", x === b); });
      if (state.focus) drawPath(state.focus);
    });
  });

  /* ---------- 朝代快速定位 ---------- */
  var eraChips = byId("cs-era-chips");
  META.forEach(function (m, ei) {
    var c = document.createElement("button");
    c.className = "chip"; c.textContent = PACKS[m.key].name || m.name;
    c.setAttribute("data-era", m.key);
    c.addEventListener("click", function () { stopRoute(); focusEra(ei); });
    eraChips.appendChild(c);
  });
  var hubEras = byId("cs-hub-eras");
  var chipAll = document.createElement("button");
  chipAll.className = "chip active"; chipAll.textContent = "全史";
  chipAll.setAttribute("data-era", "");
  hubEras.appendChild(chipAll);
  META.forEach(function (m) {
    var c = document.createElement("button");
    c.className = "chip"; c.textContent = PACKS[m.key].name || m.name;
    c.setAttribute("data-era", m.key);
    hubEras.appendChild(c);
  });

  /* ---------- 长链巡礼 ---------- */
  function longestFrom(start, eraSet) {
    var best = [], seen = {};
    function dfs(t, path) {
      if (path.length > best.length) best = path.slice();
      (out[t] || []).forEach(function (n) {
        if (seen[n]) return;
        if (eraSet && eraSet.indexOf(byTitle[n]._eraKey) < 0) return;
        seen[n] = 1; path.push(n); dfs(n, path); path.pop(); delete seen[n];
      });
    }
    seen[start] = 1; dfs(start, [start]); delete seen[start];
    return best;
  }
  function bestChain(eras) {
    var set = eras && eras.length ? eras : null;
    var pool = set ? events.filter(function (e) { return set.indexOf(e._eraKey) >= 0; }) : events;
    var best = [];
    pool.forEach(function (e) {
      var c = longestFrom(e.title, set);
      if (c.length > best.length) best = c;
    });
    return best;
  }
  var ROUTE_DEFS = [
    { key: "sanguo", eras: ["sanguo"], label: "三国 · 群雄逐鹿与三国归晋", en: "THREE KINGDOMS" },
    { key: "qinhan", eras: ["zhanguo", "qin"], label: "战国秦 · 从变法到一统", en: "WARRING STATES & QIN" },
    { key: "tang", eras: ["sui", "tang"], label: "唐 · 盛世之兴", en: "TANG DYNASTY" },
    { key: "qing", eras: ["qing"], label: "清 · 变局之链", en: "QING DYNASTY" }
  ];
  var routes = ROUTE_DEFS.map(function (r, i) {
    var chain = bestChain(r.eras);
    return { id: "r" + i, label: r.label, en: r.en, chain: chain, eraKey: r.key };
  }).filter(function (r) { return r.chain.length >= 3; });
  routes.sort(function (a, b) { return b.chain.length - a.chain.length; });
  // 全史最长链：既可作为补位卡片，也供「最长因果链」按钮直达
  var globalLongest = bestChain(null);
  var longestRoute = { id: "r-all", label: "全史 · 最长因果链", en: "LONGEST CHAIN", chain: globalLongest, eraKey: null };
  if (routes.length < 4) routes.push(longestRoute);

  var routeBar = byId("cs-route-bar");
  routes.slice(0, 4).forEach(function (r, i) {
    var b = document.createElement("button");
    b.className = "cs-route-chip"; b.setAttribute("data-route", r.id);
    b.innerHTML = '<div class="rc-top"><span class="rc-num">' + (i + 1) + '</span><span class="rc-name">' + esc(r.label) +
      '</span><span class="rc-en">' + r.en + '</span></div><div class="rc-desc">' + r.chain.length + ' 步连环 · ' +
      esc(r.chain[0]) + ' → ' + esc(r.chain[r.chain.length - 1]) + '</div>';
    b.addEventListener("click", function () { startRoute(r); });
    routeBar.appendChild(b);
  });

  var routeDetail = byId("cs-route-detail");
  function startRoute(r) {
    stopRoute();
    state.route = r; state.routeStep = 0;
    $$(".cs-route-chip").forEach(function (c) { c.classList.toggle("active", c.getAttribute("data-route") === r.id); });
    routeDetail.classList.remove("hidden");
    renderRoute();
    state.routeTimer = setInterval(function () {
      if (state.routeStep >= r.chain.length - 1) {
        clearInterval(state.routeTimer); state.routeTimer = null;
        return;
      }
      state.routeStep++;
      renderRoute();
    }, 560);
  }
  function renderRoute() {
    var r = state.route; if (!r) return;
    var step = state.routeStep;
    var html = '<div class="cs-rd-head"><div class="cs-rd-title">' + esc(r.label) +
      '<small>共 ' + r.chain.length + ' 步 · 循因果逐节点点亮</small></div>' +
      '<div class="cs-rd-foot"><button class="mini-btn" id="cs-rd-replay">↻ 重播</button><button class="mini-btn" id="cs-rd-exit">✕ 退出巡礼</button></div></div><div class="cs-rd-steps">';
    r.chain.forEach(function (t, i) {
      if (i) html += '<span class="cs-step-arrow' + (i <= step ? " show" : "") + '">→</span>';
      html += '<button class="cs-step' + (i <= step ? " show" : "") + (i === step ? " current" : "") + '" data-i="' + i + '">' + (i + 1) + '. ' + esc(t) + '</button>';
    });
    html += '</div>';
    routeDetail.innerHTML = html;
    byId("cs-rd-replay").addEventListener("click", function () { startRoute(r); });
    byId("cs-rd-exit").addEventListener("click", stopRoute);
    $$(".cs-step", routeDetail).forEach(function (b) {
      b.addEventListener("click", function () {
        var i = parseInt(b.getAttribute("data-i"), 10);
        state.routeStep = i; renderRoute();
        var e = byTitle[r.chain[i]]; if (e) focusXY(e._x, e._y, Math.max(1.1, state.tkT));
      });
    });
    var cur = byTitle[r.chain[step]];
    if (cur) {
      drawPath(cur, { causal: "forward", depth: 99 });
      focusXY(cur._x, cur._y, Math.max(1.05, state.tkT));
    }
  }
  function stopRoute() {
    if (state.routeTimer) { clearInterval(state.routeTimer); state.routeTimer = null; }
    state.route = null;
    $$(".cs-route-chip").forEach(function (c) { c.classList.remove("active"); });
    routeDetail.classList.add("hidden");
  }
  byId("btn-longest").addEventListener("click", function () {
    startRoute(longestRoute);
    switchMode("map");
  });
  byId("btn-reset-map").addEventListener("click", function () {
    stopRoute(); state.era = null; fitView(); clearPath(); closeDrawer();
    $$("#cs-era-chips .chip").forEach(function (c) { c.classList.remove("active"); });
  });

  /* ---------- 抽屉：事件档案 + 历史假如 ---------- */
  var drawer = byId("cs-drawer"), mask = byId("cs-drawer-mask");
  function openDrawer(e) {
    byId("cs-dr-kicker").textContent = "史事档案 · " + e._era + " · " + yearText(e.year);
    var tags = [e.domain, e.category, e.regime].filter(Boolean).map(function (t) { return '<span class="cs-dr-tag">' + esc(t) + '</span>'; }).join("");
    if (e.location) tags += '<span class="cs-dr-tag">◎ ' + esc(e.location) + '</span>';
    if ((e.people || []).length) tags += '<span class="cs-dr-tag">' + esc(e.people.slice(0, 6).join(" · ")) + (e.people.length > 6 ? " 等" : "") + '</span>';
    var h = '<h2 class="cs-dr-title">' + esc(e.title) + '</h2><div class="cs-dr-meta">' + tags + '</div>';
    if (e.significance) h += '<div class="cs-dr-lead">' + esc(e.significance) + '</div>';
    if (e.body) h += '<div class="cs-dr-sec"><h4>史事本末</h4><div class="cs-dr-lead" style="border-left-color:var(--border-strong);font-size:12.5px">' + esc(e.body) + '</div></div>';
    if (e.source) h += '<div class="cs-dr-empty">出处：' + esc(e.source) + '</div>';
    if ((e.idioms || []).length) h += '<div class="cs-dr-sec"><h4>相关成语典故</h4><div class="cs-dr-links">' +
      e.idioms.map(function (i) { return '<span class="cs-dr-tag">' + esc(i) + '</span>'; }).join("") + '</div></div>';

    h += '<div class="cs-dr-sec"><h4>前因 · ' + inn[e.title].length + ' 件</h4><div class="cs-dr-links">';
    h += inn[e.title].length ? inn[e.title].map(function (t) {
      var s = byTitle[t]; return '<button class="cs-dr-link" data-jump="' + esc(t) + '"><span class="yr">' + (s ? yearText(s.year).replace("公元 ", "") : "") + '</span><span>' + esc(t) + '</span><span class="arw">↗</span></button>';
    }).join("") : '<div class="cs-dr-empty">此为因果之始，无直接前因</div>';
    h += '</div></div>';

    h += '<div class="cs-dr-sec"><h4>后果 · ' + out[e.title].length + ' 件</h4><div class="cs-dr-links">';
    h += out[e.title].length ? out[e.title].map(function (t) {
      var s = byTitle[t]; return '<button class="cs-dr-link" data-jump="' + esc(t) + '"><span class="yr">' + (s ? yearText(s.year).replace("公元 ", "") : "") + '</span><span>' + esc(t) + '</span><span class="arw">↗</span></button>';
    }).join("") : '<div class="cs-dr-empty">此为因果之终，无直接后果</div>';
    h += '</div></div>';

    h += '<div class="cs-dr-whatif"><button class="wi-btn" id="cs-whatif">✧ 历史假如：若此事未发生…</button><div id="cs-whatif-res"></div></div>';

    byId("cs-dr-body").innerHTML = h;
    drawer.classList.remove("hidden"); mask.classList.remove("hidden");
    $$("[data-jump]", drawer).forEach(function (b) {
      b.addEventListener("click", function () {
        var s = byTitle[b.getAttribute("data-jump")];
        if (s) selectEvent(s, true);
      });
    });
    byId("cs-whatif").addEventListener("click", function () { runWhatIf(e); });
  }
  function closeDrawer() { drawer.classList.add("hidden"); mask.classList.add("hidden"); }
  byId("cs-dr-close").addEventListener("click", closeDrawer);
  mask.addEventListener("click", closeDrawer);

  function runWhatIf(v) {
    var box = byId("cs-whatif-res");
    if (!box) return;
    var outs = out[v.title].length, ins = inn[v.title].length;
    if (!outs && !ins) {
      box.innerHTML = '<div class="wi-res">此事件在现有因果网中尚无连线，无从推演。</div>'; return;
    }
    if (!outs) {
      box.innerHTML = '<div class="wi-res">「<b>' + esc(v.title) + '</b>」处在因果网的末端，并无后续史事由它引发；抽去它只会让自身的 <b>' + ins +
        '</b> 条前因失去落点，不影响后世走向。</div>'; return;
    }
    // 删掉 v 后，从 v 的下游出发，找出所有「不再有任何非 v 因果源头」的史事
    var reach = {}, q = out[v.title].slice();
    q.forEach(function (t) { reach[t] = 1; });
    while (q.length) {
      var c = q.shift();
      (out[c] || []).forEach(function (n) { if (!reach[n]) { reach[n] = 1; q.push(n); } });
    }
    var affected = [];
    Object.keys(reach).forEach(function (t) {
      if (t === v.title) return;
      var seen = {}, qq = inn[t].filter(function (x) { return x !== v.title; });
      qq.forEach(function (x) { seen[x] = 1; });
      var hasRoot = false;
      while (qq.length) {
        var c = qq.shift();
        if (!inn[c].length) { hasRoot = true; break; }
        (inn[c] || []).forEach(function (x) { if (x !== v.title && !seen[x]) { seen[x] = 1; qq.push(x); } });
      }
      if (!hasRoot) affected.push(t);
    });
    affected.sort(function (a, b) { return byTitle[a].year - byTitle[b].year; });
    var broken = outs + ins;
    var s = '<div class="wi-res">若抽去「<b>' + esc(v.title) + '</b>」，将直接断开 <b>' + broken +
      '</b> 条因果衔接；其中 <b>' + affected.length + '</b> 件后续史事将失去全部因果源头，成为无根之木。</div>';
    if (affected.length) {
      s += '<div class="wi-list">' + affected.slice(0, 16).map(function (t) {
        return '<span class="wi-item" data-wi="' + esc(t) + '">' + esc(t) + '</span>';
      }).join("") + (affected.length > 16 ? '<span class="wi-item">…另 ' + (affected.length - 16) + ' 件</span>' : '') + '</div>';
    } else {
      s += '<div class="wi-res">其余下游史事另有因果支流可循，历史仍有别的路径抵达。</div>';
    }
    box.innerHTML = s;
    $$("[data-wi]", box).forEach(function (b) {
      b.addEventListener("click", function () {
        var e = byTitle[b.getAttribute("data-wi")]; if (e) selectEvent(e, true);
      });
    });
  }

  /* ---------- 枢纽榜 ---------- */
  var hubSort = "sum", hubEra = "";
  function renderHub() {
    var list = events.filter(function (e) { return e._hub > 0 && (!hubEra || e._eraKey === hubEra); });
    var key = hubSort === "out" ? "_out" : (hubSort === "in" ? "_in" : "_hub");
    list.sort(function (a, b) { return (b[key] - a[key]) || (b._hub - a._hub) || (a.year - b.year); });
    var h = "";
    list.slice(0, 60).forEach(function (e, i) {
      h += '<div class="cs-hub-card" data-hub="' + esc(e.title) + '"><div class="rank">' + (i + 1) + '</div>' +
        '<div class="hc-era">' + esc(e._era) + ' · ' + yearText(e.year) + '</div>' +
        '<h3>' + esc(e.title) + '</h3><p>' + esc(e.significance || e.hook || "") + '</p>' +
        '<div class="hc-metrics"><span><b>' + e._hub + '</b>总枢纽</span><span><b>' + e._out + '</b>撬动后世</span><span><b>' + e._in + '</b>前因</span></div></div>';
    });
    byId("cs-hub-grid").innerHTML = h || '<div class="cs-dr-empty">该朝代暂无因果连线</div>';
    $$("[data-hub]", byId("cs-hub-grid")).forEach(function (c) {
      c.addEventListener("click", function () {
        var e = byTitle[c.getAttribute("data-hub")];
        if (!e) return;
        switchMode("map");
        selectEvent(e, true);
      });
    });
  }
  $$("[data-sort]").forEach(function (b) {
    b.addEventListener("click", function () {
      hubSort = b.getAttribute("data-sort");
      $$("[data-sort]").forEach(function (x) { x.classList.toggle("active", x === b); });
      renderHub();
    });
  });
  hubEras.addEventListener("click", function (ev) {
    var c = ev.target.closest(".chip"); if (!c) return;
    hubEra = c.getAttribute("data-era");
    $$(".chip", hubEras).forEach(function (x) { x.classList.toggle("active", x === c); });
    renderHub();
  });

  /* ---------- 检索 ---------- */
  var searchInput = byId("cs-search"), searchRes = byId("cs-search-results");
  function doSearch(q) {
    q = (q || "").trim();
    if (!q) { searchRes.classList.add("hidden"); return; }
    var hits = events.filter(function (e) {
      return (e.title + " " + (e.people || []).join(" ") + " " + (e.idioms || []).join(" ") + " " + (e.location || "") + " " + (e.hook || "")).indexOf(q) >= 0;
    }).slice(0, 10);
    searchRes.innerHTML = hits.length ? hits.map(function (e) {
      return '<div class="sr-item" data-sr="' + esc(e.title) + '"><b>' + esc(e.title) + '</b><span>' + esc(e._era) + ' · ' + yearText(e.year) + ' · ' + e._hub + ' 枢纽</span></div>';
    }).join("") : '<div class="sr-item"><span>未找到相关史事</span></div>';
    searchRes.classList.remove("hidden");
    $$("[data-sr]", searchRes).forEach(function (d) {
      d.addEventListener("click", function () {
        var e = byTitle[d.getAttribute("data-sr")];
        if (e) { switchMode("map"); selectEvent(e, true); }
        searchRes.classList.add("hidden"); searchInput.value = "";
      });
    });
  }
  searchInput.addEventListener("input", function () { doSearch(searchInput.value); });
  searchInput.addEventListener("keydown", function (ev) {
    if (ev.key === "Enter") {
      var first = $("[data-sr]", searchRes);
      if (first) { ev.preventDefault(); first.click(); }
    }
  });
  document.addEventListener("click", function (ev) {
    if (!ev.target.closest(".search-box")) searchRes.classList.add("hidden");
  });

  /* ---------- 视图切换与快捷键 ---------- */
  function switchMode(m) {
    state.mode = m;
    ["map", "hub"].forEach(function (x) { byId("mode-" + x).classList.toggle("hidden", x !== m); });
    $$(".res-tabs .tab[data-mode]").forEach(function (t) { t.classList.toggle("active", t.getAttribute("data-mode") === m); });
    if (m === "hub") renderHub();
    else requestAnimationFrame(function () { applyTransform(); });
  }
  $$(".res-tabs .tab[data-mode]").forEach(function (t) {
    t.addEventListener("click", function () { switchMode(t.getAttribute("data-mode")); });
  });
  byId("back-home").addEventListener("click", function () { location.href = "index.html"; });
  document.addEventListener("keydown", function (ev) {
    if (/INPUT|TEXTAREA/.test(ev.target.tagName)) {
      if (ev.key === "Escape") { searchRes.classList.add("hidden"); ev.target.blur(); }
      return;
    }
    if (ev.key === "/") { ev.preventDefault(); searchInput.focus(); }
    else if (ev.key === "Escape") { closeDrawer(); searchRes.classList.add("hidden"); }
    else if (ev.key === "Tab") { ev.preventDefault(); switchMode(byId("mode-map").classList.contains("hidden") ? "map" : "hub"); }
    else if (ev.key === "0") location.href = "index.html";
  });
  window.addEventListener("resize", function () { applyTransform(); });

  /* ---------- 领域图例与背景经纬 ---------- */
  byId("cs-legend").innerHTML =
    '<span class="lg-item"><i style="background:var(--gold)"></i>经线＝朝代与纪年</span>' +
    '<span class="lg-item"><i style="background:var(--gold);height:2px;width:18px;border-radius:0"></i>纬线＝前因 → 后果</span>' +
    LANES.map(function (l) {
      return '<span class="lg-item"><i style="background:' + LANE_COLOR[l] + '"></i>' + l + '</span>';
    }).join("") +
    '<span class="lg-item">◎ 无前因之始　·　大节点＝历史枢纽</span>';

  (function ambient() {
    var cv = byId("ambient"); if (!cv) return;
    var ctx = cv.getContext("2d");
    var pts = [], W0 = 0, H0 = 0;
    function resize() {
      W0 = cv.width = window.innerWidth; H0 = cv.height = window.innerHeight;
      pts = [];
      for (var i = 0; i < 26; i++) pts.push({ x: Math.random() * W0, y: Math.random() * H0, vx: (Math.random() - .5) * .18, vy: (Math.random() - .5) * .16, r: .6 + Math.random() * 1.1 });
    }
    resize();
    window.addEventListener("resize", resize);
    function loop() {
      ctx.clearRect(0, 0, W0, H0);
      var light = document.body.classList.contains("light");
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        p.x = (p.x + p.vx + W0) % W0; p.y = (p.y + p.vy + H0) % H0;
        ctx.fillStyle = light ? "rgba(140,100,30,.28)" : "rgba(212,175,95,.30)";
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        for (var j = i + 1; j < pts.length; j++) {
          var q = pts[j], dx = p.x - q.x, dy = p.y - q.y, d2 = dx * dx + dy * dy;
          if (d2 < 26000) {
            ctx.strokeStyle = light ? "rgba(140,100,30," + (.10 * (1 - d2 / 26000)) + ")" : "rgba(212,175,95," + (.11 * (1 - d2 / 26000)) + ")";
            ctx.lineWidth = .6; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
          }
        }
      }
      requestAnimationFrame(loop);
    }
    loop();
  })();

  /* ---------- 启动 ---------- */
  fitView();
  state.tx = state.txT; state.ty = state.tyT; state.tk = state.tkT;
  applyTransform();
  renderHub();

  /* 统一导航深链接口 */
  window.CausalityDeep = {
    focusEvent: function (uid) {
      var parts = String(uid).split("-"), k = parts[0], id = parts.slice(1).join("-");
      var e = events.filter(function (x) { return x._eraKey === k && x.id === id; })[0] ||
              events.filter(function (x) { return x.title === uid || x.id === uid; })[0];
      if (!e) return false;
      if (state.mode !== "map") switchMode("map");
      focusEra(e._ei);
      selectEvent(e, true);
      return true;
    },
    focusEra: function (key) {
      var i = META.map(function (m) { return m.key; }).indexOf(key);
      if (i < 0) return false;
      if (state.mode !== "map") switchMode("map");
      focusEra(i);
      return true;
    }
  };
})();
