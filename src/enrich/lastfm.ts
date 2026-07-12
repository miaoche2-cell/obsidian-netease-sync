// Last.fm 流派/地区,移植自 enrich.py 的 _lastfm_artist_tags + REGION_MAP + NOISE_WORDS
import { requestUrl } from "obsidian";

// 地区/语言词 → 归一成单个中文地区(region 只留第一个命中的)
const REGION_MAP: Record<string, string> = {
  chinese: "中国", china: "中国", mandarin: "中国", mandopop: "中国",
  cantonese: "中国", cantopop: "中国", "c-pop": "中国", beijing: "中国",
  "chinese rock": "中国",
  japanese: "日本", japan: "日本", "j-pop": "日本", "j-rock": "日本",
  jpop: "日本", jrock: "日本",
  korean: "韩国", korea: "韩国", "k-pop": "韩国", kpop: "韩国",
  british: "英国", uk: "英国", english: "英国",
  american: "美国", usa: "美国", us: "美国",
  french: "法国", france: "法国", german: "德国", germany: "德国",
  spanish: "西班牙", italian: "意大利",
  canadian: "加拿大", australian: "澳大利亚", swedish: "瑞典",
  taiwanese: "中国台湾", taiwan: "中国台湾", "hong kong": "中国香港",
};

// 非流派噪音(描述/平台/行为),既不进 genre 也不进 region → 丢弃
const NOISE_WORDS = new Set<string>([
  "male vocalists", "male vocalist", "female vocalists", "female vocalist",
  "seen live", "favorites", "favorite", "favourite", "favourites",
  "niconico", "vocaloid producers", "spotify", "under 2000 listeners",
  "beautiful", "love", "sexy", "awesome", "cool", "amazing", "epic",
  "my favorite", "loved", "good", "best", "great", "nice",
  "singer-songwriter",
  "asian", "european", "western",
]);

function dedup(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const x of items) {
    if (!seen.has(x)) {
      seen.add(x);
      out.push(x);
    }
  }
  return out;
}

/** 查 Last.fm artist.getTopTags,返回小写标签数组 */
async function fetchArtistTags(artist: string, apiKey: string): Promise<string[]> {
  const url =
    "https://ws.audioscrobbler.com/2.0/?method=artist.getTopTags" +
    `&artist=${encodeURIComponent(artist)}` +
    `&api_key=${apiKey}&format=json`;
  try {
    const res = await requestUrl({
      url,
      headers: { "User-Agent": "obsidian-netease-sync/0.1" },
      throw: false,
    });
    if (res.status !== 200) return [];
    const data = res.json as {
      toptags?: { tag?: { name: string }[] };
    };
    const tags = data?.toptags?.tag ?? [];
    return tags.map((t) => t.name.trim().toLowerCase());
  } catch {
    return [];
  }
}

/**
 * 查歌手流派+地区。返回 { genre, region }。
 * genre 去噪去重取前 genreLimit;region 单个中文地区。
 */
export async function lookupArtistGenre(
  artist: string,
  apiKey: string,
  genreLimit = 6
): Promise<{ genre: string[]; region: string }> {
  const tags = await fetchArtistTags(artist, apiKey);
  const genre: string[] = [];
  let region = "";
  for (const t of tags) {
    if (NOISE_WORDS.has(t)) continue;
    if (t in REGION_MAP) {
      if (!region) region = REGION_MAP[t];
      continue;
    }
    genre.push(t);
  }
  return { genre: dedup(genre).slice(0, genreLimit), region };
}
