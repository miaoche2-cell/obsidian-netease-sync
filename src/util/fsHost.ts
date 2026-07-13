// Node fs 封装:读 vault 外的缓存目录。集中处理移动端不可用。
// 桌面端 Obsidian 基于 Electron,可直接用 Node 内置模块;移动端无 fs,故插件声明 isDesktopOnly。

// 声明所用 Node 内置模块的精确类型,消除 @typescript-eslint/no-unsafe-* 警告
declare module "fs" {
  export function readdirSync(path: string): string[];
  export function readFileSync(path: string, encoding: string): string;
  export function existsSync(path: string): boolean;
}
import * as fs from "fs";
import * as path from "path";

export function isDesktop(): boolean {
  return typeof fs.readdirSync === "function";
}

/** 列出目录下所有 .json 文件的绝对路径 */
export function listJsonFiles(dir: string): string[] {
  const names: string[] = fs.readdirSync(dir);
  return names
    .filter((n: string): boolean => n.toLowerCase().endsWith(".json"))
    .map((n: string): string => path.join(dir, n));
}

/** 读文本文件,去除 BOM(对齐 Python 的 utf-8-sig) */
export function readTextFile(filePath: string): string {
  const text: string = fs.readFileSync(filePath, "utf8");
  return text.replace(/^\uFEFF/, "");
}

export function fileExists(filePath: string): boolean {
  try {
    return fs.existsSync(filePath);
  } catch {
    return false;
  }
}
