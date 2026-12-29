#!/usr/bin/env node
/**
 * 一键同步三份镜像（github-pages -> Obsidian 两份镜像）。
 * 只同步网页运行资源（*.html / *.js / *.css / .nojekyll），
 * 不触碰 tools/、.github/、.git/ 以及 Obsidian 自己的笔记文件。
 *
 * 用法：
 *   node tools/sync-mirrors.js          同步并校验
 *   node tools/sync-mirrors.js --check  只校验三份镜像是否一致（CI 用）
 */
var fs = require("fs");
var path = require("path");
var crypto = require("crypto");

var SRC = path.resolve(__dirname, "..");
var BASE = path.resolve(SRC, "..");
var MIRRORS = [
  path.join(BASE, "vault", "历史", "网页"),
  path.join(BASE, "vault", "历史", "中国历史", "网页")
];
var WEB_RE = /^(?:[\w.\-]+\.(?:html|js|css)|\.nojekyll)$/;
var checkOnly = process.argv.indexOf("--check") >= 0;
var mirrorOptional = process.env.ATLAS_NO_MIRROR === "1";

function sha(buf) { return crypto.createHash("sha256").update(buf).digest("hex"); }

var files = fs.readdirSync(SRC).filter(function (f) {
  return WEB_RE.test(f) && f.indexOf(".smoke-") !== 0 && fs.statSync(path.join(SRC, f)).isFile();
}).sort();

var copied = 0, checked = 0, problems = [];

var activeMirrors = 0;
MIRRORS.forEach(function (dest) {
  if (!fs.existsSync(dest)) {
    if (mirrorOptional) { console.log("  跳过不存在的镜像：" + path.relative(BASE, dest)); return; }
    problems.push("镜像目录不存在：" + dest);
    return;
  }
  activeMirrors++;
  files.forEach(function (f) {
    var from = path.join(SRC, f);
    var to = path.join(dest, f);
    var a = fs.readFileSync(from);
    var same = fs.existsSync(to) && sha(fs.readFileSync(to)) === sha(a);
    checked++;
    if (same) return;
    if (checkOnly) {
      problems.push("镜像不同步：" + path.relative(BASE, to));
    } else {
      fs.copyFileSync(from, to);
      copied++;
    }
  });
});

if (problems.length) {
  console.error("✗ " + problems.join("\n  "));
  process.exit(1);
}
console.log((checkOnly ? "✓ 镜像一致" : "✓ 镜像已同步") +
  "：" + files.length + " 个网页资源 × " + activeMirrors + " 份镜像" +
  (checkOnly ? "" : "，复制 " + copied + " 次"));
