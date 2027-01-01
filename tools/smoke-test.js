#!/usr/bin/env node
/**
 * 无头浏览器冒烟测试（不依赖 CDP 端口）。
 * 逐个加载五个页面，检查脚本零异常、关键全局与 DOM 注册；
 * 对「人物行迹」额外驱动动画帧，验证行迹推进与全人物切换。
 *
 * 用法：node tools/smoke-test.js
 */
var fs = require("fs");
var os = require("os");
var path = require("path");
var cp = require("child_process");

var SRC = path.resolve(__dirname, "..");
var PAGES = ["index.html", "resources.html", "causality.html", "geo.html", "journey.html"];

function findBrowser() {
  var candidates = [
    process.env.EDGE_PATH, process.env.CHROME_PATH,
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "/usr/bin/chromium", "/usr/bin/google-chrome",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
  ].filter(Boolean);
  for (var i = 0; i < candidates.length; i++) {
    if (fs.existsSync(candidates[i])) return candidates[i];
  }
  var commands = ["google-chrome-stable", "google-chrome", "chromium", "chromium-browser", "msedge"];
  for (var j = 0; j < commands.length; j++) {
    try {
      var probe = cp.spawnSync(commands[j], ["--version"], { encoding: "utf8", timeout: 3000 });
      if (probe && probe.status === 0) return commands[j];
    } catch (e) {}
  }
  return null;
}

function fileUrl(p) {
  return "file:///" + encodeURI(p.replace(/\\/g, "/"));
}

function earlyScript() {
  return [
    "<script>",
    "window.__SMOKE_ERRS=[];",
    "window.addEventListener('error',function(e){window.__SMOKE_ERRS.push('ERR:'+(e.message||e.error||'error')+' @ '+(e.filename||'').split('/').pop()+':'+(e.lineno||''));});",
    "window.addEventListener('unhandledrejection',function(e){window.__SMOKE_ERRS.push('REJ:'+String(e.reason).slice(0,200));});",
    "(function(){var q=[],tick=0;window.requestAnimationFrame=function(cb){q.push(cb);return q.length;};",
    "setInterval(function(){var cur=q.splice(0);tick+=16;for(var i=0;i<cur.length;i++){try{cur[i](tick);}catch(e){window.__SMOKE_ERRS.push('RAF:'+e.message);}}},5);})();",
    "</script>"
  ].join("\n");
}

function tailScript(page) {
  var checks = {
    "index.html": [
      "out.push('DOM_CARDS=' + (document.getElementById('home-cards') ? document.getElementById('home-cards').children.length : -1));",
      "out.push('MENU_KBD=' + Array.prototype.map.call(document.querySelectorAll('nav.tabs .tab'),function(t){var k=t.querySelector('.tab-kbd');return k?k.textContent:'-';}).join(','));",
      "['1','2','3','4','5'].forEach(function(k){document.dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true})); var a=document.querySelector('.tab.active'); out.push('KEY_'+k+'=' + (a?a.getAttribute('data-view'):'-'));});",
      "(function(){var i=document.getElementById('global-search'),b=document.getElementById('search-results');",
      "  i.value='李白'; i.dispatchEvent(new Event('input',{bubbles:true}));",
      "  var items=b.querySelectorAll('.search-item'); out.push('SEARCH_LI=' + items.length);",
      "  out.push('HAS_LIBAI=' + (b.querySelector('[data-hub-url=\"journey.html#libai\"]') ? 1 : 0));",
      "  var first=items[0]; out.push('ANCHOR=' + (first ? first.tagName : '-'));",
      "  if(first){var r=first.getBoundingClientRect(); var hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);",
      "    out.push('DROP_HIT=' + (hit && hit.closest('.search-item')===first ? 'OK' : 'BLOCKED:'+(hit?hit.className:'none')));}",
      "  i.value='赤壁之战'; i.dispatchEvent(new Event('input',{bubbles:true}));",
      "  var ev=b.querySelector('[data-hub-url*=\"event:\"]'); out.push('EVENT_URL=' + (ev?ev.getAttribute('data-hub-url'):'-'));",
      "  if(ev){ev.click(); var d=document.getElementById('drawer'); var t=d.querySelector('.dw-title');",
      "    out.push('EVENT_OPEN=' + (!d.classList.contains('hidden') && t && t.textContent==='赤壁之战' ? 'OK' : 'FAIL'));}",
      "  i.value='引狼入室'; i.dispatchEvent(new Event('input',{bubbles:true}));",
      "  var idiom=Array.prototype.filter.call(b.querySelectorAll('[data-hub-url*=\"event:\"]'),function(x){return x.querySelector('.si-name') && x.querySelector('.si-name').textContent==='引狼入室';})[0];",
      "  out.push('IDIOM=' + (idiom?idiom.querySelector('.si-name').textContent:'-'));",
      "  if(idiom){idiom.click(); var it=document.getElementById('drawer-content').querySelector('.dw-title');",
      "    out.push('IDIOM_OPEN=' + (it && it.textContent==='董卓入京' ? 'OK' : 'FAIL'));}",
      "  if(window.HistoryApp && window.HistoryApp.openReader){ var rok=window.HistoryApp.openReader('minguo','沁园春·雪'); var rt=document.querySelector('.rd-title'); out.push('READER_OPEN=' + (rok && rt && rt.textContent==='沁园春·雪' ? 'OK' : 'FAIL')); }",
      "  if(window.NavHub){ window.NavHub.open('李白'); out.push('HUB_LI=' + document.querySelectorAll('#nh-list .nh-item').length); window.NavHub.close(); }",
      "})();"
    ].join("\n"),
    "journey.html": [
      "(function(){var i=document.getElementById('jr-search'),b=document.getElementById('jr-search-results');",
      "  i.value='李白'; i.dispatchEvent(new Event('input',{bubbles:true}));",
      "  out.push('SEARCH_LI=' + b.querySelectorAll('.sr-item').length);",
      "})();",
      "(function(){var A=window.JourneyApp; if(!A) return; A.select('libai');",
      "  var c=document.querySelectorAll('#jr-works-list .jr-work-chip'); out.push('WORKS_CHIPS=' + c.length);",
      "  out.push('WORKS_READ=' + document.querySelectorAll('#jr-works-list .jr-work-read').length);",
      "  if(c[1]){ c[1].click(); out.push('WORK_OPEN=' + ((document.querySelector('.jr-work-head b')||{}).textContent==='《将进酒》' ? 'OK' : 'FAIL')); }",
      "  A.select('x'); })();"
    ].join("\n"),
    "resources.html": "out.push('DOM_CARDS=' + (document.getElementById('res-grid') ? document.getElementById('res-grid').children.length : -1));",
    "causality.html": "out.push('DOM_EVENTS=' + (document.getElementById('cs-hero-events') ? document.getElementById('cs-hero-events').textContent.trim().slice(0,40) : 'MISSING'));",
    "geo.html": "out.push('DOM_EVENTS=' + (document.getElementById('ge-ev-count') ? document.getElementById('ge-ev-count').textContent.trim().slice(0,40) : 'MISSING'));"
  };
  var journey = page === "journey.html";
  var body = [
    "<script>",
    "setTimeout(function(){",
    "  var out=[];",
    "  function finish(){",
    "    out.push('ERRS=' + (window.__SMOKE_ERRS||[]).join(' ;; '));",
    "    var p=document.createElement('pre'); p.id='SMOKE_RESULT'; p.textContent=out.filter(Boolean).join('\\n'); document.body.appendChild(p);",
    "  }",
    "  out.push('GLOBALS=' + ['NavHub','NAV_INDEX','CausalityDeep','GeoDeep','JourneyApp','JourneyAlt'].filter(function(k){return !!window[k];}).join(','));",
    checks[page] || "",
    journey ? [
      "  var A=window.JourneyApp;",
      "  if(!A){ out.push('JOURNEY_MISSING=1'); finish(); } else {",
      "    out.push('FIGS=' + A.figures.length);",
      "    var selErr=0;",
      "    A.figures.forEach(function(f){ try{ A.select(f.id); }catch(e){ selErr++; out.push('SELECT_ERR:'+f.id+':'+e.message); } });",
      "    out.push('SELECT_ERRS=' + selErr);",
      "    A.select('kongzi'); A.play();",
      "    var n=0, offs=[], states={}, years={};",
      "    var iv=setInterval(function(){",
      "      var s=A.state, d=document.getElementById('jr-done');",
      "      offs.push(d ? String(d.getAttribute('stroke-dashoffset')) : '-');",
      "      states[s.k+':'+s.phase]=1;",
      "      years[document.getElementById('jr-now-year').textContent]=1;",
      "      if(++n>=160 || (window.__SMOKE_ERRS&&window.__SMOKE_ERRS.length>0)){",
      "        clearInterval(iv);",
      "        out.push('DASH_FIRST=' + offs[0]);",
      "        out.push('DASH_LAST=' + offs[offs.length-1]);",
      "        out.push('STATES=' + Object.keys(states).join(','));",
      "        out.push('YEARS=' + Object.keys(years).length);",
      "        finish();",
      "      }",
      "    },10);",
      "  }"
    ].join("\n") : "  finish();",
    "},300);",
    "</script>"
  ].filter(Boolean).join("\n");
  return body;
}

function makeProbe(page) {
  var html = fs.readFileSync(path.join(SRC, page), "utf8");
  // 隔离第三方 CDN（腾讯地图 GL JS / 访问统计），冒烟测试只验证本地代码与离线降级
  html = html.replace(/<script[^>]+src="https?:\/\/[^"]+"[^>]*><\/script>/gi, "");
  html = html.replace(/<script\b/, earlyScript() + "\n<script");
  html = html.replace(/<\/body>/i, tailScript(page) + "\n</body>");
  // 探针放在页面同目录，保证 file:// 下脚本同源，能拿到完整错误信息
  var out = path.join(SRC, ".smoke-" + page);
  fs.writeFileSync(out, html, "utf8");
  return out;
}

function runPage(browser, page) {
  var file = makeProbe(page);
  var r;
  try {
    r = cp.spawnSync(browser, [
      "--headless=new", "--disable-gpu", "--no-first-run", "--no-sandbox",
      "--allow-file-access-from-files", "--virtual-time-budget=20000", "--dump-dom", fileUrl(file)
    ], { encoding: "utf8", timeout: 60000, maxBuffer: 20 * 1024 * 1024 });
  } finally {
    try { fs.unlinkSync(file); } catch (e) {}
  }
  var dom = r.stdout || "";
  var m = dom.match(/<pre id="SMOKE_RESULT">([\s\S]*?)<\/pre>/);
  if (!m) return { ok: false, detail: "未产出探针结果" + (r.stderr ? " | " + r.stderr.trim().slice(0, 200) : "") };
  var raw = m[1].replace(/&lt;/g, "<").replace(/&amp;/g, "&").replace(/\r/g, "");
  var kv = {};
  raw.split("\n").forEach(function (line) {
    var i = line.indexOf("=");
    if (i > 0) kv[line.slice(0, i)] = line.slice(i + 1).trim();
  });
  var errs = kv.ERRS || "";
  var need = page === "journey.html" ? ["NavHub", "NAV_INDEX", "JourneyApp", "JourneyAlt"]
    : page === "causality.html" ? ["NavHub", "NAV_INDEX", "CausalityDeep"]
    : page === "geo.html" ? ["NavHub", "NAV_INDEX", "GeoDeep"]
    : ["NavHub", "NAV_INDEX"];
  var missing = need.filter(function (g) { return (kv.GLOBALS || "").indexOf(g) < 0; });
  var reasons = [];
  if (errs) reasons.push("脚本异常: " + errs);
  if (missing.length) reasons.push("缺少全局: " + missing.join(","));
  if (page === "journey.html") {
    if (Number(kv.FIGS) < 100) reasons.push("人物数异常: " + kv.FIGS);
    if (Number(kv.SELECT_ERRS) > 0) reasons.push("人物切换异常: " + kv.SELECT_ERRS);
    if (Number(kv.WORKS_CHIPS) <= 0) reasons.push("作品 chips 未渲染: " + kv.WORKS_CHIPS);
    if (Number(kv.WORKS_READ) <= 0) reasons.push("作品全文链接未渲染: " + kv.WORKS_READ);
    if (kv.WORK_OPEN !== "OK") reasons.push("作品卡未展开: " + kv.WORK_OPEN);
    if ((kv.DASH_FIRST || "-") === (kv.DASH_LAST || "")) reasons.push("行迹未推进: " + kv.DASH_FIRST);
    if ((kv.STATES || "").split(",").length < 2) reasons.push("动画状态未切换: " + kv.STATES);
  } else if (page === "index.html" || page === "resources.html") {
    if (Number(kv.DOM_CARDS) <= 0) reasons.push("列表未渲染: " + kv.DOM_CARDS);
  }
  if (kv.MENU_KBD !== undefined) {
    if (kv.MENU_KBD !== "1,2,3,4,5,6,7,8,9") reasons.push("菜单快捷键角标不全: " + kv.MENU_KBD);
    var expectViews = ["home", "timeline", "network", "culture", "review"];
    expectViews.forEach(function (v, i) {
      if (kv["KEY_" + (i + 1)] !== v) reasons.push("快捷键 " + (i + 1) + " 未切换到 " + v + ": " + kv["KEY_" + (i + 1)]);
    });
  }
  if (kv.SEARCH_LI !== undefined && Number(kv.SEARCH_LI) <= 0) reasons.push("人名搜索失败: 李白");
  if (kv.HAS_LIBAI !== undefined && Number(kv.HAS_LIBAI) <= 0) reasons.push("人名搜索未定位行迹人物: 李白");
  if (kv.DROP_HIT !== undefined && kv.DROP_HIT !== "OK") reasons.push("搜索下拉被遮挡: " + kv.DROP_HIT);
  if (kv.EVENT_URL !== undefined && kv.EVENT_URL.indexOf("sanguo-015") < 0) reasons.push("事件搜索缺失: 赤壁之战");
  if (kv.EVENT_OPEN !== undefined && kv.EVENT_OPEN !== "OK") reasons.push("事件搜索未定位抽屉: 赤壁之战");
  if (kv.ANCHOR !== undefined && kv.ANCHOR !== "A") reasons.push("搜索结果不是原生链接: " + kv.ANCHOR);
  if (kv.IDIOM !== undefined && kv.IDIOM !== "引狼入室") reasons.push("成语搜索失败: 引狼入室");
  if (kv.IDIOM_OPEN !== undefined && kv.IDIOM_OPEN !== "OK") reasons.push("成语搜索未定位事件: 引狼入室");
  if (kv.HUB_LI !== undefined && Number(kv.HUB_LI) <= 0) reasons.push("命令面板搜索失败: 李白");
  if (kv.READER_OPEN !== undefined && kv.READER_OPEN !== "OK") reasons.push("作品全文阅读器未打开: " + kv.READER_OPEN);
  return {
    ok: reasons.length === 0,
    detail: reasons.length ? reasons.join(" | ") + "\n      [probe] " + raw.replace(/\n/g, " / ").slice(0, 400)
      : "globals=" + kv.GLOBALS + (page === "journey.html" ? "  figs=" + kv.FIGS + "  dash=" + kv.DASH_FIRST + "→" + kv.DASH_LAST + "  states=" + kv.STATES : "  " + (kv.DOM_CARDS || kv.DOM_EVENTS || ""))
  };
}

var browser = findBrowser();
if (!browser) {
  console.error("✗ 未找到 Edge/Chrome 浏览器，无法执行冒烟测试");
  process.exit(1);
}

var failed = 0;
console.log("浏览器：" + browser);
PAGES.forEach(function (page) {
  var r = runPage(browser, page);
  console.log((r.ok ? "  ✓ " : "  ✗ ") + page + "  " + r.detail);
  if (!r.ok) failed++;
});

if (failed) {
  console.error("✗ 冒烟测试失败：" + failed + "/" + PAGES.length + " 页");
  process.exit(1);
}
console.log("✓ 冒烟测试通过：" + PAGES.length + "/" + PAGES.length + " 页（含行迹动画推进与全人物切换）");
