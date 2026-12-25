/* 通史长卷视图（原生 JS，无依赖，离线可用）
   读取 window.TONGSHI_DATA，渲染战国→清的宏观时间轴。
   复用 HistoryApp 的抽屉与工具函数。 */
(function () {
  "use strict";

  var D = window.TONGSHI_DATA || { dynasties: [], events: [], people: [] };
  var dynasties = D.dynasties.slice().sort(function (a, b) { return a.start - b.start; });
  var events = D.events.slice().sort(function (a, b) { return a.year - b.year; });
  var people = D.people || [];

  var MIN_YEAR = -475, MAX_YEAR = 1912;
  var pxPerYear = 0.55;          // 基准缩放：每年像素
  var activeEra = "ALL";
  var activeDomain = "ALL";
  var DOMAIN_COLORS = {
    "政治": "#e8b84b", "军事": "#e85d4a", "经济": "#4ec9a0",
    "科技": "#5aa9e6", "文化": "#c08be8"
  };
  var DOMAIN_ICONS = { "政治": "⚖", "军事": "⚔", "经济": "◈", "科技": "⚙", "文化": "✦" };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function yearLabel(y) { return y < 0 ? "前" + (-y) : String(y); }
  function xOf(year) { return (year - MIN_YEAR) * pxPerYear + 80; }
  function eraColor(name) {
    var d = dynasties.filter(function (x) { return x.name === name; })[0];
    return d ? d.color : "#9aa0ac";
  }
  function isKeyEvent(e) {
    // 有果链且跨领域影响者视为关键，放大显示
    return (e.effect && e.effect.length) || (e.impact === "key");
  }

  /* ---------- 图例 ---------- */
  function renderLegend() {
    var box = $("ts-legend");
    if (!box) return;
    var h = '<span class="ts-lg-title">领域</span>';
    Object.keys(DOMAIN_COLORS).forEach(function (d) {
      h += '<span class="ts-lg"><i style="background:' + DOMAIN_COLORS[d] + '"></i>' + DOMAIN_ICONS[d] + ' ' + d + '</span>';
    });
    h += '<span class="ts-lg-note">◆ 大节点 = 关键转折　·　色块 = 朝代起讫</span>';
    box.innerHTML = h;
  }

  /* ---------- 朝代筛选 chips ---------- */
  function renderDynastyChips() {
    var box = $("ts-dynasty-chips");
    if (!box) return;
    box.innerHTML = "";
    var all = document.createElement("div");
    all.className = "ts-chip" + (activeEra === "ALL" ? " active" : "");
    all.textContent = "全览";
    all.addEventListener("click", function () { activeEra = "ALL"; refresh(); });
    box.appendChild(all);
    dynasties.forEach(function (d) {
      if (d.key === "sanguo") return; // 三国另篇详述，长卷只显示色带不参与筛选
      var c = document.createElement("div");
      c.className = "ts-chip" + (activeEra === d.name ? " active" : "");
      c.textContent = d.name;
      c.style.borderColor = activeEra === d.name ? d.color : "";
      c.addEventListener("click", function () { activeEra = d.name; refresh(); focusEra(d); });
      box.appendChild(c);
    });
  }

  /* ---------- 领域筛选 chips ---------- */
  function renderDomainChips() {
    var box = $("ts-domain-chips");
    if (!box) return;
    box.innerHTML = "";
    var all = document.createElement("div");
    all.className = "ts-chip" + (activeDomain === "ALL" ? " active" : "");
    all.textContent = "全部";
    all.addEventListener("click", function () { activeDomain = "ALL"; refresh(); });
    box.appendChild(all);
    Object.keys(DOMAIN_COLORS).forEach(function (d) {
      var c = document.createElement("div");
      c.className = "ts-chip" + (activeDomain === d ? " active" : "");
      c.innerHTML = '<i style="display:inline-block;width:8px;height:8px;border-radius:50%;background:' + DOMAIN_COLORS[d] + ';margin-right:5px"></i>' + d;
      c.addEventListener("click", function () { activeDomain = d; refresh(); });
      box.appendChild(c);
    });
  }

  function visibleEvents() {
    return events.filter(function (e) {
      if (activeEra !== "ALL" && e.era !== activeEra) return false;
      if (activeDomain !== "ALL" && e.domain !== activeDomain) return false;
      return true;
    });
  }

  /* ---------- 主时间轴 ---------- */
  function renderTimeline() {
    var canvas = $("ts-canvas");
    if (!canvas) return;
    var totalW = Math.max(1400, (MAX_YEAR - MIN_YEAR) * pxPerYear + 160);
    canvas.style.width = totalW + "px";

    var vis = visibleEvents();
    var visSet = {};
    vis.forEach(function (e) { visSet[e.id] = true; });

    var h = [];

    // 年刻度（每100年，或按缩放密度）
    var step = pxPerYear >= 1.2 ? 100 : (pxPerYear >= 0.6 ? 200 : 400);
    var ticks = [];
    for (var y = Math.ceil(MIN_YEAR / step) * step; y <= MAX_YEAR; y += step) {
      ticks.push(y);
    }
    ticks.forEach(function (y) {
      var x = xOf(y);
      var label = y < 0 ? "前" + (-y) : y;
      h.push('<div class="ts-tick" style="left:' + x + 'px"><span>' + label + '</span></div>');
    });

    // 朝代色带（分两层避免重叠）
    var laneCount = 2;
    dynasties.forEach(function (d, idx) {
      var x1 = xOf(d.start), x2 = xOf(d.end);
      var w = Math.max(6, x2 - x1);
      var lane = idx % laneCount;
      var dim = (activeEra !== "ALL" && activeEra !== d.name) ? " ts-dim" : "";
      h.push('<div class="ts-era' + dim + '" data-era="' + esc(d.name) + '" style="left:' + x1 + 'px;width:' + w + 'px;top:' + (34 + lane * 30) + 'px;background:' + d.color + '">' +
        '<span class="ts-era-name">' + esc(d.name) + '</span></div>');
    });

    // 事件节点（分多行按领域避让）
    var laneTop = 108;
    var laneH = 34;
    var lastX = {};
    vis.forEach(function (e) {
      var x = xOf(e.year);
      var color = DOMAIN_COLORS[e.domain] || "#9aa0ac";
      var key = isKeyEvent(e);
      // 领域分道，减少重叠
      var lane = Object.keys(DOMAIN_COLORS).indexOf(e.domain);
      if (lane < 0) lane = 0;
      var top = laneTop + lane * laneH;
      var size = key ? 20 : 12;
      h.push('<div class="ts-node' + (key ? " ts-key" : "") + '" data-eid="' + esc(e.id) + '" title="' + esc(e.title) + '" ' +
        'style="left:' + x + 'px;top:' + top + 'px;width:' + size + 'px;height:' + size + 'px;background:' + color + '">' +
        (key ? '<span class="ts-node-label">' + esc(e.title) + '</span>' : '') +
        '</div>');
    });

    canvas.innerHTML = h.join("");
    canvas.style.height = (laneTop + 5 * laneH + 40) + "px";

    // 绑定节点点击
    canvas.querySelectorAll("[data-eid]").forEach(function (el) {
      el.addEventListener("click", function () { openTongshiEvent(el.getAttribute("data-eid")); });
    });
    // 绑定朝代色带点击 → 显示该朝人物
    canvas.querySelectorAll("[data-era]").forEach(function (el) {
      el.addEventListener("click", function () { showEraPeople(el.getAttribute("data-era")); });
    });
  }

  /* ---------- 通史事件详情（复用抽屉） ---------- */
  function openTongshiEvent(id) {
    var e = events.filter(function (x) { return x.id === id; })[0];
    if (!e) return;
    var color = DOMAIN_COLORS[e.domain] || "#9aa0ac";
    var yearTxt = yearLabel(e.year) + (e.end_year !== e.year ? "–" + yearLabel(e.end_year) : "");
    var eraCol = eraColor(e.era);
    var byId = function (x) { return document.getElementById(x); };
    var html = '<div class="dw-kicker">EVENT · ' + esc(e.id) + ' · 通史长卷</div>' +
      '<h2 class="dw-title">' + esc(e.title) + '</h2>' +
      '<div class="dw-meta"><span class="yr">' + yearTxt + ' 年</span>' +
      '<span style="color:' + eraCol + '">' + esc(e.era) + '</span>' +
      '<span style="color:' + color + '">' + DOMAIN_ICONS[e.domain] + ' ' + esc(e.domain) + '</span>' +
      '<span>' + esc(e.category) + '</span><span>' + esc(e.location) + '</span></div>' +
      '<div class="dw-body">' + esc(e.body) + '</div>' +
      '<div class="dw-sec"><h4>历史意义</h4><p class="dw-body" style="font-size:13px">' + esc(e.significance) + '</p></div>' +
      '<div class="dw-sec"><h4>因果脉络</h4><div class="dw-chain">' +
      (e.cause.length ? e.cause.map(function (t) { return '<span class="node">' + esc(t) + '</span>'; }).join('<span class="arrow">→</span>') : '<span style="color:var(--text-dim)">时代开端</span>') +
      '<span class="arrow">⇒</span><b style="color:var(--gold)">' + esc(e.title) + '</b>' +
      (e.effect.length ? '<span class="arrow">→</span>' + e.effect.map(function (t) { return '<span class="node">' + esc(t) + '</span>'; }).join('<span class="arrow">→</span>') : '') +
      '</div></div>' +
      (e.people && e.people.length ? '<div class="dw-sec"><h4>关键人物</h4><div class="dw-chain">' +
        e.people.map(function (p) { return '<span class="node">' + esc(p) + '</span>'; }).join("") + '</div></div>' : '') +
      (e.idioms && e.idioms.length ? '<div class="dw-sec"><h4>成语典故</h4><div class="dw-idioms">' +
        e.idioms.map(function (i) { return '<span>' + esc(i) + '</span>'; }).join("") + '</div></div>' : '') +
      '<div class="dw-sec"><h4>一句话记忆</h4><div class="dw-hook">' + esc(e.hook) + '</div></div>' +
      '<div class="dw-source">史料出处：' + esc(e.source) + '</div>';
    byId("drawer-content").innerHTML = html;
    byId("drawer").classList.remove("hidden");
  }

  /* ---------- 朝代人物聚焦 ---------- */
  function showEraPeople(eraName) {
    activeEra = eraName;
    renderDynastyChips();
    renderTimeline();
    var d = dynasties.filter(function (x) { return x.name === eraName; })[0];
    var box = $("ts-focus-panel");
    if (!box || !d) return;
    var ppl = people.filter(function (p) { return p.era === eraName; });
    var evs = events.filter(function (e) { return e.era === eraName; });
    var h = '<div class="ts-focus-head" style="border-color:' + d.color + '">' +
      '<span class="ts-focus-seal" style="background:' + d.color + '">' + esc(eraName.charAt(0)) + '</span>' +
      '<div><h3>' + esc(d.name) + ' <small>' + yearLabel(d.start) + '–' + yearLabel(d.end) + '</small></h3>' +
      '<p>' + esc(d.note) + ' · 都' + esc(d.capital) + '</p></div></div>';
    h += '<div class="ts-focus-stats"><span><b>' + evs.length + '</b> 关键事件</span><span><b>' + ppl.length + '</b> 代表人物</span></div>';
    if (ppl.length) {
      h += '<div class="ts-people-grid">';
      ppl.forEach(function (p) {
        var col = DOMAIN_COLORS[p.domain] || "#9aa0ac";
        h += '<div class="ts-person" data-pname="' + esc(p.name) + '">' +
          '<div class="ts-person-avatar" style="background:' + col + '">' + esc(p.name.charAt(0)) + '</div>' +
          '<div><div class="ts-person-name">' + esc(p.name) + (p.zi ? ' <small>字' + esc(p.zi) + '</small>' : '') + '</div>' +
          '<div class="ts-person-role">' + esc(p.role) + '</div>' +
          '<div class="ts-person-ach">' + esc(p.achievement) + '</div></div></div>';
      });
      h += '</div>';
    }
    box.innerHTML = h;
    box.classList.add("visible");
    box.querySelectorAll("[data-pname]").forEach(function (el) {
      el.addEventListener("click", function () { openTongshiPerson(el.getAttribute("data-pname")); });
    });
    box.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function openTongshiPerson(name) {
    var p = people.filter(function (x) { return x.name === name; })[0];
    if (!p) return;
    var color = DOMAIN_COLORS[p.domain] || "#9aa0ac";
    var life = (p.born ? yearLabel(p.born) : "?") + "–" + (p.died ? yearLabel(p.died) : "?");
    var html = '<div class="dw-kicker">PERSON · ' + esc(p.era) + ' · 通史长卷</div>' +
      '<h2 class="dw-title">' + esc(p.name) + (p.zi ? ' <small style="font-size:14px;color:var(--text-dim)">字' + esc(p.zi) + '</small>' : '') + '</h2>' +
      '<div class="dw-meta"><span style="color:' + color + '">' + esc(p.domain) + '</span>' +
      '<span class="yr">' + life + '</span><span>' + esc(p.hometown) + '</span><span>' + esc(p.role) + '</span></div>' +
      '<div class="dw-body">' + esc(p.body) + '</div>' +
      '<div class="dw-sec"><h4>主要成就</h4><p class="dw-body" style="font-size:13px">' + esc(p.achievement) + '</p></div>' +
      (p.relations && p.relations.length ? '<div class="dw-sec"><h4>人物关系</h4><div class="dw-chain">' +
        p.relations.map(function (r) { return '<span class="node">' + esc(r) + '</span>'; }).join("") + '</div></div>' : '') +
      '<div class="dw-source">' + esc(p.era) + ' · ' + esc(p.tags.filter(function (t) { return t.indexOf("领域-") !== 0 && t.indexOf("朝代-") !== 0; }).join(" · ")) + '</div>';
    document.getElementById("drawer-content").innerHTML = html;
    document.getElementById("drawer").classList.remove("hidden");
  }

  function focusEra(d) {
    var scroll = $("ts-scroll");
    if (scroll) scroll.scrollTo({ left: Math.max(0, xOf(d.start) - 120), behavior: "smooth" });
  }

  function refresh() {
    renderDynastyChips();
    renderDomainChips();
    renderTimeline();
  }

  /* ---------- 初始化 ---------- */
  var initialized = false;
  function render() {
    if (!initialized) {
      renderLegend();
      renderDynastyChips();
      renderDomainChips();
      var zoom = $("ts-zoom");
      if (zoom) {
        zoom.addEventListener("input", function () {
          pxPerYear = 0.25 + parseInt(this.value, 10) * 0.35;
          renderTimeline();
        });
      }
      initialized = true;
    }
    renderTimeline();
  }

  window.TongshiView = {
    render: render,
    events: events,
    people: people,
    dynasties: dynasties,
    openEvent: openTongshiEvent,
    openPerson: openTongshiPerson
  };
})();
