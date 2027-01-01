/* ============================================================
   人物行迹 · 一生舆图
   每个朝代只取关键人物；把一生拆成若干站点，逐站点亮。
   在线：腾讯地图 GL JS 代理模式（合规底图，GCJ-02，无前端 Key）
   离线：纯经纬星图（不绘国界/海岸线/行政区划，只标今地名参照点）
   古今叠加：滑杆混合「古舆图」与「今地图」两层
   ============================================================ */
(function () {
  "use strict";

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
  // 球面大圆距离（公里）：站点间直线距离，非实际道路里程
  function havKm(a, b) {
    var R = 6371, dLat = (b.lat - a.lat) * Math.PI / 180, dLng = (b.lng - a.lng) * Math.PI / 180;
    var la1 = a.lat * Math.PI / 180, la2 = b.lat * Math.PI / 180;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  function fmtKm(km) {
    if (km < 5) return "同城";
    var n = Math.round(km / 10) * 10;
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",") + " km";
  }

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
    if (engine === "online") updateOnlineLabels();
  });

  /* ---------- 数据装配 ---------- */
  var ERA = window.ERA_DATA || { packs: {}, meta: [] };
  var PACKS = ERA.packs || {};
  var META = (ERA.meta || []).filter(function (m) { return PACKS[m.key]; });
  var GEO = window.GEO_DATA;

  /* ---------- 人物 ↔ 作品 双向链接 ---------- */
  // 数据在 works-data.js：按人物 id 存作品；作品可用 s 显式指站，或按 y 就近匹配（相差 ≤1 年）
  function worksOf(fig) {
    var D = window.WORKS_DATA && window.WORKS_DATA.people;
    return (D && D[fig.id]) || [];
  }
  function workStation(fig, w) {
    if (w.s != null && fig.steps[w.s]) return w.s;
    if (w.y == null) return -1;
    var best = -1, bd = 2;
    for (var i = 0; i < fig.steps.length; i++) {
      var d = Math.abs(fig.steps[i].y - w.y);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  function readerUrl(w) {
    return "index.html?go=" + encodeURIComponent("read:" + w.rw);
  }
  function renderWorks(fig) {
    var box = byId("jr-works"), list = byId("jr-works-list"), card = byId("jr-work-card");
    if (!box) return;
    var ws = worksOf(fig);
    box.classList.toggle("hidden", !ws.length);
    st.work = -1;
    if (card) card.classList.add("hidden");
    if (!ws.length) return;
    list.innerHTML = ws.map(function (w, i) {
      var si = workStation(fig, w);
      var tip = (w.none ? "无个人著述传世 · 事迹见史传本传" : w.k + (w.yr ? " · " + w.yr : "")) + (si >= 0 ? " · 对应行迹第 " + (si + 1) + " 站" : "") + (w.rw ? " · 📖 可读传世名篇全文" : "");
      var chip = '<button class="jr-work-chip' + (w.none ? " is-none" : "") + '" data-work="' + i + '" title="' + esc(tip) + '">' +
        "<b>" + esc(w.t) + "</b><small>" + esc(w.k) + "</small></button>";
      if (w.rw) {
        chip = '<span class="jr-work-i">' + chip +
          '<a class="jr-work-read" href="' + readerUrl(w) + '" title="📖 读《' + esc(w.t.replace(/^《|》$/g, "")) + '》传世名篇全文"><i>📖</i>全文</a></span>';
      }
      return chip;
    }).join("");
    $$("[data-work]", list).forEach(function (el) {
      el.addEventListener("click", function () { openWork(parseInt(el.getAttribute("data-work"), 10), true); });
    });
  }
  // i：作品序号；locate=true 时同时暂停动画并跳到写成它的那一站
  function openWork(i, locate) {
    var fig = st.fig; if (!fig) return;
    var ws = worksOf(fig), w = ws[i];
    if (!w) return;
    var card = byId("jr-work-card");
    var si = workStation(fig, w);
    st.work = i;
    $$("#jr-works-list [data-work]").forEach(function (el) {
      el.classList.toggle("active", parseInt(el.getAttribute("data-work"), 10) === i);
    });
    if (card) {
      card.classList.remove("hidden");
      card.innerHTML =
        '<div class="jr-work-head"><span class="jr-work-ico">✍</span><b>' + esc(w.t) + "</b>" +
        "<em>" + esc(w.k) + (w.yr ? " · " + esc(w.yr) : "") + "</em>" +
        '<button class="jr-work-close" title="收起">×</button></div>' +
        '<p class="jr-work-desc">' + esc(w.d) + "</p>" +
        '<div class="jr-work-link">' +
        (w.rw ? '<a class="jr-work-full" href="' + readerUrl(w) + '" title="打开传世名篇全文阅读器">📖 读传世名篇 · 全文 →</a>' : "") +
        (si >= 0
          ? '<button class="jr-work-go" data-go-step="' + si + '">◈ 定位到第 ' + (si + 1) + " 站 · " + esc(fig.steps[si].title) + "（" + esc(yearShort(fig.steps[si].y)) + "）</button>"
          : '<button class="jr-work-go" data-go-step="-1">◈ 看 ' + esc(fig.name) + " 一生行迹</button>") + "</div>";
      card.querySelector(".jr-work-close").addEventListener("click", function () {
        card.classList.add("hidden");
        st.work = -1;
        $$("#jr-works-list [data-work]").forEach(function (el) { el.classList.remove("active"); });
      });
      card.querySelector(".jr-work-go").addEventListener("click", function () {
        var s = parseInt(this.getAttribute("data-go-step"), 10);
        if (s >= 0) { pause(); jumpTo(s); }
        else { pause(); jumpTo(0); }
      });
    }
    if (locate && si >= 0) { pause(); jumpTo(si); }
  }
  // 浮卡反链：当前站恰好写成某部作品时，在站点浮卡里挂上作品快捷入口
  function renderNowWorks(fig, idx) {
    var el = byId("jr-now-works");
    if (!el) return;
    var ws = worksOf(fig), hit = [];
    ws.forEach(function (w, i) { if (workStation(fig, w) === idx) hit.push(i); });
    el.classList.toggle("hidden", !hit.length);
    if (!hit.length) { el.innerHTML = ""; return; }
    el.innerHTML = hit.map(function (i) {
      return '<button class="jr-now-work" data-now-work="' + i + '"><i>✍</i>' + esc(ws[i].t) + "</button>";
    }).join("");
    $$("[data-now-work]", el).forEach(function (b) {
      b.addEventListener("click", function () { openWork(parseInt(b.getAttribute("data-now-work"), 10), false); });
    });
  }

  // 民国与新中国的人物按「现代」处理：只用今地图、地图上只标今天的地名
  var MODERN_ERAS = { minguo: 1, xinzhongguo: 1 };

  var figures = ((window.JOURNEY_DATA || {}).figures || []).map(function (f, fi) {
    var pack = PACKS[f.era] || {};
    var modern = !!MODERN_ERAS[f.era];
    var phases = f.phases || [];
    var steps = (f.steps || []).map(function (s) {
      var r = GEO.resolve(s[2]);
      var p = r.points[0];
      return {
        y: s[0], age: s[0] - f.born, a: s[1], b: s[2], title: s[3], text: s[4], src: s[5] || "", same: s[1] === s[2],
        lat: p ? p.lat : 0, lng: p ? p.lng : 0, ok: !!p
      };
    }).filter(function (s) { return s.ok; });
    steps.forEach(function (sp, i) {
      var pi = 0;
      for (var j = 0; j < phases.length; j++) if (i >= phases[j].at) pi = j;
      sp.phaseIdx = pi;
      sp.phase = phases[pi] ? phases[pi].name : "";
      sp.phaseStart = phases[pi] ? phases[pi].at === i : false;
      // 证据分级：A=逐站明载出处；B=本传编年可考（无逐站注）
      sp.grade = sp.src ? "A" : "B";
      sp.stay = i < steps.length - 1 ? Math.max(0, steps[i + 1].y - sp.y) : 0;
    });
    var segKm = [], segKind = [];
    for (var i = 0; i < steps.length - 1; i++) {
      var km = havKm(steps[i], steps[i + 1]);
      var gap = steps[i + 1].y - steps[i].y;
      segKm.push(km);
      // 区间走向示意：相邻记载间隔 ≥15 年或跨距 ≥1200 km，中间行程无逐程实录
      segKind.push(gap >= 15 || km >= 1200 ? "sketch" : "direct");
    }
    var ev = { A: 0, B: 0, sketch: 0 };
    steps.forEach(function (sp) { ev[sp.grade]++; });
    segKind.forEach(function (k) { if (k === "sketch") ev.sketch++; });
    return {
      id: f.id, era: f.era, name: f.name, g: f.g || f.name.slice(0, 1), born: f.born, died: f.died,
      title: f.title, sum: f.sum, steps: steps, segKm: segKm, segKind: segKind, evidence: ev,
      _i: fi, modern: modern,
      deep: phases.length > 0, phases: phases, source: f.source || "",
      eraName: pack.name || f.era, color: pack.color || "#d4af5f"
    };
  }).filter(function (f) { return f.steps.length >= 2; });

  var TOTAL_STOPS = figures.reduce(function (a, f) { return a + f.steps.length; }, 0);
  byId("jr-fig-count").textContent = figures.length;
  byId("jr-stop-count").textContent = TOTAL_STOPS;

  function figsOfEra(key) { return figures.filter(function (f) { return f.era === key; }); }
  function eraName(key) { return (PACKS[key] || {}).name || key; }

  /* ---------- 状态 ---------- */
  var st = {
    era: null, fig: null, k: 0, t: 0, phase: "hold", holdLeft: 0,
    playing: false, speed: 1, blend: 55, userPan: false, showDist: true, showEv: true,
    atlasEra: "", _segDur: 1600
  };
  // 里程 / 可信度开关状态（记忆到 localStorage，默认开启）
  try { if (localStorage.getItem("hy-jr-dist") === "0") st.showDist = false; } catch (e) {}
  try { if (localStorage.getItem("hy-jr-ev") === "0") st.showEv = false; } catch (e) {}
  function syncDistToggle() {
    document.body.classList.toggle("jr-hide-dist", !st.showDist);
    var b = byId("jr-dist-toggle");
    if (b) { b.classList.toggle("active", st.showDist); b.textContent = st.showDist ? "⇢ 里程" : "⇢ 里程已隐"; }
    if (engine === "online" && onlineOK && mLayers && mLayers.dist) updateOnlineDists();
  }
  function syncEvToggle() {
    document.body.classList.toggle("jr-hide-ev", !st.showEv);
    var b = byId("jr-ev-toggle");
    if (b) { b.classList.toggle("active", st.showEv); b.textContent = st.showEv ? "◈ 可信度" : "◈ 可信度隐"; }
    renderEvidenceLegend();
  }
  function renderEvidenceLegend() {
    var el = byId("jr-ev-legend");
    if (!el || !st.fig) return;
    var ev = st.fig.evidence;
    if (!st.showEv) { el.innerHTML = '<span class="jr-ev-off">可信度分级已隐藏 · 点顶部「◈ 可信度」开启</span>'; return; }
    el.innerHTML =
      '<span><i class="ev-dot a"></i>A 逐站明载 ' + ev.A + '</span>' +
      '<span><i class="ev-dot b"></i>B 本传编年 ' + ev.B + '</span>' +
      '<span><i class="ev-dash"></i>区间走向示意 ' + ev.sketch + ' 段</span>' +
      '<small>光晕大小＝停留年数；虚线仅表示两站间无逐程实录，不代表站点为推定</small>';
  }

  /* ---------- 引擎检测：WorkBuddy 代理 / 自备 Key / 离线彩色舆图 ---------- */
  var proxy = (window._TMapSecurityConfig && window._TMapSecurityConfig.serviceHost) || "";
  var hasProxy = !!proxy && proxy.indexOf("__WB_HTTP_PORT__") < 0;
  var userKey = window.JR_TMAP_KEY || "";
  var hasUserKey = !!userKey && userKey.indexOf("Please apply for your own key") < 0;
  var engine = ((hasProxy || hasUserKey) && typeof window.TMap !== "undefined") ? "online" : "star";
  byId("jr-engine-badge").textContent = engine === "online" ? "合规在线底图 · GCJ-02" : "离线彩色舆图模式";
  byId("jr-engine-badge").className = "ge-badge " + (engine === "online" ? "online" : "offline");
  var HINT = {
    online: { anc: "青绿古舆图 ↔ 现代地图 · 拖动滑杆叠合古今 · 滚轮缩放", mod: "现代彩色地图 · 只标今天的地名 · 滚轮缩放" },
    star: { anc: "青绿山川舆图 ↔ 现代参照（河流山脉为示意，不绘行政边界）· 浅点为今城市", mod: "现代参照图 · 只标今地名（不绘行政边界）" }
  };
  byId("jr-stage-hint").textContent = HINT[engine === "online" ? "online" : "star"].anc;

  /* ---------- 时代条 ---------- */
  var eraStrip = byId("jr-era-strip");
  META.forEach(function (m) {
    var list = figsOfEra(m.key);
    if (!list.length) return;
    var b = document.createElement("button");
    b.className = "jr-era-chip";
    b.setAttribute("data-era", m.key);
    b.innerHTML = '<i style="background:' + ((PACKS[m.key] || {}).color || "#d4af5f") + '"></i>' +
      esc(eraName(m.key)) + "<small>" + list.length + "</small>";
    b.addEventListener("click", function () { selectEra(m.key); });
    eraStrip.appendChild(b);
  });

  function selectEra(key, figId) {
    st.era = key;
    $$(".jr-era-chip", eraStrip).forEach(function (c) { c.classList.toggle("active", c.getAttribute("data-era") === key); });
    byId("jr-era-title").textContent = eraName(key);
    byId("jr-era-sub").textContent = figsOfEra(key).length + " 位关键人物";
    renderFigList();
    var list = figsOfEra(key);
    var pick = list[0];
    if (figId) pick = list.filter(function (f) { return f.id === figId; })[0] || pick;
    if (pick) selectFig(pick, false);
  }

  function renderFigList() {
    var list = figsOfEra(st.era), box = byId("jr-figs");
    box.innerHTML = list.map(function (f) {
      return '<div class="jr-fig' + (st.fig && st.fig.id === f.id ? " active" : "") + '" data-fig="' + esc(f.id) + '">' +
        '<div class="jr-fig-seal">' + esc(f.g) + "</div>" +
        '<div class="jr-fig-info"><div class="jr-fig-name">' + esc(f.name) + "</div>" +
        '<div class="jr-fig-sub">' + esc(yearShort(f.born) + "—" + yearShort(f.died)) + " · " + esc(f.title) + "</div></div></div>";
    }).join("");
    $$("[data-fig]", box).forEach(function (el) {
      el.addEventListener("click", function () {
        var id = el.getAttribute("data-fig");
        var f = list.filter(function (x) { return x.id === id; })[0];
        if (f) selectFig(f, true);
      });
    });
  }

  /* ---------- 选中人物 ---------- */
  function selectFig(fig, autoplay) {
    pause();
    st.fig = fig;
    st.k = 0; st.t = 0; st.phase = "hold"; st.holdLeft = 900; st.userPan = false;
    // 每段行进时长：按两站距离自适应
    fig.segDur = [];
    for (var i = 0; i < fig.steps.length - 1; i++) {
      var a = fig.steps[i], b = fig.steps[i + 1];
      var d = Math.sqrt(Math.pow(a.lat - b.lat, 2) + Math.pow(a.lng - b.lng, 2));
      fig.segDur.push(clamp(1000 + d * 68, 950, 2700));
    }
    if (fig._i != null) { try { history.replaceState(null, "", "#" + fig.id); } catch (e) {} }
    $$(".jr-fig").forEach(function (el) { el.classList.toggle("active", el.getAttribute("data-fig") === fig.id); });
    byId("jr-fig-name").textContent = fig.name;
    byId("jr-fig-title").textContent = fig.title;
    renderTimeline();
    renderBio();
    setNowCard(0, false);
    updateTimerState();
    if (engine === "online" && map) rebuildOnline();
    buildSvgScene();
    applyBlend();
    updateCameraTarget(true);
    requestFrame();
    if (autoplay) play();
  }

  /* ---------- 时间轴 ---------- */
  function renderTimeline() {
    var f = st.fig;
    byId("jr-timeline").innerHTML = f.steps.map(function (s, i) {
      return '<button class="jr-tl-step' + (s.phaseStart ? " phase-start" : "") + '" data-step="' + i + '"' +
        (s.phase || s.src ? ' title="' + esc([s.phase, s.src].filter(Boolean).join(" · ")) + '"' : "") + '>' +
        (s.phaseStart && s.phase ? '<span class="jr-tl-phase">' + esc(s.phase) + "</span>" : "") +
        '<span class="jr-tl-dot"></span>' +
        '<span class="jr-tl-year">' + esc(yearShort(s.y)) + "</span>" +
        '<span class="jr-tl-place">' + esc(s.a) + "</span>" +
        (s.same ? "" : '<span class="jr-tl-mod">今 ' + esc(s.b) + "</span>") +
        (i > 0 ? '<span class="jr-tl-km">⇢ ' + esc(fmtKm(f.segKm[i - 1])) + "</span>" : "") + "</button>";
    }).join("");
    $$(".jr-tl-step").forEach(function (el) {
      el.addEventListener("click", function () { jumpTo(parseInt(el.getAttribute("data-step"), 10)); });
    });
    syncTimeline();
  }
  function syncTimeline() {
    $$(".jr-tl-step").forEach(function (el, i) {
      el.classList.toggle("active", i === st.k);
      el.classList.toggle("past", i < st.k);
    });
    var act = document.querySelector(".jr-tl-step.active");
    if (act && act.scrollIntoView) {
      try { act.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" }); } catch (e) {}
    }
    byId("jr-station-badge").textContent = "第 " + (st.k + 1) + " / " + st.fig.steps.length + " 站";
  }

  /* ---------- 小传与古今对照 ---------- */
  function renderBio() {
    var f = st.fig;
    byId("jr-bio-name").textContent = f.name;
    byId("jr-bio-sum").textContent = f.sum;
    var km = f.segKm.reduce(function (a, b) { return a + b; }, 0);
    byId("jr-bio-meta").innerHTML = [
      f.eraName, yearShort(f.born) + " — " + yearShort(f.died), "享年约 " + (f.died - f.born) + " 岁",
      f.title, f.steps.length + " 站", "直线行迹约 " + fmtKm(km).replace(" km", " 公里")
    ].map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("");
    var kick = byId("jr-pairs-kicker");
    if (kick) kick.textContent = f.modern ? "PLACES · 行迹地名（今地名）" : "ANCIENT ↔ TODAY · 古今地名对照";
    byId("jr-pairs").innerHTML = f.steps.map(function (s, i) {
      return '<div class="jr-pair' + (s.same ? " same" : "") + (i === st.k ? " active" : "") + '" data-pair="' + i + '">' +
        "<b>" + esc(s.a) + "</b>" + (s.same ? "" : "<i>⟶</i><em>今 " + esc(s.b) + "</em>") + "</div>";
    }).join("");
    $$("[data-pair]").forEach(function (el) {
      el.addEventListener("click", function () { jumpTo(parseInt(el.getAttribute("data-pair"), 10)); });
    });
    renderSources(f);
    renderEvidenceLegend();
    renderWorks(f);
  }
  function renderSources(f) {
    var box = byId("jr-sources");
    if (!box) return;
    box.classList.toggle("hidden", !f.deep);
    if (!f.deep) return;
    byId("jr-sources-main").textContent = f.source;
    byId("jr-sources-list").innerHTML = f.steps.map(function (s, i) {
      return '<div class="jr-src-row' + (i === st.k ? " active" : "") + '" data-src="' + i + '">' +
        '<span class="jr-src-y">' + esc(yearShort(s.y)) + "</span>" +
        '<span class="jr-src-t">' + esc(s.title) + "</span>" +
        '<span class="jr-src-b">' + esc(s.src) + "</span></div>";
    }).join("");
    $$("[data-src]", box).forEach(function (el) {
      el.addEventListener("click", function () { jumpTo(parseInt(el.getAttribute("data-src"), 10)); });
    });
  }
  function syncBioActive() {
    $$("[data-pair]").forEach(function (el, i) { el.classList.toggle("active", i === st.k); });
    $$("[data-src]").forEach(function (el, i) { el.classList.toggle("active", i === st.k); });
  }

  /* ---------- 当前站浮卡 ---------- */
  function setNowCard(idx, traveling) {
    var f = st.fig, s = f.steps[idx];
    byId("jr-now-year").textContent = yearLong(s.y);
    byId("jr-now-age").textContent = s.age <= 0 ? "初生" : s.age + " 岁";
    byId("jr-now-flag").textContent = traveling ? "在途 ⟶" : "";
    byId("jr-now").classList.toggle("traveling", !!traveling);
    byId("jr-now-title").textContent = s.title;
    // 古今同名，或现代人物：只写一个地名（今天的地名），不再「古名 ⟶ 今名」重复一遍
    var single = s.same || f.modern;
    byId("jr-now-a").textContent = single ? s.b : s.a;
    byId("jr-now-b").textContent = single ? "" : "今 " + s.b;
    byId("jr-now").querySelector(".jr-place-arrow").style.display = single ? "none" : "";
    var kmEl = byId("jr-now-km");
    if (kmEl) {
      var cum = 0;
      for (var i = 0; i < idx; i++) cum += f.segKm[i];
      kmEl.textContent = idx > 0 ? "距上站 " + fmtKm(f.segKm[idx - 1]) + " · 累计 " + fmtKm(cum) : "起点";
    }
    var phEl = byId("jr-now-phase"), srcEl = byId("jr-now-src");
    if (phEl) { phEl.classList.toggle("hidden", !f.deep); phEl.textContent = s.phase ? "◈ " + s.phase : ""; }
    if (srcEl) { srcEl.classList.toggle("hidden", !f.deep || !s.src); srcEl.textContent = s.src ? "史料 · " + s.src : ""; }
    byId("jr-now-text").textContent = s.text;
    renderNowWorks(f, idx);
    syncBioActive();
    syncTimeline();
    updateNodeState();
  }

  /* ---------- 播放状态机 ---------- */
  var lastTs = 0, rafId = 0, running = false;

  function updateTimerState() {
    if (st.phase === "travel" && st.fig) st._segDur = st.fig.segDur[st.k] / st.speed;
  }
  function play() {
    if (!st.fig) return;
    var n = st.fig.steps.length;
    if (st.k >= n - 1 && st.phase === "hold" && st.holdLeft <= 0) { st.k = 0; st.t = 0; setNowCard(0, false); }
    st.playing = true;
    byId("jr-play").textContent = "❚❚ 暂停";
    st.holdLeft = Math.max(st.holdLeft, 380);
    lastTs = 0;
    requestFrame();
  }
  function pause() {
    st.playing = false;
    var b = byId("jr-play");
    if (b) b.textContent = st.fig && st.k >= st.fig.steps.length - 1 && st.phase === "hold" ? "↺ 再放一遍" : "▶ 播放一生";
  }
  function jumpTo(i) {
    if (!st.fig) return;
    i = clamp(i, 0, st.fig.steps.length - 1);
    st.k = i; st.t = 0; st.phase = "hold"; st.holdLeft = 1500 / st.speed; st.userPan = false;
    setNowCard(i, false);
    updateCameraTarget();
    updateOnlineNodes();
    requestFrame();
  }
  function nextStation() {
    if (!st.fig) return;
    if (st.phase === "travel") { st.phase = "hold"; st.t = 0; st.holdLeft = 1500 / st.speed; updateOnlineNodes(); requestFrame(); return; }
    if (st.k < st.fig.steps.length - 1) jumpTo(st.k + 1);
  }
  function prevStation() {
    if (!st.fig) return;
    if (st.phase === "hold" && st.t === 0 && st.k > 0) jumpTo(st.k - 1);
    else { st.phase = "hold"; st.t = 0; st.holdLeft = 1500 / st.speed; requestFrame(); }
  }

  function requestFrame() {
    if (running) return;
    running = true;
    lastTs = 0;
    rafId = window.requestAnimationFrame(frame);
  }
  var frameErrs = 0;
  function frame(ts) {
    try { frameBody(ts); frameErrs = 0; }
    catch (err) {
      frameErrs++;
      console.error("[journey] frame error:", err);
      if (frameErrs <= 3) {
        running = false; lastTs = 0;
        if (engine !== "online" && st.fig) { try { buildSvgScene(); } catch (e2) {} }
        requestFrame();
      } else {
        running = false; st.playing = false;
        var b = byId("jr-play"); if (b) b.textContent = "▶ 播放一生";
      }
    }
  }
  function frameBody(ts) {
    if (!lastTs) lastTs = ts;
    var dt = Math.min(64, ts - lastTs);
    lastTs = ts;
    var f = st.fig;
    if (!f) { running = false; return; }

    if (st.playing) {
      var n = f.steps.length;
      if (st.phase === "hold") {
        st.holdLeft -= dt;
        if (st.holdLeft <= 0) {
          if (st.k >= n - 1) {
            pausAtEnd();
          } else {
            st.phase = "travel"; st.t = 0; st._segDur = f.segDur[st.k] / st.speed;
            setNowCard(st.k + 1, true);
            updateCameraTarget();
            requestFrame();
          }
        }
      } else {
        st.t += dt / st._segDur;
        if (st.t >= 1) {
          st.t = 0; st.k++; st.phase = "hold"; st.holdLeft = 1500 / st.speed;
          setNowCard(st.k, false);
          updateCameraTarget();
          updateOnlineNodes();
          if (st.k >= n - 1) { pausAtEnd(); }
        }
      }
    }

    renderProgress();

    // 镜头缓动
    var moved = false;
    if (engine !== "online") {
      if (Math.abs(view.cx - camTarget.cx) > 0.2 || Math.abs(view.cy - camTarget.cy) > 0.2 ||
          Math.abs(view.w - camTarget.w) > 0.2) {
        view.cx += (camTarget.cx - view.cx) * 0.085;
        view.cy += (camTarget.cy - view.cy) * 0.085;
        view.w += (camTarget.w - view.w) * 0.085;
        view.h += (camTarget.h - view.h) * 0.085;
        moved = true;
      }
      applyView();
    }

    // 是否继续下一帧
    if (st.playing || moved) {
      rafId = window.requestAnimationFrame(frame);
    } else {
      running = false;
    }
    function pausAtEnd() {
      st.playing = false;
      st.phase = "hold";
      st.holdLeft = 0;
      byId("jr-play").textContent = "↺ 再放一遍";
    }
  }

  /* ============================================================
     离线引擎：SVG 经纬星图
     ============================================================ */
  var svgEl = byId("jr-svg");
  var BOX = { w: 1000, h: 620, lngMin: 73, lngMax: 135, latMin: 17, latMax: 54 };
  var aspectFix = 1;
  var viewU = 1;
  var view = { cx: 500, cy: 310, w: 1000, h: 620 };
  var camTarget = { cx: 500, cy: 310, w: 1000, h: 620 };
  var fitView = { cx: 500, cy: 310, w: 1000, h: 620 };
  var scene = null; // { d, total, cum[], pts[], nodes[], cometCore, cometHalo, cometTail, done, soft }

  var REF_CITIES = [
    ["北京", "北京"], ["上海", "上海"], ["天津", "天津"], ["重庆", "重庆"], ["广州", "广州"], ["深圳", "深圳"],
    ["成都", "成都"], ["西安", "西安"], ["兰州", "兰州"], ["西宁", "西宁"], ["银川", "银川"], ["乌鲁木齐", "乌鲁木齐"],
    ["喀什", "喀什"], ["拉萨", "拉萨"], ["昆明", "昆明"], ["贵阳", "贵阳"], ["南宁", "南宁"], ["海口", "海口"],
    ["长沙", "长沙"], ["武汉", "武汉"], ["郑州", "郑州"], ["济南", "济南"], ["南京", "南京"], ["杭州", "杭州"],
    ["福州", "福州"], ["厦门", "厦门"], ["台北", "台北"], ["沈阳", "沈阳"], ["长春", "长春"], ["哈尔滨", "哈尔滨"],
    ["呼和浩特", "呼和浩特"], ["太原", "太原"], ["石家庄", "石家庄"], ["合肥", "合肥"], ["南昌", "南昌"],
    ["青岛", "青岛"], ["大连", "大连"], ["昆明", "昆明"], ["中国香港", "香港"], ["中国澳门", "澳门"]
  ];

  function pr(lat, lng) {
    return {
      x: (lng - BOX.lngMin) / (BOX.lngMax - BOX.lngMin) * BOX.w,
      y: (BOX.latMax - lat) / (BOX.latMax - BOX.latMin) * BOX.h
    };
  }

  function buildSvgScene() {
    if (engine === "online") return;
    svgEl.classList.remove("hidden");
    var f = st.fig, pts = f.steps.map(function (s) { return pr(s.lat, s.lng); });
    var d = pts.map(function (q, i) { return (i ? "L" : "M") + q.x.toFixed(1) + " " + q.y.toFixed(1); }).join(" ");
    var cum = [0];
    for (var i = 1; i < pts.length; i++) {
      cum.push(cum[i - 1] + Math.sqrt(Math.pow(pts[i].x - pts[i - 1].x, 2) + Math.pow(pts[i].y - pts[i - 1].y, 2)));
    }
    var total = cum[cum.length - 1] || 1;

    var s = "";
    s += '<defs>' +
      '<filter id="jr-glow" x="-60%" y="-60%" width="220%" height="220%">' +
      '<feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
      '<radialGradient id="jr-inkd" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ffcf7a" stop-opacity=".5"/><stop offset="100%" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient>' +
      '</defs>';
    // 经纬网格
    s += '<g class="jr-grid">';
    for (var lng = 75; lng <= 135; lng += 5) {
      var gx = pr(30, lng).x;
      s += '<line class="jr-grid-line" x1="' + gx.toFixed(1) + '" y1="0" x2="' + gx.toFixed(1) + '" y2="' + BOX.h + '" stroke-dasharray="2 8"/>';
      s += '<text class="jr-grid-text" x="' + (gx + 3).toFixed(1) + '" y="14">' + lng + "°E</text>";
    }
    for (var lat = 20; lat <= 50; lat += 5) {
      var gy = pr(lat, 100).y;
      s += '<line class="jr-grid-line" x1="0" y1="' + gy.toFixed(1) + '" x2="' + BOX.w + '" y2="' + gy.toFixed(1) + '" stroke-dasharray="2 8"/>';
      s += '<text class="jr-grid-text" x="5" y="' + (gy - 4).toFixed(1) + '">' + lat + "°N</text>";
    }
    s += "</g>";
    // 山川水系示意（仅境内河流概略走向与名山点位，不绘国界 / 海岸线 / 行政区划）
    var PHYS = (window.JOURNEY_DATA || {}).phys || { rivers: [], mountains: [] };
    s += '<g class="jr-phys" id="jr-phys">';
    s += '<g class="jr-phys-rivers">';
    PHYS.rivers.forEach(function (r) {
      var rd = r.path.map(function (p, i) { var q = pr(p[0], p[1]); return (i ? "L" : "M") + q.x.toFixed(1) + " " + q.y.toFixed(1); }).join(" ");
      s += '<path class="jr-river" data-name="' + esc(r.name) + '" d="' + rd + '"/>';
    });
    s += "</g>";
    s += '<g class="jr-phys-mtns">';
    PHYS.mountains.forEach(function (m) {
      var q = pr(m.lat, m.lng);
      s += '<g class="jr-mtn" data-x="' + q.x.toFixed(1) + '" data-y="' + q.y.toFixed(1) + '">' +
        '<path class="jr-mtn-icon" d="M -9 4 L -4.5 -4 L -1.5 0.5 L 3 -7 L 9 4"/>' +
        '<text class="jr-mtn-name" x="0" y="-9">' + esc(m.name) + "</text></g>";
    });
    s += "</g></g>";
    // 今城市参照点（只标点位与今名，不绘边界）
    s += '<g class="jr-refs" id="jr-refs">';
    REF_CITIES.forEach(function (c) {
      var city = GEO.city[c[0]];
      if (!city) return;
      var g = GEO.toGCJ02(city[0], city[1]);
      var q = pr(g[0], g[1]);
      s += '<circle class="jr-ref-dot" cx="' + q.x.toFixed(1) + '" cy="' + q.y.toFixed(1) + '" r="2.1"/>' +
        '<text class="jr-ref-name" data-x="' + q.x.toFixed(1) + '" data-y="' + q.y.toFixed(1) + '" x="' + (q.x + 5).toFixed(1) + '" y="' + (q.y + 3.4).toFixed(1) + '">' + esc(c[1]) + "</text>";
    });
    s += "</g>";
    // 路线：全计划虚线 + 已行光轨 + 柔光
    s += '<path class="jr-plan" d="' + d + '" stroke-dasharray="4 9"/>';
    s += '<path class="jr-done-soft" id="jr-done-soft" d="' + d + '" stroke-dasharray="' + total.toFixed(1) + " " + total.toFixed(1) + '" stroke-dashoffset="' + total.toFixed(1) + '"/>';
    s += '<path class="jr-done" id="jr-done" d="' + d + '" stroke-dasharray="' + total.toFixed(1) + " " + total.toFixed(1) + '" stroke-dashoffset="' + total.toFixed(1) + '"/>';
    // 可信度分级：区间走向示意段（相邻记载间隔 ≥15 年或跨距 ≥1200 km）以虚线覆盖
    s += '<g class="jr-inferred" id="jr-inferred">';
    (f.segKind || []).forEach(function (kd, i) {
      if (kd !== "sketch") return;
      var a = pts[i], b = pts[i + 1];
      s += '<line class="jr-inferred-seg" x1="' + a.x.toFixed(1) + '" y1="' + a.y.toFixed(1) +
        '" x2="' + b.x.toFixed(1) + '" y2="' + b.y.toFixed(1) + '" stroke-dasharray="5 6"/>';
    });
    s += "</g>";
    // 段间直线距离胶囊（每段中点，沿法线轻度偏移避让）
    s += '<g id="jr-dists">';
    for (var si = 0; si < f.steps.length - 1; si++) {
      var p0 = pts[si], p1 = pts[si + 1];
      var dx = p1.x - p0.x, dy = p1.y - p0.y, len = Math.sqrt(dx * dx + dy * dy) || 1;
      var nx = -dy / len, ny = dx / len;
      if (ny > 0) { nx = -nx; ny = -ny; }   // 法线统一朝「上方」
      s += '<g class="jr-dist" data-seg="' + si + '">' +
        '<rect class="jr-dist-bg" x="0" y="0" width="0" height="0" rx="4"/>' +
        '<text class="jr-dist-txt" x="0" y="0">' + esc(fmtKm(f.segKm[si])) + "</text></g>";
    }
    s += "</g>";
    // 站点
    s += '<g id="jr-nodes">';
    f.steps.forEach(function (sp, i) {
      var q = pts[i];
      // 单标：古今同名（无需重复），或现代人物（只标今天的地名）
      var single = sp.same || f.modern;
      var singleText = sp.same ? sp.a : sp.b;
      // 同城重复站点（如现代人物几度居北京）：只在第一次出现处标名
      var dupLabel = false;
      if (single) {
        for (var j = 0; j < i; j++) {
          var pj = f.steps[j];
          var tj = (pj.same || f.modern) ? (pj.same ? pj.a : pj.b) : "";
          if (tj === singleText && Math.abs(pj.lat - sp.lat) < 0.08 && Math.abs(pj.lng - sp.lng) < 0.08) { dupLabel = true; break; }
        }
      }
      s += '<g class="jr-node hollow grade-' + sp.grade + '" data-node="' + i + '" data-x="' + q.x.toFixed(1) + '" data-y="' + q.y.toFixed(1) + '">' +
        '<circle class="jr-node-halo" cx="' + q.x.toFixed(1) + '" cy="' + q.y.toFixed(1) + '" r="' + (7 + Math.min(8, sp.stay * 0.45)).toFixed(1) + '"/>' +
        '<circle class="jr-node-ring" cx="' + q.x.toFixed(1) + '" cy="' + q.y.toFixed(1) + '" r="7"/>' +
        '<circle class="jr-node-dot" cx="' + q.x.toFixed(1) + '" cy="' + q.y.toFixed(1) + '" r="3.4"/>' +
        (dupLabel ? "" : '<text class="jr-node-label jr-lab-a" x="' + q.x.toFixed(1) + '" y="' + (q.y - 10).toFixed(1) + '" font-size="13">' + esc(single ? singleText : sp.a) + "</text>") +
        (single ? "" : '<text class="jr-node-modern jr-lab-m" x="' + q.x.toFixed(1) + '" y="' + (q.y + 17).toFixed(1) + '" font-size="9.5">今 ' + esc(sp.b) + "</text>") +
        "</g>";
    });
    s += "</g>";
    // 彗星
    s += '<g id="jr-comet">' +
      '<circle class="jr-comet-halo" id="jr-comet-halo" r="14"/>' +
      '<circle class="jr-comet-core" id="jr-comet-core" r="3.6"/>' +
      "</g>";

    svgEl.innerHTML = s;
    scene = {
      _figId: f.id, d: d, total: total, cum: cum, pts: pts,
      done: byId("jr-done"), soft: byId("jr-done-soft"),
      comet: byId("jr-comet"), core: byId("jr-comet-core"), halo: byId("jr-comet-halo"),
      nodes: $$("#jr-nodes .jr-node", svgEl).map(function (g, i) {
        return {
          g: g,
          x: parseFloat(g.getAttribute("data-x")), y: parseFloat(g.getAttribute("data-y")),
          ring: g.querySelector(".jr-node-ring"), dot: g.querySelector(".jr-node-dot"),
          halo: g.querySelector(".jr-node-halo"), stay: f.steps[i].stay || 0,
          grade: f.steps[i].grade || "B",
          labA: g.querySelector(".jr-lab-a"), labM: g.querySelector(".jr-lab-m"),
          single: !g.querySelector(".jr-lab-m")
        };
      }),
      dists: $$("#jr-dists .jr-dist", svgEl).map(function (g, i) {
        var p0 = pts[i], p1 = pts[i + 1];
        var dx = p1.x - p0.x, dy = p1.y - p0.y, len = Math.sqrt(dx * dx + dy * dy) || 1;
        var nx = -dy / len, ny = dx / len;
        if (ny > 0) { nx = -nx; ny = -ny; }
        return {
          g: g, bg: g.querySelector(".jr-dist-bg"), txt: g.querySelector(".jr-dist-txt"),
          x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2, nx: nx, ny: ny, km: f.segKm[i]
        };
      }),
      refs: byId("jr-refs"),
      phys: byId("jr-phys"),
      mtns: $$("#jr-phys .jr-mtn", svgEl),
      plan: svgEl.querySelector(".jr-plan"),
      gridLines: $$(".jr-grid-line", svgEl),
      refDots: $$("#jr-refs .jr-ref-dot", svgEl),
      refNames: $$("#jr-refs .jr-ref-name", svgEl).map(function (t) {
        return { el: t, x: parseFloat(t.getAttribute("data-x")), y: parseFloat(t.getAttribute("data-y")) };
      }),
      gridTexts: $$(".jr-grid-text", svgEl)
    };
    $$("[data-node]", svgEl).forEach(function (el) {
      el.addEventListener("click", function (ev) {
        ev.stopPropagation();
        jumpTo(parseInt(el.getAttribute("data-node"), 10));
      });
    });
    // 视窗适配
    computeFit();
    applyView();
    updateNodeState();
    applyBlend();
  }

  function computeFit() {
    if (!st.fig) return;
    var rect = svgEl.getBoundingClientRect();
    var cw = rect.width || 960, ch = rect.height || 560;
    var pts = st.fig.steps.map(function (s) { return pr(s.lat, s.lng); });
    var xs = pts.map(function (q) { return q.x; }), ys = pts.map(function (q) { return q.y; });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
    var y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    var spanX = Math.max(x1 - x0, 96), spanY = Math.max(y1 - y0, 62);
    var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    var pad = 1.42;
    var w = spanX * pad, h = spanY * pad;
    var ratio = cw / ch;
    if (w / h < ratio) w = h * ratio; else h = w / ratio;
    w = Math.max(w, 150);
    fitView = { cx: cx, cy: cy, w: w, h: w / ratio };
    aspectFix = 1;
    view.h = view.w / ratio;
    camTarget.h = camTarget.w / ratio;
  }

  function applyView() {
    var x = view.cx - view.w / 2, y = view.cy - view.h / 2;
    svgEl.setAttribute("viewBox", x.toFixed(2) + " " + y.toFixed(2) + " " + view.w.toFixed(2) + " " + view.h.toFixed(2));
    if (!scene) return;
    // 让圆点与文字在任意缩放下保持恒定屏幕像素（u = 每屏幕像素对应的地图单位）
    var rc = svgEl.getBoundingClientRect();
    var wpx = rc.width || 960;
    var u = view.w / wpx;
    var fa = u * 16.5, fm = u * 10.6, fr = u * 10.0;
    scene.nodes.forEach(function (n) {
      if (n.dot) n.dot.setAttribute("r", (u * 3.4).toFixed(2));
      if (n.ring) n.ring.setAttribute("r", (u * 7).toFixed(2));
      if (n.halo) n.halo.setAttribute("r", (u * (7.5 + Math.min(9, n.stay * 0.3))).toFixed(2));
      if (n.labA) {
        n.labA.setAttribute("font-size", fa.toFixed(2));
        n.labA.setAttribute("stroke-width", (u * 2.2).toFixed(2)); n.labA.style.letterSpacing = (u * 1.6).toFixed(2) + "px";
      }
      if (n.labM) {
        n.labM.setAttribute("font-size", fm.toFixed(2));
        n.labM.setAttribute("stroke-width", (u * 1.6).toFixed(2)); n.labM.style.letterSpacing = (u * 0.5).toFixed(2) + "px";
      }
    });
    viewU = u;
    layoutLabels(u);
    if (scene.core) scene.core.setAttribute("r", (u * 3.4).toFixed(2));
    if (scene.halo) scene.halo.setAttribute("r", (u * 13).toFixed(2));
    scene.refDots.forEach(function (d) { d.setAttribute("r", (u * 2).toFixed(2)); });
    scene.refNames.forEach(function (t) {
      t.el.setAttribute("font-size", fr.toFixed(2));
      t.el.setAttribute("x", (t.x + u * 5).toFixed(2));
      t.el.setAttribute("y", (t.y + u * 3.4).toFixed(2));
    });
    scene.gridTexts.forEach(function (t) { t.setAttribute("font-size", fr.toFixed(2)); });
    if (scene.mtns) scene.mtns.forEach(function (g) {
      g.setAttribute("transform", "translate(" + g.getAttribute("data-x") + "," + g.getAttribute("data-y") + ") scale(" + u.toFixed(4) + ")");
    });
    var fd = u * 9.4;
    scene.dists.forEach(function (d) {
      d.txt.setAttribute("font-size", fd.toFixed(2));
      d.txt.setAttribute("stroke-width", (u * 1.6).toFixed(2));
    });
  }

  // 标签避让：站点挨得近时（如 长沙 / 湘潭），把后来的标签挪到下方或更远处，避免字样相叠
  function layoutLabels(u) {
    if (!scene) return;
    var FA = 16.5, FM = 10.6, LSA = 1.6, LSM = 0.5;
    var ox = view.cx - view.w / 2, oy = view.cy - view.h / 2;
    var boxes = [];
    scene.nodes.forEach(function (n, i) {
      n._sx = (n.x - ox) / u; n._sy = (n.y - oy) / u;
      boxes.push({ l: n._sx - 8, r: n._sx + 8, t: n._sy - 8, b: n._sy + 8, own: i });
    });
    function hit(b, own) {
      for (var i = 0; i < boxes.length; i++) {
        var o = boxes[i];
        if (o.own === own) continue;
        if (b.l < o.r + 3 && b.r + 3 > o.l && b.t < o.b + 2 && b.b + 2 > o.t) return true;
      }
      return false;
    }
    // 当前站（及在途目标站）优先选位
    var order = scene.nodes.map(function (n, i) { return i; }).sort(function (a, b) {
      var tgt = st.phase === "travel" ? st.k + 1 : -1;
      var pa = (a === st.k || a === tgt) ? 0 : (a < st.k ? 1 : 2);
      var pb = (b === st.k || b === tgt) ? 0 : (b < st.k ? 1 : 2);
      return pa - pb || a - b;
    });
    order.forEach(function (idx) {
      var n = scene.nodes[idx], sx = n._sx, sy = n._sy;
      var ta = n.labA ? n.labA.textContent : "", tm = n.labM ? n.labM.textContent : "";
      var wa = ta.length * (FA + LSA) + 4, wm = tm.length * (FM + LSM) + 4;
      if (n.single) {
        if (!n.labA) return;
        var cands = [-11, 26, -27, 42, -43, 58];
        var off = cands[0];
        for (var c = 0; c < cands.length; c++) {
          var by = sy + cands[c];
          var b = { l: sx - wa / 2, r: sx + wa / 2, t: by - FA * 0.88, b: by + FA * 0.26 };
          if (!hit(b, idx)) { off = cands[c]; boxes.push({ l: b.l, r: b.r, t: b.t, b: b.b, own: idx }); break; }
        }
        n.labA.setAttribute("y", (n.y + u * off).toFixed(2));
      } else {
        n.labA.setAttribute("y", (n.y - u * 11).toFixed(2));
        if (ta) boxes.push({ l: sx - wa / 2, r: sx + wa / 2, t: sy - 11 - FA * 0.88, b: sy - 11 + FA * 0.26, own: idx });
        if (n.labM) {
          n.labM.setAttribute("y", (n.y + u * 17).toFixed(2));
          if (tm) boxes.push({ l: sx - wm / 2, r: sx + wm / 2, t: sy + 17 - FM * 0.88, b: sy + 17 + FM * 0.26, own: idx });
        }
      }
    });
    // 段距胶囊：躲开站点与地名标签，沿线段法线两侧寻找空位
    var cands = [12, -12, 26, -26, 40, -40, 56, -56];
    scene.dists.forEach(function (d, i) {
      var sx = (d.x - ox) / u, sy = (d.y - oy) / u;
      var t = d.txt.textContent || "";
      var w = /^\d/.test(t) ? t.length * 6.2 + 14 : t.length * 9.6 + 14;
      var h = 17, off = cands[0], found = false;
      for (var c = 0; c < cands.length; c++) {
        var cx = sx + d.nx * cands[c], cy = sy + d.ny * cands[c];
        var b = { l: cx - w / 2, r: cx + w / 2, t: cy - h / 2, b: cy + h / 2 };
        if (!hit(b, -1000 - i)) { off = cands[c]; boxes.push({ l: b.l, r: b.r, t: b.t, b: b.b, own: -1000 - i }); found = true; break; }
      }
      if (!found) off = cands[0];
      var cx2 = d.x + u * (d.nx * off), cy2 = d.y + u * (d.ny * off);
      d.bg.setAttribute("x", (cx2 - u * w / 2).toFixed(2));
      d.bg.setAttribute("y", (cy2 - u * h / 2).toFixed(2));
      d.bg.setAttribute("width", (u * w).toFixed(2));
      d.bg.setAttribute("height", (u * h).toFixed(2));
      d.bg.setAttribute("rx", (u * 4).toFixed(2));
      d.txt.setAttribute("x", cx2.toFixed(2));
      d.txt.setAttribute("y", cy2.toFixed(2));
    });
  }

  function updateCameraTarget(instant) {
    if (!st.fig) return;
    if (st.userPan && !instant) return;
    var k = st.k, f = st.fig;
    var a = pr(f.steps[k].lat, f.steps[k].lng);
    var tx = a.x, ty = a.y;
    if (k < f.steps.length - 1) {
      var b = pr(f.steps[k + 1].lat, f.steps[k + 1].lng);
      tx = (a.x + b.x) / 2; ty = (a.y + b.y) / 2;
    }
    var w = clamp(fitView.w * 0.5, 68, fitView.w);
    var rect = svgEl.getBoundingClientRect();
    var ratio = (rect.width || 960) / (rect.height || 560);
    camTarget = { cx: tx, cy: ty, w: w, h: w / ratio };
    if (instant && engine !== "online") {
      view = { cx: camTarget.cx, cy: camTarget.cy, w: camTarget.w, h: camTarget.h };
      applyView();
    }
    requestFrame();
  }

  function posPointAt(idx) {
    // idx 为浮点站序：k + t
    var f = st.fig, i = Math.floor(idx), fr = idx - i;
    if (i >= f.steps.length - 1) return { lat: f.steps[i].lat, lng: f.steps[i].lng, x: pr(f.steps[i].lat, f.steps[i].lng).x, y: pr(f.steps[i].lat, f.steps[i].lng).y };
    var a = f.steps[i], b = f.steps[i + 1];
    var ll = { lat: a.lat + (b.lat - a.lat) * fr, lng: a.lng + (b.lng - a.lng) * fr };
    var q = pr(ll.lat, ll.lng);
    ll.x = q.x; ll.y = q.y;
    return ll;
  }

  function renderProgress() {
    if (!st.fig) return;
    if (engine !== "online" && (!scene || scene._figId !== st.fig.id)) buildSvgScene();
    var idx = st.phase === "travel" ? st.k + st.t : st.k;
    if (engine === "online") { if (map) updateOnlineProgress(idx); return; }
    if (!scene) return;
    var k = Math.floor(idx), fr = idx - k;
    var drawn = scene.cum[k] + (k < scene.cum.length - 1 ? fr * (scene.cum[k + 1] - scene.cum[k]) : 0);
    if (scene.done) {
      var pix = 1 / (viewU || 1);                       // 用户单位 → 屏幕像素（non-scaling-stroke 下 dash 以 px 计）
      var fullPx = (scene.total * pix).toFixed(1);
      var offPx = ((scene.total - drawn) * pix).toFixed(1);
      if (scene._dashLen !== fullPx) {
        scene._dashLen = fullPx;
        scene.done.setAttribute("stroke-dasharray", fullPx + " " + fullPx);
        scene.soft.setAttribute("stroke-dasharray", fullPx + " " + fullPx);
      }
      scene.done.setAttribute("stroke-dashoffset", offPx);
      scene.soft.setAttribute("stroke-dashoffset", offPx);
    }
    var p = posPointAt(idx);
    if (scene.core) {
      scene.core.setAttribute("cx", p.x.toFixed(1)); scene.core.setAttribute("cy", p.y.toFixed(1));
      scene.halo.setAttribute("cx", p.x.toFixed(1)); scene.halo.setAttribute("cy", p.y.toFixed(1));
    }
    // 距离胶囊：在途段显示实时累计里程「已行 / 全长」
    if (scene.dists && scene.dists.length) {
      var curD = st.phase === "travel" ? scene.dists[st.k] : null;
      scene.dists.forEach(function (d, i) {
        var txt = fmtKm(d.km);
        if (curD === d && d.km >= 5) {
          var part = Math.round((st.t * d.km) / 10) * 10;
          txt = fmtKm(part).replace(" km", "") + " / " + fmtKm(d.km);
        }
        if (d.txt.textContent !== txt) d.txt.textContent = txt;
      });
    }
  }

  function updateNodeState() {
    if (engine === "online" || !scene) return;
    scene.nodes.forEach(function (n, i) {
      var el = n.g;
      if (!el) return;
      el.classList.toggle("visited", i <= st.k);
      el.classList.toggle("cur", i === st.k || (st.phase === "travel" && i === st.k + 1));
      el.classList.toggle("hollow", i > st.k + (st.phase === "travel" ? 1 : 0));
    });
    if (scene.dists) scene.dists.forEach(function (d, i) {
      d.g.classList.toggle("passed", i < st.k);
      d.g.classList.toggle("cur", i === st.k);
    });
    updateLabelOpacity();
  }

  /* ---------- 离线交互：滚轮缩放 / 拖拽 ---------- */
  var drag = null;
  svgEl.addEventListener("wheel", function (ev) {
    if (engine === "online") return;
    ev.preventDefault();
    var r = svgEl.getBoundingClientRect();
    var fx = (ev.clientX - r.left) / r.width, fy = (ev.clientY - r.top) / r.height;
    var wx = view.cx - view.w / 2 + fx * view.w, wy = view.cy - view.h / 2 + fy * view.h;
    var nw = clamp(view.w * Math.exp(ev.deltaY * 0.0016), 42, 2400);
    var ratio = r.width / r.height;
    view.w = nw; view.h = nw / ratio;
    view.cx = wx + (0.5 - fx) * view.w;
    view.cy = wy + (0.5 - fy) * view.h;
    camTarget = { cx: view.cx, cy: view.cy, w: view.w, h: view.h };
    st.userPan = true;
    applyView();
  }, { passive: false });

  svgEl.addEventListener("mousedown", function (ev) {
    if (engine === "online") return;
    if (ev.target.closest(".jr-node")) return;
    var r = svgEl.getBoundingClientRect();
    drag = { x: ev.clientX, y: ev.clientY, cx: view.cx, cy: view.cy, w: r.width, h: r.height };
    st.userPan = true;
  });
  window.addEventListener("mousemove", function (ev) {
    if (!drag) return;
    view.cx = drag.cx - (ev.clientX - drag.x) / drag.w * view.w;
    view.cy = drag.cy - (ev.clientY - drag.y) / drag.h * view.h;
    camTarget = { cx: view.cx, cy: view.cy, w: view.w, h: view.h };
    applyView();
  });
  window.addEventListener("mouseup", function () { drag = null; });

  /* ============================================================
     在线引擎：腾讯地图 GL JS（代理模式）
     ============================================================ */
  var map = null, mLayers = null, onlineOK = false;

  function initOnline() {
    try {
      var TMap = window.TMap;
      if (!TMap || !TMap.Map) return false;
      map = new TMap.Map("jr-map-canvas", { zoom: 4.6, center: new TMap.LatLng(34.3, 108.5) });
      svgEl.classList.add("hidden");
      byId("jr-map-canvas").style.display = "";
      var cometSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 72 72">' +
        '<circle cx="36" cy="36" r="30" fill="#ffd07a" fill-opacity=".16"/>' +
        '<circle cx="36" cy="36" r="13" fill="#ffcf7a" fill-opacity=".35"/>' +
        '<circle cx="36" cy="36" r="6.5" fill="#fff6d8" stroke="#ffb84d" stroke-width="1.4"/></svg>';
      var nodeSvg = function (c, r) {
        var s = '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28">' +
          '<circle cx="14" cy="14" r="10" fill="' + c + '" fill-opacity=".18"/>' +
          '<circle cx="14" cy="14" r="' + r + '" fill="' + c + '" stroke="#ffffff" stroke-opacity=".85" stroke-width="1.2"/></svg>';
        return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);
      };
      var layers = {};
      layers.line = new TMap.MultiPolyline({ map: map, styles: {
        done: new TMap.PolylineStyle({ color: "#ffd98a", width: 4, borderWidth: 1, borderColor: "#ffffff", lineCap: "round" }),
        plan: new TMap.PolylineStyle({ color: "#d4af5f", width: 2, borderWidth: 0, dashArray: [4, 6], lineCap: "round" })
      }, geometries: [] });
      var styles = {
        node: new TMap.MarkerStyle({ width: 28, height: 28, anchor: { x: 14, y: 14 }, src: nodeSvg("#d4af5f", 4) }),
        passed: new TMap.MarkerStyle({ width: 28, height: 28, anchor: { x: 14, y: 14 }, src: nodeSvg("#fff2c4", 4.5) }),
        cur: new TMap.MarkerStyle({ width: 46, height: 46, anchor: { x: 23, y: 23 }, src: nodeSvg("#fff6d8", 6.5) }),
        comet: new TMap.MarkerStyle({ width: 72, height: 72, anchor: { x: 36, y: 36 }, src: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(cometSvg) })
      };
      layers.nodes = new TMap.MultiMarker({ map: map, styles: styles, geometries: [] });
      layers.comet = new TMap.MultiMarker({ map: map, styles: { comet: styles.comet }, geometries: [] });
      if (TMap.MultiLabel && TMap.MultiLabelStyle) {
        try {
          layers.labA = new TMap.MultiLabel({ map: map, styles: {
            a: new TMap.MultiLabelStyle({ color: "#ffe6ae", size: 16, offset: { x: 0, y: -20 }, alignment: "center", verticalAlignment: "bottom", strokeColor: "#0f1115", strokeWidth: 3 })
          }, geometries: [] });
          layers.labM = new TMap.MultiLabel({ map: map, styles: {
            m: new TMap.MultiLabelStyle({ color: "#9fc0e8", size: 12, offset: { x: 0, y: 6 }, alignment: "center", verticalAlignment: "top", strokeColor: "#0f1115", strokeWidth: 2 })
          }, geometries: [] });
          layers.dist = new TMap.MultiLabel({ map: map, styles: {
            d: new TMap.MultiLabelStyle({ color: "#ffd98a", size: 10, offset: { x: 0, y: -10 }, alignment: "center", verticalAlignment: "middle", strokeColor: "#0f1115", strokeWidth: 2.4 })
          }, geometries: [] });
        } catch (e2) { layers.labA = null; layers.labM = null; layers.dist = null; }
      }
      // 山川水系示意层（仅境内河流与名山，随古今滑杆显隐）
      try {
        var mtnSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="18" viewBox="-12 -9 24 18">' +
          '<path d="M -9 4 L -4.5 -4 L -1.5 0.5 L 3 -7 L 9 4" fill="none" stroke="#6cc9b8" stroke-width="1.6" stroke-linejoin="round"/></svg>';
        layers.phys = new TMap.MultiPolyline({ map: map, styles: {
          river: new TMap.PolylineStyle({ color: "#6cc9b8", width: 2, borderWidth: 0, lineCap: "round" })
        }, geometries: [] });
        layers.mtnIcon = new TMap.MultiMarker({ map: map, styles: {
          mtn: new TMap.MarkerStyle({ width: 24, height: 18, anchor: { x: 12, y: 9 }, src: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(mtnSvg) })
        }, geometries: [] });
        layers.mtnName = new TMap.MultiLabel({ map: map, styles: {
          mn: new TMap.MultiLabelStyle({ color: "#8fd8c8", size: 10, offset: { x: 0, y: -11 }, alignment: "center", verticalAlignment: "middle", strokeColor: "#0f2428", strokeWidth: 2 })
        }, geometries: [] });
      } catch (e3) { layers.phys = null; layers.mtnIcon = null; layers.mtnName = null; }
      mLayers = layers;
      onlineOK = true;
      return true;
    } catch (e) {
      console.warn("[journey] online init failed, fallback to star:", e);
      onlineOK = false;
      svgEl.classList.remove("hidden");
      byId("jr-map-canvas").style.display = "none";
      return false;
    }
  }

  function rebuildOnline() {
    if (!onlineOK || !mLayers || !st.fig) return;
    var TMap = window.TMap, f = st.fig;
    try {
      mLayers.line.setGeometries([{ id: "plan", styleId: "plan", paths: f.steps.map(function (s) { return new TMap.LatLng(s.lat, s.lng); }) }]);
      mLayers.nodes.setGeometries(f.steps.map(function (s, i) {
        return { id: "n" + i, styleId: i === st.k ? "cur" : "node", position: new TMap.LatLng(s.lat, s.lng) };
      }));
      updateOnlineLabels();
      updateOnlineDists();
      updateOnlineProgress(st.phase === "travel" ? st.k + st.t : st.k);
      focusOnline();
    } catch (e) { console.warn(e); }
  }

  function updateOnlineNodes() {
    if (!onlineOK || !mLayers || !st.fig) return;
    var TMap = window.TMap, f = st.fig;
    try {
      mLayers.nodes.setGeometries(f.steps.map(function (s, i) {
        var style = i === st.k ? "cur" : (i < st.k ? "passed" : "node");
        if (st.phase === "travel" && i === st.k) style = "passed";
        return { id: "n" + i, styleId: style, position: new TMap.LatLng(s.lat, s.lng) };
      }));
    } catch (e) {}
  }

  function updateOnlineLabels() {
    if (!onlineOK || !mLayers || !mLayers.labA || !st.fig) return;
    var TMap = window.TMap, f = st.fig;
    var isMod = f.modern;
    var anc = isMod ? 0 : ancientAlpha(), mod = isMod ? 1 : modernAlpha();
    try {
      var ga = [], gm = [];
      f.steps.forEach(function (s, i) {
        // 古地名层：现代人物不标；古代人物中「古今同名」的站归此层（只标一次，不重复）
        if (!isMod && (s.same || anc > 0.15)) {
          ga.push({ id: "a" + i, styleId: "a", position: new TMap.LatLng(s.lat, s.lng), content: s.a });
        }
        // 今地名层：现代人物只标今天的地名；古代人物只补「与古名不同」的今名
        if (isMod) {
          gm.push({ id: "m" + i, styleId: "m", position: new TMap.LatLng(s.lat, s.lng), content: s.b });
        } else if (!s.same && mod > 0.15) {
          gm.push({ id: "m" + i, styleId: "m", position: new TMap.LatLng(s.lat, s.lng), content: "今 " + s.b });
        }
      });
      mLayers.labA.setGeometries(ga);
      mLayers.labM.setGeometries(gm);
    } catch (e) {}
  }

  function updateOnlineDists() {
    if (!onlineOK || !mLayers || !mLayers.dist || !st.fig) return;
    var TMap = window.TMap, f = st.fig;
    try {
      mLayers.dist.setGeometries(!st.showDist ? [] : f.segKm.map(function (km, i) {
        var a = f.steps[i], b = f.steps[i + 1];
        return { id: "d" + i, styleId: "d", position: new TMap.LatLng((a.lat + b.lat) / 2, (a.lng + b.lng) / 2), content: fmtKm(km) };
      }));
    } catch (e) {}
  }

  function updateOnlineProgress(idx) {
    if (!onlineOK || !mLayers || !st.fig) return;
    var TMap = window.TMap, f = st.fig;
    var path = [], k = Math.floor(idx);
    for (var i = 0; i <= k && i < f.steps.length; i++) path.push(new TMap.LatLng(f.steps[i].lat, f.steps[i].lng));
    var cur = posPointAt(idx);
    path.push(new TMap.LatLng(cur.lat, cur.lng));
    try {
      mLayers.line.setGeometries([
        { id: "plan", styleId: "plan", paths: f.steps.map(function (s) { return new TMap.LatLng(s.lat, s.lng); }) },
        { id: "done", styleId: "done", paths: path.length >= 2 ? path : [path[0], path[0]] }
      ]);
      mLayers.comet.setGeometries([{ id: "c", styleId: "comet", position: new TMap.LatLng(cur.lat, cur.lng) }]);
    } catch (e) {}
  }

  function focusOnline() {
    if (!onlineOK || !map || !st.fig) return;
    var TMap = window.TMap, f = st.fig;
    var a = f.steps[st.k], b = f.steps[Math.min(st.k + 1, f.steps.length - 1)];
    var cLat = (a.lat + b.lat) / 2, cLng = (a.lng + b.lng) / 2;
    var span = Math.max(Math.abs(a.lat - b.lat), Math.abs(a.lng - b.lng)) + 2.2;
    var zoom = clamp(9 - Math.log2(span + 0.5) * 1.35, 4.1, 8.6);
    try {
      if (map.easeTo) map.easeTo({ center: new TMap.LatLng(cLat, cLng), zoom: zoom, duration: 900 });
      else { map.setCenter && map.setCenter(new TMap.LatLng(cLat, cLng)); map.setZoom && map.setZoom(zoom); }
    } catch (e) {}
  }

  /* ============================================================
     古今叠合
     ============================================================ */
  function ancientAlpha() { return clamp(st.blend / 55, 0, 1); }
  function modernAlpha() { return clamp((100 - st.blend) / 55, 0, 1); }

  function applyBlend() {
    var isMod = !!(st.fig && st.fig.modern);           // 现代人物：只用今地图，不叠古舆图
    var anc = isMod ? 0 : ancientAlpha(), mod = isMod ? 1 : modernAlpha();
    var stage = byId("jr-stage");
    stage.classList.toggle("anc", anc > 0.55);
    stage.classList.toggle("modern", isMod);
    byId("jr-ink").style.opacity = (anc * (document.body.classList.contains("light") ? 0.5 : 0.62)).toFixed(2);

    var wrap = byId("jr-blend-wrap");
    if (wrap) wrap.classList.toggle("off", isMod);
    var mtag = byId("jr-modern-tag");
    if (mtag) mtag.classList.toggle("hidden", !isMod);

    var label = isMod ? "今地图" : ((anc >= 0.98 && mod < 0.2) ? "古舆图" : ((mod >= 0.98 && anc < 0.2) ? "今地图" : "古今双标"));
    byId("jr-blend-label").textContent = label;

    var hint = byId("jr-stage-hint"), hk = engine === "online" ? "online" : "star";
    if (hint) hint.textContent = isMod ? HINT[hk].mod : HINT[hk].anc;

    var mc = byId("jr-map-canvas");
    if (engine === "online") {
      // 古舆图端：青绿淡彩（石青石绿），不再用 sepia 发黄；今地图端：原色现代底图
      mc.style.filter = anc > 0.02
        ? "sepia(" + (0.42 * anc).toFixed(2) + ") hue-rotate(" + (112 * anc).toFixed(0) + "deg) saturate(" + (1 + 0.45 * anc).toFixed(2) + ") contrast(" + (1 + 0.06 * anc).toFixed(2) + ")"
        : "none";
      updateOnlineLabels();
      updateOnlinePhys(anc);
    }
    // 离线：古地名 / 今地名 的透明度分别随滑杆变化（未到达的站略暗）
    updateLabelOpacity();
  }

  var _physCache = null;
  function updateOnlinePhys(anc) {
    if (!onlineOK || !mLayers || !mLayers.phys) return;
    var TMap = window.TMap;
    if (!_physCache) {
      var P = (window.JOURNEY_DATA || {}).phys;
      if (!P) return;
      _physCache = {
        rivers: P.rivers.map(function (r, i) {
          return { id: "r" + i, styleId: "river", paths: r.path.map(function (p) { return new TMap.LatLng(p[0], p[1]); }) };
        }),
        icons: P.mountains.map(function (m, i) {
          return { id: "mi" + i, styleId: "mtn", position: new TMap.LatLng(m.lat, m.lng) };
        }),
        names: P.mountains.map(function (m, i) {
          return { id: "mn" + i, styleId: "mn", position: new TMap.LatLng(m.lat, m.lng), content: m.name };
        })
      };
    }
    var on = anc > 0.08;
    try {
      mLayers.phys.setGeometries(on ? _physCache.rivers : []);
      if (mLayers.mtnIcon) mLayers.mtnIcon.setGeometries(on ? _physCache.icons : []);
      if (mLayers.mtnName) mLayers.mtnName.setGeometries(on ? _physCache.names : []);
    } catch (e) {}
  }
  function updateLabelOpacity() {
    if (!scene) return;
    var isMod = !!(st.fig && st.fig.modern);
    var anc = isMod ? 0 : ancientAlpha(), mod = isMod ? 1 : modernAlpha();
    scene.nodes.forEach(function (n, i) {
      var reach = (i <= st.k || (st.phase === "travel" && i === st.k + 1)) ? 1 : 0.38;
      // 单标（古今同名 / 现代人物）只标今天的地名，始终可见；双标随滑杆淡入淡出
      if (n.labA) n.labA.style.opacity = (n.single ? reach : anc * reach).toFixed(2);
      if (n.labM) n.labM.style.opacity = (n.single ? 0 : mod * reach).toFixed(2);
    });
    if (scene.refs) scene.refs.style.opacity = (0.35 + 0.65 * mod).toFixed(2);
    if (scene.phys) scene.phys.style.opacity = (0.10 + 0.90 * anc).toFixed(2);
  }
  byId("jr-blend").addEventListener("input", function () {
    st.blend = parseInt(this.value, 10);
    applyBlend();
  });

  /* ============================================================
     群像年表
     ============================================================ */
  function renderAtlasEras() {
    var box = byId("jr-atlas-eras");
    var h = '<button class="chip' + (st.atlasEra === "" ? " active" : "") + '" data-ae="">全部</button>';
    META.forEach(function (m) {
      if (!figsOfEra(m.key).length) return;
      h += '<button class="chip' + (st.atlasEra === m.key ? " active" : "") + '" data-ae="' + m.key + '">' + esc(eraName(m.key)) + "</button>";
    });
    box.innerHTML = h;
    $$("[data-ae]", box).forEach(function (el) {
      el.addEventListener("click", function () {
        st.atlasEra = el.getAttribute("data-ae");
        renderAtlasEras();
        renderAtlas();
      });
    });
  }
  function renderAtlas() {
    var list = figures.filter(function (f) { return !st.atlasEra || f.era === st.atlasEra; });
    byId("jr-atlas-count").textContent = list.length + " 人 · " + list.reduce(function (a, f) { return a + f.steps.length; }, 0) + " 站";
    byId("jr-atlas").innerHTML = list.map(function (f) {
      var dots = f.steps.map(function (s, i) {
        return "<i></i>" + (i < f.steps.length - 1 ? "<u></u>" : "");
      }).join("");
      var route = f.steps.map(function (s) { return s.a; }).join(" → ");
      return '<div class="jr-atlas-card' + (f.deep ? " deep" : "") + '" data-afig="' + esc(f.id) + '">' +
        '<div class="jr-ac-top"><div class="jr-ac-seal">' + esc(f.g) + "</div>" +
        '<div class="jr-ac-name">' + esc(f.name) + (f.deep ? '<em class="jr-ac-deep">精编</em>' : "") + "</div>" +
        '<div class="jr-ac-era">' + esc(f.eraName) + " · " + esc(yearShort(f.born)) + "</div></div>" +
        '<div class="jr-ac-title">' + esc(f.title) + "</div>" +
        '<div class="jr-ac-dots">' + dots + "</div>" +
        '<div class="jr-ac-route">' + esc(route) + "</div></div>";
    }).join("");
    $$("[data-afig]").forEach(function (el) {
      el.addEventListener("click", function () {
        var id = el.getAttribute("data-afig");
        var f = figures.filter(function (x) { return x.id === id; })[0];
        if (!f) return;
        switchMode("journey");
        if (st.era !== f.era) { selectEra(f.era, f.id); } else { selectFig(f, true); }
      });
    });
  }

  /* ============================================================
     搜索
     ============================================================ */
  var searchInput = byId("jr-search"), searchRes = byId("jr-search-results");
  searchInput.addEventListener("input", function () {
    var q = this.value.trim();
    if (!q) { searchRes.classList.add("hidden"); return; }
    var hits = [];
    figures.forEach(function (f) {
      if (hits.length >= 14) return;
      if ((f.name + " " + f.title + " " + f.sum + " " + f.eraName + " " + f.steps.map(function (s) { return s.a + s.b; }).join(" ")).indexOf(q) >= 0) {
        hits.push(f);
      }
    });
    searchRes.innerHTML = hits.map(function (f) {
      return '<div class="sr-item" data-sf="' + esc(f.id) + '"><b>' + esc(f.name) + '</b><span>' + esc(f.eraName + " · " + f.title + " · " + f.steps.length + " 站") + "</span></div>";
    }).join("") || '<div class="sr-item"><span>未找到该人物</span></div>';
    searchRes.classList.remove("hidden");
    $$("[data-sf]", searchRes).forEach(function (el) {
      el.addEventListener("click", function () {
        var f = figures.filter(function (x) { return x.id === el.getAttribute("data-sf"); })[0];
        if (!f) return;
        switchMode("journey");
        selectEra(f.era, f.id);
        searchRes.classList.add("hidden"); searchInput.value = "";
      });
    });
  });
  document.addEventListener("click", function (ev) { if (!ev.target.closest(".search-box")) searchRes.classList.add("hidden"); });

  /* ============================================================
     模式 / 控件 / 快捷键
     ============================================================ */
  function switchMode(m) {
    var showMap = (m === "journey" || m === "slice" || m === "routes");
    byId("jmode-journey").classList.toggle("hidden", !showMap);
    byId("jmode-atlas").classList.toggle("hidden", m !== "atlas");
    $$(".res-tabs .tab[data-jmode]").forEach(function (t) { t.classList.toggle("active", t.getAttribute("data-jmode") === m); });
    if (m === "atlas") { renderAtlasEras(); renderAtlas(); }
    if (m === "journey") { setTimeout(onResize, 30); }
    if (window.JourneyAlt && window.JourneyAlt.onMode) window.JourneyAlt.onMode(m);
  }
  $$(".res-tabs .tab[data-jmode]").forEach(function (t) {
    t.addEventListener("click", function () { switchMode(t.getAttribute("data-jmode")); });
  });
  byId("back-home").addEventListener("click", function () { location.href = "index.html"; });

  byId("jr-play").addEventListener("click", function () {
    if (st.playing) { pause(); return; }
    if (st.k >= st.fig.steps.length - 1 && st.phase === "hold") { st.k = 0; st.t = 0; setNowCard(0, false); updateCameraTarget(); }
    play();
  });
  byId("jr-replay").addEventListener("click", function () {
    st.k = 0; st.t = 0; st.phase = "hold"; st.holdLeft = 700; st.userPan = false;
    setNowCard(0, false); updateCameraTarget(); updateOnlineNodes(); play();
  });
  byId("jr-next").addEventListener("click", function () { nextStation(); });
  byId("jr-prev").addEventListener("click", function () { prevStation(); });
  $$("#jr-speed button").forEach(function (b) {
    b.addEventListener("click", function () {
      st.speed = parseInt(b.getAttribute("data-s"), 10) || 1;
      $$("#jr-speed button").forEach(function (x) { x.classList.toggle("active", x === b); });
      if (st.phase === "travel") st._segDur = st.fig.segDur[st.k] / st.speed;
    });
  });
  byId("jr-dist-toggle").addEventListener("click", function () {
    st.showDist = !st.showDist;
    try { localStorage.setItem("hy-jr-dist", st.showDist ? "1" : "0"); } catch (e) {}
    syncDistToggle();
  });
  var evBtn = byId("jr-ev-toggle");
  if (evBtn) evBtn.addEventListener("click", function () {
    st.showEv = !st.showEv;
    try { localStorage.setItem("hy-jr-ev", st.showEv ? "1" : "0"); } catch (e) {}
    syncEvToggle();
  });
  syncDistToggle();
  syncEvToggle();

  document.addEventListener("keydown", function (ev) {
    if (/INPUT|TEXTAREA/.test(ev.target.tagName)) {
      if (ev.key === "Escape") { searchRes.classList.add("hidden"); ev.target.blur(); }
      return;
    }
    if (ev.key === "/") { ev.preventDefault(); searchInput.focus(); }
    else if (ev.key === "Tab") {
      ev.preventDefault();
      var order = ["journey", "slice", "routes", "atlas"];
      var cur = ($$(".res-tabs .tab[data-jmode].active")[0] || {}).getAttribute
        ? $$(".res-tabs .tab[data-jmode].active")[0].getAttribute("data-jmode") : "journey";
      switchMode(order[(order.indexOf(cur) + 1) % order.length]);
    }
    else if (ev.key === " ") { ev.preventDefault(); if (st.playing) pause(); else play(); }
    else if (ev.key === "ArrowRight") { ev.preventDefault(); nextStation(); }
    else if (ev.key === "ArrowLeft") { ev.preventDefault(); prevStation(); }
    else if (ev.key === "0") location.href = "index.html";
  });

  function onResize() {
    computeFit();
    if (!st.userPan) updateCameraTarget(true);
    applyView();
    try { if (map && map.resize) map.resize(); } catch (e) {}
    requestFrame();
  }
  var rzT = null;
  window.addEventListener("resize", function () { clearTimeout(rzT); rzT = setTimeout(onResize, 120); });

  /* ---------- 启动 ---------- */
  if (engine === "online") {
    var ok = initOnline();
    if (!ok) {
      engine = "star";
      byId("jr-engine-badge").textContent = "离线经纬星图模式";
      byId("jr-engine-badge").className = "ge-badge offline";
      svgEl.classList.remove("hidden");
    }
  } else {
    byId("jr-map-canvas").style.display = "none";
  }

  var hash = (location.hash || "").replace("#", "");
  var startFig = figures.filter(function (f) { return f.id === hash; })[0];
  if (startFig) selectEra(startFig.era, startFig.id);
  else selectEra(figsOfEra("chunqiu").length ? "chunqiu" : (META[0] || {}).key);
  applyBlend();

  // 首次进入稍作停顿后自动开演（可在中途点击暂停；横切面/专题路线模式不触发）
  setTimeout(function () {
    if (window.JourneyAlt && window.JourneyAlt.state.mode !== "journey") return;
    if (!st.playing && st.fig && st.k === 0) play();
  }, 800);

  /* ---------- 对外接口（便于联动与调试） ---------- */
  window.JourneyApp = {
    figures: figures,
    state: st,
    select: function (id) {
      var f = figures.filter(function (x) { return x.id === id; })[0];
      if (f) selectEra(f.era, f.id);
    },
    play: play, pause: pause, next: nextStation, prev: prevStation, jump: jumpTo, mode: switchMode,
    openWork: openWork, worksOf: function (id) { var f = figures.filter(function (x) { return x.id === id; })[0]; return f ? worksOf(f) : []; },
    rebuildOnline: rebuildOnline, clearOnline: function () {
      if (!onlineOK || !mLayers) return;
      Object.keys(mLayers).forEach(function (k) {
        var L = mLayers[k];
        if (L && L.setGeometries) { try { L.setGeometries([]); } catch (e) {} }
      });
    }, getMap: function () { return map; }, isOnline: function () { return engine === "online" && onlineOK; },
    getSvg: function () { return svgEl; }, setCamTarget: function (v) { camTarget = v; requestFrame(); }
  };
})();
