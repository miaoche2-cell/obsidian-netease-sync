// 模板引擎:读外部 .md 模板或用内置模板,替换 {{占位符}}。
// 列表字段(aliases/genre/tags):独占一行时渲染成 YAML 列表,行内时逗号分隔。
import type { RenderModel } from "../types";
import { yamlStr, yamlList } from "./yaml";
import { BUILTIN_TEMPLATE } from "./builtinTemplate";
import { DISCOGS_TEMPLATE } from "./discogsTemplate";

// 列表型字段名(小写)
const LIST_KEYS = new Set(["aliases", "genre", "tags", "styles"]);

/** 取占位符对应的标量值 */
function scalarValue(model: RenderModel, key: string): string {
  switch (key) {
    case "title": return model.title;
    case "artist": return model.artist;
    case "album": return model.album;
    case "year": return model.year;
    case "datepublished": return model.datePublished;
    case "duration": return model.duration;
    case "region": return model.region;
    case "neteaseid": return model.neteaseId;
    case "idfieldname": return model.idFieldName;
    case "url": return model.url;
    case "cover": return model.cover;
    case "coverembed": return model.coverEmbed;
    case "format": return model.format;
    case "source": return model.source;
    case "dateadded": return model.dateAdded;
    case "lyrics": return model.lyrics;
    // ---- Discogs ----
    case "discogsreleaseid": return model.discogsReleaseId ?? "";
    case "label": return model.label ?? "";
    case "catalognumber": return model.catalogNumber ?? "";
    case "discogsrating": return model.discogsRating ?? "";
    case "discogsdateadded": return model.discogsDateAdded ?? "";
    case "country": return model.country ?? "";
    case "released": return model.released ?? "";
    case "releasedformatted": return model.releasedFormatted ?? "";
    case "notes": return model.notes ?? "";
    case "tracklist": return model.tracklist ?? "";
    case "barcode": return model.barcode ?? "";
    case "formatquantity": return model.formatQuantity ?? "";
    case "weight": return model.weight ?? "";
    case "credits": return model.credits ?? "";
    case "videos": return model.videos ?? "";
    case "communitystats": return model.communityStats ?? "";
    default: return "";
  }
}

function listValue(model: RenderModel, key: string): string[] {
  switch (key) {
    case "aliases": return model.aliases;
    case "genre": return model.genre;
    case "tags": return model.tags;
    case "styles": return model.styles ?? [];
    default: return [];
  }
}

// 匹配一行是否仅为单个占位符(允许前后空白/缩进)
const SOLE_PLACEHOLDER = /^(\s*)\{\{\s*([\w]+)\s*\}\}\s*$/;
// 行内占位符
const INLINE_PLACEHOLDER = /\{\{\s*([\w]+)\s*\}\}/g;

/**
 * 渲染模板。frontmatter 里独占一行的列表占位符 → YAML 列表;
 * 空列表 → 移除该行(保留上面的 key: 空键)。其余行内替换。
 */
export function renderTemplate(template: string, model: RenderModel): string {
  const lines = template.split("\n");
  const out: string[] = [];

  for (const line of lines) {
    const sole = SOLE_PLACEHOLDER.exec(line);
    if (sole) {
      const key = sole[2].toLowerCase();
      if (LIST_KEYS.has(key)) {
        const items = listValue(model, key);
        if (items.length === 0) {
          continue; // 空列表:删除本行
        }
        out.push(yamlList(items));
        continue;
      }
      if (
        key === "lyrics" ||
        key === "tracklist" ||
        key === "credits" ||
        key === "videos" ||
        key === "communitystats" ||
        key === "notes"
      ) {
        out.push(scalarValue(model, key));
        continue;
      }
      // 其它标量独占行:正常行内处理(走下面)
    }

    // 行内替换
    const replaced = line.replace(INLINE_PLACEHOLDER, (_m, rawKey: string) => {
      const key = rawKey.toLowerCase();
      if (LIST_KEYS.has(key)) {
        // 行内列表 → 逗号分隔(用于正文展示)
        return listValue(model, key).join(", ");
      }
      const v = scalarValue(model, key);
      // frontmatter 标量的 YAML 转义在模板里由字段位置决定;
      // 这里对可能含特殊字符的标量做保护(title/album/artist)。
      if (["title", "album", "artist", "region", "label", "catalognumber", "format"].includes(key)) {
        // 若整行是 "field: {{key}}" 形式,加 YAML 转义;正文里不转义
        return needsYamlEscape(line) ? yamlStr(v) : v;
      }
      return v;
    });
    out.push(replaced);
  }

  return out.join("\n");
}

// 粗判该行是否 frontmatter 的 "key: value" 形式(需要 YAML 转义)
function needsYamlEscape(line: string): boolean {
  return /^\s*[\w]+:\s*\{\{/.test(line);
}

export function getBuiltinTemplate(): string {
  return BUILTIN_TEMPLATE;
}

export function getDiscogsTemplate(): string {
  return DISCOGS_TEMPLATE;
}
