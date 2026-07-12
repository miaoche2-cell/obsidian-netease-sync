// 文件名净化,移植自 convert.py 的 safe_filename

const ILLEGAL = /[\\/:*?"<>|]/g;

/** Windows 非法字符替换 + 长度截断 */
export function safeFilename(name: string, maxLen = 180): string {
  return name.replace(ILLEGAL, "_").trim().slice(0, maxLen);
}

/** 生成笔记文件名。带短 id 后缀避免同名不同 id 冲突。 */
export function noteFileName(
  title: string,
  artist: string,
  id: string,
  withIdSuffix = false
): string {
  const base = safeFilename(`${title} - ${artist}`);
  return withIdSuffix ? `${base} (${id}).md` : `${base}.md`;
}
