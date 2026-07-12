// 网易云来源:读 MusicLyricApp cache 目录,解析 JSON → RawTrack[]
// 移植自 convert.py 的字段提取逻辑
import type { MusicSource } from "./source";
import type { CacheFile, RawTrack } from "../types";
import { listJsonFiles, readTextFile } from "../util/fsHost";

export class NeteaseSource implements MusicSource {
  readonly id = "netease";

  constructor(private cacheDir: string) {}

  isConfigured(): boolean {
    return !!this.cacheDir && this.cacheDir.trim().length > 0;
  }

  async collect(): Promise<RawTrack[]> {
    const files = listJsonFiles(this.cacheDir);
    const out: RawTrack[] = [];
    for (const path of files) {
      try {
        const raw = parseCacheFile(readTextFile(path));
        if (raw) out.push(raw);
      } catch {
        // 单个文件解析失败跳过,不中断整体
      }
    }
    return out;
  }
}

/** 解析单个缓存 JSON 文本 → RawTrack。无歌名返回 null。 */
export function parseCacheFile(text: string): RawTrack | null {
  const d = JSON.parse(text) as CacheFile;
  const s = d.SongVo;
  if (!s) return null;
  const title = (s.Name ?? "").trim();
  if (!title) return null;

  const sid = String(s.Id || d.SongId || "");
  const singers = s.Singer ?? [];

  return {
    source: "netease",
    sourceId: sid,
    idFieldName: "netease_id",
    title,
    artists: singers,
    album: (s.Album ?? "").trim(),
    cover: s.Pics ?? "",
    durationMs: s.Duration || 0,
    publishDate: (s.PublishDate ?? "").trim(),
    url: `https://music.163.com/song?id=${sid}`,
    format: "digital",
    lyricRaw: (d.LyricVo?.Lyric ?? "").trim(),
    translateLyricRaw: (d.LyricVo?.TranslateLyric ?? "").trim(),
  };
}
