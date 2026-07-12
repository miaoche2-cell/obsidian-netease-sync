// 歌词交错:原文一行带戳、翻译一行带戳,移植自 convert.py 的 interleave_lyrics

const TS_RE = /^(\[\d+:\d+(?:[.:]\d+)?\])(.*)$/;

/**
 * 把原文和翻译按时间戳交错。翻译没有对应时间戳的行不插入;
 * 原文无翻译时保持原样。
 */
export function interleaveLyrics(orig: string, trans: string): string {
  const o = (orig || "").trim();
  const t = (trans || "").trim();
  if (!t) return o;

  // 建翻译时间戳 → 文本 映射(同一时间戳取首个非空)
  const tmap = new Map<string, string>();
  for (const raw of t.split("\n")) {
    const m = TS_RE.exec(raw.trim());
    if (m) {
      const ts = m[1];
      const txt = m[2].trim();
      if (txt && !tmap.has(ts)) tmap.set(ts, txt);
    }
  }

  const out: string[] = [];
  for (const raw of o.split("\n")) {
    const line = raw.replace(/\s+$/, "");
    out.push(line);
    const m = TS_RE.exec(line.trim());
    if (m) {
      const ts = m[1];
      const tv = tmap.get(ts);
      if (tv) out.push(`${ts}${tv}`);
    }
  }
  return out.join("\n").trim();
}
