// 网易云 song/detail 查歌曲别名,移植自 enrich.py 的 netease_song_alias
import { requestUrl } from "obsidian";

/**
 * 查网易云 song 接口拿这首歌自带的别名(副标题/译名)。
 * 返回去重后的别名数组。
 */
export async function lookupSongAlias(songId: string): Promise<string[]> {
  const result: string[] = [];
  try {
    const res = await requestUrl({
      url: `https://music.163.com/api/song/detail?ids=[${songId}]`,
      headers: {
        "User-Agent": "Mozilla/5.0",
        Referer: "https://music.163.com",
      },
      throw: false,
    });
    if (res.status !== 200) return result;
    const data = res.json as {
      songs?: { alias?: string[]; transName?: string }[];
    };
    const songs = data?.songs ?? [];
    if (songs.length > 0) {
      const s = songs[0];
      for (const a of s.alias ?? []) {
        const v = String(a).trim();
        if (v && !result.includes(v)) result.push(v);
      }
      const tn = s.transName;
      if (tn && String(tn).trim() && !result.includes(String(tn).trim())) {
        result.push(String(tn).trim());
      }
    }
  } catch {
    // 网络失败静默返回空
  }
  return result;
}
