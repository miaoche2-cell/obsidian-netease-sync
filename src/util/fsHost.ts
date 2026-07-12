// Node fs 封装:读 vault 外的缓存目录。集中处理移动端不可用。
// 桌面端 Obsidian 基于 Electron,可 require('fs')/require('path')。

let _fs: typeof import("fs") | null = null;
let _path: typeof import("path") | null = null;

function fs(): typeof import("fs") {
  if (_fs) return _fs;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    _fs = require("fs");
    return _fs!;
  } catch (e) {
    throw new Error("无法访问文件系统(仅桌面端可用)");
  }
}

function pathMod(): typeof import("path") {
  if (_path) return _path;
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  _path = require("path");
  return _path!;
}

export function isDesktop(): boolean {
  try {
    require("fs");
    return true;
  } catch {
    return false;
  }
}

/** 列出目录下所有 .json 文件的绝对路径 */
export function listJsonFiles(dir: string): string[] {
  const f = fs();
  const p = pathMod();
  const names = f.readdirSync(dir);
  return names
    .filter((n) => n.toLowerCase().endsWith(".json"))
    .map((n) => p.join(dir, n));
}

/** 读文本文件,去除 BOM(对齐 Python 的 utf-8-sig) */
export function readTextFile(path: string): string {
  const f = fs();
  const text = f.readFileSync(path, "utf8");
  return text.replace(/^﻿/, "");
}

export function fileExists(path: string): boolean {
  try {
    return fs().existsSync(path);
  } catch {
    return false;
  }
}
