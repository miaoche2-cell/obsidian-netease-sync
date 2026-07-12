// 把 RawTrack + EnrichResult 组装成 RenderModel
import type { RawTrack, EnrichResult, RenderModel } from "../types";
import { interleaveLyrics } from "./lyrics";

function formatDuration(ms?: number): string {
  if (!ms) return "";
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** 生成正文封面嵌入语法:在线 URL 用 ![](url),本地 vault 路径用 ![[path]] */
function coverEmbed(cover: string): string {
  if (!cover) return "";
  if (/^https?:\/\//i.test(cover)) return `![](${cover})`;
  return `![[${cover}]]`;
}

export function buildRenderModel(
  track: RawTrack,
  enrich: EnrichResult,
  dateAdded: string
): RenderModel {
  const pub = track.publishDate ?? "";
  return {
    title: track.title,
    artist: track.artists.join(", "),
    aliases: enrich.aliases,
    year: pub ? pub.slice(0, 4) : "",
    datePublished: pub,
    album: track.album,
    duration: formatDuration(track.durationMs),
    genre: enrich.genre,
    region: enrich.region,
    neteaseId: track.sourceId,
    idFieldName: track.idFieldName,
    url: track.url,
    cover: track.cover,
    coverEmbed: coverEmbed(track.cover),
    format: track.format,
    source: track.source,
    tags: ["music"],
    dateAdded,
    lyrics:
      interleaveLyrics(track.lyricRaw ?? "", track.translateLyricRaw ?? "") ||
      "*(无歌词)*",
  };
}

/** 曲目表 → markdown 列表。空则返回空串。 */
function renderTracklist(tracks?: { position: string; title: string; duration: string }[]): string {
  if (!tracks || tracks.length === 0) return "";
  return tracks
    .map((t) => {
      const pos = t.position ? `${t.position}. ` : "- ";
      const dur = t.duration ? ` (${t.duration})` : "";
      return `${pos}${t.title}${dur}`;
    })
    .join("\n");
}

/** 制作人列表 → markdown */
function renderCredits(credits?: string[]): string {
  if (!credits || credits.length === 0) return "";
  return credits.map((c) => `- ${c}`).join("\n");
}

/** 视频列表 → markdown 链接 */
function renderVideos(videos?: { title: string; uri: string }[]): string {
  if (!videos || videos.length === 0) return "";
  return videos.map((v) => `- [${v.title || v.uri}](${v.uri})`).join("\n");
}

/** 社区数据 → markdown 表格 */
function renderCommunityStats(have?: string, want?: string, rating?: string): string {
  if (!have && !want && !rating) return "";
  return [
    "| 拥有 | 想要 | 社区均分 |",
    "|:---:|:---:|:---:|",
    `| ${have || "-"} | ${want || "-"} | ${rating || "-"} |`,
  ].join("\n");
}

/** Discogs 唱片 → RenderModel。enrich 不用(流派来自 Discogs 自带 genres/styles)。 */
export function buildDiscogsModel(track: RawTrack, dateAdded: string): RenderModel {
  const d = track.discogs;
  const discogsAdded = d?.collectionDateAdded
    ? d.collectionDateAdded.slice(0, 10)
    : "";
  return {
    title: track.title,
    artist: track.artists.join(", "),
    aliases: [],
    year: d?.year ?? "",
    datePublished: "",
    album: track.album,
    duration: "",
    genre: d?.genres ?? [],
    region: "",
    neteaseId: "",
    idFieldName: track.idFieldName,
    url: track.url,
    cover: track.cover,
    coverEmbed: coverEmbed(track.cover),
    format: track.format,
    source: track.source,
    tags: ["vinyl"],
    dateAdded,
    lyrics: "",
    // Discogs 专用
    discogsReleaseId: d?.releaseId ?? "",
    label: d?.label ?? "",
    catalogNumber: d?.catalogNumber ?? "",
    discogsRating: d && d.rating && d.rating !== "0" ? d.rating : "",
    discogsDateAdded: discogsAdded,
    styles: d?.styles ?? [],
    // 详情层
    country: d?.country ?? "",
    released: d?.released ?? "",
    releasedFormatted: d?.releasedFormatted ?? "",
    notes: d?.notes ?? "",
    tracklist: renderTracklist(d?.tracklist),
    barcode: d?.barcode ?? "",
    formatQuantity: d?.formatQuantity ?? "",
    weight: d?.weight ?? "",
    credits: renderCredits(d?.credits),
    videos: renderVideos(d?.videos),
    communityStats: renderCommunityStats(d?.have, d?.want, d?.communityRating),
  };
}
