// 去重:扫描输出目录已有笔记的 frontmatter id → Map<id, TFile>
import { App, TFile } from "obsidian";

/**
 * 建立 输出目录内 已有笔记的 id → 文件 映射。
 * idFields: 要检查的 frontmatter 键名,如 ["netease_id"]。
 */
export function buildExistingIdMap(
  app: App,
  outputDir: string,
  idFields: string[]
): Map<string, TFile> {
  const map = new Map<string, TFile>();
  const prefix = outputDir.endsWith("/") ? outputDir : outputDir + "/";
  const files = app.vault.getMarkdownFiles();
  for (const f of files) {
    if (outputDir && !(f.path === outputDir || f.path.startsWith(prefix))) {
      continue;
    }
    const fm = app.metadataCache.getFileCache(f)?.frontmatter as
      | Record<string, unknown>
      | undefined;
    if (!fm) continue;
    for (const key of idFields) {
      const v = fm[key];
      if (v != null && String(v).trim()) {
        map.set(String(v).trim(), f);
        break;
      }
    }
  }
  return map;
}
