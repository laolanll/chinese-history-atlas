/* ============================================================
   山河行迹 · 九州历史地理
   在线：腾讯地图 GL JS 代理模式（合规底图，GCJ-02，无前端 Key）
   离线：纯经纬星图降级（不绘制国界/海岸线/行政区划）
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
  var yearText = function (y) { return y < 0 ? "前 " + Math.abs(y) : "" + y; };

  /* ---------- 主题 ---------- */
  try { if (localStorage.getItem("hy-theme") === "light") document.body.classList.add("light"); } catch (e) {}
  function syncTheme() {
    var b = byId("btn-theme");
    if (b) b.textContent = document.body.classList.contains("light") ? "☀" : "☾";
  }
  syncTheme();
  byId("btn-theme").addEventListener("click", function () {
    document.body.classList.toggle("light");
    try { localStorage.setItem("hy-theme", document.body.classList.contains("light") ? "light" : "dark"); } catch (e) {}
    syncTheme();
    if (engine === "online") renderOnline();
    else renderOffline();
  });

  /* ---------- 装配数据 ---------- */
  var ERA = window.ERA_DATA || { packs: {}, meta: [] };
  var PACKS = ERA.packs || {};
  var META = (ERA.meta || []).filter(function (m) { return PACKS[m.key]; });
  var PERSON_BY_NAME = {};
  (ERA.people || []).forEach(function (p) { PERSON_BY_NAME[p.name] = p; });
  function resolvePeople(list) {
    return (list || []).map(function (x) {
      return typeof x === "string" ? (PERSON_BY_NAME[x] || { name: x }) : x;
    });
  }
  var GEO = window.GEO_DATA;
  var DOMAINS = ["政治", "军事", "文化", "经济", "科技", "其他"];
  var DCOLOR = { "政治": "#d4af5f", "军事": "#e0604c", "文化": "#7aa8e6", "经济": "#6bbf9b", "科技": "#b48ce0", "其他": "#9aa4b2" };

  var events = [], people = [], routes = [];
  META.forEach(function (m, ei) {
    var p = PACKS[m.key];
    (p.events || []).forEach(function (e, idx) {
      var r = GEO.resolve(e.location);
      var o = Object.assign({}, e, {
        _eraKey: m.key, _era: p.name || m.name, _ei: ei, _idx: idx,
        _points: r.points, _regions: r.regions, _unknown: r.unknown,
        _domain: DOMAINS.indexOf(e.domain) >= 0 ? e.domain : "其他"
      });
      events.push(o);
      // 行迹：优先按 "→" 分段取序；无箭头则按 "·" 并列取前两点
      var seq = [];
      if (e.location && e.location.indexOf("→") >= 0) {
        e.location.split("→").forEach(function (seg) {
          var rr = GEO.resolve(seg);
          if (rr.points.length) seq.push(rr.points[0]);
        });
      }
      if (seq.length < 2 && r.points.length >= 2 && e.location && e.location.indexOf("·") >= 0) {
        seq = r.points.slice(0, 4);
      }
      if (seq.length >= 2) {
        var uniq = [], seen = {};
        seq.forEach(function (pt) { if (!seen[pt.key]) { seen[pt.key] = 1; uniq.push(pt); } });
        if (uniq.length >= 2) routes.push({ id: "rt-" + ei + "-" + idx, event: o, seq: uniq, era: o._era, eraKey: m.key, year: o.year });
      }
    });
    resolvePeople(p.people).forEach(function (p0, idx) {
      var r = GEO.resolve(p0.hometown);
      people.push(Object.assign({}, p0, {
        _eraKey: m.key, _era: p.name || m.name, _ei: ei, _idx: idx,
        _points: r.points, _unknown: r.unknown
      }));
    });
  });

  byId("ge-ev-count").textContent = events.length;
  byId("ge-hero-ev").textContent = events.length;
  byId("ge-hero-pe").textContent = people.length;
  byId("ge-pt-count").textContent = (function () {
    var s = {}; events.forEach(function (e) { e._points.forEach(function (p) { s[p.key] = 1; }); });
    people.forEach(function (p) { p._points.forEach(function (x) { s[x.key] = 1; }); });
    return Object.keys(s).length;
  })();

  /* ---------- 状态 ---------- */
  var state = {
    era: null, domains: { "政治": 1, "军事": 1, "文化": 1, "经济": 1, "科技": 1, "其他": 1 },
    showEvents: true, showPeople: true, showRoutes: true,
    yearCut: null, selected: null, playing: false, playTimer: null, routeEra: ""
  };

  function inScope(e) {
    if (state.era && e._eraKey !== state.era) return false;
    if (!state.domains[e._domain]) return false;
    if (state.yearCut != null && e.year > state.yearCut) return false;
    return true;
  }
  function scopeEvents() { return events.filter(function (e) { return inScope(e) && e._points.length; }); }
  function scopePeople() { return people.filter(function (p) { return (!state.era || p._eraKey === state.era) && p._points.length; }); }
  function scopeRoutes() { return routes.filter(function (r) { return inScope(r.event) && r.seq.length >= 2; }); }

  /* ---------- 引擎检测 ---------- */
  var proxy = (window._TMapSecurityConfig && window._TMapSecurityConfig.serviceHost) || "";
  var engine = (proxy.indexOf("__WB_HTTP_PORT__") < 0 && typeof window.TMap !== "undefined") ? "online" : "star";
  byId("ge-engine-badge").textContent = engine === "online" ? "合规在线底图 · GCJ-02" : "离线经纬星图模式";
  byId("ge-engine-badge").className = "ge-badge " + (engine === "online" ? "online" : "offline");
  byId("ge-stage-hint").textContent = engine === "online"
    ? "在线合规底图 · 光点＝史事 / 人物籍贯 · 流光轨＝行迹"
    : "离线经纬星图（不绘行政边界）· 在 WorkBuddy 预览中打开可加载合规在线底图";

  /* ---------- 在线引擎：腾讯地图 GL JS ---------- */
  var map = null, mLayer = null, pLayer = null, rLayer = null, haloLayer = null;

  function dotSvg(color, r, halo) {
    var s = '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">' +
      (halo ? '<circle cx="24" cy="24" r="22" fill="' + color + '" fill-opacity=".13"/><circle cx="24" cy="24" r="16" fill="none" stroke="' + color + '" stroke-opacity=".45" stroke-width="1"/>' : '') +
      '<circle cx="24" cy="24" r="' + (r + 5) + '" fill="' + color + '" fill-opacity=".22"/>' +
      '<circle cx="24" cy="24" r="' + r + '" fill="' + color + '" stroke="#ffffff" stroke-opacity=".85" stroke-width="1.5"/>' +
      '<circle cx="24" cy="24" r="1.8" fill="#ffffff"/></svg>';
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);
  }
  function starSvg(color) {
    var s = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">' +
      '<circle cx="12" cy="12" r="7" fill="' + color + '" fill-opacity=".14"/>' +
      '<path d="M12 3 L13.8 10.2 L21 12 L13.8 13.8 L12 21 L10.2 13.8 L3 12 L10.2 10.2 Z" fill="' + color + '" stroke="#fff" stroke-opacity=".7" stroke-width=".6"/></svg>';
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);
  }

  function initOnline() {
    var TMap = window.TMap;
    map = new TMap.Map("ge-map-canvas", { zoom: 4.2, center: new TMap.LatLng(34.6, 108.5) });
    var styles = {};
    DOMAINS.forEach(function (d) {
      styles[d] = new TMap.MarkerStyle({ width: 22, height: 22, anchor: { x: 11, y: 11 }, src: dotSvg(DCOLOR[d], 5, false) });
      styles[d + "-big"] = new TMap.MarkerStyle({ width: 38, height: 38, anchor: { x: 19, y: 19 }, src: dotSvg(DCOLOR[d], 6, true) });
    });
    styles.people = new TMap.MarkerStyle({ width: 16, height: 16, anchor: { x: 8, y: 8 }, src: starSvg("#b8c8e0") });
    styles.selected = new TMap.MarkerStyle({ width: 48, height: 48, anchor: { x: 24, y: 24 }, src: dotSvg("#fff2c4", 8, true) });

    rLayer = new TMap.MultiPolyline({ map: map, styles: {
      route: new TMap.PolylineStyle({ color: "#d4af5f", width: 3, borderWidth: 1, borderColor: "#ffffff", lineCap: "round" })
    }, geometries: [] });
    haloLayer = new TMap.MultiMarker({ map: map, styles: {
      halo: new TMap.MarkerStyle({ width: 56, height: 56, anchor: { x: 28, y: 28 }, src: dotSvg("#d4af5f", 4, true) })
    }, geometries: [] });
    pLayer = new TMap.MultiMarker({ map: map, styles: styles, geometries: [] });
    mLayer = new TMap.MultiMarker({ map: map, styles: styles, geometries: [] });
    mLayer.on("click", function (ev) { if (ev && ev.geometry) pickById(ev.geometry.id); });
    pLayer.on("click", function (ev) { if (ev && ev.geometry) pickById(ev.geometry.id); });
  }

  function renderOnline() {
    if (!map) return;
    var TMap = window.TMap;
    var evs = scopeEvents(), pes = scopePeople(), rts = scopeRoutes();
    var freq = {}, peopleFreq = {};
    evs.forEach(function (e) { e._points.forEach(function (p) { freq[p.key] = (freq[p.key] || 0) + 1; }); });
    pes.forEach(function (p) { p._points.forEach(function (x) { peopleFreq[x.key] = (peopleFreq[x.key] || 0) + 1; }); });

    var mg = [], pg = [], hg = [], rg = [], seen = {};
    if (state.showEvents) evs.forEach(function (e) {
      e._points.forEach(function (p) {
        var k = "e:" + e._eraKey + ":" + e._idx + ":" + p.key;
        if (seen[k]) return; seen[k] = 1;
        var isSel = state.selected && state.selected.id === k;
        mg.push({ id: k, styleId: isSel ? "selected" : (freq[p.key] >= 5 ? e._domain + "-big" : e._domain),
          position: new TMap.LatLng(p.lat, p.lng), properties: { title: e.title } });
      });
    });
    if (state.showPeople) pes.forEach(function (p) {
      p._points.forEach(function (x) {
        var k = "p:" + p._eraKey + ":" + p._idx + ":" + x.key;
        if (seen[k]) return; seen[k] = 1;
        pg.push({ id: k, styleId: "people", position: new TMap.LatLng(x.lat, x.lng) });
      });
    });
    if (state.showEvents) Object.keys(freq).forEach(function (k) {
      if (freq[k] < 6) return;
      var first = null;
      evs.some(function (e) { var f = e._points.filter(function (p) { return p.key === k; })[0]; if (f) { first = f; return true; } return false; });
      if (first) hg.push({ id: "h:" + k, styleId: "halo", position: new TMap.LatLng(first.lat, first.lng) });
    });
    if (state.showRoutes) rts.forEach(function (r) {
      rg.push({ id: r.id, styleId: "route", paths: r.seq.map(function (p) { return new TMap.LatLng(p.lat, p.lng); }) });
    });
    mLayer.setGeometries(mg); pLayer.setGeometries(pg); haloLayer.setGeometries(hg); rLayer.setGeometries(rg);
    updateStat(evs, pes, rts);
    fitTo(evs, pes);
  }

  function fitTo(evs, pes) {
    var pts = [];
    evs.forEach(function (e) { pts = pts.concat(e._points); });
    if (!pts.length && state.showPeople) pes.forEach(function (p) { pts = pts.concat(p._points); });
    if (!pts.length) return;
    var lats = pts.map(function (p) { return p.lat; }), lngs = pts.map(function (p) { return p.lng; });
    var sw = new window.TMap.LatLng(Math.min.apply(null, lats) - 1.2, Math.min.apply(null, lngs) - 1.5);
    var ne = new window.TMap.LatLng(Math.max.apply(null, lats) + 1.2, Math.max.apply(null, lngs) + 1.5);
    try { map.fitBounds(new window.TMap.LatLngBounds(sw, ne), { padding: 40 }); } catch (e) {}
  }

  /* ---------- 离线引擎：纯经纬星图（不绘任何边界） ---------- */
  var starSvgEl = byId("ge-star-svg");
  var star = { x: 0, y: 0, k: 1, tx: 0, ty: 0, tk: 1 };
  var BOX = { w: 1000, h: 620, lngMin: 73, lngMax: 135, latMin: 17, latMax: 54 };
  function proj(lat, lng) {
    return { x: (lng - BOX.lngMin) / (BOX.lngMax - BOX.lngMin) * BOX.w,
             y: (BOX.latMax - lat) / (BOX.latMax - BOX.latMin) * BOX.h };
  }
  function starFit() {
    starSvgEl.setAttribute("viewBox", "0 0 " + BOX.w + " " + BOX.h);
    star.k = 1;
  }
  function renderOffline() {
    if (!starSvgEl) return;
    byId("ge-map-canvas").style.display = "none";
    starSvgEl.classList.remove("hidden");
    var evs = scopeEvents(), pes = scopePeople(), rts = scopeRoutes();
    var freq = {};
    evs.forEach(function (e) { e._points.forEach(function (p) { freq[p.key] = (freq[p.key] || 0) + 1; }); });
    var s = '<defs><filter id="ge-glow"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>';
    // 经纬网格（不绘国界/海岸线/行政区）
    for (var lng = 75; lng <= 135; lng += 5) {
      var x = proj(30, lng).x;
      s += '<line x1="' + x + '" y1="0" x2="' + x + '" y2="' + BOX.h + '" class="ge-star-grid"/>';
      if (lng % 10 === 5) s += '<text x="' + (x + 4) + '" y="16" fill="var(--text-dim)" font-size="10">' + lng + '°E</text>';
    }
    for (var lat = 20; lat <= 50; lat += 5) {
      var y = proj(lat, 100).y;
      s += '<line x1="0" y1="' + y + '" x2="' + BOX.w + '" y2="' + y + '" class="ge-star-grid"/>';
      s += '<text x="6" y="' + (y - 4) + '" fill="var(--text-dim)" font-size="10">' + lat + '°N</text>';
    }
    // 行迹光轨
    if (state.showRoutes) rts.forEach(function (r) {
      var d = r.seq.map(function (p, i) { var q = proj(p.lat, p.lng); return (i ? "L" : "M") + q.x.toFixed(1) + " " + q.y.toFixed(1); }).join(" ");
      s += '<path d="' + d + '" class="ge-star-track" filter="url(#ge-glow)"/>';
    });
    // 高频光环
    if (state.showEvents) Object.keys(freq).forEach(function (k) {
      if (freq[k] < 6) return;
      var f = null;
      evs.some(function (e) { var q = e._points.filter(function (p) { return p.key === k; })[0]; if (q) { f = q; return true; } return false; });
      if (!f) return;
      var q = proj(f.lat, f.lng), rr = Math.min(26, 10 + freq[k] * 1.2);
      s += '<circle cx="' + q.x.toFixed(1) + '" cy="' + q.y.toFixed(1) + '" r="' + rr + '" class="ge-star-halo"/>';
    });
    // 人物籍贯
    if (state.showPeople) pes.forEach(function (p) {
      p._points.forEach(function (x) {
        var q = proj(x.lat, x.lng), k = "p:" + p._eraKey + ":" + p._idx + ":" + x.key;
        var sel = state.selected && state.selected.id === k;
        s += '<path class="ge-star-dot" data-id="' + esc(k) + '" d="M' + q.x.toFixed(1) + ' ' + (q.y - 3.2).toFixed(1) +
          ' L' + (q.x + 1.1).toFixed(1) + ' ' + (q.y - 1.1).toFixed(1) + ' L' + (q.x + 3.2).toFixed(1) + ' ' + q.y.toFixed(1) +
          ' L' + (q.x + 1.1).toFixed(1) + ' ' + (q.y + 1.1).toFixed(1) + ' L' + q.x.toFixed(1) + ' ' + (q.y + 3.2).toFixed(1) +
          ' L' + (q.x - 1.1).toFixed(1) + ' ' + (q.y + 1.1).toFixed(1) + ' L' + (q.x - 3.2).toFixed(1) + ' ' + q.y.toFixed(1) +
          ' L' + (q.x - 1.1).toFixed(1) + ' ' + (q.y - 1.1).toFixed(1) + ' Z" fill="' + (sel ? "#fff2c4" : "#b8c8e0") + '" opacity=".82"/>';
      });
    });
    // 史事点位
    if (state.showEvents) evs.forEach(function (e) {
      e._points.forEach(function (p) {
        var q = proj(p.lat, p.lng), k = "e:" + e._eraKey + ":" + e._idx + ":" + p.key;
        var sel = state.selected && state.selected.id === k;
        var r = Math.min(7.5, 3.2 + Math.sqrt(freq[p.key] || 1) * 0.9);
        s += '<circle class="ge-star-dot" data-id="' + esc(k) + '" cx="' + q.x.toFixed(1) + '" cy="' + q.y.toFixed(1) +
          '" r="' + r.toFixed(1) + '" fill="' + (sel ? "#fff2c4" : DCOLOR[e._domain]) +
          '" stroke="#ffffff" stroke-opacity=".75" stroke-width=".9"' +
          ((sel || freq[p.key] >= 6) ? ' filter="url(#ge-glow)"' : '') +
          '><title>' + esc(e.title) + ' · ' + esc(p.label) + '</title></circle>';
      });
    });
    starSvgEl.innerHTML = s;
    $$("[data-id]", starSvgEl).forEach(function (el) {
      el.addEventListener("click", function (ev) { ev.stopPropagation(); pickById(el.getAttribute("data-id")); });
    });
    updateStat(evs, pes, rts);
  }

  // 星图缩放拖拽
  var dragging = null;
  starSvgEl.addEventListener("wheel", function (ev) {
    ev.preventDefault();
    var r = starSvgEl.getBoundingClientRect();
    var vx = (ev.clientX - r.left) / r.width * BOX.w, vy = (ev.clientY - r.top) / r.height * BOX.h;
    var k2 = Math.max(0.7, Math.min(6, star.k * Math.exp(-ev.deltaY * 0.0018)));
    star.tx = vx - (vx - star.tx) * (k2 / star.k);
    star.ty = vy - (vy - star.ty) * (k2 / star.k);
    star.k = k2;
    applyStar();
  }, { passive: false });
  starSvgEl.addEventListener("mousedown", function (ev) {
    if (ev.target.closest(".ge-star-dot")) return;
    var r = starSvgEl.getBoundingClientRect();
    dragging = { x: ev.clientX, y: ev.clientY, tx: star.tx, ty: star.ty, w: r.width, h: r.height };
  });
  window.addEventListener("mousemove", function (ev) {
    if (!dragging) return;
    star.tx = dragging.tx - (ev.clientX - dragging.x) / dragging.w * BOX.w;
    star.ty = dragging.ty - (ev.clientY - dragging.y) / dragging.h * BOX.h;
    applyStar();
  });
  window.addEventListener("mouseup", function () { dragging = null; });
  function applyStar() {
    var vw = BOX.w / star.k, vh = BOX.h / star.k;
    starSvgEl.setAttribute("viewBox", star.tx.toFixed(1) + " " + star.ty.toFixed(1) + " " + vw.toFixed(1) + " " + vh.toFixed(1));
  }

  /* ---------- 统计与侧栏 ---------- */
  function updateStat(evs, pes, rts) {
    var locs = {}, unlocated = 0, plocs = {};
    evs.forEach(function (e) {
      if (e._points.length) e._points.forEach(function (p) { locs[p.key] = 1; });
      else if (state.yearCut == null || e.year <= state.yearCut) unlocated++;
    });
    pes.forEach(function (p) { p._points.forEach(function (x) { plocs[x.key] = 1; }); });
    byId("ge-stat-badge").textContent = (state.era ? (META.filter(function (m) { return m.key === state.era; })[0] || {}).name || "" : "全史") +
      " · " + evs.length + " 事 / " + Object.keys(locs).length + " 处 / " + pes.length + " 人 / " + rts.length + " 轨";
    var label = byId("ge-year-label");
    if (state.era) {
      var p = PACKS[state.era];
      label.textContent = (state.yearCut == null ? (yearText(p.start) + " — " + yearText(p.end)) : "截至 " + yearText(state.yearCut)) + " · " + evs.length + " 事";
    } else label.textContent = "全史 · " + evs.length + " 事";
  }

  function pickById(id) {
    if (!id) return;
    var type = id.slice(0, 1);
    var parts = id.split(":");
    if (type === "e") {
      var e = events.filter(function (x) { return x._eraKey === parts[1] && x._idx === parseInt(parts[2], 10); })[0];
      if (e) { state.selected = { id: id, type: "event", data: e }; renderEvent(e); }
    } else if (type === "p") {
      var p = people.filter(function (x) { return x._eraKey === parts[1] && x._idx === parseInt(parts[2], 10); })[0];
      if (p) { state.selected = { id: id, type: "people", data: p }; renderPeople(p); }
    }
    if (engine === "online") renderOnline(); else renderOffline();
  }

  function renderEvent(e) {
    byId("ge-side-era").textContent = e._era + " · " + yearText(e.year) + " 年";
    var h = '<h3 class="ge-card-title">' + esc(e.title) + '</h3><div class="ge-card-meta">';
    [e._era, yearText(e.year) + " 年", e.domain, e.category, e.location].filter(Boolean).forEach(function (t) {
      h += '<span class="ge-tag">' + esc(t) + '</span>';
    });
    h += '</div>';
    if (e.significance) h += '<div class="ge-lead">' + esc(e.significance) + '</div>';
    if (e.body) h += '<div class="ge-sec-title">史事本末</div><div class="ge-lead" style="border-left-color:var(--border-strong)">' + esc(e.body) + '</div>';
    if ((e.people || []).length) {
      h += '<div class="ge-sec-title">相关人物</div><div class="ge-mini-list">';
      e.people.forEach(function (n) {
        var pp = people.filter(function (x) { return x.name === n; })[0];
        h += '<div class="ge-mini-item" data-person="' + esc(n) + '">' + esc(n) +
          (pp ? '<small>' + esc(pp.role || pp.hometown || "") + '</small>' : '') + '</div>';
      });
      h += '</div>';
    }
    if (e._regions.length) h += '<div class="ge-sec-title">泛区域描述（不落点）</div><div class="ge-card-meta">' +
      e._regions.map(function (r) { return '<span class="ge-tag">' + esc(r) + '</span>'; }).join("") + '</div>';
    if (e._unknown.length) h += '<div class="ge-sec-title">待考地名</div><div class="ge-card-meta">' +
      e._unknown.map(function (r) { return '<span class="ge-tag">' + esc(r) + '</span>'; }).join("") + '</div>';
    h += '<a class="ge-link-btn" href="causality.html" title="在史脉织机中查看因果">⟡ 去史脉织机推演因果 →</a>';
    byId("ge-side-body").innerHTML = h;
    $$("[data-person]", byId("ge-side-body")).forEach(function (el) {
      el.addEventListener("click", function () {
        var n = el.getAttribute("data-person");
        var pp = people.filter(function (x) { return x.name === n; })[0];
        if (pp && pp._points.length) {
          state.selected = { id: "p:" + pp._eraKey + ":" + pp._idx + ":" + pp._points[0].key, type: "people", data: pp };
          renderPeople(pp);
          if (engine === "online") renderOnline(); else renderOffline();
        }
      });
    });
  }

  function renderPeople(p) {
    byId("ge-side-era").textContent = p._era + " · 人物籍贯";
    var h = '<h3 class="ge-card-title">' + esc(p.name) + '</h3><div class="ge-card-meta">';
    [p._era, p.domain, p.zi ? "字" + p.zi : "", p.role, p.hometown].filter(Boolean).forEach(function (t) {
      h += '<span class="ge-tag">' + esc(t) + '</span>';
    });
    h += '</div>';
    if (p.achievement) h += '<div class="ge-lead">' + esc(p.achievement) + '</div>';
    if (p.body) h += '<div class="ge-sec-title">生平</div><div class="ge-lead" style="border-left-color:var(--border-strong)">' + esc(p.body) + '</div>';
    var same = people.filter(function (x) {
      return x !== p && x._points.length && p._points.length && x._points[0].key === p._points[0].key && x._eraKey === p._eraKey;
    }).slice(0, 12);
    if (same.length) {
      h += '<div class="ge-sec-title">同籍人物</div><div class="ge-mini-list">';
      same.forEach(function (x) {
        h += '<div class="ge-mini-item" data-pid="' + esc(x._eraKey + ":" + x._idx) + '">' + esc(x.name) +
          '<small>' + esc(x.role || "") + '</small></div>';
      });
      h += '</div>';
    }
    byId("ge-side-body").innerHTML = h;
    $$("[data-pid]", byId("ge-side-body")).forEach(function (el) {
      el.addEventListener("click", function () {
        var q = el.getAttribute("data-pid").split(":");
        var x = people.filter(function (y) { return y._eraKey === q[0] && y._idx === parseInt(q[1], 10); })[0];
        if (x && x._points.length) pickById("p:" + x._eraKey + ":" + x._idx + ":" + x._points[0].key);
      });
    });
  }
  function renderDefaultSide() {
    var evs = scopeEvents(), pes = scopePeople(), rts = scopeRoutes();
    var freq = {};
    evs.forEach(function (e) { e._points.forEach(function (p) { freq[p.key] = (freq[p.key] || 0) + 1; }); });
    var top = Object.keys(freq).sort(function (a, b) { return freq[b] - freq[a]; }).slice(0, 12);
    var h = '<div class="ge-empty">点击舆图上的<b>光点</b>，查看史事或人物档案。<br><br>当前视野：<b>' + evs.length +
      '</b> 件已落点史事、<b>' + pes.length + '</b> 位人物、<b>' + rts.length + '</b> 条行迹光轨。</div>';
    if (top.length) {
      h += '<div class="ge-sec-title">史事最密集之地</div><div class="ge-mini-list">';
      top.forEach(function (k) {
        var sample = null;
        evs.some(function (e) { var f = e._points.filter(function (p) { return p.key === k; })[0]; if (f) { sample = f; return true; } return false; });
        h += '<div class="ge-mini-item" data-loc="' + esc(k) + '">' + esc(sample ? sample.label : k) +
          '<small>' + freq[k] + ' 件史事</small></div>';
      });
      h += '</div>';
    }
    byId("ge-side-body").innerHTML = h;
    $$("[data-loc]", byId("ge-side-body")).forEach(function (el) {
      el.addEventListener("click", function () {
        var k = el.getAttribute("data-loc");
        var hit = scopeEvents().filter(function (e) { return e._points.some(function (p) { return p.key === k; }); })[0];
        if (hit) pickById("e:" + hit._eraKey + ":" + hit._idx + ":" + k);
      });
    });
  }

  /* ---------- 控件 ---------- */
  var eraBar = byId("ge-era-bar");
  function mkEraChip(key, name, color, count, container, showCount) {
    var b = document.createElement("button");
    b.className = "ge-era-chip" + (state.era === key ? " active" : "");
    b.setAttribute("data-era", key || "");
    b.innerHTML = (color ? '<i style="background:' + color + '"></i>' : '<i style="background:var(--gold)"></i>') +
      esc(name) + (showCount ? '<small>' + count + '</small>' : '');
    b.addEventListener("click", function () { selectEra(key || null); });
    container.appendChild(b);
  }
  mkEraChip(null, "全史", "#d4af5f", events.length, eraBar, true);
  META.forEach(function (m) {
    var p = PACKS[m.key];
    mkEraChip(m.key, p.name || m.name, p.color, (p.events || []).length, eraBar, true);
  });
  META.forEach(function (m) {
    mkEraChip(m.key, PACKS[m.key].name || m.name, PACKS[m.key].color, 0, byId("ge-route-eras"), false);
  });

  function redraw() {
    state.selected = null;
    renderDefaultSide();
    if (engine === "online") renderOnline(); else renderOffline();
  }
  function selectEra(key) {
    stopPlay();
    state.era = key; state.yearCut = null;
    var rr = byId("ge-year-range");
    if (key) {
      var p = PACKS[key], list = events.filter(function (e) { return e._eraKey === key; });
      var ys = list.map(function (e) { return e.year; });
      rr.min = Math.min.apply(null, ys); rr.max = Math.max.apply(null, ys); rr.value = rr.max;
    } else { rr.min = -2080; rr.max = 2026; rr.value = 2026; }
    $$(".ge-era-chip", eraBar).forEach(function (c) { c.classList.toggle("active", (c.getAttribute("data-era") || null) === key); });
    redraw();
  }
  $$(".ge-era-chip", eraBar).forEach(function (c) {
    if (c.getAttribute("data-era") === "") c.classList.add("active");
  });

  var domChips = byId("ge-domain-chips");
  DOMAINS.forEach(function (d) {
    var c = document.createElement("button");
    c.className = "chip active"; c.textContent = d; c.setAttribute("data-d", d);
    c.style.borderColor = DCOLOR[d];
    c.addEventListener("click", function () {
      state.domains[d] = state.domains[d] ? 0 : 1;
      c.classList.toggle("active", !!state.domains[d]);
      redraw();
    });
    domChips.appendChild(c);
  });
  byId("ge-legend").innerHTML = DOMAINS.map(function (d) {
    return '<span class="lg-item" data-d="' + d + '"><i style="background:' + DCOLOR[d] + '"></i>' + d + '</span>';
  }).join("") +
    '<span class="lg-item"><i style="background:#b8c8e0;transform:rotate(45deg)"></i>人物籍贯</span>' +
    '<span class="lg-item"><i style="background:var(--gold);height:2px;width:18px;border-radius:0"></i>行迹光轨</span>' +
    '<span class="lg-item" style="margin-left:auto;cursor:default">底图与坐标符合地图合规规范 · 泛区域词不落点</span>';
  $$(".lg-item[data-d]", byId("ge-legend")).forEach(function (el) {
    el.addEventListener("click", function () {
      var d = el.getAttribute("data-d");
      state.domains[d] = state.domains[d] ? 0 : 1;
      el.classList.toggle("off", !state.domains[d]);
      var c = $('.chip[data-d="' + d + '"]', domChips);
      if (c) c.classList.toggle("active", !!state.domains[d]);
      redraw();
    });
  });

  [["ge-toggle-events", "showEvents"], ["ge-toggle-people", "showPeople"], ["ge-toggle-routes", "showRoutes"]].forEach(function (pair) {
    byId(pair[0]).addEventListener("click", function () {
      state[pair[1]] = !state[pair[1]];
      byId(pair[0]).classList.toggle("active", state[pair[1]]);
      redraw();
    });
  });
  byId("ge-year-range").addEventListener("input", function () {
    state.yearCut = parseInt(this.value, 10);
    redraw();
  });
  byId("ge-reset").addEventListener("click", function () { selectEra(null); starFit(); applyStar(); });

  function stopPlay() {
    if (state.playTimer) { clearInterval(state.playTimer); state.playTimer = null; }
    state.playing = false;
    byId("ge-play").textContent = "▶ 年代巡游";
  }
  byId("ge-play").addEventListener("click", function () {
    if (state.playing) { stopPlay(); return; }
    if (!state.era) selectEra("sanguo");
    var rr = byId("ge-year-range");
    var lo = parseInt(rr.min, 10), hi = parseInt(rr.max, 10);
    rr.value = lo; state.yearCut = lo;
    state.playing = true;
    byId("ge-play").textContent = "❚❚ 暂停巡游";
    var step = Math.max(1, Math.ceil((hi - lo) / 40));
    state.playTimer = setInterval(function () {
      var v = parseInt(rr.value, 10) + step;
      if (v >= hi) { rr.value = hi; state.yearCut = hi; redraw(); stopPlay(); return; }
      rr.value = v; state.yearCut = v; redraw();
    }, 180);
  });

  /* ---------- 行迹长卷 ---------- */
  function renderRoutes() {
    var list = routes.filter(function (r) { return !state.routeEra || r.eraKey === state.routeEra; });
    byId("ge-route-count").textContent = "共 " + list.length + " 条行迹";
    var h = "";
    list.slice(0, 120).forEach(function (r) {
      var path = r.seq.map(function (p) { return esc(p.label); }).join('<span>→</span>');
      h += '<div class="ge-route-card" data-rt="' + esc(r.id) + '">' +
        '<div class="ge-rc-top"><span class="ge-rc-era">' + esc(r.era) + '</span><span class="ge-rc-year">' + yearText(r.year) + ' 年</span></div>' +
        '<h3 class="ge-rc-title">' + esc(r.event.title) + '</h3>' +
        '<div class="ge-rc-path">' + path + '</div>' +
        '<div class="ge-rc-loc">' + esc(r.event.location) + '</div></div>';
    });
    byId("ge-route-grid").innerHTML = h || '<div class="ge-empty">该朝代暂无可连线的行迹</div>';
    $$("[data-rt]", byId("ge-route-grid")).forEach(function (c) {
      c.addEventListener("click", function () {
        var r = routes.filter(function (x) { return x.id === c.getAttribute("data-rt"); })[0];
        if (!r) return;
        switchMode("map");
        selectEra(r.eraKey);
        state.selected = { id: "e:" + r.event._eraKey + ":" + r.event._idx + ":" + r.seq[0].key, type: "event", data: r.event };
        renderEvent(r.event);
        if (engine === "online") renderOnline(); else renderOffline();
      });
    });
  }
  byId("ge-route-eras").addEventListener("click", function (ev) {
    var c = ev.target.closest(".ge-era-chip"); if (!c) return;
    state.routeEra = c.getAttribute("data-era") || "";
    $$(".ge-era-chip", byId("ge-route-eras")).forEach(function (x) { x.classList.toggle("active", x === c); });
    renderRoutes();
  });

  /* ---------- 搜索 ---------- */
  var searchInput = byId("ge-search"), searchRes = byId("ge-search-results");
  searchInput.addEventListener("input", function () {
    var q = this.value.trim();
    if (!q) { searchRes.classList.add("hidden"); return; }
    var hits = [];
    events.forEach(function (e) {
      if ((e.title + " " + (e.location || "") + " " + (e.people || []).join(" ") + " " + (e.idioms || []).join(" ")).indexOf(q) >= 0 && e._points.length)
        hits.push({ kind: "event", label: e.title, sub: e._era + " · " + yearText(e.year) + " · " + e.location, id: "e:" + e._eraKey + ":" + e._idx + ":" + e._points[0].key });
    });
    people.forEach(function (p) {
      if (hits.length >= 12) return;
      if ((p.name + " " + (p.hometown || "") + " " + (p.role || "")).indexOf(q) >= 0 && p._points.length)
        hits.push({ kind: "people", label: p.name, sub: p._era + " · " + p.hometown, id: "p:" + p._eraKey + ":" + p._idx + ":" + p._points[0].key });
    });
    searchRes.innerHTML = hits.slice(0, 12).map(function (h) {
      return '<div class="sr-item" data-ge="' + esc(h.id) + '"><b>' + esc(h.label) + '</b><span>' + esc(h.sub) + '</span></div>';
    }).join("") || '<div class="sr-item"><span>未找到已落点的史事或人物</span></div>';
    searchRes.classList.remove("hidden");
    $$("[data-ge]", searchRes).forEach(function (d) {
      d.addEventListener("click", function () {
        var id = d.getAttribute("data-ge");
        var parts = id.split(":");
        if (state.era !== parts[1]) selectEra(parts[1]);
        switchMode("map");
        pickById(id);
        searchRes.classList.add("hidden"); searchInput.value = "";
      });
    });
  });
  document.addEventListener("click", function (ev) { if (!ev.target.closest(".search-box")) searchRes.classList.add("hidden"); });

  /* ---------- 模式与快捷键 ---------- */
  function switchMode(m) {
    ["map", "routes"].forEach(function (x) { byId("mode-" + x).classList.toggle("hidden", x !== m); });
    $$(".res-tabs .tab[data-mode]").forEach(function (t) { t.classList.toggle("active", t.getAttribute("data-mode") === m); });
    if (m === "routes") renderRoutes();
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
    else if (ev.key === "Tab") { ev.preventDefault(); switchMode(byId("mode-map").classList.contains("hidden") ? "map" : "routes"); }
    else if (ev.key === "0") location.href = "index.html";
  });

  /* ---------- 启动 ---------- */
  if (engine === "online") initOnline();
  renderDefaultSide();
  redraw();

  /* 统一导航深链接口 */
  window.GeoDeep = {
    focusEvent: function (uid) {
      var parts = String(uid).split("-"), k = parts[0], id = parts.slice(1).join("-");
      var e = events.filter(function (x) { return x._eraKey === k && x.id === id; })[0] ||
              events.filter(function (x) { return x.title === uid || x.id === uid; })[0];
      if (!e) return false;
      selectEra(e._eraKey);
      if (e._points && e._points.length) pickById("e:" + e._eraKey + ":" + e._idx + ":" + e._points[0].key);
      return true;
    },
    focusEra: function (key) { selectEra(key); return true; }
  };
})();
