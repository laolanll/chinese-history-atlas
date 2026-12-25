/* 文脉藏阁 · 典籍星图交互 */
(function () {
  "use strict";
  var D = window.RESOURCES_DATA;
  if (!D) return;

  var byId = function (id) { return document.getElementById(id); };
  var W = 1300, H = 720, CX = 650, CY = 360;
  var CLUSTERS = [
    { x: 175, y: 185 }, { x: 650, y: 165 }, { x: 1125, y: 185 },
    { x: 175, y: 535 }, { x: 650, y: 555 }, { x: 1125, y: 535 }
  ];
  var FAV_KEY = "history-res-favs";
  var catById = {}, itemById = {};
  D.categories.forEach(function (c) { catById[c.id] = c; });
  D.items.forEach(function (it) { itemById[it.id] = it; });

  var favs = {};
  try { favs = JSON.parse(localStorage.getItem(FAV_KEY) || "{}") || {}; } catch (e) { favs = {}; }
  function saveFavs() { try { localStorage.setItem(FAV_KEY, JSON.stringify(favs)); } catch (e) {} }
  function isFree(it) { return /免费|开源/.test(it.access) && !/机构权限/.test(it.access); }

  var state = {
    mode: "map",
    cat: "全部",
    onlyFree: false,
    onlyFav: false,
    onlyTop: false,
    query: "",
    activeRoute: null,
    focusId: null,
    visibleCats: {},
    k: 0.6, tx: 0, ty: 0,
    tk: 0.6, ttx: 0, tty: 0,
    fit: 0.6,
    dragging: false, moved: false, sx: 0, sy: 0, ox: 0, oy: 0
  };
  D.categories.forEach(function (c) { state.visibleCats[c.id] = true; });

  /* ---------- 主题（与主站共用 history-theme） ---------- */
  function initTheme() {
    var saved = localStorage.getItem("history-theme");
    if (saved === "light") document.body.classList.add("light");
    var btn = byId("btn-theme");
    function sync() { if (btn) btn.textContent = document.body.classList.contains("light") ? "☀" : "☾"; }
    sync();
    if (btn) btn.addEventListener("click", function () {
      document.body.classList.toggle("light");
      localStorage.setItem("history-theme", document.body.classList.contains("light") ? "light" : "dark");
      sync(); drawStars();
    });
  }

  /* ---------- 背景星尘 ---------- */
  var stars = [];
  function drawStars() {
    var cv = byId("ambient");
    if (!cv) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = window.innerWidth, h = window.innerHeight;
    cv.width = w * dpr; cv.height = h * dpr;
    var ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    stars = [];
    var n = Math.min(90, Math.floor(w * h / 22000));
    for (var i = 0; i < n; i++) {
      stars.push({
        x: Math.random() * w, y: Math.random() * h,
        r: Math.random() * 1.2 + .3, a: Math.random() * .4 + .1,
        vx: (Math.random() - .5) * .06, vy: (Math.random() - .5) * .05,
        gold: Math.random() > .55
      });
    }
  }
  function animStars() {
    var cv = byId("ambient");
    if (!cv || !cv.getContext) return;
    var ctx = cv.getContext("2d");
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var light = document.body.classList.contains("light");
    function frame() {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (var i = 0; i < stars.length; i++) {
        var s = stars[i];
        s.x += s.vx; s.y += s.vy;
        if (s.x < 0) s.x = window.innerWidth; if (s.x > window.innerWidth) s.x = 0;
        if (s.y < 0) s.y = window.innerHeight; if (s.y > window.innerHeight) s.y = 0;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = light
          ? (s.gold ? "rgba(156,111,30," + (s.a * .5) + ")" : "rgba(90,80,60," + (s.a * .35) + ")")
          : (s.gold ? "rgba(212,175,95," + s.a + ")" : "rgba(180,200,230," + (s.a * .7) + ")");
        ctx.fill();
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  /* ---------- 星图坐标 ---------- */
  var pos = {};
  (function layout() {
    D.categories.forEach(function (cat, ci) {
      var clx = CLUSTERS[ci].x, cly = CLUSTERS[ci].y;
      cat._x = clx; cat._y = cly;
      var list = D.items.filter(function (it) { return it.cat === cat.id; });
      var n = list.length;
      list.forEach(function (it, i) {
        var a = (-90 + i * 360 / n) * Math.PI / 180 + (ci % 2 ? .16 : -.10);
        var rad = 82 + ((i * 37 + ci * 19) % 3) * 13;
        pos[it.id] = { x: clx + Math.cos(a) * rad, y: cly + Math.sin(a) * rad, cat: cat.id };
      });
    });
  })();

  /* ---------- 星图 DOM ---------- */
  var stage = byId("res-stage"), nodesEl = byId("res-nodes"), svg = byId("res-svg");
  var tip = byId("res-tip");
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

  function buildMap() {
    var html = "";
    html += '<div class="res-core" data-core="1" title="返回华夏史脉">' +
      '<div class="core-seal">史</div><div class="core-label">华夏史脉</div></div>';
    D.categories.forEach(function (c) {
      html += '<div class="res-cluster-label" data-cat="' + c.id + '" style="left:' + c._x + 'px;top:' + c._y + 'px">' +
        '<div class="cl-cn">' + c.name + '</div><div class="cl-en">' + c.en + '</div></div>';
    });
    D.items.forEach(function (it) {
      var p = pos[it.id], c = catById[it.cat];
      html += '<div class="res-node tier' + it.tier + '" data-id="' + it.id + '" ' +
        'style="left:' + p.x + 'px;top:' + p.y + 'px;--nc:' + c.color + '">' +
        (favs[it.id] ? '<span class="fav-mark">★</span>' : '') +
        '<span class="node-name">' + esc(it.name) + '</span></div>';
    });
    nodesEl.innerHTML = html;

    // SVG 连线层
    var s = '<g id="res-svg-inner">';
    [105, 205, 305].forEach(function (r) {
      s += '<circle cx="' + CX + '" cy="' + CY + '" r="' + r + '" fill="none" stroke="var(--border)" stroke-width="1" stroke-dasharray="3 7" opacity=".55"/>';
    });
    var hull = CLUSTERS.map(function (c, i) { return (i ? "L" : "M") + c.x + " " + c.y; }).join(" ") + " Z";
    s += '<path d="' + hull + '" fill="none" stroke="var(--border-strong)" stroke-width="1" opacity=".28" stroke-dasharray="5 9"/>';
    D.categories.forEach(function (c) {
      s += '<line x1="' + CX + '" y1="' + CY + '" x2="' + c._x + '" y2="' + c._y + '" stroke="' + c.color + '" stroke-width="1" opacity=".22"/>';
      D.items.filter(function (it) { return it.cat === c.id; }).forEach(function (it) {
        var p = pos[it.id];
        s += '<line class="res-link" data-cat="' + c.id + '" data-id="' + it.id + '" x1="' + c._x + '" y1="' + c._y + '" x2="' + p.x + '" y2="' + p.y + '" stroke="' + c.color + '" stroke-width="1" opacity=".28"/>';
      });
    });
    s += '<g id="res-route-path"></g></g>';
    svg.innerHTML = s;
    svg.setAttribute("viewBox", "0 0 " + stage.clientWidth + " " + stage.clientHeight);
    applyMapState();
  }

  function applyMapState() {
    var tr = "translate(" + state.tx + "px," + state.ty + "px) scale(" + state.k + ")";
    nodesEl.style.transform = tr;
    var g = byId("res-svg-inner");
    if (g) g.setAttribute("transform", "translate(" + state.tx + "," + state.ty + ") scale(" + state.k + ")");
  }

  function fitView() {
    state.fit = Math.min(stage.clientWidth / W, stage.clientHeight / H) * .96;
    state.tk = state.fit;
    state.ttx = (stage.clientWidth - W * state.fit) / 2;
    state.tty = (stage.clientHeight - H * state.fit) / 2;
  }

  function tick() {
    var dk = state.tk - state.k, dx = state.ttx - state.tx, dy = state.tty - state.ty;
    if (Math.abs(dk) > .0002 || Math.abs(dx) > .05 || Math.abs(dy) > .05) {
      state.k += dk * .18; state.tx += dx * .18; state.ty += dy * .18;
      applyMapState();
    }
    var label = byId("res-scale");
    if (label) label.textContent = state.tk > state.fit * 1.9 ? "细节视野 ×" + (state.tk / state.fit).toFixed(1) : "星图全览";
    requestAnimationFrame(tick);
  }

  function focusPoint(x, y, k) {
    state.tk = k || state.fit * 2.3;
    state.ttx = stage.clientWidth / 2 - x * state.tk;
    state.tty = stage.clientHeight / 2 - y * state.tk;
  }
  function focusItem(id, openDrawer) {
    var p = pos[id]; if (!p) return;
    state.focusId = id;
    highlightNodes();
    focusPoint(p.x, p.y, Math.max(state.tk, state.fit * 2.2));
    if (openDrawer) openDetail(id);
  }

  function highlightNodes() {
    var q = state.query.trim().toLowerCase();
    var routeIds = state.activeRoute ? D.routes.filter(function (r) { return r.id === state.activeRoute; })[0].steps : null;
    nodesEl.querySelectorAll(".res-node").forEach(function (el) {
      var id = el.getAttribute("data-id"), it = itemById[id];
      var match = !q || (it.name + it.en + it.brief + it.tags.join("") + catById[it.cat].name).toLowerCase().indexOf(q) >= 0;
      var catOk = state.visibleCats[it.cat];
      el.classList.toggle("dim", !match || !catOk || (routeIds && routeIds.indexOf(id) < 0));
      el.classList.toggle("focus", id === state.focusId);
      el.classList.toggle("on-route", !!(routeIds && routeIds.indexOf(id) >= 0));
      var favEl = el.querySelector(".fav-mark");
      if (favs[id] && !favEl) el.insertAdjacentHTML("afterbegin", '<span class="fav-mark">★</span>');
      if (!favs[id] && favEl) favEl.remove();
    });
    svg.querySelectorAll(".res-link").forEach(function (ln) {
      ln.setAttribute("opacity", (state.visibleCats[ln.getAttribute("data-cat")] ? .28 : .04));
    });
    nodesEl.querySelectorAll(".res-cluster-label").forEach(function (el) {
      el.style.opacity = state.visibleCats[el.getAttribute("data-cat")] ? "1" : ".18";
    });
  }

  /* ---------- 治学路线 ---------- */
  function renderRoutes() {
    var bar = byId("res-route-bar");
    bar.innerHTML = D.routes.map(function (r, i) {
      return '<button class="res-route-chip' + (state.activeRoute === r.id ? ' active' : '') + '" data-route="' + r.id + '">' +
        '<div class="rc-top"><span class="rc-num">0' + (i + 1) + '</span><span class="rc-name">' + r.name + '</span><span class="rc-en">' + r.en + '</span></div>' +
        '<div class="rc-desc">' + r.desc + '</div></button>';
    }).join("");
    bar.querySelectorAll(".res-route-chip").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-route");
        activateRoute(state.activeRoute === id ? null : id);
      });
    });
  }
  function activateRoute(id) {
    if (id && state.mode !== "map") switchMode("map");
    state.activeRoute = id;
    renderRoutes();
    var detail = byId("res-route-detail");
    var gp = byId("res-route-path");
    if (!id) {
      detail.classList.add("hidden");
      gp.innerHTML = "";
      state.focusId = null;
      highlightNodes();
      fitView();
      return;
    }
    var r = D.routes.filter(function (x) { return x.id === id; })[0];
    var coords = r.steps.map(function (sid) { return pos[sid]; }).filter(Boolean);
    var minX = Math.min.apply(null, coords.map(function (p) { return p.x; }));
    var maxX = Math.max.apply(null, coords.map(function (p) { return p.x; }));
    var minY = Math.min.apply(null, coords.map(function (p) { return p.y; }));
    var maxY = Math.max.apply(null, coords.map(function (p) { return p.y; }));
    var k = Math.min(stage.clientWidth / (maxX - minX + 260), stage.clientHeight / (maxY - minY + 220), state.fit * 2.1);
    k = Math.max(k, state.fit);
    state.tk = k;
    state.ttx = stage.clientWidth / 2 - (minX + maxX) / 2 * k;
    state.tty = stage.clientHeight / 2 - (minY + maxY) / 2 * k;

    var d = coords.map(function (p, i) { return (i ? "L" : "M") + p.x + " " + p.y; }).join(" ");
    gp.innerHTML = '<path d="' + d + '" fill="none" stroke="var(--gold)" stroke-width="2.2" opacity=".8" stroke-dasharray="7 6" class="route-flow"/>' +
      '<path d="' + d + '" fill="none" stroke="var(--gold)" stroke-width="8" opacity=".1"/>';
    if (!document.getElementById("route-flow-style")) {
      var st = document.createElement("style");
      st.id = "route-flow-style";
      st.textContent = "@keyframes routeDash{to{stroke-dashoffset:-26}}.route-flow{animation:routeDash 1.1s linear infinite}";
      document.head.appendChild(st);
    }
    detail.innerHTML = '<div class="rd-head"><h3>' + r.name + '</h3><span>' + r.en + '</span><p>' + r.desc + '</p></div>' +
      '<div class="res-steps">' + r.steps.map(function (sid, i) {
        var it = itemById[sid], c = catById[it.cat];
        return (i ? '<span class="res-step-arrow">→</span>' : '') +
          '<div class="res-step" data-step="' + sid + '"><span class="st-num">0' + (i + 1) + '</span>' +
          '<span class="st-name" style="color:' + c.color + '">' + esc(it.name) + '</span>' +
          '<span class="st-cat">' + c.name + '</span></div>';
      }).join("") + '</div>';
    detail.classList.remove("hidden");
    detail.querySelectorAll(".res-step").forEach(function (el) {
      el.addEventListener("click", function () { focusItem(el.getAttribute("data-step"), true); });
    });
    highlightNodes();
  }

  /* ---------- 图例 ---------- */
  function renderLegend() {
    var el = byId("res-legend");
    el.innerHTML = D.categories.map(function (c) {
      return '<span class="lg" data-cat="' + c.id + '" style="color:' + c.color + '"><i class="dot" style="background:' + c.color + '"></i>' +
        '<span style="color:var(--text-sub)">' + c.name + '</span></span>';
    }).join("") + '<span class="legend-tip">大星＝镇阁之宝 · 中星＝推荐 · 小星＝补充</span>';
    el.querySelectorAll(".lg").forEach(function (lg) {
      lg.addEventListener("click", function () {
        var cid = lg.getAttribute("data-cat");
        state.visibleCats[cid] = !state.visibleCats[cid];
        lg.classList.toggle("off", !state.visibleCats[cid]);
        highlightNodes();
      });
    });
  }

  /* ---------- 书目视图 ---------- */
  function renderCats() {
    var el = byId("res-cat-chips");
    var cats = ["全部"].concat(D.categories.map(function (c) { return c.name; }));
    el.innerHTML = cats.map(function (name) {
      return '<button class="chip' + (state.cat === name ? ' active' : '') + '" data-cat="' + name + '">' + name + '</button>';
    }).join("");
    el.querySelectorAll(".chip").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.cat = btn.getAttribute("data-cat");
        renderCats(); renderList();
      });
    });
    ["btn-free", "btn-fav", "btn-tier3"].forEach(function (id) {
      var b = byId(id); if (b) b.classList.toggle("active", false);
    });
    byId("btn-free").classList.toggle("active", state.onlyFree);
    byId("btn-fav").classList.toggle("active", state.onlyFav);
    byId("btn-tier3").classList.toggle("active", state.onlyTop);
  }
  function filteredItems() {
    var q = state.query.trim().toLowerCase();
    return D.items.filter(function (it) {
      var c = catById[it.cat];
      if (state.cat !== "全部" && c.name !== state.cat) return false;
      if (state.onlyFree && !isFree(it)) return false;
      if (state.onlyFav && !favs[it.id]) return false;
      if (state.onlyTop && it.tier < 3) return false;
      if (q && (it.name + it.en + it.brief + it.why + it.tags.join("") + c.name).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function renderList() {
    var list = filteredItems();
    byId("res-list-count").textContent = list.length;
    var intro = byId("res-category-intro");
    if (state.cat === "全部") {
      intro.innerHTML = '<i class="ci-dot" style="background:var(--gold)"></i><b>全阁书目</b><span>按治学次序编排，共 ' + D.items.length + ' 处典藏；点卡片查看推荐理由与直达入口。</span>';
    } else {
      var c = D.categories.filter(function (x) { return x.name === state.cat; })[0];
      intro.innerHTML = '<i class="ci-dot" style="background:' + c.color + '"></i><b>' + c.name + ' · ' + c.en + '</b><span>' + c.desc + '</span>';
    }
    var grid = byId("res-grid");
    if (!list.length) { grid.innerHTML = '<div class="res-empty">此筛选下暂无典藏 · 试试放宽条件</div>'; return; }
    grid.innerHTML = list.map(function (it, i) {
      var c = catById[it.cat];
      return '<article class="res-card" data-id="' + it.id + '" style="--cc:' + c.color + '">' +
        '<div class="res-card-top"><span class="res-card-idx">' + (i + 1 < 10 ? "0" : "") + (i + 1) + '</span>' +
        '<span class="res-card-cat">' + c.name + '</span>' +
        '<span class="res-card-access">' + esc(it.access) + '</span></div>' +
        '<h3>' + esc(it.name) + '</h3><div class="rc-en">' + esc(it.en) + '</div>' +
        '<p class="rc-brief">' + esc(it.brief) + '</p>' +
        '<div class="res-card-foot">' + it.tags.map(function (t) { return '<span class="res-tag">' + esc(t) + '</span>'; }).join("") +
        '<div class="res-card-actions">' +
        '<button class="res-card-fav' + (favs[it.id] ? ' on' : '') + '" data-fav="' + it.id + '" title="收藏">' + (favs[it.id] ? '★' : '☆') + '</button>' +
        '<a class="res-card-go" href="' + esc(it.url) + '" target="_blank" rel="noopener noreferrer" data-go>前往 ↗</a></div></div></article>';
    }).join("");
    grid.querySelectorAll(".res-card").forEach(function (card) {
      card.addEventListener("click", function (ev) {
        if (ev.target.closest("[data-go]") || ev.target.closest("[data-fav]")) return;
        openDetail(card.getAttribute("data-id"));
      });
    });
    grid.querySelectorAll("[data-fav]").forEach(function (btn) {
      btn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        toggleFav(btn.getAttribute("data-fav"));
        renderList(); highlightNodes();
      });
    });
  }

  /* ---------- 详情抽屉 ---------- */
  var drawer = byId("res-drawer");
  function openDetail(id) {
    var it = itemById[id]; if (!it) return;
    var c = catById[it.cat];
    var tierName = it.tier === 3 ? "镇阁之宝" : (it.tier === 2 ? "推荐典藏" : "补充索引");
    var related = D.items.filter(function (x) { return x.cat === it.cat && x.id !== id; }).slice(0, 3);
    var html = '<div class="rd-cat" style="--dc:' + c.color + '"><i></i>' + c.name + ' · ' + c.en + '</div>' +
      '<h3 class="rd-title">' + esc(it.name) + '</h3>' +
      '<div class="rd-en">' + esc(it.en) + '</div>' +
      '<div class="rd-meta"><span class="rd-pill access">' + esc(it.access) + '</span>' +
      '<span class="rd-pill">' + tierName + '</span><span class="rd-pill">' + (favs[id] ? '★ 已收藏' : '☆ 未收藏') + '</span></div>' +
      '<div class="rd-lead">' + esc(it.brief) + '</div>' +
      '<div class="rd-block"><h4>推荐理由</h4><p>' + esc(it.why) + '</p></div>' +
      '<div class="rd-block"><h4>使用贴士</h4><p>' + esc(it.tip) + '</p></div>' +
      '<div class="rd-tags">' + it.tags.map(function (t) { return '<span class="res-tag">' + esc(t) + '</span>'; }).join("") + '</div>' +
      '<div class="rd-url">' + esc(it.url) + '</div>' +
      '<div class="rd-actions">' +
      '<a class="btn-gold" href="' + esc(it.url) + '" target="_blank" rel="noopener noreferrer">直达原站 ↗</a>' +
      '<button class="btn-ghost" data-dact="copy">复制链接</button>' +
      '<button class="btn-ghost" data-dact="fav">' + (favs[id] ? '★ 取消收藏' : '☆ 加入收藏') + '</button>' +
      '<button class="btn-ghost" data-dact="broken">报失效</button></div>' +
      (related.length ? '<div class="rd-block" style="margin-top:24px"><h4>同类典藏</h4><div class="res-steps" style="margin-top:8px">' +
        related.map(function (r) { return '<div class="res-step" data-rel="' + r.id + '"><span class="st-name">' + esc(r.name) + '</span></div>'; }).join("") +
        '</div></div>' : '') +
      '<div class="rd-mini-note">本页仅提供外链聚合，不托管目标站内容；若链接变更，可用「报失效」生成反馈邮件。</div>';
    byId("res-drawer-content").innerHTML = html;
    drawer.classList.remove("hidden");
    var dc = drawer.querySelector("[data-dact=copy]");
    dc.addEventListener("click", function () {
      var ok = function () { dc.textContent = "已复制 ✓"; setTimeout(function () { dc.textContent = "复制链接"; }, 1600); };
      if (navigator.clipboard) navigator.clipboard.writeText(it.url).then(ok, ok);
      else ok();
    });
    drawer.querySelector("[data-dact=fav]").addEventListener("click", function () {
      toggleFav(id); openDetail(id); renderList(); highlightNodes();
    });
    drawer.querySelector("[data-dact=broken]").addEventListener("click", function () {
      var subject = encodeURIComponent("[文脉藏阁] 链接失效反馈：" + it.name);
      var body = encodeURIComponent("资源名称：" + it.name + "\n当前链接：" + it.url + "\n问题说明：\n");
      window.location.href = "mailto:?subject=" + subject + "&body=" + body;
    });
    drawer.querySelectorAll("[data-rel]").forEach(function (el) {
      el.addEventListener("click", function () { openDetail(el.getAttribute("data-rel")); });
    });
  }
  function closeDetail() { drawer.classList.add("hidden"); }
  function toggleFav(id) {
    favs[id] = !favs[id]; saveFavs();
  }

  /* ---------- 搜索 ---------- */
  function initSearch() {
    var input = byId("res-search"), box = byId("res-search-results");
    function renderSuggest() {
      var q = input.value.trim().toLowerCase();
      if (!q) { box.classList.add("hidden"); state.query = ""; onQuery(); return; }
      state.query = q; onQuery();
      var hits = D.items.filter(function (it) {
        return (it.name + it.en + it.brief + it.tags.join("") + catById[it.cat].name).toLowerCase().indexOf(q) >= 0;
      }).slice(0, 8);
      box.innerHTML = hits.length
        ? hits.map(function (it) {
            return '<div class="search-item" data-hit="' + it.id + '"><span class="si-name">' + esc(it.name) + '</span>' +
              '<span class="si-cat">' + catById[it.cat].name + '</span></div>';
          }).join("")
        : '<div class="search-empty">未找到相关典藏</div>';
      box.classList.remove("hidden");
      box.querySelectorAll("[data-hit]").forEach(function (el) {
        el.addEventListener("click", function () {
          var id = el.getAttribute("data-hit");
          box.classList.add("hidden");
          if (state.mode === "map") focusItem(id, true);
          else openDetail(id);
        });
      });
    }
    input.addEventListener("input", renderSuggest);
    input.addEventListener("focus", function () { if (input.value.trim()) renderSuggest(); });
    document.addEventListener("click", function (ev) {
      if (!ev.target.closest(".search-box")) box.classList.add("hidden");
    });
  }
  function onQuery() {
    if (state.mode === "map") highlightNodes();
    else renderList();
  }

  /* ---------- 视图切换 ---------- */
  function switchMode(mode) {
    state.mode = mode;
    document.querySelectorAll(".res-tabs .tab").forEach(function (t) {
      t.classList.toggle("active", t.getAttribute("data-mode") === mode);
    });
    byId("mode-map").classList.toggle("hidden", mode !== "map");
    byId("mode-list").classList.toggle("hidden", mode !== "list");
    if (mode === "map" && state.query) highlightNodes();
    if (mode === "list") renderList();
  }

  /* ---------- 星图交互 ---------- */
  function initMapEvents() {
    stage.addEventListener("wheel", function (ev) {
      ev.preventDefault();
      var rect = stage.getBoundingClientRect();
      var mx = ev.clientX - rect.left, my = ev.clientY - rect.top;
      var factor = Math.exp(-ev.deltaY * .0014);
      var nk = Math.max(state.fit * .8, Math.min(state.fit * 5.2, state.tk * factor));
      state.ttx = mx - (mx - state.ttx) * (nk / state.tk);
      state.tty = my - (my - state.tty) * (nk / state.tk);
      state.tk = nk;
    }, { passive: false });

    stage.addEventListener("mousedown", function (ev) {
      if (ev.target.closest(".res-node")) return;
      state.dragging = true; state.moved = false;
      state.sx = ev.clientX; state.sy = ev.clientY;
      state.ox = state.ttx; state.oy = state.tty;
    });
    window.addEventListener("mousemove", function (ev) {
      if (!state.dragging) return;
      var dx = ev.clientX - state.sx, dy = ev.clientY - state.sy;
      if (Math.abs(dx) + Math.abs(dy) > 4) state.moved = true;
      state.ttx = state.ox + dx; state.tty = state.oy + dy;
    });
    window.addEventListener("mouseup", function () { state.dragging = false; });

    nodesEl.addEventListener("click", function (ev) {
      var core = ev.target.closest("[data-core]");
      if (core) { window.location.href = "index.html"; return; }
      var node = ev.target.closest(".res-node");
      if (node) focusItem(node.getAttribute("data-id"), true);
    });
    nodesEl.addEventListener("mousemove", function (ev) {
      var node = ev.target.closest(".res-node");
      if (!node) { tip.classList.add("hidden"); return; }
      var it = itemById[node.getAttribute("data-id")];
      var rect = stage.getBoundingClientRect();
      tip.innerHTML = '<b>' + esc(it.name) + '</b><span>' + esc(it.brief) + '</span>';
      tip.classList.remove("hidden");
      var x = ev.clientX - rect.left + 16, y = ev.clientY - rect.top - 10;
      if (x + 280 > rect.width) x = ev.clientX - rect.left - 286;
      if (y + 90 > rect.height) y = rect.height - 96;
      tip.style.left = x + "px"; tip.style.top = y + "px";
    });
    nodesEl.addEventListener("mouseleave", function () { tip.classList.add("hidden"); });

    document.querySelectorAll(".res-map-ctrl [data-act]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var act = btn.getAttribute("data-act");
        if (act === "reset") { state.activeRoute = null; renderRoutes(); byId("res-route-detail").classList.add("hidden"); byId("res-route-path").innerHTML = ""; state.focusId = null; highlightNodes(); fitView(); }
        else {
          var nk = act === "in" ? state.tk * 1.35 : state.tk / 1.35;
          nk = Math.max(state.fit * .8, Math.min(state.fit * 5.2, nk));
          var cx = stage.clientWidth / 2, cy = stage.clientHeight / 2;
          state.ttx = cx - (cx - state.ttx) * (nk / state.tk);
          state.tty = cy - (cy - state.tty) * (nk / state.tk);
          state.tk = nk;
        }
      });
    });
    byId("btn-random").addEventListener("click", function () {
      var pool = D.items.filter(function (it) { return state.visibleCats[it.cat]; });
      var it = pool[Math.floor(Math.random() * pool.length)];
      if (it) focusItem(it.id, true);
    });
    byId("btn-reset-map").addEventListener("click", function () {
      state.activeRoute = null; renderRoutes();
      byId("res-route-detail").classList.add("hidden");
      byId("res-route-path").innerHTML = "";
      state.focusId = null; highlightNodes(); fitView();
    });
  }

  /* ---------- 初始化 ---------- */
  function init() {
    byId("rs-count").textContent = D.items.length;
    var heroCount = byId("rs-hero-count");
    if (heroCount) heroCount.textContent = D.items.length;
    initTheme(); drawStars(); animStars();
    buildMap(); fitView(); state.k = state.tk; state.tx = state.ttx; state.ty = state.tty;
    applyMapState(); highlightNodes();
    renderRoutes(); renderLegend(); renderCats(); renderList();
    initMapEvents(); initSearch();

    document.querySelectorAll(".res-tabs .tab").forEach(function (t) {
      t.addEventListener("click", function () { switchMode(t.getAttribute("data-mode")); });
    });
    byId("btn-free").addEventListener("click", function () { state.onlyFree = !state.onlyFree; renderCats(); renderList(); });
    byId("btn-fav").addEventListener("click", function () { state.onlyFav = !state.onlyFav; renderCats(); renderList(); });
    byId("btn-tier3").addEventListener("click", function () { state.onlyTop = !state.onlyTop; renderCats(); renderList(); });
    drawer.querySelectorAll("[data-close]").forEach(function (el) { el.addEventListener("click", closeDetail); });
    var brand = byId("back-home");
    if (brand) brand.addEventListener("click", function () { window.location.href = "index.html"; });

    document.addEventListener("keydown", function (ev) {
      var tag = (ev.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea") { if (ev.key === "Escape") ev.target.blur(); return; }
      if (ev.key === "/") { ev.preventDefault(); byId("res-search").focus(); }
      else if (ev.key === "Escape") { closeDetail(); byId("res-search-results").classList.add("hidden"); }
      else if (ev.key === "Tab") { ev.preventDefault(); switchMode(state.mode === "map" ? "list" : "map"); }
      else if (ev.key === "0") { window.location.href = "index.html"; }
    });
    window.addEventListener("resize", function () {
      drawStars();
      svg.setAttribute("viewBox", "0 0 " + stage.clientWidth + " " + stage.clientHeight);
      fitView();
    });
    requestAnimationFrame(tick);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
