/* ============ 统一导航 · 命令面板 / 跨页深链 / 事件锚点 ============
 * 五页共用，零依赖。数据来自 eras.js（事件/朝代）与 nav-index.js（人物定位）。
 * 统一深链协议：?go=person:<id>|event:<eraKey>-<id>|era:<key>|slice:<year>|route:<id>
 * 同时兼容各页原生参数：?event= / ?era= / ?mode= / #<figureId>
 */
(function () {
  "use strict";

  var PAGES = [
    { key: "index", name: "华夏史脉", desc: "全史导航 · 历史长河 · 自测演武场", url: "index.html", ico: "◎" },
    { key: "causality", name: "史脉织机", desc: "经纬因果推演 · 枢纽榜", url: "causality.html", ico: "⟡" },
    { key: "geo", name: "山河行迹", desc: "九州历史地理 · 事件落点", url: "geo.html", ico: "◉" },
    { key: "resources", name: "文脉藏阁", desc: "文史数字资源星图", url: "resources.html", ico: "✦" },
    { key: "journey", name: "人物行迹", desc: "一生舆图 · 年份横切面 · 专题路线", url: "journey.html", ico: "◈" }
  ];
  var ROUTES_FALLBACK = [
    { id: "silk", name: "丝路西行", sub: "张骞、班超、法显、玄奘" },
    { id: "canal", name: "大运河", sub: "隋唐至今的南北动脉" },
    { id: "south", name: "贬谪南行", sub: "苏轼、柳宗元、韩愈、林则徐" },
    { id: "war", name: "烽火年代 1931–1945", sub: "抗战内迁与救亡" },
    { id: "exam", name: "游学与仕途", sub: "孔子、李白、王安石、王阳明" }
  ];

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function yl(y) {
    if (y == null) return "";
    return y < 0 ? "前" + Math.abs(y) : String(y);
  }
  function byId(id) { return document.getElementById(id); }

  /* ---------- 统一索引 ---------- */
  var EVENTS = [], ERAS = [], PEOPLE = [], ROUTES = [];
  (function buildIndex() {
    var E = window.ERA_DATA;
    if (E && E.packs) {
      Object.keys(E.packs).forEach(function (k) {
        var p = E.packs[k];
        ERAS.push({ key: k, name: p.name, start: p.start, end: p.end, note: p.note,
          n: (p.events || []).length, capital: p.capital });
        (p.events || []).forEach(function (e) {
          var uid = k + "-" + e.id;
          EVENTS.push({
            uid: uid, id: e.id, eraKey: k, era: p.name, title: e.title, year: e.year,
            end_year: e.end_year, location: e.location, people: e.people || [],
            domain: e.domain, category: e.category, significance: e.significance,
            source: e.source, body: e.body, hook: e.hook, cause: e.cause || [],
            effect: e.effect || [], idioms: e.idioms || []
          });
        });
      });
    }
    PEOPLE = (window.NAV_INDEX && window.NAV_INDEX.people) || [];
    ROUTES = (window.JourneyAlt && window.JourneyAlt.routes) || ROUTES_FALLBACK;
  })();

  function personByName(name) {
    for (var i = 0; i < PEOPLE.length; i++) if (PEOPLE[i].name === name) return PEOPLE[i];
    return null;
  }
  function personUrl(nameOrId) {
    var p = null;
    for (var i = 0; i < PEOPLE.length; i++) {
      if (PEOPLE[i].id === nameOrId || PEOPLE[i].name === nameOrId) { p = PEOPLE[i]; break; }
    }
    return p ? "journey.html#" + encodeURIComponent(p.id) : "";
  }
  function eventByUid(uid) {
    for (var i = 0; i < EVENTS.length; i++) if (EVENTS[i].uid === uid || EVENTS[i].id === uid || EVENTS[i].title === uid) return EVENTS[i];
    return null;
  }
  function eventsAtYear(y) {
    return EVENTS.filter(function (e) { return e.year === y; });
  }
  function eventsNearYear(y, span) {
    span = span || 4;
    return EVENTS.filter(function (e) { return Math.abs(e.year - y) <= span; })
      .sort(function (a, b) { return Math.abs(a.year - y) - Math.abs(b.year - y) || a.year - b.year; });
  }
  /* 跨页事件锚点链接（供首页事件抽屉与横切面侧栏调用） */
  function eventLinks(e) {
    if (!e) return "";
    return '<a class="jr-xlink" href="causality.html?go=event:' + encodeURIComponent(e.uid) + '">⟡ 因果链 ↗</a>' +
      '<a class="jr-xlink" href="geo.html?go=event:' + encodeURIComponent(e.uid) + '">◉ 舆图落点 ↗</a>' +
      '<a class="jr-xlink" href="journey.html?go=slice:' + e.year + '">◈ ' + yl(e.year) + ' 年横切面 ↗</a>';
  }

  /* ---------- 深链应用 ---------- */
  var PAGE_KEY = (location.pathname.split("/").pop() || "index.html")
    .replace(/^\.smoke-/, "").replace(".html", "");
  function qs() { return new URLSearchParams(location.search); }

  function applyLocal(qParams) {
    var q = qParams || qs(), go = q.get("go");
    if (go) {
      var c = go.indexOf(":"), t = c > 0 ? go.slice(0, c) : "", v = c > 0 ? go.slice(c + 1) : "";
      if (t === "person" && PAGE_KEY === "journey" && window.JourneyApp) {
        window.JourneyApp.select(decodeURIComponent(v));
        window.JourneyApp.mode("journey");
        return true;
      }
      if (t === "work" && PAGE_KEY === "journey" && window.JourneyApp) {
        // ?go=work:<人物id>:<作品序号> —— 选人物 + 展开作品卡 + 定位关联站
        var wseg = v.split(":"), wpid = decodeURIComponent(wseg[0]), wi = parseInt(wseg[1], 10) || 0;
        window.JourneyApp.select(wpid);
        window.JourneyApp.mode("journey");
        if (window.JourneyApp.openWork) window.JourneyApp.openWork(wi, true);
        return true;
      }
      if (t === "read" && PAGE_KEY === "index" && window.HistoryApp && window.HistoryApp.openReader) {
        // ?go=read:<朝代key>|<传世名篇标题> —— 直接打开传世名篇全文阅读器
        var rseg = v.split("|");
        return window.HistoryApp.openReader(rseg[0], rseg.slice(1).join("|"));
      }
      if (t === "slice" && PAGE_KEY === "journey" && window.JourneyAlt) {
        var yi = window.JourneyAlt.years.indexOf(parseInt(v, 10));
        if (yi < 0) return false;
        window.JourneyAlt.state.yi = yi;
        window.JourneyAlt.onMode("slice");
        return true;
      }
      if (t === "route" && PAGE_KEY === "journey" && window.JourneyAlt) {
        var rr = ROUTES.filter(function (x) { return x.id === v; })[0];
        if (!rr) return false;
        window.JourneyAlt.state.routeId = rr.id;
        window.JourneyAlt.onMode("routes");
        return true;
      }
      if (t === "event") {
        var wantUid = decodeURIComponent(v);
        var e = eventByUid(wantUid);
        // 兼容合并前的旧事件深链：旧 ID -> 合并后主事件标题
        if (!e) {
          var mergeMap = (window.NAV_INDEX && window.NAV_INDEX.mergedEventIds) || {};
          var oldKey = wantUid.slice(wantUid.indexOf("-") + 1);
          var merged = mergeMap[oldKey];
          if (merged) {
            var replacement = EVENTS.filter(function (x) { return x.title === merged.title; })[0];
            if (replacement) e = replacement;
          }
        }
        if (!e) return false;
        if (PAGE_KEY === "index") {
          if (window.HistoryApp) {
            if (window.HistoryApp.currentEra !== e.eraKey) window.HistoryApp.applyEra(e.eraKey);
            window.HistoryApp.openEvent(e.title);
          }
          return true;
        }
        if (PAGE_KEY === "causality" && window.CausalityDeep) { window.CausalityDeep.focusEvent(e.uid); return true; }
        if (PAGE_KEY === "geo" && window.GeoDeep) { window.GeoDeep.focusEvent(e.uid); return true; }
      }
      if (t === "era") {
        var k = decodeURIComponent(v);
        if (PAGE_KEY === "index" && window.HistoryApp) { window.HistoryApp.applyEra(k); return true; }
        if (PAGE_KEY === "causality" && window.CausalityDeep) { window.CausalityDeep.focusEra(k); return true; }
        if (PAGE_KEY === "geo" && window.GeoDeep) { window.GeoDeep.focusEra(k); return true; }
      }
    }
    /* 原生参数兼容 */
    if (PAGE_KEY === "index" && window.HistoryApp) {
      var er = q.get("era");
      if (er && ERAS.some(function (x) { return x.key === er; })) window.HistoryApp.applyEra(er);
      var ev = q.get("event");
      if (ev) { var ee = eventByUid(ev); if (ee) { if (window.HistoryApp.currentEra !== ee.eraKey) window.HistoryApp.applyEra(ee.eraKey); window.HistoryApp.openEvent(ee.title); } }
      var vw = q.get("view");
      if (vw === "quiz") vw = "review";
      if (vw) window.HistoryApp.switchView(vw);
    }
    if (PAGE_KEY === "resources") {
      var rq = q.get("q");
      if (rq) { var inp = byId("res-search"); if (inp) { inp.value = rq; inp.dispatchEvent(new Event("input", { bubbles: true })); } }
    }
    /* 行迹页原生深链（?mode=slice&year= / ?mode=routes&route=）完成后补渲染事件锚点 */
    if (PAGE_KEY === "journey" && window.JourneyAlt && (q.get("mode") === "slice" || q.get("mode") === "routes")) {
      window.JourneyAlt.onMode(q.get("mode"));
    }
    if (PAGE_KEY === "journey" && q.get("mode") === "atlas" && q.get("era") && window.JourneyAlt) {
      var ek = q.get("era");
      setTimeout(function () {
        var chips = document.querySelectorAll('#jmode-atlas [data-era], #jmode-atlas [data-atlas-era]');
        for (var i = 0; i < chips.length; i++) {
          if (chips[i].getAttribute("data-era") === ek || chips[i].getAttribute("data-atlas-era") === ek) { chips[i].click(); break; }
        }
      }, 120);
    }
    return false;
  }

  /* ---------- 条目构造 ---------- */
  var ITEMS = [];
  PAGES.forEach(function (p) {
    ITEMS.push({ kind: "页面", badge: p.ico, title: p.name, desc: p.desc,
      url: p.url, text: (p.name + " " + p.desc).toLowerCase() });
  });
  ERAS.forEach(function (m) {
    ITEMS.push({ kind: "朝代", badge: yl(m.start), title: m.name,
      desc: yl(m.start) + "–" + yl(m.end) + " · " + m.n + " 件史事" + (m.capital ? " · 都 " + m.capital : ""),
      url: "index.html?go=era:" + encodeURIComponent(m.key),
      text: (m.name + " " + m.note + " " + m.key).toLowerCase() });
  });
  ROUTES.forEach(function (r) {
    ITEMS.push({ kind: "专题路线", badge: "路", title: r.name, desc: r.sub || "",
      url: "journey.html?go=route:" + encodeURIComponent(r.id),
      text: (r.name + " " + (r.sub || "")).toLowerCase() });
  });
  PEOPLE.forEach(function (p) {
    ITEMS.push({ kind: "人物行迹", badge: p.deep ? "精" : "行", title: p.name,
      desc: p.title || (ERAS.filter(function (x) { return x.key === p.era; })[0] || {}).name || p.era,
      extra: yl(p.born) + "–" + yl(p.died) + " · " + p.n + " 站" + (p.cities && p.cities.length ? " · " + p.cities.slice(0, 3).join("/") : ""),
      url: "journey.html#" + encodeURIComponent(p.id),
      text: (p.name + " " + (p.title || "") + " " + (p.cities || []).join(" ") + " " + (p.era || "")).toLowerCase() });
  });
  EVENTS.forEach(function (e) {
    var desc = yl(e.year) + " 年 · " + e.era + " · " + (e.location || "");
    var extra = (e.people || []).slice(0, 4).join("、") + (e.significance ? " · " + e.significance.slice(0, 60) : "");
    ITEMS.push({ kind: "史事", badge: yl(e.year), title: e.title, desc: desc, extra: extra,
      uid: e.uid, year: e.year,
      url: "index.html?go=event:" + encodeURIComponent(e.uid),
      text: (e.title + " " + desc + " " + extra + " " + (e.idioms || []).join(" ")).toLowerCase() });
  });
  if (window.RESOURCES_DATA) {
    var res = window.RESOURCES_DATA;
    var arr = res.items || res.list || res.data || (Array.isArray(res) ? res : []);
    arr.forEach(function (r) {
      if (!r || !r.name) return;
      ITEMS.push({ kind: "典藏", badge: "藏", title: r.name, desc: r.desc || r.summary || "",
        url: "resources.html?q=" + encodeURIComponent(r.name),
        text: (r.name + " " + (r.desc || "") + " " + (r.tags || []).join(" ")).toLowerCase() });
    });
  }
  /* 人物作品：按「写它的人」建索引，搜作品名或作者名都能直达 */
  var WORK_N = 0;
  if (window.WORKS_DATA && window.WORKS_DATA.people) {
    Object.keys(window.WORKS_DATA.people).forEach(function (pid) {
      var who = PEOPLE.filter(function (p) { return p.id === pid; })[0];
      (window.WORKS_DATA.people[pid] || []).forEach(function (w, i) {
        if (!w || !w.t || w.none) return; // 无著述说明不建作品搜索条目
        WORK_N++;
        ITEMS.push({
          kind: "作品", badge: w.rw ? "📖" : "✍", title: w.t,
          desc: (who ? who.name + " · " : "") + (w.k || "") + (w.yr ? " · " + w.yr : "") + (w.rw ? " · 可读全文" : ""),
          extra: w.d || "",
          year: w.y != null ? w.y : undefined,
          url: w.rw ? ("index.html?go=" + encodeURIComponent("read:" + w.rw))
                    : ("journey.html?go=work:" + encodeURIComponent(pid) + ":" + i),
          text: (w.t + " " + (who ? who.name + " " + who.title : "") + " " + (w.k || "") + " " + (w.yr || "") + " " + (w.d || "")).toLowerCase()
        });
      });
    });
  }

  /* ---------- 命令面板 UI ---------- */
  var mask, input, list, curKind = "全部", cur = [], sel = 0;
  var onlyUnknownLife = false;
  var KINDS = ["全部", "人物行迹", "作品", "史事", "朝代", "专题路线", "页面", "典藏"];
  var UNKNOWN_LIFE = (window.ERA_DATA && window.ERA_DATA.people || []).filter(function (p) {
    return !p.born || !p.died;
  }).map(function (p) {
    return {
      kind: "人物档案", badge: "考", title: p.name,
      desc: (p.role || "人物") + " · " + (p.regime || (p.eras || []).join("/")),
      extra: (p.born ? p.born + "–卒年不详" : (p.died ? "生年不详–" + p.died : "生卒不详")) + (p.lifeNote ? " · " + p.lifeNote.slice(0, 40) : ""),
      url: "index.html?person=" + encodeURIComponent(p.name),
      text: (p.name + " " + (p.role || "") + " " + (p.lifeNote || "") + " " + (p.body || "")).toLowerCase()
    };
  });

  function ensureUI() {
    if (byId("nav-hub-mask")) return;
    var bar = document.querySelector(".topbar-right");
    var btn = document.createElement("button");
    btn.className = "icon-btn nav-hub-btn";
    btn.id = "nav-hub-btn";
    btn.title = "统一导航 · 搜索人物 / 史事 / 朝代 / 路线（Ctrl+K）";
    btn.innerHTML = "⌘<kbd>K</kbd>";
    if (bar) bar.insertBefore(btn, byId("btn-theme"));
    else document.body.appendChild(btn);
    btn.addEventListener("click", function () { open(); });

    mask = document.createElement("div");
    mask.id = "nav-hub-mask";
    mask.className = "hidden";
    mask.innerHTML =
      '<div id="nav-hub" role="dialog" aria-label="统一导航">' +
        '<div class="nh-input-row"><span class="nh-ico">⌕</span>' +
          '<input id="nh-input" type="text" autocomplete="off" placeholder="搜人物、作品、史事、朝代、路线… 例：李白 / 赤壁赋 / 755">' +
          '<button class="nh-esc" title="关闭">ESC</button></div>' +
        '<div class="nh-chips" id="nh-chips"></div>' +
        '<div id="nh-list"></div>' +
        '<div class="nh-foot"><span><kbd>↑</kbd><kbd>↓</kbd> 选择 <kbd>↵</kbd> 跳转 <kbd>ESC</kbd> 关闭</span>' +
          '<span>索引 ' + EVENTS.length + " 史事 · " + PEOPLE.length + " 行迹人物 · " + WORK_N + " 作品 · " + ERAS.length + " 朝代</span></div>" +
      "</div>";
    document.body.appendChild(mask);
    input = byId("nh-input");
    list = byId("nh-list");
    mask.addEventListener("click", function (e) { if (e.target === mask) close(); });
    mask.querySelector(".nh-esc").addEventListener("click", close);
    input.addEventListener("input", function () { sel = 0; render(); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); sel = Math.min(sel + 1, cur.length - 1); paintSel(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(sel - 1, 0); paintSel(); }
      else if (e.key === "Enter") { e.preventDefault(); if (cur[sel]) go(cur[sel].url); }
      else if (e.key === "Escape") { e.preventDefault(); close(); }
    });
    renderChips();
  }

  function renderChips() {
    var box = byId("nh-chips");
    box.innerHTML = KINDS.map(function (k) {
      return '<button class="nh-chip' + (k === curKind ? " active" : "") + '" data-k="' + k + '">' + k + "</button>";
    }).join("") + (UNKNOWN_LIFE.length ? '<button class="nh-chip' + (onlyUnknownLife ? " active" : "") +
      '" data-filter="unknown" title="筛选生卒年不详、有考据说明的人物">生卒不详 ' + UNKNOWN_LIFE.length + "</button>" : "");
    box.querySelectorAll(".nh-chip").forEach(function (b) {
      b.addEventListener("click", function () {
        if (b.getAttribute("data-filter") === "unknown") {
          onlyUnknownLife = !onlyUnknownLife;
        } else {
          curKind = b.getAttribute("data-k");
          onlyUnknownLife = false;
        }
        sel = 0; renderChips(); render();
      });
    });
  }

  function score(it, q) {
    if (!q) return 1;
    var t = it.title.toLowerCase(), x = it.text || "";
    if (t === q) return 100;
    if (t.indexOf(q) === 0) return 80;
    if (t.indexOf(q) > 0) return 60;
    if (x.indexOf(q) >= 0) return 30;
    var parts = q.split(/\s+/), hit = 0;
    parts.forEach(function (p) { if (x.indexOf(p) >= 0) hit++; });
    return hit === parts.length ? 20 : 0;
  }

  var WEIGHT = { "页面": 100, "专题路线": 92, "朝代": 84, "人物行迹": 74, "作品": 58, "史事": 50, "典藏": 40 };
  function rank(it, qq) {
    var q = qq === undefined ? "" : qq;
    var s = score(it, q);
    if (!q) return (WEIGHT[it.kind] || 50) + (it.badge === "精" ? 4 : 0);
    return s + (it.badge === "精" ? 2 : 0) + (WEIGHT[it.kind] || 50) / 1000;
  }

  function render() {
    var q = input.value.trim().toLowerCase();
    var source = onlyUnknownLife ? UNKNOWN_LIFE : ITEMS;
    cur = source.filter(function (it) {
      if (!onlyUnknownLife && curKind !== "全部" && it.kind !== curKind) return false;
      return score(it, q) > 0;
    }).map(function (it) { return { it: it, s: rank(it) }; })
      .sort(function (a, b) { return b.s - a.s || (a.it.year || 9999) - (b.it.year || 9999); })
      .map(function (x) { return x.it; })
      .slice(0, 60);
    if (sel >= cur.length) sel = 0;
    if (!cur.length) { list.innerHTML = '<div class="nh-empty">未找到匹配条目，试试人名、地名或年份</div>'; return; }
    var html = "", lastKind = "";
    cur.forEach(function (it, i) {
      if (it.kind !== lastKind) { html += '<div class="nh-group">' + esc(it.kind) + "</div>"; lastKind = it.kind; }
      html += '<button class="nh-item' + (i === sel ? " sel" : "") + '" data-i="' + i + '">' +
        '<span class="nh-badge">' + esc(it.badge) + "</span>" +
        '<span class="nh-body"><span class="nh-t">' + esc(it.title) +
          (it.kind === "人物行迹" && it.badge === "精" ? "<em>精编</em>" : "") + "</span>" +
          '<span class="nh-d">' + esc(it.desc) + (it.extra ? " · " + esc(it.extra) : "") + "</span></span>" +
        '<span class="nh-go">↗</span></button>';
    });
    list.innerHTML = html;
    list.querySelectorAll(".nh-item").forEach(function (el) {
      el.addEventListener("click", function () { go(cur[parseInt(el.getAttribute("data-i"), 10)].url); });
      el.addEventListener("mouseenter", function () { sel = parseInt(el.getAttribute("data-i"), 10); paintSel(); });
    });
  }

  function searchItems(q, limit) {
    var qq = (q || "").trim().toLowerCase();
    return ITEMS.filter(function (it) { return score(it, qq) > 0; })
      .map(function (it) { return { it: it, s: rank(it, qq) }; })
      .sort(function (a, b) { return b.s - a.s || (a.it.year || 9999) - (b.it.year || 9999); })
      .slice(0, limit || 30)
      .map(function (x) { return x.it; });
  }

  function paintSel() {
    list.querySelectorAll(".nh-item").forEach(function (el, i) {
      el.classList.toggle("sel", i === sel);
      if (i === sel) el.scrollIntoView({ block: "nearest" });
    });
  }

  function open(prefill) {
    ensureUI();
    mask.classList.remove("hidden");
    input.value = prefill || "";
    sel = 0; render();
    setTimeout(function () { input.focus(); input.select(); }, 20);
  }
  function close() { if (mask) mask.classList.add("hidden"); }

  function go(url) {
    close();
    var u = new URL(url, location.href);
    function baseName(p) { return (p.split("/").pop() || "").replace(/^\.smoke-/, ""); }
    if (baseName(u.pathname) === baseName(location.pathname)) {
      try { history.replaceState(null, "", u.pathname + u.search + u.hash); } catch (e) {}
      applyLocal(u.searchParams);
      if (u.hash && PAGE_KEY === "journey" && window.JourneyApp) {
        window.JourneyApp.select(decodeURIComponent(u.hash.slice(1)));
        window.JourneyApp.mode("journey");
      }
    } else {
      location.href = u.pathname + u.search + u.hash;
    }
  }

  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K") ||
        (e.altKey && (e.key === "k" || e.key === "K"))) {
      e.preventDefault();
      if (mask && !mask.classList.contains("hidden")) close(); else open();
    }
  });

  window.NavHub = {
    open: open, close: close, go: go,
    events: EVENTS, eras: ERAS, people: PEOPLE, routes: ROUTES,
    personByName: personByName, personUrl: personUrl, eventByUid: eventByUid,
    eventsAtYear: eventsAtYear, eventsNearYear: eventsNearYear, eventLinks: eventLinks,
    searchItems: searchItems,
    applyLocal: applyLocal, esc: esc, yl: yl, page: PAGE_KEY
  };

  /* 启动注入与深链落地 */
  function boot() {
    var th = qs().get("theme");
    if (th === "light" || th === "dark") {
      document.body.classList.toggle("light", th === "light");
      var tb = byId("btn-theme");
      if (tb) tb.textContent = th === "light" ? "☀" : "☾";
    }
    ensureUI();
    setTimeout(applyLocal, 60);
    var h = qs().get("hub");
    if (h != null) setTimeout(function () { open(h === "1" ? "" : h); }, 90);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
