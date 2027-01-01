/* 华夏史脉 · 主框架（原生 JS，无依赖，离线可用）
   对外暴露 window.HistoryApp 供 quiz.js 调用。 */
(function () {
  "use strict";

  var ERA_DATA = window.ERA_DATA || { packs: {}, meta: [] };
  var currentEra = "sanguo";
  var DATA = window.HISTORY_DATA || { events: [], people: [], domains: [], works: [] };
  var PERSON_BY_NAME = {};
  (ERA_DATA.people || []).forEach(function (p) { PERSON_BY_NAME[p.name] = p; });
  function resolvePeople(list) {
    return (list || []).map(function (x) {
      return typeof x === "string" ? (PERSON_BY_NAME[x] || { name: x }) : x;
    });
  }

  // 当前朝代数据集（可由首页切换）
  var events = [], people = [], domains = [], works = [];
  var REGIMES = [], activeRegimes = [];
  var pxPerYear = 16;
  var showCausal = true;
  var minYear = 184, maxYear = 280;

  var SANGUO_REGIMES = [
    { key: "东汉末", name: "东汉末", color: "#9aa0ac", cls: "han", sub: "184–220" },
    { key: "魏", name: "魏", color: "#6fa8e8", cls: "wei", sub: "220–266" },
    { key: "蜀", name: "蜀", color: "#6ec79a", cls: "shu", sub: "221–263" },
    { key: "吴", name: "吴", color: "#e0a75e", cls: "wu", sub: "229–280" },
    { key: "西晋", name: "西晋", color: "#b58ad6", cls: "jin", sub: "266–280" }
  ];

  /* ---------- 朝代切换：把四大视图的数据源整体换掉 ---------- */
  function applyEra(key, silent) {
    var pack = ERA_DATA.packs[key] || ERA_DATA.packs["sanguo"] || {};
    currentEra = key;
    DATA = pack;
    events = (pack.events || []).slice().sort(function (a, b) { return a.year - b.year; });
    people = resolvePeople(pack.people);
    domains = pack.domains || [];
    works = pack.works || [];
    REGIMES = (pack.regimes && pack.regimes.length) ? pack.regimes :
      [{ key: pack.name || key, name: pack.name || key, color: pack.color || "#9aa0ac", cls: "han", sub: "" }];
    activeRegimes = REGIMES.map(function (r) { return r.key; });
    minYear = events.length ? Math.min.apply(null, events.map(function (e) { return e.year; })) : (pack.start || 0);
    maxYear = events.length ? Math.max.apply(null, events.map(function (e) { return e.year; })) : (pack.end || 1);
    cultureActive = domains.length ? domains[0].key : "政治";
    workGenre = "全部";
    netRegime = "全部";

    // 同步对外接口（quiz.js / search 读这些引用）
    if (API) {
      API.events = events; API.people = people; API.domains = domains;
      API.works = works; API.REGIMES = REGIMES; API.currentEra = key;
    }
    if (window.QuizApp && window.QuizApp.refreshData) window.QuizApp.refreshData();

    if (silent) return;
    // 重建依赖数据的控件与外观
    initStats();
    updateChrome();
    rebuildRegimeChips();
    rebuildNetworkChips();
    renderTimeline();
    closeDrawer();
    if (byId("reader")) byId("reader").classList.add("hidden");
  }

  function byId(id) { return document.getElementById(id); }
  function regimeInfo(key) {
    return REGIMES.filter(function (r) { return r.key === key; })[0] ||
      { key: key, name: key, color: "#9aa0ac", cls: "han", sub: "" };
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function yearLabel(y) { return y < 0 ? "前" + (-y) : String(y); }

  /* ---------- 环境粒子背景 ---------- */
  function initAmbient() {
    var canvas = byId("ambient");
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext("2d");
    var W, H, particles = [];
    function resize() {
      W = canvas.width = window.innerWidth;
      H = canvas.height = window.innerHeight;
    }
    function make() {
      particles = [];
      var n = Math.min(70, Math.floor(W / 18));
      for (var i = 0; i < n; i++) {
        particles.push({
          x: Math.random() * W, y: Math.random() * H,
          r: Math.random() * 1.6 + 0.4,
          vx: (Math.random() - 0.5) * 0.25,
          vy: -(Math.random() * 0.25 + 0.05),
          a: Math.random() * 0.5 + 0.15
        });
      }
    }
    function tick() {
      ctx.clearRect(0, 0, W, H);
      var gold = getComputedStyle(document.body).getPropertyValue("--gold").trim() || "#d4af5f";
      ctx.fillStyle = gold;
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        p.x += p.vx; p.y += p.vy;
        if (p.y < -5) { p.y = H + 5; p.x = Math.random() * W; }
        if (p.x < -5) p.x = W + 5; else if (p.x > W + 5) p.x = -5;
        ctx.globalAlpha = p.a;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      requestAnimationFrame(tick);
    }
    resize(); make(); tick();
    window.addEventListener("resize", function () { resize(); make(); });
  }

  /* ---------- 主题 ---------- */
  function initTheme() {
    var saved = localStorage.getItem("history-theme");
    if (saved === "light") document.body.classList.add("light");
    var btn = byId("btn-theme");
    function sync() { btn.textContent = document.body.classList.contains("light") ? "☀" : "☾"; }
    sync();
    btn.addEventListener("click", function () {
      document.body.classList.toggle("light");
      localStorage.setItem("history-theme", document.body.classList.contains("light") ? "light" : "dark");
      sync();
      renderTimeline();
    });
  }

  /* ---------- 统计 ---------- */
  function initStats() {
    if (byId("stat-events")) byId("stat-events").textContent = events.length;
    if (byId("stat-people")) byId("stat-people").textContent = people.length;
    if (byId("stat-span")) byId("stat-span").textContent = maxYear - minYear;
  }

  function eraMeta(key) {
    var list = ERA_DATA.meta || [];
    for (var i = 0; i < list.length; i++) if (list[i].key === key) return list[i];
    return { name: key || "三国", color: "#b87333", start: minYear, end: maxYear };
  }

  /* ---------- 外观：标题/图例/统计随朝代更新 ---------- */
  function updateChrome() {
    var m = eraMeta(currentEra);
    var brandSub = document.querySelector(".brand-text p");
    if (brandSub) brandSub.textContent = "THE CHRONICLES · " + m.name + "记忆图谱";
    var cu = document.querySelector("#view-culture .culture-intro h2");
    if (cu) cu.textContent = "文明经纬 · " + m.name + "全景";
    var cp = document.querySelector("#view-culture .culture-intro p");
    if (cp) cp.textContent = "战争只是表象。政治的制度、经济的命脉、科技的突破、文化的风骨——五条经纬线交织出" + m.name + "时代的真正肌理。";
    var legend = document.querySelector(".legend-bar");
    if (legend) {
      var html = '<span class="legend-title">图例</span>';
      REGIMES.forEach(function (r) {
        html += '<span class="lg"><i class="dot" style="background:' + r.color + '"></i>' + esc(r.name) + '</span>';
      });
      html += '<span class="legend-sep"></span><span class="lg"><i class="lg-line"></i>因果脉络</span><span class="lg"><i class="lg-star">✦</i>关键转折</span>';
      legend.innerHTML = html;
    }
    // 当前朝代指示（若存在）
    var badge = byId("era-badge");
    if (badge) { badge.textContent = "◈ " + m.name; badge.style.color = m.color; }
  }

  /* ---------- 首页：公元纪年交互时间轴 + 朝代卡片 ---------- */
  function renderHome() {
    var meta = ERA_DATA.meta || [];
    if (window.HomeTimeline) window.HomeTimeline.render();

    // 朝代卡片
    var cards = byId("home-cards");
    if (!cards) return;
    var ch = "";
    meta.forEach(function (m) {
      var isSoon = m.flag === "soon";
      var isFull = m.flag === "full";
      ch += '<button class="home-card' + (isSoon ? ' soon' : '') + (isFull ? ' full' : '') +
        '" data-era="' + esc(m.key) + '" style="--ec:' + m.color + '">' +
        '<div class="hc-top"><span class="hc-name">' + esc(m.name) + '</span>' +
        (isFull ? '<span class="hc-badge">深度样板</span>' : isSoon ? '<span class="hc-badge soon">待补</span>' : '') + '</div>' +
        '<div class="hc-years">' + yearLabel(m.start) + ' — ' + (m.end > 0 ? yearLabel(m.end) : "公元" + m.end) + '</div>' +
        '<div class="hc-note">' + esc(m.note) + '</div>' +
        '<div class="hc-foot">' + (isSoon ? '资料整理中' :
          '<span>' + m.events + ' 事件</span><span>' + m.people + ' 人物</span><span class="hc-go">进入 →</span>') + '</div>' +
        '</button>';
    });
    cards.innerHTML = ch;
    cards.querySelectorAll("[data-era]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var key = btn.getAttribute("data-era");
        var m = eraMeta(key);
        if (m.flag === "soon") {
          alert("「" + m.name + "」资料整理中。当前已收录战国至清的完整朝代。");
          return;
        }
        applyEra(key);
        switchView("timeline");
      });
    });
  }

  /* ---------- 视图切换 ---------- */
  function switchView(view) {
    document.querySelectorAll(".tab").forEach(function (t) {
      t.classList.toggle("active", t.getAttribute("data-view") === view);
    });
    ["home", "timeline", "network", "culture", "review", "tongshi"].forEach(function (v) {
      var el = byId("view-" + v);
      if (el) el.classList.toggle("hidden", v !== view);
    });
    if (view === "home") renderHome();
    if (view === "network") renderNetwork();
    if (view === "culture") renderCulture();
    if (view === "review" && window.QuizApp) window.QuizApp.render();
    if (view === "tongshi" && window.TongshiView) window.TongshiView.render();
    updateChrome();
  }
  function initTabs() {
    document.querySelectorAll(".tab").forEach(function (tab) {
      tab.addEventListener("click", function () { switchView(tab.getAttribute("data-view")); });
    });
    document.addEventListener("keydown", function (ev) {
      var tag = (ev.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea") return;
      var readerEl = byId("reader");
      if (readerEl && !readerEl.classList.contains("hidden")) {
        if (ev.key === "ArrowLeft") { ev.preventDefault(); stepWork(-1); return; }
        if (ev.key === "ArrowRight") { ev.preventDefault(); stepWork(1); return; }
      }
      if (!ev.ctrlKey && !ev.metaKey && !ev.altKey && /^[1-9]$/.test(ev.key)) {
        var tabEl = document.querySelectorAll("nav.tabs .tab")[Number(ev.key) - 1];
        if (tabEl) {
          ev.preventDefault();
          var targetView = tabEl.getAttribute("data-view");
          if (targetView) switchView(targetView);
          else if (tabEl.getAttribute("href")) location.href = tabEl.getAttribute("href");
        }
        return;
      }
      if (ev.key === "0") switchView("home");
      else if (ev.key === "/") { ev.preventDefault(); byId("global-search").focus(); }
      else if (ev.key === "Escape") {
        var readerEl = byId("reader");
        if (readerEl && !readerEl.classList.contains("hidden")) closeWork();
        else { closeDrawer(); byId("search-results").classList.add("hidden"); }
      }
    });
  }

  /* ---------- 全局搜索 ---------- */
  function initSearch() {
    var input = byId("global-search"), box = byId("search-results");
    if (!input || !box) return;
    function hide() { box.classList.add("hidden"); }
    input.addEventListener("input", function () {
      var HUB = window.NavHub; // nav-hub.js 在 app.js 之后加载，须在输入时动态取
      var q = input.value.trim().toLowerCase();
      if (!q) { hide(); return; }
      // 与 Ctrl+K 共用统一索引：171 行迹人物 / 717 史事 / 23 朝代 / 5 路线 / 38 典藏
      var items = HUB && HUB.searchItems ? HUB.searchItems(q, 30) : [];
      var html = "", lastKind = "", shown = {};
      items.forEach(function (it) {
        if (it.kind !== lastKind) { html += '<div class="search-group-title">' + esc(it.kind) + '</div>'; lastKind = it.kind; }
        if (it.kind === "人物行迹") shown[it.title] = 1;
        var badge = (it.badge && it.badge !== "精" && it.badge !== "行" && it.badge !== "藏") ? it.badge + " · " : "";
        var meta = badge + (it.desc || "");
        if (it.kind === "人物行迹") {
          var pj = ((window.NAV_INDEX && window.NAV_INDEX.people) || []).filter(function (x) { return x.name === it.title; })[0];
          if (pj) meta = (it.desc || "") + " · " + pj.n + " 站";
        }
        html += '<a class="search-item" href="' + esc(it.url) + '" data-hub-url="' + esc(it.url) + '">' +
          '<span class="si-name">' + esc(it.title) + (it.badge === "精" ? " <em>精编</em>" : "") + '</span>' +
          '<span class="si-meta">' + esc(meta) + '</span></a>';
      });
      // 成语典故：直接命中 717 史事附带的 894 条成语/典故，点击定位其出处事件
      if (HUB && HUB.events) {
        var idioms = [], seenIdiom = {};
        HUB.events.forEach(function (e) {
          (e.idioms || []).forEach(function (w) {
            if (idioms.length >= 6 || seenIdiom[w]) return;
            if (w.toLowerCase().indexOf(q) >= 0) {
              seenIdiom[w] = 1;
              idioms.push({ w: w, uid: e.uid, title: e.title, era: e.era });
            }
          });
        });
        if (idioms.length) {
          html += '<div class="search-group-title">成语典故</div>';
          idioms.forEach(function (d) {
            var u = "index.html?go=event:" + encodeURIComponent(d.uid);
            html += '<a class="search-item" href="' + esc(u) + '" data-hub-url="' + esc(u) + '">' +
              '<span class="si-name">' + esc(d.w) + '</span>' +
              '<span class="si-meta">' + esc(d.era + " · " + d.title) + '</span></a>';
          });
        }
      }
      // 首页人物档案补充（与行迹人物去重，点选在「人物风云」内定位）
      var pm = people.filter(function (p) {
        return !shown[p.name] && [p.name, p.zi, p.role, p.hometown, p.achievement]
          .concat(p.relations || [], p.tags || []).join(" ").toLowerCase().indexOf(q) >= 0;
      }).slice(0, 4);
      if (pm.length) {
        html += '<div class="search-group-title">人物档案</div>';
        pm.forEach(function (p) {
          html += '<a class="search-item" href="#person-' + encodeURIComponent(p.name) + '" data-person="' + esc(p.name) + '">' +
            '<span class="si-name">' + esc(p.name) + '</span>' +
            '<span class="si-meta">' + esc(p.zi) + ' · ' + esc(p.regime) + '</span></a>';
        });
      }
      if (!html) html = '<div class="search-empty">未找到匹配内容，试试人名、地名或年份</div>';
      box.innerHTML = html;
      box.classList.remove("hidden");
      box.querySelectorAll("[data-hub-url]").forEach(function (el) {
        el.addEventListener("click", function (ev) {
          var url = el.getAttribute("data-hub-url");
          hide(); input.value = "";
          // 事件/成语：页内直接定位朝代与抽屉，不依赖 history.replaceState 或跨页重载
          var m = url.match(/[?&]go=event:([^&]+)/);
          if (m && window.HistoryApp) {
            ev.preventDefault();
            var e = HUB && HUB.eventByUid ? HUB.eventByUid(decodeURIComponent(m[1])) : null;
            if (e) { window.HistoryApp.applyEra(e.eraKey); window.HistoryApp.openEvent(e.title); }
            else location.href = url;
          }
          // 人物/路线/朝代等跨页目标保留原生 <a href> 跳转
        });
      });
      box.querySelectorAll("[data-person]").forEach(function (el) {
        el.addEventListener("click", function (ev) {
          ev.preventDefault();
          hide(); input.value = "";
          switchView("network"); showPerson(el.getAttribute("data-person"));
        });
      });
    });
    input.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") {
        var first = box.querySelector(".search-item");
        if (first) { ev.preventDefault(); first.click(); }
      }
    });
    document.addEventListener("click", function (ev) {
      if (!ev.target.closest(".search-box")) hide();
    });
  }

  /* ---------- 泳道时间轴 ---------- */
  function renderFilterChips(containerId, activeList, onChange) {
    var box = byId(containerId);
    if (!box) return;
    box.innerHTML = "";
    REGIMES.forEach(function (r) {
      var chip = document.createElement("div");
      chip.className = "chip";
      chip.innerHTML = '<span class="dot" style="background:' + r.color + '"></span>' + esc(r.name);
      chip.addEventListener("click", function () {
        var i = activeList.indexOf(r.key);
        if (i >= 0) { activeList.splice(i, 1); chip.classList.add("off"); }
        else { activeList.push(r.key); chip.classList.remove("off"); }
        onChange();
      });
      box.appendChild(chip);
    });
  }
  function rebuildRegimeChips() { renderFilterChips("regime-filters", activeRegimes, renderTimeline); }
  function rebuildNetworkChips() {
    var box = byId("network-filters");
    if (!box) return;
    box.innerHTML = "";
    ["全部"].concat(REGIMES.map(function (r) { return r.key; })).forEach(function (key) {
      var chip = document.createElement("div");
      chip.className = "chip" + (netRegime === key ? "" : " off");
      chip.textContent = key === "全部" ? "全部" : (regimeInfo(key).name);
      if (netRegime === key) chip.style.borderColor = "var(--gold)";
      chip.addEventListener("click", function () {
        netRegime = key;
        Array.prototype.forEach.call(box.children, function (c) { c.classList.add("off"); c.style.borderColor = ""; });
        chip.classList.remove("off"); chip.style.borderColor = "var(--gold)";
        renderNetwork();
      });
      box.appendChild(chip);
    });
  }

  function xForYear(year) { return (year - minYear) * pxPerYear + 30; }

  function renderRuler(width) {
    var ruler = byId("timeline-ruler");
    var span = maxYear - minYear;
    var step = span > 80 ? 20 : 10;
    var html = "";
    for (var y = Math.ceil(minYear / step) * step; y <= maxYear; y += step) {
      html += '<div class="yr-tick" style="left:' + (xForYear(y) + 90) + 'px">' + yearLabel(y) + '</div>';
    }
    ruler.innerHTML = html;
    ruler.scrollLeft = byId("timeline-scroll") ? 0 : 0;
  }

  var NODE_W = 132, ROW_H = 60, NODE_GAP = 12;
  var posMap = {}; // title -> {x, y, row, laneIndex}

  function renderTimeline() {
    var tl = byId("timeline");
    if (!tl) return;
    if (!events.length) { tl.innerHTML = '<p style="color:var(--accent);padding:20px">未读到数据，请先运行 导出.py。</p>'; return; }
    var span = maxYear - minYear;
    var width = span * pxPerYear + 300;
    var visible = events.filter(function (e) { return activeRegimes.indexOf(e.regime) >= 0; });
    var step = span > 80 ? 20 : 10;
    var activeLanes = REGIMES.filter(function (r) { return activeRegimes.indexOf(r.key) >= 0; });
    posMap = {};

    renderRuler(width);

    // 先为每个泳道计算节点布局：按像素位置贪心分配行，避免重叠
    var laneLayouts = activeLanes.map(function (r) {
      var laneEvents = visible.filter(function (e) { return e.regime === r.key; });
      var rowEnds = []; // 每行最后一个节点占用的右边界
      var assigned = laneEvents.map(function (e) {
        var x = xForYear(e.year);
        var row = 0;
        for (var ri = 0; ri < rowEnds.length; ri++) {
          if (x >= rowEnds[ri] + NODE_GAP) { row = ri; break; }
          row = ri + 1;
        }
        rowEnds[row] = x + NODE_W;
        return { ev: e, x: x, row: row };
      });
      var rows = Math.max(1, rowEnds.length);
      return { regime: r, assigned: assigned, rows: rows };
    });

    var laneHeights = laneLayouts.map(function (L) { return Math.max(104, L.rows * ROW_H + 24); });
    var totalHeight = laneHeights.reduce(function (a, b) { return a + b; }, 20);

    var html = '<svg class="causal-svg" width="' + width + '" height="' + totalHeight + '"></svg>';
    laneLayouts.forEach(function (L, li) {
      var r = L.regime, laneH = laneHeights[li];
      html += '<div class="lane" style="height:' + laneH + 'px"><div class="lane-label" style="color:' + r.color + '">' +
        esc(r.name) + '<small>' + r.sub + '</small></div>' +
        '<div class="lane-track" style="width:' + width + 'px;height:' + laneH + 'px;min-height:' + laneH + 'px">';
      for (var gy = Math.ceil(minYear / step) * step; gy <= maxYear; gy += step) {
        html += '<div class="year-grid' + (gy % 50 === 0 ? ' major' : '') + '" style="left:' + xForYear(gy) + 'px"></div>';
      }
      L.assigned.forEach(function (a, i) {
        var e = a.ev;
        var top = 12 + a.row * ROW_H;
        var turn = (e.category === "政变" || e.hook.indexOf("亡") >= 0 || e.title.indexOf("灭") >= 0 || e.title.indexOf("称帝") >= 0);
        var dInfo = domainInfo(e.domain);
        var dColor = dInfo ? dInfo.color : "#9aa0ac";
        html += '<div class="ev-node ' + r.cls + (turn ? ' turn' : '') + '" style="left:' + a.x + 'px;top:' + top + 'px;animation-delay:' + ((i % 8) * 25) + 'ms"' +
          ' data-event="' + esc(e.title) + '">' +
          '<div class="ev-title">' + esc(e.title) + '</div>' +
          '<div class="ev-year">' + yearLabel(e.year) + ' 年 · ' + esc(e.category) + '</div>' +
          '<div class="ev-domain" style="color:' + dColor + '"><i style="background:' + dColor + '"></i>' + esc(e.domain || "") + '</div>' +
          '<div class="ev-hook">' + esc(e.hook) + '</div></div>';
        // 记录节点中心位置供因果连线使用（x 为节点右缘，y 为垂直中心）
        posMap[e.title] = { x: a.x + NODE_W, y: laneTopOffset(laneHeights, li) + top + 30, row: a.row, laneIndex: li };
      });
      html += "</div></div>";
    });

    tl.innerHTML = html;
    tl.querySelectorAll(".ev-node").forEach(function (node) {
      node.addEventListener("click", function () { openEvent(node.getAttribute("data-event")); });
    });

    if (showCausal) drawCausal(tl, width);
  }

  function laneTopOffset(laneHeights, index) {
    var sum = 0;
    for (var i = 0; i < index; i++) sum += laneHeights[i];
    return sum;
  }

  function drawCausal(tl, width) {
    var svg = tl.querySelector(".causal-svg");
    if (!svg || !posMap) return;
    var paths = "";
    events.forEach(function (e) {
      var from = posMap[e.title];
      if (!from) return;
      (e.effect || []).forEach(function (eff) {
        var to = posMap[eff];
        if (!to) return;
        var mx = (from.x + to.x) / 2;
        var d = "M" + from.x + " " + from.y + " C" + mx + " " + from.y + "," + mx + " " + to.y + "," + to.x + " " + to.y;
        var turn = (e.category === "政变" || e.title.indexOf("灭") >= 0 || e.title.indexOf("称帝") >= 0);
        paths += '<path class="' + (turn ? 'turn' : '') + '" d="' + d + '"/>';
      });
    });
    svg.innerHTML = paths;
  }

  /* ---------- 人物关系图（可拖拽/缩放/悬停高亮） ---------- */
  var netThreshold = 1, netRegime = "全部", showLabels = true;
  var netState = { nodes: [], links: [], map: {}, transform: { x: 0, y: 0, k: 1 } };

  function cooccurrence(subset) {
    var map = {}, degree = {};
    subset.forEach(function (e) {
      var ps = (e.people || []).filter(function (p) { return people.some(function (x) { return x.name === p; }); });
      ps.forEach(function (p) { degree[p] = (degree[p] || 0) + 1; });
      for (var i = 0; i < ps.length; i++) for (var j = i + 1; j < ps.length; j++) {
        var key = [ps[i], ps[j]].sort().join("|");
        map[key] = (map[key] || 0) + 1;
      }
    });
    return { links: map, degree: degree };
  }

  function renderNetwork() {
    var svg = byId("network");
    if (!svg) return;
    var w = svg.clientWidth || 900, h = 620;
    svg.setAttribute("viewBox", "0 0 " + w + " " + h);
    var subset = events.filter(function (e) { return activeRegimes.indexOf(e.regime) >= 0; });
    var co = cooccurrence(subset);
    var names = Object.keys(co.degree).filter(function (n) {
      if (netRegime === "全部") return true;
      var p = people.filter(function (x) { return x.name === n; })[0];
      return p && p.regime === netRegime;
    });
    var nameSet = {}; names.forEach(function (n) { nameSet[n] = true; });
    var links = Object.keys(co.links).filter(function (k) {
      var p = k.split("|");
      return co.links[k] >= netThreshold && nameSet[p[0]] && nameSet[p[1]];
    }).map(function (k) {
      var p = k.split("|");
      return { source: p[0], target: p[1], weight: co.links[k] };
    });

    var nodes = names.map(function (n, i) {
      var a = (i / Math.max(1, names.length)) * Math.PI * 2;
      var r = Math.min(w, h) * 0.34;
      return { name: n, x: w / 2 + Math.cos(a) * r, y: h / 2 + Math.sin(a) * r, deg: co.degree[n], vx: 0, vy: 0 };
    });
    var map = {}; nodes.forEach(function (n) { map[n.name] = n; });

    // 势力聚类：同势力互相吸引，异势力轻微排斥
    function regimeOf(name) {
      var p = people.filter(function (x) { return x.name === name; })[0];
      return p ? p.regime : "其他";
    }
    for (var it = 0; it < 260; it++) {
      for (var i = 0; i < nodes.length; i++) for (var j = i + 1; j < nodes.length; j++) {
        var a = nodes[i], b = nodes[j];
        var dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy || 1, d = Math.sqrt(d2);
        var same = regimeOf(a.name) === regimeOf(b.name);
        var force = same ? 900 / d2 : 1800 / d2;
        var fx = dx / d * force, fy = dy / d * force;
        a.vx -= fx; a.vy -= fy; b.vx += fx; b.vy += fy;
      }
      links.forEach(function (l) {
        var a = map[l.source], b = map[l.target];
        if (!a || !b) return;
        var dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        var force = (d - 100) * 0.02;
        var fx = dx / d * force, fy = dy / d * force;
        a.vx += fx; a.vy += fy; b.vx -= fx; b.vy -= fy;
      });
      nodes.forEach(function (n) {
        n.vx += (w / 2 - n.x) * 0.0035; n.vy += (h / 2 - n.y) * 0.0035;
        n.x += n.vx; n.y += n.vy; n.vx *= 0.82; n.vy *= 0.82;
        n.x = Math.max(50, Math.min(w - 50, n.x)); n.y = Math.max(40, Math.min(h - 40, n.y));
      });
    }
    netState = { nodes: nodes, links: links, map: map, transform: { x: 0, y: 0, k: 1 } };
    paintNetwork(svg, w, h);
    bindNetworkInteraction(svg, w, h);
  }

  function paintNetwork(svg, w, h) {
    var nodes = netState.nodes, links = netState.links, map = netState.map;
    var maxDeg = Math.max.apply(null, nodes.map(function (n) { return n.deg; }).concat([1]));
    var html = '<g class="net-viewport">';
    links.forEach(function (l, idx) {
      var a = map[l.source], b = map[l.target];
      if (!a || !b) return;
      html += '<line class="net-edge" data-i="' + idx + '" x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '" stroke-width="' + Math.min(5, 0.8 + l.weight * 1.1) + '"/>';
    });
    nodes.forEach(function (n) {
      var p = people.filter(function (x) { return x.name === n.name; })[0];
      var color = p ? regimeInfo(p.regime).color : "#9aa0ac";
      var radius = 11 + (n.deg / maxDeg) * 18;
      html += '<g class="net-node" data-name="' + esc(n.name) + '">' +
        '<circle cx="' + n.x + '" cy="' + n.y + '" r="' + radius + '" fill="' + color + '" fill-opacity=".82" stroke="' + color + '" stroke-width="1.5"/>' +
        (showLabels ? '<text class="node-label" x="' + n.x + '" y="' + (n.y + radius + 15) + '">' + esc(n.name) + '</text>' : '') +
        '</g>';
    });
    html += '</g>';
    svg.innerHTML = html;
    applyNetTransform(svg);

    svg.querySelectorAll(".net-node").forEach(function (g) {
      g.addEventListener("click", function () { showPerson(g.getAttribute("data-name")); });
      g.addEventListener("mouseenter", function () { highlightPerson(g.getAttribute("data-name"), svg); });
      g.addEventListener("mouseleave", function () { clearHighlight(svg); });
    });
  }

  function applyNetTransform(svg) {
    var vp = svg.querySelector(".net-viewport");
    if (!vp) return;
    var t = netState.transform;
    vp.setAttribute("transform", "translate(" + t.x + " " + t.y + ") scale(" + t.k + ")");
  }

  function highlightPerson(name, svg) {
    var neighbors = {};
    netState.links.forEach(function (l) {
      if (l.source === name) neighbors[l.target] = true;
      if (l.target === name) neighbors[l.source] = true;
    });
    svg.querySelectorAll(".net-node").forEach(function (g) {
      var n = g.getAttribute("data-name");
      g.classList.toggle("dim", !(n === name || neighbors[n]));
    });
    svg.querySelectorAll(".net-edge").forEach(function (line) {
      var i = parseInt(line.getAttribute("data-i"), 10), l = netState.links[i];
      line.classList.toggle("hl", l && (l.source === name || l.target === name));
    });
  }
  function clearHighlight(svg) {
    svg.querySelectorAll(".net-node").forEach(function (g) { g.classList.remove("dim"); });
    svg.querySelectorAll(".net-edge").forEach(function (line) { line.classList.remove("hl"); });
  }

  function bindNetworkInteraction(svg, w, h) {
    var t = netState.transform, dragging = false, moved = false, sx = 0, sy = 0, ox = 0, oy = 0;
    svg.onmousedown = function (e) {
      if (e.target.closest(".net-node")) return;
      dragging = true; moved = false; sx = e.clientX; sy = e.clientY; ox = t.x; oy = t.y;
    };
    window.addEventListener("mousemove", function (e) {
      if (!dragging) return;
      t.x = ox + (e.clientX - sx); t.y = oy + (e.clientY - sy);
      if (Math.abs(e.clientX - sx) > 3) moved = true;
      applyNetTransform(svg);
    });
    window.addEventListener("mouseup", function () { dragging = false; });
    svg.onwheel = function (e) {
      e.preventDefault();
      var factor = e.deltaY < 0 ? 1.1 : 0.9;
      var nk = Math.max(0.5, Math.min(2.5, t.k * factor));
      t.k = nk; applyNetTransform(svg);
    };
    // 节点拖拽
    svg.querySelectorAll(".net-node").forEach(function (g) {
      var name = g.getAttribute("data-name"), node = netState.map[name], nd = false;
      g.addEventListener("mousedown", function (e) { nd = true; e.stopPropagation(); });
      window.addEventListener("mousemove", function (e) {
        if (!nd) return;
        var rect = svg.getBoundingClientRect();
        node.x = (e.clientX - rect.left - t.x) / t.k;
        node.y = (e.clientY - rect.top - t.y) / t.k;
        paintNetwork(svg, w, h);
      });
      window.addEventListener("mouseup", function () { nd = false; });
    });
  }

  /* ---------- 文明经纬（按领域聚合的全景视图） ---------- */
  var cultureActive = "政治";

  function domainInfo(key) {
    return domains.filter(function (d) { return d.key === key; })[0] || null;
  }

  function renderCultureNav() {
    var nav = byId("culture-nav");
    if (!nav || !domains.length) return;
    var html = "";
    domains.forEach(function (d) {
      html += '<button class="culture-tab' + (d.key === cultureActive ? ' active' : '') +
        '" data-domain="' + esc(d.key) + '" style="--dc:' + d.color + '">' +
        '<span class="ct-ico">' + d.icon + '</span>' +
        '<span class="ct-name">' + esc(d.key) + '</span>' +
        '<span class="ct-count">' + d.events.length + '</span></button>';
    });
    nav.innerHTML = html;
    nav.querySelectorAll(".culture-tab").forEach(function (btn) {
      btn.addEventListener("click", function () {
        cultureActive = btn.getAttribute("data-domain");
        renderCulture();
      });
    });
  }

  function renderCulture() {
    var body = byId("culture-body");
    if (!body) return;
    if (!domains.length) {
      body.innerHTML = '<p style="color:var(--accent);padding:20px">未读到领域数据，请先运行 导出.py。</p>';
      return;
    }
    renderCultureNav();
    var d = domainInfo(cultureActive) || domains[0];

    var html = '<div class="culture-banner" style="--dc:' + d.color + '">' +
      '<div class="cb-icon">' + d.icon + '</div>' +
      '<div class="cb-text"><h3>' + esc(d.key) + '经纬</h3><p>' + esc(d.desc) + '</p></div>' +
      '<div class="cb-stats"><div><b>' + d.events.length + '</b><span>关键节点</span></div>' +
      '<div><b>' + d.people.length + '</b><span>代表人物</span></div></div></div>';

    // 时间脉络：领域内的事件按年份串成一条清晰主线
    html += '<div class="culture-section-title"><span>时间脉络</span><small>沿年份读懂' + esc(d.key) + '的演进</small></div>';
    html += '<div class="culture-timeline">';
    d.events.forEach(function (e, i) {
      var info = regimeInfo(e.regime);
      html += '<div class="ct-node" data-event="' + esc(e.title) + '" style="animation-delay:' + (i * 30) + 'ms">' +
        '<div class="ct-year">' + yearLabel(e.year) + '</div>' +
        '<div class="ct-dot" style="background:' + d.color + '"></div>' +
        '<div class="ct-card"><div class="ct-card-head"><b>' + esc(e.title) + '</b>' +
        '<span style="color:' + info.color + '">' + esc(e.regime) + '</span></div>' +
        '<p>' + esc(e.hook) + '</p>' +
        (e.idioms && e.idioms.length ? '<div class="ct-idioms">' + e.idioms.slice(0, 3).map(function (x) {
          return '<span>' + esc(x) + '</span>';
        }).join("") + '</div>' : '') +
        '</div></div>';
    });
    html += '</div>';

    // 代表人物
    if (d.people.length) {
      html += '<div class="culture-section-title"><span>代表人物</span><small>点名字查看生平与参与事件</small></div>';
      html += '<div class="culture-people">';
      d.people.forEach(function (p) {
        var color = regimeInfo(p.regime).color;
        html += '<div class="cp-card" data-person="' + esc(p.name) + '">' +
          '<div class="cp-avatar" style="background:' + color + '">' + esc(p.name.charAt(0)) + '</div>' +
          '<div class="cp-info"><div class="cp-name">' + esc(p.name) +
          (p.zi ? ' <small>字' + esc(p.zi) + '</small>' : '') + '</div>' +
          '<div class="cp-role">' + esc(p.role) + '</div>' +
          '<div class="cp-ach">' + esc(p.achievement) + '</div></div></div>';
      });
      html += '</div>';
    }

    // 传世名篇阅读附录（仅文化领域）
    if (cultureActive === "文化" && works.length) {
      html += worksAppendixHTML();
    }

    body.innerHTML = html;
    body.querySelectorAll("[data-event]").forEach(function (el) {
      el.addEventListener("click", function () { openEvent(el.getAttribute("data-event")); });
    });
    body.querySelectorAll("[data-person]").forEach(function (el) {
      el.addEventListener("click", function () {
        switchView("network"); showPerson(el.getAttribute("data-person"));
      });
    });
    body.querySelectorAll("[data-work]").forEach(function (el) {
      el.addEventListener("click", function () { openWork(el.getAttribute("data-work")); });
    });
    var wf = byId("work-genre-filters");
    if (wf) {
      wf.querySelectorAll(".wg-chip").forEach(function (el) {
        el.addEventListener("click", function () {
          workGenre = el.getAttribute("data-genre");
          renderCulture();
        });
      });
    }
  }

  /* ---------- 传世名篇阅读附录 ---------- */
  var workGenre = "全部";
  var WORK_GENRES = ["全部", "诗歌", "散文", "辞赋", "学术", "史著", "艺术"];
  var KIND_LABEL = { "全文": "全文", "节选": "节选", "辑佚": "辑佚", "导读": "导读" };

  function worksAppendixHTML() {
    var genres = WORK_GENRES.filter(function (g) {
      return g === "全部" || works.some(function (w) { return w.genre === g; });
    });
    var counts = {};
    works.forEach(function (w) { counts[w.genre] = (counts[w.genre] || 0) + 1; });

    var html = '<div class="works-appendix">' +
      '<div class="wa-head">' +
      '<div class="wa-seal">篇</div>' +
      '<div class="wa-title"><div class="wa-kicker">APPENDIX · 传世名篇</div>' +
      '<h3>传世名篇 · 阅读附录</h3>' +
      '<p>三国的风骨，尽在这些文字里。选一篇，静心读它的全文。</p></div>' +
      '<div class="wa-count"><b>' + works.length + '</b><span>篇传世文章</span></div>' +
      '</div>';

    // 体裁筛选
    html += '<div class="wa-filters" id="work-genre-filters">';
    genres.forEach(function (g) {
      var n = g === "全部" ? works.length : counts[g];
      html += '<button class="wg-chip' + (g === workGenre ? ' active' : '') + '" data-genre="' + esc(g) + '">' +
        esc(g) + ' <i>' + n + '</i></button>';
    });
    html += '</div>';

    // 卡片网格：按体裁分组
    var shown = works.filter(function (w) { return workGenre === "全部" || w.genre === workGenre; });
    var groups = [];
    shown.forEach(function (w) {
      var g = groups.filter(function (x) { return x.key === w.genre; })[0];
      if (!g) { g = { key: w.genre, items: [] }; groups.push(g); }
      g.items.push(w);
    });
    groups.forEach(function (g) {
      html += '<div class="wa-group">' +
        '<div class="wa-group-title"><span>' + esc(g.key) + '</span><small>' + g.items.length + ' 篇</small></div>' +
        '<div class="wa-grid">';
      g.items.forEach(function (w) {
        var kindCls = w.kind === "全文" ? "full" : (w.kind === "导读" ? "guide" : "part");
        html += '<button class="work-card" data-work="' + esc(w.title) + '">' +
          '<div class="wc-top"><span class="wc-kind ' + kindCls + '">' + (KIND_LABEL[w.kind] || w.kind) + '</span>' +
          '<span class="wc-year">' + yearLabel(w.year) + '</span></div>' +
          '<div class="wc-title">' + esc(w.title) + '</div>' +
          '<div class="wc-author">' + esc(w.author) + '　·　' + esc(w.genre) + '</div>' +
          '<div class="wc-lead">' + esc(w.lead) + '</div>' +
          '<div class="wc-read">展开阅读 <span>→</span></div>' +
          '</button>';
      });
      html += '</div></div>';
    });
    html += '</div>';
    return html;
  }

  var currentWork = null;

  /* 传世名篇作者 → 行迹人物 id（含若干异名） */
  var READER_AUTHOR_ID = {
    "王守仁": "wangyangming", "郑燮": "zhengbanqiao", "刘邦": "liubang", "汉高祖": "liubang",
    "隋炀帝": "yangsuiyang", "乾隆帝": "qianlong", "元世祖": "hubilie", "孔子及其弟子": "kongzi"
  };
  function readerPersonId(name) {
    if (!name) return "";
    var P = (window.NAV_INDEX && window.NAV_INDEX.people) || [];
    var hit = P.filter(function (x) { return x.name === name; })[0];
    return hit ? hit.id : (READER_AUTHOR_ID[name] || "");
  }
  function readerAuthorHTML(name) {
    var aid = readerPersonId(name);
    return '— ' + esc(name) + ' —' + (aid
      ? '<a class="rd-author-link" href="journey.html?go=person:' + encodeURIComponent(aid) + '" title="看' + esc(name) + '一生行迹">看一生行迹 ↗</a>'
      : "");
  }
  // 打开某朝某篇传世名篇的全文阅读器（供作品「读全文」与 ?go=read: 深链调用）
  function openReader(eraKey, title) {
    var pack = ERA_DATA.packs[eraKey];
    if (!pack) return false;
    var hit = (pack.works || []).filter(function (w) { return w.title === title; })[0];
    if (!hit) return false;
    if (currentEra !== eraKey) applyEra(eraKey);
    cultureActive = "文化";
    workGenre = "全部";
    switchView("culture");
    openWork(title);
    return true;
  }

  function openWork(title) {
    var w = works.filter(function (x) { return x.title === title; })[0];
    if (!w) return;
    currentWork = w;
    var reader = byId("reader");
    if (!reader) return;
    var paras = w.text.map(function (t, i) {
      var isProse = w.genre === "散文" || w.genre === "学术" || w.genre === "史著" || w.genre === "导读" || w.genre === "辑佚" || w.genre === "艺术";
      return '<p class="rd-para' + (isProse ? ' prose' : '') + '" style="animation-delay:' + (i * 12) + 'ms">' + esc(t) + '</p>';
    }).join("");

    var html = '<div class="reader-mask" data-close-reader></div>' +
      '<div class="reader-panel">' +
      '<div class="reader-bar">' +
      '<span class="reader-brand">史 · 传世名篇</span>' +
      '<div class="reader-tools">' +
      '<button class="rt-btn" data-font="-" title="缩小字号">A−</button>' +
      '<button class="rt-btn" data-font="+" title="放大字号">A＋</button>' +
      '<button class="rt-btn" id="btn-copy-work" title="复制原文">复制</button>' +
      '<button class="rt-btn close" data-close-reader title="关闭">×</button>' +
      '</div></div>' +
      '<div class="reader-scroll"><article class="reader-paper">' +
      '<div class="rd-kicker">' + esc(w.genre) + ' · ' + esc(w.kind) + ' · ' + yearLabel(w.year) + ' 年</div>' +
      '<h2 class="rd-title">' + esc(w.title) + '</h2>' +
      '<div class="rd-author">' + readerAuthorHTML(w.author) + '</div>' +
      '<div class="rd-divider"><i>✦</i></div>' +
      '<div class="rd-content" id="reader-content">' + paras + '</div>' +
      '<div class="rd-note"><b>小注</b>' + esc(w.note) + '</div>' +
      (w.eventTitle ? '<button class="rd-link" id="rd-event-link">关联事件：' + esc(w.eventTitle) + ' →</button>' : '') +
      '</article></div>' +
      '<div class="reader-nav">' +
      '<button class="rnav-btn" id="rd-prev">← 上一篇</button>' +
      '<span class="rnav-pos" id="rd-pos"></span>' +
      '<button class="rnav-btn" id="rd-next">下一篇 →</button>' +
      '</div>' +
      '</div>';
    reader.innerHTML = html;
    reader.classList.remove("hidden");
    updateReaderPos();
    applyReaderFont();

    reader.querySelectorAll("[data-close-reader]").forEach(function (el) {
      el.addEventListener("click", closeWork);
    });
    reader.querySelectorAll("[data-font]").forEach(function (el) {
      el.addEventListener("click", function () {
        readerFontSize += (el.getAttribute("data-font") === "+" ? 1 : -1);
        readerFontSize = Math.max(14, Math.min(26, readerFontSize));
        applyReaderFont();
      });
    });
    byId("btn-copy-work").addEventListener("click", function () {
      var text = w.title + "\n" + w.author + "\n\n" + w.text.join("\n");
      copyText(text, this);
    });
    if (byId("rd-event-link")) byId("rd-event-link").addEventListener("click", function () {
      closeWork(); openEvent(currentWork.eventTitle);
    });
    byId("rd-prev").addEventListener("click", function () { stepWork(-1); });
    byId("rd-next").addEventListener("click", function () { stepWork(1); });
  }

  function stepWork(dir) {
    var i = works.indexOf(currentWork);
    var next = works[(i + dir + works.length) % works.length];
    if (next) openWork(next.title);
  }
  function updateReaderPos() {
    var pos = byId("rd-pos");
    if (!pos) return;
    var i = works.indexOf(currentWork);
    pos.textContent = (i + 1) + " / " + works.length;
  }
  var readerFontSize = 18;
  function applyReaderFont() {
    var c = byId("reader-content");
    if (c) c.style.fontSize = readerFontSize + "px";
  }
  function copyText(text, btn) {
    var done = function () {
      var old = btn.textContent; btn.textContent = "已复制 ✓";
      setTimeout(function () { btn.textContent = old; }, 1400);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
    } else { fallbackCopy(text, done); }
  }
  function fallbackCopy(text, cb) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); cb(); } catch (e) {}
    document.body.removeChild(ta);
  }
  function closeWork() {
    var reader = byId("reader");
    if (reader) reader.classList.add("hidden");
  }

  /* ---------- 人物面板 ---------- */
  function showPerson(name) {
    var p = people.filter(function (x) { return x.name === name; })[0] ||
      (ERA_DATA.people || []).filter(function (x) { return x.name === name; })[0];
    var joined = events.filter(function (e) { return (e.people || []).indexOf(name) >= 0; });
    var box = byId("person-panel");
    if (!box) return;
    box.classList.remove("hidden");
    var color = p ? regimeInfo(p.regime).color : "#9aa0ac";
    var age = p && p.born && p.died ? (p.died - p.born) + " 岁" : "—";
    var life = !p ? "—" : (p.born && p.died ? p.born + "–" + p.died
      : (p.died ? "生年不详–" + p.died : (p.born ? p.born + "–卒年不详" : "生卒不详")));
    var html = '<div class="pp-head"><div class="pp-avatar" style="background:' + color + '">' + esc(name.charAt(0)) + '</div>' +
      '<div><div class="pp-name">' + esc(name) + '</div>' +
      '<div class="pp-zi">字 · ' + esc(p ? p.zi : "—") + '</div>' +
      '<div class="pp-role">' + esc(p ? p.role : "") + '</div></div></div>';
    html += '<div class="pp-meta">' +
      '<div><span>势力</span><b>' + esc(p ? p.regime : "—") + '</b></div>' +
      '<div><span>享年</span><b>' + age + '</b></div>' +
      '<div><span>生卒</span><b>' + esc(life) + '</b></div>' +
      '<div><span>籍贯</span><b>' + esc(p ? p.hometown : "—") + '</b></div></div>';
    if (p && p.tags) html += '<div>' + p.tags.map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join("") + '</div>';
    if (p && p.lifeNote) html += '<div class="pp-section"><h4>生卒考据</h4><p>' + esc(p.lifeNote) + '</p></div>';
    html += '<div class="pp-section"><h4>生平</h4><p>' + esc(p ? p.body : "") + '</p></div>';
    if (p && p.achievement) html += '<div class="pp-section"><h4>主要成就</h4><p>' + esc(p.achievement) + '</p></div>';
    // 人物 ↔ 作品：直达行迹页并展开作品卡、定位写成它的那一站
    var wPid = "";
    if (window.NAV_INDEX && window.NAV_INDEX.people) {
      var wHit = window.NAV_INDEX.people.filter(function (x) { return x.name === name; })[0];
      if (wHit) wPid = wHit.id;
    }
    var wList = (wPid && window.WORKS_DATA && window.WORKS_DATA.people && window.WORKS_DATA.people[wPid]) || [];
    if (wList.length) {
      var wReal = wList.filter(function (w) { return !w.none; }).length;
      var wFull = wList.filter(function (w) { return w.rw; }).length;
      html += '<div class="pp-section"><h4>' + (wReal ? '代表作品（' + wReal + '）' : '著述') + '</h4><div class="pp-works">' +
        wList.map(function (w, i) {
          var chip = '<a class="pp-work' + (w.none ? ' is-none' : '') + '" href="journey.html?go=work:' + encodeURIComponent(wPid) + ':' + i + '" title="' + esc((w.none ? "" : w.k + (w.yr ? " · " + w.yr : "") + " · ") + w.d) + '">' +
            '<b>' + esc(w.t) + '</b><small>' + esc(w.none ? w.d.slice(0, 16) + '…' : w.k + (w.yr ? ' · ' + w.yr : '')) + '</small></a>';
          if (w.rw) {
            chip = '<span class="pp-work-i">' + chip +
              '<a class="pp-work-read" href="index.html?go=' + encodeURIComponent('read:' + w.rw) + '" data-read="' + esc(w.rw) + '" title="📖 读传世名篇全文">📖</a></span>';
          }
          return chip;
        }).join("") +
        '</div><div class="pp-works-hint">' + (wReal ? '✍ 点作品 → 行迹页定位写成它的那一站' + (wFull ? ' · 📖 直接读传世名篇全文（' + wFull + ' 部）' : '') : '此人物无个人著述传世，点开看史传所记') + '</div></div>';
    }
    if (p && p.relations && p.relations.length) html += '<div class="pp-section"><h4>人物关系</h4><p>' + esc(p.relations.join(" · ")) + '</p></div>';
    html += '<div class="pp-section"><h4>参与事件（' + joined.length + '）</h4>';
    joined.forEach(function (e) {
      html += '<button class="pp-event" data-event="' + esc(e.title) + '"><em>' + yearLabel(e.year) + '</em>' + esc(e.title) + '</button>';
    });
    html += '</div>';
    box.innerHTML = html;
    box.querySelectorAll(".pp-event").forEach(function (el) {
      el.addEventListener("click", function () { openEvent(el.getAttribute("data-event")); });
    });
    box.querySelectorAll(".pp-work-read").forEach(function (el) {
      el.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        var seg = String(el.getAttribute("data-read") || "").split("|");
        if (seg[0] && openReader(seg[0], seg.slice(1).join("|"))) return;
        location.href = el.getAttribute("href");
      });
    });
  }

  /* ---------- 详情抽屉 ---------- */
  function openEvent(title) {
    var e = events.filter(function (x) { return x.title === title; })[0];
    if (!e) return;
    var info = regimeInfo(e.regime);
    var dInfo = domainInfo(e.domain);
    var yearTxt = yearLabel(e.year) + (e.end_year !== e.year ? "–" + yearLabel(e.end_year) : "");
    var html = '<div class="dw-kicker">EVENT · ' + esc(e.id) + '</div>' +
      '<h2 class="dw-title">' + esc(e.title) + '</h2>' +
      '<div class="dw-meta"><span class="yr">' + yearTxt + ' 年</span>' +
      '<span style="color:' + info.color + '">' + esc(e.regime) + '</span>' +
      (dInfo ? '<span style="color:' + dInfo.color + '">' + dInfo.icon + ' ' + esc(e.domain) + '</span>' : '') +
      '<span>' + esc(e.category) + '</span><span>' + esc(e.location) + '</span></div>' +
      '<div class="dw-body">' + esc(e.body) + '</div>' +
      '<div class="dw-sec"><h4>历史意义</h4><p class="dw-body" style="font-size:13px">' + esc(e.significance) + '</p></div>' +
      '<div class="dw-sec"><h4>因果脉络</h4><div class="dw-chain">' +
      (e.cause.length ? e.cause.map(function (t) { return '<span class="node" data-event="' + esc(t) + '">' + esc(t) + '</span>'; }).join('<span class="arrow">→</span>') : '<span style="color:var(--text-dim)">时代开端</span>') +
      '<span class="arrow">⇒</span><b style="color:var(--gold)">' + esc(e.title) + '</b>' +
      (e.effect.length ? '<span class="arrow">→</span>' + e.effect.map(function (t) { return '<span class="node" data-event="' + esc(t) + '">' + esc(t) + '</span>'; }).join('<span class="arrow">→</span>') : '') +
      '</div></div>' +
      '<div class="dw-sec"><h4>关键人物</h4><div class="dw-chain">' +
      (e.people || []).map(function (p) {
        var pu = window.NavHub ? window.NavHub.personUrl(p) : "";
        return pu ? '<a class="jr-xlink" href="' + esc(pu) + '" title="去人物行迹看一生">' + esc(p) + ' ↗</a>' :
          '<span class="node" data-person="' + esc(p) + '">' + esc(p) + '</span>';
      }).join("") +
      '</div></div>' +
      (e.idioms && e.idioms.length ? '<div class="dw-sec"><h4>成语典故</h4><div class="dw-idioms">' +
        e.idioms.map(function (i) { return '<span>' + esc(i) + '</span>'; }).join("") + '</div></div>' : '') +
      '<div class="dw-sec"><h4>一句话记忆</h4><div class="dw-hook">' + esc(e.hook) + '</div></div>' +
      (window.NavHub ? '<div class="dw-sec"><h4>跨页追溯</h4><div class="dw-chain" style="flex-wrap:wrap">' +
        window.NavHub.eventLinks({ uid: currentEra + "-" + e.id, year: e.year }) + '</div></div>' : '') +
      '<div class="dw-source">史料出处：' + esc(e.source) + '</div>';
    byId("drawer-content").innerHTML = html;
    byId("drawer").classList.remove("hidden");
    byId("drawer-content").querySelectorAll("[data-event]").forEach(function (el) {
      el.addEventListener("click", function () { openEvent(el.getAttribute("data-event")); });
    });
    byId("drawer-content").querySelectorAll("[data-person]").forEach(function (el) {
      el.addEventListener("click", function () {
        closeDrawer(); switchView("network"); showPerson(el.getAttribute("data-person"));
      });
    });
  }
  function closeDrawer() { var d = byId("drawer"); if (d) d.classList.add("hidden"); }

  /* ---------- 事件绑定 ---------- */
  function bindControls() {
    document.querySelectorAll("[data-close]").forEach(function (el) {
      el.addEventListener("click", closeDrawer);
    });
    byId("zoom").addEventListener("input", function () {
      pxPerYear = parseInt(this.value, 10); renderTimeline();
    });
    byId("btn-reload").addEventListener("click", function () { location.reload(); });
    byId("btn-causal").addEventListener("click", function () {
      showCausal = !showCausal; this.classList.toggle("active", showCausal); renderTimeline();
    });
    byId("btn-fit").addEventListener("click", function () {
      var shell = document.querySelector(".timeline-scroll");
      var avail = shell ? shell.clientWidth - 120 : 1000;
      pxPerYear = Math.max(8, Math.min(30, Math.floor(avail / (maxYear - minYear))));
      byId("zoom").value = pxPerYear; renderTimeline();
    });
    byId("net-threshold").addEventListener("input", function () {
      netThreshold = parseInt(this.value, 10); renderNetwork();
    });
    byId("net-labels").addEventListener("change", function () {
      showLabels = this.checked; renderNetwork();
    });
    // 点印章/标题回首页
    var brand = document.querySelector(".brand");
    if (brand) { brand.style.cursor = "pointer"; brand.title = "返回全史导航"; brand.addEventListener("click", function () { switchView("home"); }); }
  }

  /* ---------- 启动 ---------- */
  // 先建立对外接口对象（applyEra 需同步数据引用给 self-test / 搜索）
  var API = {
    events: [], people: [], domains: [], works: [], REGIMES: [], currentEra: "sanguo",
    openWork: openWork, openReader: openReader, openEvent: openEvent, showPerson: showPerson,
    switchView: switchView, applyEra: applyEra, renderHome: renderHome, eraMeta: eraMeta,
    byId: byId, esc: esc, yearLabel: yearLabel, regimeInfo: regimeInfo,
    shuffle: function (a) {
      var arr = a.slice();
      for (var i = arr.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
      }
      return arr;
    }
  };
  window.HistoryApp = API;

  initAmbient();
  initTheme();
  initTabs();
  initSearch();
  bindControls();

  // 首次加载三国数据（silent：此时 QuizApp 尚未加载，不触发其刷新）
  applyEra("sanguo", true);
  initStats();
  updateChrome();
  rebuildRegimeChips();
  rebuildNetworkChips();
  renderHome();
  renderTimeline();
  switchView("home"); // 首页总时间轴为默认入口
  // 支持 ?person=姓名 直达人物档案（统一搜索「生卒不详」筛选使用）
  try {
    var _pn = new URLSearchParams(location.search).get("person");
    if (_pn) { switchView("network"); showPerson(_pn); }
  } catch (e) {}
})();
