#!/usr/bin/env node
/**
 * 工程护栏总入口：一次跑完数据校验、语法检查、版本化、镜像一致性与冒烟测试。
 * 用法：npm run check  或  node tools/check.js
 */
var fs = require("fs");
var path = require("path");
var cp = require("child_process");

var ROOT = path.resolve(__dirname, "..");
var steps = [
  ["数据校验", [process.execPath, "validate.js"]],
  ["统一索引一致性", [process.execPath, "tools/build-nav-index.js", "--check"]],
  ["语法检查", null],
  ["资源版本化", [process.execPath, "tools/version-assets.js", "--check"]],
  ["三份镜像一致性", [process.execPath, "tools/sync-mirrors.js", "--check"]],
  ["无头冒烟测试", [process.execPath, "tools/smoke-test.js"]]
];

function syntaxCheck() {
  var files = fs.readdirSync(ROOT).filter(function (f) { return /\.js$/i.test(f); });
  for (var i = 0; i < files.length; i++) {
    var r = cp.spawnSync(process.execPath, ["--check", path.join(ROOT, files[i])], { encoding: "utf8" });
    if (r.status !== 0) {
      console.error("  ✗ " + files[i] + " " + (r.stderr || "").trim().slice(0, 300));
      return false;
    }
  }
  console.log("✓ 语法检查通过：" + files.length + " 个根脚本");
  return true;
}

var failed = 0;
steps.forEach(function (step) {
  console.log("\n[" + step[0] + "]");
  var ok;
  if (!step[1]) {
    ok = syntaxCheck();
  } else {
    var r = cp.spawnSync(step[1][0], step[1].slice(1), { cwd: ROOT, encoding: "utf8", timeout: 300000 });
    if (r.stdout) process.stdout.write(r.stdout.trimEnd() + "\n");
    if (r.stderr) process.stderr.write(r.stderr.trimEnd() + "\n");
    ok = r.status === 0;
  }
  if (!ok) failed++;
});

console.log("\n" + (failed ? "✗ 护栏失败：" + failed + "/" + steps.length + " 项" : "✓ 全部护栏通过：" + steps.length + "/" + steps.length + " 项"));
process.exit(failed ? 1 : 0);
