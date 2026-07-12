// Discogs 来源:用 token 拉当前用户 collection → RawTrack[],再逐个补详情
import type { MusicSource } from "./source";
import type { RawTrack } from "../types";
import { fetchIdentity, fetchCollection, fetchReleaseDetail } from "../enrich/discogsApi";

export class DiscogsSource implements MusicSource {
  readonly id = "discogs";

  constructor(
    private token: string,
    private requestDelayMs = 400,
    private onProgress?: (msg: string, cur: number, total: number) => void
  ) {}

  isConfigured(): boolean {
    return !!this.token && this.token.trim().length > 0;
  }

  async collect(): Promise<RawTrack[]> {
    const username = await fetchIdentity(this.token);
    const tracks = await fetchCollection(
      this.token,
      username,
      this.requestDelayMs,
      (page, pages) => this.onProgress?.(`拉取收藏 第 ${page}/${pages} 页`, page, pages)
    );

    // 逐个补详情(曲目/发行国/日期/备注)
    let i = 0;
    for (const t of tracks) {
      i++;
      this.onProgress?.(`补详情 ${i}/${tracks.length}`, i, tracks.length);
      try {
        await fetchReleaseDetail(this.token, t);
      } catch {
        // 单张详情失败不影响整体
      }
      if (this.requestDelayMs > 0 && i < tracks.length) {
        await new Promise((r) => window.setTimeout(r, this.requestDelayMs));
      }
    }
    return tracks;
  }
}
