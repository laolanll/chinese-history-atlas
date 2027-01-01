/* ============================================================
   人物行迹 · 数据校验脚本（零依赖，Node 直接运行）
   用法：node validate.js
   校验九卷基础数据、三卷精编、地名坐标、年份顺序、生卒范围、
   史料出处、英文残留、ID 冲突与地图合规边界。
   ============================================================ */
"use strict";
var fs = require("fs");
var vm = require("vm");
var path = require("path");

var DIR = __dirname;
var FILES = [
  "geo-data.js",
  "journey-data-1.js", "journey-data-2.js", "journey-data-3.js",
  "journey-data-4.js", "journey-data-5.js", "journey-data-6.js", "journey-data-7.js",
  "journey-deep.js", "journey-deep-2.js", "journey-deep-3.js",
  "journey-phys.js",
  "works-data.js"
];

var ctx = { window: {} };
ctx.globalThis = ctx;
vm.createContext(ctx);
FILES.forEach(function (f) {
  var p = path.join(DIR, f);
  if (!fs.existsSync(p)) { console.error("缺少数据文件：" + f); process.exit(1); }
  vm.runInContext(fs.readFileSync(p, "utf8"), ctx, { filename: f });
});

var GEO = ctx.window.GEO_DATA;
var D = ctx.window.JOURNEY_DATA;
var ERAS = ctx.window.ERA_DATA;
if (fs.existsSync(path.join(DIR, "eras.js"))) vm.runInContext(fs.readFileSync(path.join(DIR, "eras.js"), "utf8"), ctx, { filename: "eras.js" });
ERAS = ctx.window.ERA_DATA;
var errs = [], warns = [];
function err(msg) { errs.push(msg); }
function warn(msg) { warns.push(msg); }

if (!GEO || !GEO.city) err("GEO_DATA.city 未加载");
if (!D || !D.figures) err("JOURNEY_DATA.figures 未加载");
if (errs.length) { console.error(errs.join("\n")); process.exit(1); }

var eraKeys = {};
if (ERAS && ERAS.packs) Object.keys(ERAS.packs).forEach(function (k) { eraKeys[k] = 1; });

var seen = {}, totalSteps = 0, deepCount = 0, deepSteps = 0, gradeA = 0, gradeB = 0;
var cityUse = {};

D.figures.forEach(function (f) {
  if (seen[f.id]) err("ID 重复：" + f.id);
  seen[f.id] = 1;
  if (!f.name || typeof f.born !== "number" || typeof f.died !== "number") err("人物基础字段缺失：" + f.id);
  if (f.born > f.died) err("生卒倒序：" + f.id + " " + f.born + "-" + f.died);
  if (eraKeys[f.era] === undefined && Object.keys(eraKeys).length) err("未知朝代：" + f.id + " era=" + f.era);
  if (!Array.isArray(f.steps) || f.steps.length < 2) err("站点不足：" + f.id);

  var prev = -1e9;
  var deep = !!(f.phases || f.source);
  if (deep) { deepCount++; if (!f.source) err("精编缺总出处：" + f.id); }
  if (deep && f.phases) {
    f.phases.forEach(function (p) {
      if (!p.name || typeof p.at !== "number" || p.at < 0 || p.at >= f.steps.length) err("阶段索引越界：" + f.id + " " + JSON.stringify(p));
    });
  }

  f.steps.forEach(function (s, i) {
    totalSteps++;
    if (deep) deepSteps++;
    var tag = f.id + " step" + i + " (" + f.name + ")";
    if (!Array.isArray(s) || (s.length !== 5 && s.length !== 6)) { err("站点字段数异常：" + tag); return; }
    if (typeof s[0] !== "number") err("年份非数字：" + tag);
    if (s[0] < prev) err("年份倒序：" + tag + " " + s[0] + " < " + prev);
    prev = s[0];
    if (s[0] < f.born - 2 || s[0] > f.died + 2) err("生卒越界：" + tag + " " + s[0] + " / " + f.born + "-" + f.died);
    if (!GEO.city[s[2]]) err("今地名无坐标：" + tag + " -> " + s[2]);
    else {
      cityUse[s[2]] = (cityUse[s[2]] || 0) + 1;
      var r = GEO.resolve(s[2]);
      var p = r.points && r.points[0];
      if (!p) err("坐标解析失败：" + tag + " -> " + s[2]);
      else if (p.lat < 17 || p.lat > 54 || p.lng < 73 || p.lng > 135) err("坐标越出境内范围：" + tag + " " + p.lat + "," + p.lng);
    }
    var modern = f.era === "minguo" || f.era === "xinzhongguo";
    if (modern && s[1] !== s[2]) warn("现代人物数据含旧称（显示层只标今地名）：" + tag + " " + s[1] + " -> " + s[2]);
    if (/^(香港|澳门|台湾)$/.test(s[2])) err("港澳台今地名须带「中国」前缀：" + tag + " -> " + s[2]);
    var txt = [s[1], s[2], s[3], s[4], s[5] || ""].join(" ");
    if (/[A-Za-z]{4,}/.test(txt)) err("正文含英文残留：" + tag + " -> " + txt.slice(0, 60));
    if (/(台湾国|香港国|澳门国|独立的台湾)/.test(txt)) err("港澳台表述不合规：" + tag);
    if (deep) {
      if (!s[5]) err("精编站缺史料出处：" + tag);
      else gradeA++;
    } else gradeB++;
  });
});

/* 山川水系合规范围 */
var PHYS = D.phys || { rivers: [], mountains: [] };
(PHYS.rivers || []).forEach(function (r) {
  (r.path || []).forEach(function (p) {
    if (p[0] < 17 || p[0] > 54 || p[1] < 73 || p[1] > 135) err("河流坐标越界：" + r.name + " " + p.join(","));
  });
});
(PHYS.mountains || []).forEach(function (m) {
  if (m.lat < 17 || m.lat > 54 || m.lng < 73 || m.lng > 135) err("名山坐标越界：" + m.name);
});

/* 页面与脚本完整性 */
["journey.html", "journey-app.js", "journey-alt.js", "journey-export.js", "nav-hub.js", "nav-index.js", "quiz-journey.js"].forEach(function (f) {
  if (!fs.existsSync(path.join(DIR, f))) err("缺少运行文件：" + f);
});

/* 人物 ↔ 作品 数据护栏 */
(function () {
  var W = ctx.window.WORKS_DATA;
  if (!W || !W.people) { err("WORKS_DATA 未加载"); return; }
  var figs = {};
  D.figures.forEach(function (f) { figs[f.id] = f; });
  var wp = 0, wn = 0, wnone = 0, wrw = 0;
  var ED = ctx.window.ERA_DATA || { packs: {} };
  Object.keys(W.people).forEach(function (pid) {
    var f = figs[pid];
    if (!f) { err("作品数据人物 id 不存在：" + pid); return; }
    var ws = W.people[pid] || [];
    if (!ws.length) { err("作品数据空列表：" + pid); return; }
    wp++;
    ws.forEach(function (w, i) {
      if (w.none) { wnone++; if (!w.d) err("无著述说明缺内容：" + pid); return; }
      wn++;
      if (!w.t || !w.k || !w.d) err("作品字段不全：" + pid + "[" + i + "]");
      if (w.t && !/^《.*》$/.test(w.t)) err("作品名须带书名号：" + pid + "[" + i + "] " + w.t);
      if (w.s != null && (w.s < 0 || w.s >= f.steps.length)) err("作品站点越界：" + pid + "[" + i + "] s=" + w.s);
      if (w.s != null && w.y != null && Math.abs(f.steps[w.s].y - w.y) > 2) warn("作品显式站点与年份相距较远：" + pid + "[" + i + "] " + w.t);
      if (w.rw) {
        var seg = String(w.rw).split("|"), rk = seg[0], rt = seg.slice(1).join("|");
        var rp = ED.packs[rk];
        if (!rp) err("作品全文引用朝代不存在：" + pid + " " + w.t + " -> " + w.rw);
        else if (!(rp.works || []).some(function (x) { return x.title === rt; })) err("作品全文引用名篇不存在：" + pid + " " + w.t + " -> " + w.rw);
        else wrw++;
      }
    });
  });
  ctx.WORK_TOTAL = { people: wp, works: wn, none: wnone, rw: wrw };
})();

/* 全史事件、年号、朝代、因果与人物主表护栏 */
require(path.join(DIR, "tools", "validate-atlas.js"))(ctx, errs, warns);

console.log("== 人物行迹数据校验 ==");
console.log("人物：" + D.figures.length + " · 站点：" + totalSteps +
  " · 精编：" + deepCount + " 人 / " + deepSteps + " 站（A 级逐站明载 " + gradeA + " 站 / B 级本传编年 " + gradeB + " 站）");
if (ctx.WORK_TOTAL) console.log("人物作品：" + ctx.WORK_TOTAL.people + " 人 / " + ctx.WORK_TOTAL.works + " 部（另有无著述说明 " + ctx.WORK_TOTAL.none + " 人 · 可读传世名篇全文 " + ctx.WORK_TOTAL.rw + " 部）");
console.log("用今城市：" + Object.keys(cityUse).length + " · 河流：" + (PHYS.rivers || []).length + " · 名山：" + (PHYS.mountains || []).length);
if (ERAS && ERAS.packs) {
  var ev = 0;
  Object.keys(ERAS.packs).forEach(function (k) { ev += (ERAS.packs[k].events || []).length; });
  console.log("全史事件：" + ev + " · 朝代：" + Object.keys(ERAS.packs).length);
}
var summary = warns.filter(function (w) { return /^年号↔公历|^因果链|^人物主表/.test(w); });
var detail = warns.filter(function (w) { return !/^年号↔公历|^因果链|^人物主表/.test(w); });
if (summary.length) console.log("护栏：" + summary.join(" · "));
if (detail.length) console.log("警告 " + detail.length + "：\n" + detail.slice(0, 20).join("\n"));
if (errs.length) {
  console.error("错误 " + errs.length + "：\n" + errs.slice(0, 40).join("\n"));
  process.exit(1);
}
console.log("✓ 全部校验通过（0 错误）");
