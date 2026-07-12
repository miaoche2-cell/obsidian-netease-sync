// enrich 缓存:artist→{genre,region}、song→alias 持久化到插件 data.json
// 结构与 Python 的 enrich_cache.json 同构,可导入旧缓存。

interface ArtistEntry {
  genre: string[];
  region: string;
}

/** data.json 中缓存部分的结构 */
export interface EnrichCacheData {
  [key: string]: ArtistEntry | string[];
  // artist 名 → ArtistEntry
  // "__song_alias_<id>" → string[]
}

export class EnrichCache {
  private data: EnrichCacheData;
  private dirty = false;

  constructor(initial?: EnrichCacheData) {
    this.data = initial ?? {};
  }

  getArtist(artist: string): ArtistEntry | undefined {
    const v = this.data[artist];
    if (v && !Array.isArray(v)) return v as ArtistEntry;
    return undefined;
  }

  setArtist(artist: string, entry: ArtistEntry): void {
    this.data[artist] = entry;
    this.dirty = true;
  }

  getSongAlias(songId: string): string[] | undefined {
    const v = this.data[`__song_alias_${songId}`];
    if (Array.isArray(v)) return v;
    return undefined;
  }

  setSongAlias(songId: string, aliases: string[]): void {
    this.data[`__song_alias_${songId}`] = aliases;
    this.dirty = true;
  }

  isDirty(): boolean {
    return this.dirty;
  }

  markClean(): void {
    this.dirty = false;
  }

  toJSON(): EnrichCacheData {
    return this.data;
  }

  clear(): void {
    this.data = {};
    this.dirty = true;
  }

  /** 合并导入旧的 enrich_cache.json 内容 */
  importLegacy(legacy: EnrichCacheData): number {
    let n = 0;
    for (const k of Object.keys(legacy)) {
      if (!(k in this.data)) {
        this.data[k] = legacy[k];
        n++;
      }
    }
    if (n > 0) this.dirty = true;
    return n;
  }
}
