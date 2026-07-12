// Discogs 官方 API:用 token 拉当前用户的 collection(分页),解析成 RawTrack。
// 借鉴 vinyl-catalog-tools 的鉴权方式(Authorization: Discogs token=xxx),
// 但改为直接拉整个 collection(它靠 CSV 导入)。
import { requestUrl } from "obsidian";
import type { RawTrack } from "../types";

const UA = "NeteaseSync-Obsidian/0.1 +https://github.com/meowphy/netease-sync";
const API = "https://api.discogs.com";

interface DiscogsIdentity {
  username: string;
}

interface DiscogsCollectionResponse {
  pagination: { page: number; pages: number; items: number };
  releases: DiscogsCollectionItem[];
}

interface DiscogsReleaseDetail {
  country?: string;
  released?: string;
  released_formatted?: string;
  notes?: string;
  tracklist?: { position?: string; type_?: string; title?: string; duration?: string }[];
  identifiers?: { type?: string; value?: string; description?: string }[];
  format_quantity?: number;
  estimated_weight?: number;
  extraartists?: { name?: string; role?: string }[];
  videos?: { title?: string; uri?: string }[];
  community?: {
    have?: number;
    want?: number;
    rating?: { average?: number; count?: number };
  };
}

interface DiscogsCollectionItem {
  id: number; // release id
  date_added: string;
  rating: number;
  basic_information: {
    id: number;
    title: string;
    year: number;
    cover_image?: string;
    thumb?: string;
    formats?: { name: string; qty?: string; descriptions?: string[] }[];
    labels?: { name: string; catno?: string }[];
    artists?: { name: string; anv?: string; join?: string }[];
    genres?: string[];
    styles?: string[];
  };
}

function authHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Discogs token=${token}`,
    "User-Agent": UA,
  };
}

/** 用 token 查当前登录用户名。失败抛错。 */
export async function fetchIdentity(token: string): Promise<string> {
  const res = await requestUrl({
    url: `${API}/oauth/identity`,
    headers: authHeaders(token),
    throw: false,
  });
  if (res.status !== 200) {
    throw new Error(`Discogs 身份验证失败 (HTTP ${res.status})，请检查 token`);
  }
  const id = res.json as DiscogsIdentity;
  if (!id?.username) throw new Error("Discogs 未返回用户名");
  return id.username;
}

/** 组装载体描述:"Vinyl, LP, Album" */
function formatDesc(item: DiscogsCollectionItem): string {
  const fmts = item.basic_information.formats ?? [];
  const parts: string[] = [];
  for (const f of fmts) {
    if (f.name) parts.push(f.name);
    for (const d of f.descriptions ?? []) parts.push(d);
  }
  return parts.join(", ");
}

/** 拼艺术家名(处理 anv 别名显示、join 连接词) */
function artistNames(item: DiscogsCollectionItem): string[] {
  const arts = item.basic_information.artists ?? [];
  const names = arts.map((a) => (a.anv && a.anv.trim() ? a.anv : a.name).trim());
  // 去掉 Discogs 常见的编号后缀 " (2)" 之类
  return names.map((n) => n.replace(/\s*\(\d+\)$/, "")).filter(Boolean);
}

/** 单个 collection item → RawTrack */
function itemToTrack(item: DiscogsCollectionItem): RawTrack {
  const bi = item.basic_information;
  const releaseId = String(item.id);
  const label = bi.labels?.[0]?.name?.trim() ?? "";
  const catno = bi.labels?.[0]?.catno?.trim() ?? "";
  const fmt = formatDesc(item);
  return {
    source: "discogs",
    sourceId: releaseId,
    idFieldName: "discogs_release_id",
    title: (bi.title ?? "").trim(),
    artists: artistNames(item),
    album: (bi.title ?? "").trim(),
    cover: bi.cover_image ?? bi.thumb ?? "",
    url: `https://www.discogs.com/release/${releaseId}`,
    format: fmt,
    discogs: {
      releaseId,
      label,
      catalogNumber: catno,
      formatDesc: fmt,
      genres: bi.genres ?? [],
      styles: bi.styles ?? [],
      rating: String(item.rating ?? 0),
      collectionDateAdded: item.date_added ?? "",
      year: bi.year ? String(bi.year) : "",
    },
  };
}

/**
 * 拉取用户整个 collection(folder 0 = All)。分页遍历。
 * onPage 回调用于进度提示。
 */
export async function fetchCollection(
  token: string,
  username: string,
  requestDelayMs = 400,
  onPage?: (page: number, pages: number) => void
): Promise<RawTrack[]> {
  const out: RawTrack[] = [];
  let page = 1;
  let pages = 1;
  do {
    const url =
      `${API}/users/${encodeURIComponent(username)}/collection/folders/0/releases` +
      `?per_page=100&page=${page}&sort=added&sort_order=desc`;
    const res = await requestUrl({ url, headers: authHeaders(token), throw: false });
    if (res.status !== 200) {
      throw new Error(`拉取 collection 失败 (HTTP ${res.status})`);
    }
    const data = res.json as DiscogsCollectionResponse;
    pages = data.pagination?.pages ?? 1;
    onPage?.(page, pages);
    for (const item of data.releases ?? []) {
      const t = itemToTrack(item);
      if (t.title) out.push(t);
    }
    page++;
    if (page <= pages && requestDelayMs > 0) {
      await new Promise((r) => window.setTimeout(r, requestDelayMs));
    }
  } while (page <= pages);
  return out;
}

/** 查单张 release 详情,把 country/released/notes/tracklist 合并进 track.discogs。 */
export async function fetchReleaseDetail(
  token: string,
  track: RawTrack
): Promise<void> {
  if (!track.discogs) return;
  const res = await requestUrl({
    url: `${API}/releases/${encodeURIComponent(track.discogs.releaseId)}`,
    headers: authHeaders(token),
    throw: false,
  });
  if (res.status !== 200) return; // 详情拉不到不影响基础字段
  const d = res.json as DiscogsReleaseDetail;
  const x = track.discogs;
  x.country = (d.country ?? "").trim();
  x.released = (d.released ?? "").trim();
  x.releasedFormatted = (d.released_formatted ?? "").trim();
  x.notes = (d.notes ?? "").trim();
  x.tracklist = (d.tracklist ?? [])
    .filter((t) => (t.type_ ?? "track") === "track") // 跳过 heading/index 分隔行
    .map((t) => ({
      position: (t.position ?? "").trim(),
      title: (t.title ?? "").trim(),
      duration: (t.duration ?? "").trim(),
    }));
  // 条码(优先取 Barcode 类型)
  const barcode = (d.identifiers ?? []).find(
    (i) => (i.type ?? "").toLowerCase() === "barcode"
  );
  x.barcode = (barcode?.value ?? "").trim();
  x.formatQuantity = d.format_quantity ? String(d.format_quantity) : "";
  x.weight = d.estimated_weight ? String(d.estimated_weight) : "";
  // 制作人等 "Producer: 名字"
  x.credits = (d.extraartists ?? [])
    .map((a) => {
      const role = (a.role ?? "").trim();
      const name = (a.name ?? "").trim();
      return role ? `${role}: ${name}` : name;
    })
    .filter(Boolean);
  x.videos = (d.videos ?? [])
    .map((v) => ({ title: (v.title ?? "").trim(), uri: (v.uri ?? "").trim() }))
    .filter((v) => v.uri);
  x.have = d.community?.have != null ? String(d.community.have) : "";
  x.want = d.community?.want != null ? String(d.community.want) : "";
  x.communityRating =
    d.community?.rating?.average != null ? String(d.community.rating.average) : "";
}
