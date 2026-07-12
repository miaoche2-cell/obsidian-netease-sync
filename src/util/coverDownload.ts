// 封面下载:把在线图片 URL 下载进 vault 本地目录,返回可嵌入的本地路径。
import { App, requestUrl, normalizePath, TFile } from "obsidian";

/** 从 URL 猜扩展名,默认 jpg */
function extFromUrl(url: string): string {
  const m = url.split("?")[0].match(/\.(jpe?g|png|webp|gif)$/i);
  return m ? m[1].toLowerCase().replace("jpeg", "jpg") : "jpg";
}

/**
 * 下载封面到 coversDir,文件名 `{source}-{id}.{ext}`。
 * 已存在则跳过下载,直接返回路径。失败返回原 URL(降级)。
 * 返回值用于笔记 cover 字段:本地成功→ "path/to/file.jpg",失败→原 url。
 */
export async function downloadCover(
  app: App,
  url: string,
  coversDir: string,
  source: string,
  id: string
): Promise<string> {
  if (!url) return "";
  const dir = normalizePath(coversDir);
  await ensureFolder(app, dir);

  const ext = extFromUrl(url);
  const fname = `${source}-${id}.${ext}`;
  const path = `${dir}/${fname}`;

  const existing = app.vault.getAbstractFileByPath(path);
  if (existing instanceof TFile) return path; // 已下载过

  try {
    const res = await requestUrl({ url, throw: false });
    if (res.status !== 200 || !res.arrayBuffer) return url;
    await app.vault.createBinary(path, res.arrayBuffer);
    return path;
  } catch {
    return url; // 下载失败降级为在线 URL
  }
}

async function ensureFolder(app: App, dir: string): Promise<void> {
  if (!dir) return;
  const parts = dir.split("/");
  let cur = "";
  for (const part of parts) {
    cur = cur ? `${cur}/${part}` : part;
    if (!app.vault.getAbstractFileByPath(cur)) {
      try {
        await app.vault.createFolder(cur);
      } catch {
        // 已存在忽略
      }
    }
  }
}
