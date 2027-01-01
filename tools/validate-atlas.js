#!/usr/bin/env node
/* ============================================================
   全史事件与人物档案护栏（零依赖）
   校验：年号↔公历、regime↔年份、事件重名、因果方向、
         事件排序、人物单一主表与镜像一致性、档案合规。
   由 validate.js 调用，错误统一汇入 errs。
   ============================================================ */
"use strict";
var fs = require("fs");
var path = require("path");

var CN = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 百: 100 };
function cn2num(s) {
  if (/^\d+$/.test(s)) return +s;
  if (s === "元") return 1;
  var total = 0, cur = 0;
  for (var i = 0; i < s.length; i++) {
    var ch = s.charAt(i);
    if (CN[ch] === undefined) return null;
    if (ch === "百") { total += (cur || 1) * 100; cur = 0; }
    else if (ch === "十") { total += (cur || 1) * 10; cur = 0; }
    else cur = CN[ch];
  }
  return total + cur;
}

function dynOf(y) {
  if (y < -2070) return "史前";
  if (y < -1600) return "夏";
  if (y < -1046) return "商";
  if (y < -771) return "西周";
  if (y < -476) return "春秋";
  if (y < -221) return "战国";
  if (y < -206) return "秦";
  if (y < -202) return "楚汉";
  if (y < 9) return "西汉";
  if (y < 23) return "新";
  if (y < 25) return "更始";
  if (y < 220) return "东汉";
  if (y < 266) return "三国";
  if (y < 317) return "西晋";
  if (y < 420) return "东晋十六国";
  if (y < 589) return "南北朝";
  if (y < 618) return "隋";
  if (y < 907) return "唐";
  if (y < 960) return "五代十国";
  if (y < 1127) return "北宋";
  if (y < 1279) return "南宋";
  if (y < 1368) return "元";
  if (y < 1644) return "明";
  if (y < 1912) return "清";
  if (y < 1949) return "民国";
  return "新中国";
}
var REGIME_MAP = {
  "夏": "夏", "商": "商", "西周": "西周", "春秋": "春秋", "战国": "战国", "秦": "秦",
  "西汉": "西汉", "新": "新", "东汉": "东汉", "东汉末": "东汉", "三国": "三国",
  "魏": "三国", "蜀": "三国", "吴": "三国", "曹魏": "三国", "蜀汉": "三国", "东吴": "三国",
  "西晋": "西晋", "东晋": "东晋十六国", "东晋十六国": "东晋十六国", "十六国": "东晋十六国",
  "南北朝": "南北朝", "北魏": "南北朝", "东魏": "南北朝", "西魏": "南北朝", "北齐": "南北朝", "北周": "南北朝",
  "隋": "隋", "唐": "唐", "五代": "五代十国", "五代十国": "五代十国", "十国": "五代十国",
  "北宋": "北宋", "南宋": "南宋", "辽": "北宋", "金": "南宋", "西夏": "北宋",
  "元": "元", "元末": "元", "明": "明", "明末": "明", "女真": "明", "清": "清", "清末": "清",
  "民国": "民国", "新中国": "新中国"
};
/* 政权区间：秦含诸侯国时期，元含蒙古帝国时期，夏含传说治水期 */
var REGIME_RANGE = {
  "夏": [-2080, -1600], "商": [-1600, -1046], "西周": [-1046, -771],
  "春秋": [-770, -476], "战国": [-475, -221], "秦": [-475, -206],
  "西汉": [-202, 9], "新": [9, 23], "东汉": [25, 220], "三国": [220, 280],
  "西晋": [266, 316], "东晋十六国": [304, 420], "南北朝": [420, 589],
  "隋": [581, 618], "唐": [618, 907], "五代十国": [902, 960],
  "北宋": [960, 1127], "南宋": [1127, 1279], "元": [1206, 1368],
  "明": [1368, 1644], "清": [1616, 1912], "民国": [1912, 1949], "新中国": [1949, 9999]
};
function spanOverlaps(span, range) {
  if (!span) return false;
  return span[0] <= range[1] && span[1] >= range[0];
}

module.exports = function checkAtlas(ctx, errs, warns) {
  var E = ctx.window.ERA_DATA;
  var D = ctx.window.HISTORY_DATA;
  if (!E || !E.packs) { errs.push("ERA_DATA.packs 未加载"); return; }
  var P = E.packs;
  var ROOT = path.resolve(__dirname, "..");
  var allEvents = [], byTitle = {};

  Object.keys(P).forEach(function (k) {
    var p = P[k];
    var prev = -1e9;
    (p.events || []).forEach(function (e, i) {
      allEvents.push({ k: k, p: p, e: e });
      if (e.year < prev) errs.push("包内事件年份倒序：" + k + " " + e.title + " " + e.year + " < " + prev);
      prev = e.year;
      if (byTitle[e.title]) errs.push("事件重名：" + e.title + "（" + byTitle[e.title] + " 与 " + k + "/" + e.id + "）");
      byTitle[e.title] = k + "/" + e.id;
      var dyn = dynOf(e.year), rd = REGIME_MAP[e.regime];
      var range = REGIME_RANGE[rd];
      if (range && (e.year < range[0] - 20 || e.year > range[1] + 20) && !spanOverlaps(e.span, range)) {
        errs.push("regime 与年份归属冲突：[" + k + "] " + e.title + " " + e.year + " 属" + dyn + "，regime=" + e.regime + "（" + range[0] + "–" + range[1] + "）");
      }
    });
    if (E.meta) {
      var m = E.meta.filter(function (x) { return x.key === k; })[0];
      if (m && (m.events !== (p.events || []).length || m.people !== (p.people || []).length)) {
        errs.push("meta 计数与朝代包不一致：" + k);
      }
    }
  });

  /* 年号↔公历核验 */
  var rpath = path.join(__dirname, "reign-table.json");
  if (fs.existsSync(rpath)) {
    var Y = JSON.parse(fs.readFileSync(rpath, "utf8"));
    var NAMES = Object.keys(Y).sort(function (a, b) { return b.length - a.length; });
    var RE = new RegExp("(" + NAMES.join("|") + ")(元|[一二三四五六七八九十百]+|\\d+)年\\s*[（(](前?\\s*\\d{2,4})\\s*年[）)]", "g");
    var RE2 = new RegExp("改元\\s*(" + NAMES.join("|") + ")", "g");
    var files = ["eras.js", "data.js"].concat(Array.from({ length: 7 }, function (_, i) { return "journey-data-" + (i + 1) + ".js"; }))
      .concat(["journey-deep.js", "journey-deep-2.js", "journey-deep-3.js"]);
    var pairs = 0;
    files.forEach(function (f) {
      var p = path.join(ROOT, f);
      if (!fs.existsSync(p)) return;
      var txt = fs.readFileSync(p, "utf8");
      var m;
      RE.lastIndex = 0;
      while ((m = RE.exec(txt))) {
        pairs++;
        var num = cn2num(m[2]);
        if (num === null) continue;
        var raw = m[3].replace(/\s/g, "");
        var given = raw.charAt(0) === "前" ? -(+raw.slice(1)) : +raw;
        var cands = Y[m[1]].map(function (y) { return y + num - 1; });
        if (cands.indexOf(given) < 0) errs.push("年号↔公历不吻合：" + f + " " + m[0] + "（候选 " + cands.join("/") + "）");
      }
      RE2.lastIndex = 0;
      while ((m = RE2.exec(txt))) {
        pairs++;
        var cands2 = Y[m[1]];
        if (!cands2 || !cands2.length) errs.push("未知改元年号：" + f + " 改元" + m[1]);
      }
    });
    warns.push("年号↔公历配对已核验 " + pairs + " 处");
  }

  /* 因果方向（区间口径：span 优先，其次 [year, end_year]） */
  function spanOf(e) { return e.span || [e.year, e.end_year || e.year]; }
  var causal = 0;
  allEvents.forEach(function (o) {
    var e = o.e, A = spanOf(e);
    ["cause", "effect"].forEach(function (field) {
      (e[field] || []).forEach(function (t) {
        var target = byTitle[t];
        if (!target) { errs.push("因果引用不存在：[" + o.k + "] " + e.title + " " + field + " -> " + t); return; }
        var hit = allEvents.filter(function (x) { return x.k === o.k && x.e.title === t; })[0] ||
          allEvents.filter(function (x) { return x.e.title === t; })[0];
        var B = spanOf(hit.e);
        causal++;
        if (field === "cause" && B[0] > A[1]) errs.push("因果年份倒置：[" + o.k + "] " + e.title + "(" + A + ") <- " + t + "(" + B + ")");
        if (field === "effect" && A[0] > B[1]) errs.push("因果年份倒置：[" + o.k + "] " + e.title + "(" + A + ") -> " + t + "(" + B + ")");
      });
    });
  });
  warns.push("因果链已核验 " + causal + " 条边");

  /* 因果图不得成环（成环会让「最长链」「历史假如」与溯源推演失真） */
  (function () {
    var adj = {}, color = {}, stack = [];
    allEvents.forEach(function (o) {
      (o.e.cause || []).forEach(function (t) {
        if (!byTitle[t]) return;
        (adj[t] = adj[t] || []).push(o.e.title);
      });
    });
    function dfs(t) {
      color[t] = 1; stack.push(t);
      (adj[t] || []).forEach(function (n) {
        if (color[n] === 1) {
          var i = stack.indexOf(n);
          errs.push("因果成环：" + stack.slice(i).concat(n).join(" → "));
        } else if (!color[n] && byTitle[n]) dfs(n);
      });
      stack.pop(); color[t] = 2;
    }
    allEvents.forEach(function (o) { if (!color[o.e.title]) dfs(o.e.title); });
  })();

  /* 人物单一主表与档案一致性 */
  var master = E.people || [];
  var M = {};
  master.forEach(function (p) {
    if (M[p.name]) errs.push("人物主表重名：" + p.name);
    M[p.name] = p;
    if (typeof p.born !== "number" || typeof p.died !== "number") errs.push("人物档案生卒字段异常：" + p.name);
    if ((!p.born || !p.died) && !p.lifeNote) errs.push("生卒不详人物缺考据说明：" + p.name);
    var txt = [p.name, p.role, p.achievement, p.body, p.lifeNote || ""].join(" ");
    if (/[A-Za-z]{4,}/.test(txt)) errs.push("人物档案含英文残留：" + p.name + " -> " + txt.slice(0, 60));
    if (/(台湾国|香港国|澳门国|独立的台湾)/.test(txt)) errs.push("人物档案港澳台表述不合规：" + p.name);
  });
  Object.keys(P).forEach(function (k) {
    (P[k].people || []).forEach(function (x) {
      if (typeof x !== "string") errs.push("朝代人物包非引用 ID：" + k + " " + (x && x.name));
      else if (!M[x]) errs.push("朝代人物引用不在主表：" + k + " -> " + x);
    });
  });
  if (D) {
    (D.people || []).forEach(function (p) {
      if (!M[p.name]) errs.push("data.js 人物不在主表：" + p.name);
      else if (JSON.stringify(p) !== JSON.stringify(M[p.name])) errs.push("data.js 人物与主表不一致：" + p.name);
    });
    if (P.sanguo && JSON.stringify(D.events) !== JSON.stringify(P.sanguo.events)) {
      errs.push("data.js 事件与三国包不一致");
    }
  }
  warns.push("人物主表 " + master.length + " 人 · 事件 " + allEvents.length + " 条 · 朝代 " + Object.keys(P).length);
};
