#!/usr/bin/env node
/**
 * 本地 JS/CSS 内容哈希版本化。
 * 把 HTML 中的本地资源引用统一写成 文件名?v=<sha1前8位>，
 * 内容变化自动换版本号，避免浏览器缓存旧脚本导致功能异常。
 *
 * 用法：
 *   node tools/version-assets.js          写入版本化引用
 *   node tools/version-assets.js --check  只校验，不修改（CI 用）
 */
var fs = require("fs");
var path = require("path");
var crypto = require("crypto");

var ROOT = path.resolve(__dirname, "..");
var checkOnly = process.argv.indexOf("--check") >= 0;
var ASSET_RE = /(<(?:script|link)\b[^>]*?\b(?:src|href)\s*=\s*")((?:\.\/)?[^"']+?\.(?:js|css))((\?v=[^"']*)?)(")/gi;

var htmlFiles = fs.readdirSync(ROOT).filter(function (f) { return /\.html$/i.test(f) && f.indexOf(".smoke-") !== 0; }).sort();
var updated = 0, checked = 0, missing = [], errors = [];

function hashOf(file) {
  return crypto.createHash("sha1").update(fs.readFileSync(file)).digest("hex").slice(0, 8);
}

htmlFiles.forEach(function (name) {
  var htmlPath = path.join(ROOT, name);
  var src = fs.readFileSync(htmlPath, "utf8");
  var touched = false;
  var out = src.replace(ASSET_RE, function (all, prefix, url, verGroup, oldVer, quote) {
    if (/^(?:https?:)?\/\//i.test(url) || /^data:/i.test(url)) return all;
    var clean = url.replace(/^\.\//, "");
    if (!/^[\w.\-]+\.(?:js|css)$/.test(clean)) return all;
    var assetPath = path.join(ROOT, clean);
    if (!fs.existsSync(assetPath)) { missing.push(name + " -> " + clean); return all; }
    var want = clean + "?v=" + hashOf(assetPath);
    checked++;
    if (prefix + want + quote !== all) {
      touched = true;
      if (!checkOnly) return prefix + want + quote;
    }
    return all;
  });
  if (checkOnly) {
    if (touched) errors.push("版本化引用过期：" + name);
  } else if (touched) {
    fs.writeFileSync(htmlPath, out, "utf8");
    updated++;
    console.log("  更新 " + name);
  }
});

if (missing.length) {
  console.error("引用了不存在的本地资源：\n  " + missing.join("\n  "));
  process.exit(1);
}
if (errors.length) {
  console.error(errors.join("\n"));
  console.error("请运行：node tools/version-assets.js");
  process.exit(1);
}
console.log((checkOnly ? "✓ 版本化校验通过" : "✓ 版本化完成") +
  "：" + htmlFiles.length + " 个页面，" + checked + " 处本地资源引用" +
  (checkOnly ? "" : "，" + updated + " 个页面已更新"));
