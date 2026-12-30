#!/usr/bin/env node
/**
 * 由人物行迹主数据 + 精编卷派生 nav-index.js（搜索 / 导航 / 人物速览共用索引）。
 * 用法：node tools/build-nav-index.js [--check]
 */
var fs = require("fs");
var path = require("path");
var vm = require("vm");
var ROOT = path.resolve(__dirname, "..");

var base = [];
for (var i = 1; i <= 7; i++) base.push("journey-data-" + i + ".js");
var deep = ["journey-deep.js", "journey-deep-2.js", "journey-deep-3.js"];
var ctx = { window: {} };
vm.createContext(ctx);
base.concat(deep).forEach(function (f) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f });
});

var deepIds = {};
deep.forEach(function (f) {
  var txt = fs.readFileSync(path.join(ROOT, f), "utf8");
  txt.replace(/^    ([a-z_]+): \{/gm, function (_, id) { deepIds[id] = true; });
});

var figures = ctx.window.JOURNEY_DATA && ctx.window.JOURNEY_DATA.figures || [];
var people = figures.map(function (p) {
  var steps = p.steps || [];
  var years = steps.map(function (s) { return s[0]; });
  var cities = [];
  steps.forEach(function (s) {
    if (s[2] && cities.indexOf(s[2]) < 0) cities.push(s[2]);
  });
  return {
    id: p.id,
    name: p.name,
    era: p.era,
    born: p.born,
    died: p.died,
    deep: !!deepIds[p.id],
    n: steps.length,
    cities: cities,
    y0: years.length ? Math.min.apply(null, years) : p.born,
    y1: years.length ? Math.max.apply(null, years) : p.died
  };
});

var mergeFile = path.join(ROOT, "tools", "merged-event-ids.json");
var mergedEventIds = fs.existsSync(mergeFile) ? JSON.parse(fs.readFileSync(mergeFile, "utf8")) : {};
var out = "window.NAV_INDEX = " + JSON.stringify({ people: people, mergedEventIds: mergedEventIds }) + ";\n";
var target = path.join(ROOT, "nav-index.js");
if (process.argv.indexOf("--check") >= 0) {
  var cur = fs.readFileSync(target, "utf8");
  if (cur !== out) {
    console.error("✗ nav-index.js 与行迹数据不一致，请运行 node tools/build-nav-index.js 重新生成");
    process.exit(1);
  }
  console.log("✓ 统一索引与行迹数据一致：" + people.length + " 人 / " + people.filter(function (p) { return p.deep; }).length + " 精编");
} else {
  fs.writeFileSync(target, out, "utf8");
  console.log("✓ 已重建 nav-index.js：" + people.length + " 人 / " + people.filter(function (p) { return p.deep; }).length + " 精编");
}
