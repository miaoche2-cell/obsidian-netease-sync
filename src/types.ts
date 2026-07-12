// 共享类型定义

/** MusicLyricApp 缓存 JSON 的结构 */
export interface SongVo {
  Album: string;
  Pics: string;
  Duration: number; // 毫秒
  PublishDate: string; // "YYYY-MM-DD"
  Id: string;
  DisplayId?: string;
  Name: string;
  Singer: string[];
}

export interface LyricVo {
  Lyric: string;
  TranslateLyric: string;
  TransliterationLyric: string;
}

export interface CacheFile {
  Source: number; // 0 = 网易云
  SongId: string;
  SongVo: SongVo;
  LyricVo: LyricVo;
}

/** 各来源统一产出的中间结构(未 enrich) */
export interface RawTrack {
  source: string; // frontmatter 的 source 值,如 "netease"
  sourceId: string; // 去重键值,如 netease_id
  idFieldName: string; // frontmatter 里的键名,如 "netease_id"
  title: string;
  artists: string[];
  album: string;
  cover: string;
  durationMs?: number;
  publishDate?: string; // "YYYY-MM-DD"
  url: string;
  format: string; // "digital" 等
  lyricRaw?: string;
  translateLyricRaw?: string;
  extra?: Record<string, unknown>;
  // ---- Discogs 专用 ----
  discogs?: DiscogsExtra;
}

/** Discogs release 的专有字段 */
export interface DiscogsExtra {
  releaseId: string;
  label: string;
  catalogNumber: string;
  formatDesc: string; // "Vinyl, LP, Album"
  genres: string[];
  styles: string[];
  rating: string; // "0"~"5",0 视为空
  collectionDateAdded: string; // ISO 时间
  year: string;
  // ---- 详情层(查 /releases/{id} 才有,可选) ----
  country?: string; // 发行国
  released?: string; // "2009-11-00" 精确发行日
  releasedFormatted?: string; // "Nov 2009" 易读发行日
  notes?: string; // 版本说明
  tracklist?: DiscogsTrack[]; // 曲目表
  barcode?: string; // 条码
  formatQuantity?: string; // 碟片数
  weight?: string; // 克重(estimated_weight)
  credits?: string[]; // 制作人等 "Producer: 旺福"
  videos?: DiscogsVideo[]; // MV 视频
  have?: string; // 社区拥有人数
  want?: string; // 社区想要人数
  communityRating?: string; // 社区均分
}

export interface DiscogsTrack {
  position: string;
  title: string;
  duration: string;
}

export interface DiscogsVideo {
  title: string;
  uri: string;
}

/** enrich 后补充的字段 */
export interface EnrichResult {
  genre: string[];
  region: string;
  aliases: string[];
}

/** 供模板渲染的完整数据视图 */
export interface RenderModel {
  title: string;
  artist: string; // 逗号分隔
  aliases: string[];
  year: string;
  datePublished: string;
  album: string;
  duration: string; // "m:ss"
  genre: string[];
  region: string;
  neteaseId: string;
  idFieldName: string;
  url: string;
  cover: string; // 原始:URL 或本地 vault 相对路径
  coverEmbed: string; // 正文嵌入用:![](url) 或 ![[localpath]]
  format: string;
  source: string;
  tags: string[];
  dateAdded: string;
  lyrics: string; // 交错后的歌词
  // ---- Discogs 专用(网易云为空) ----
  discogsReleaseId?: string;
  label?: string;
  catalogNumber?: string;
  discogsRating?: string;
  discogsDateAdded?: string; // Discogs 收藏加入时间
  styles?: string[]; // Discogs styles(比 genres 更细)
  country?: string; // 发行国
  released?: string; // 精确发行日
  releasedFormatted?: string; // 易读发行日
  notes?: string; // 版本说明
  tracklist?: string; // 渲染好的曲目表 markdown
  barcode?: string; // 条码
  formatQuantity?: string; // 碟片数
  weight?: string; // 克重
  credits?: string; // 渲染好的制作人 markdown(多行)
  videos?: string; // 渲染好的视频链接 markdown(多行)
  communityStats?: string; // 渲染好的 have/want/均分 表格
}

export interface SyncReport {
  total: number;
  created: number;
  updated: number;
  skippedDup: number;
  skippedExist: number;
  errors: number;
}

/** 同步过程中回报给状态面板的进度 */
export interface SyncProgress {
  phase: string; // "收集中" | "同步中" | "完成" | "已停止"
  current: number;
  total: number;
  currentTitle?: string;
  report: SyncReport;
  done: boolean;
  cancelled: boolean;
}
