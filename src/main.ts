import { Notice, Plugin } from "obsidian";
import {
  MusicSyncSettings,
  DEFAULT_SETTINGS,
  MusicSyncSettingTab,
} from "./settings";
import { EnrichCache, EnrichCacheData } from "./enrich/enrichCache";
import { SyncEngine, SyncJob } from "./sync/syncEngine";
import { SyncStatusModal } from "./sync/statusModal";
import { NeteaseSource } from "./sources/neteaseSource";
import { DiscogsSource } from "./sources/discogsSource";
import { isDesktop } from "./util/fsHost";
import { downloadCover } from "./util/coverDownload";
import { buildRenderModel, buildDiscogsModel, getBuiltin } from "./sync/syncEngine";

// data.json 结构:设置 + enrich 缓存分开存
interface PluginData {
  settings: MusicSyncSettings;
  enrichCache: EnrichCacheData;
}

export default class NeteaseSyncPlugin extends Plugin {
  settings!: MusicSyncSettings;
  enrichCache!: EnrichCache;
  private syncing = false;

  async onload(): Promise<void> {
    await this.loadPluginData();

    this.addSettingTab(new MusicSyncSettingTab(this.app, this));

    // 网易云
    this.addRibbonIcon("music", "同步网易云音乐", () => this.runNeteaseSync());
    this.addCommand({
      id: "sync-netease",
      name: "同步网易云音乐",
      callback: () => this.runNeteaseSync(),
    });

    // Discogs
    this.addRibbonIcon("disc", "同步 Discogs 唱片", () => this.runDiscogsSync());
    this.addCommand({
      id: "sync-discogs",
      name: "同步 Discogs 唱片",
      callback: () => this.runDiscogsSync(),
    });
  }

  async onunload(): Promise<void> {
    await this.flushEnrichCache();
  }

  // ---- 公共同步入口 ----

  async runNeteaseSync(): Promise<void> {
    if (!this.checkGuard()) return;
    const s = this.settings;
    const engine = new SyncEngine(
      this.app,
      s,
      this.enrichCache,
      () => this.flushEnrichCache()
    );

    await this.runWithPanel(engine, {
      sources: [new NeteaseSource(s.cacheDir)],
      outputDir: s.outputDir,
      templatePath: s.templatePath,
      builtinTemplate: getBuiltin("netease"),
      dedupeIdField: "netease_id",
      buildModel: async (track, dateAdded) => {
        const enrich = await engine.enrichNetease(track);
        await this.maybeDownloadCover(track);
        return buildRenderModel(track, enrich, dateAdded);
      },
      updateFields: async (track, dateAdded) => {
        const enrich = await engine.enrichNetease(track);
        return {
          genre: enrich.genre,
          region: enrich.region,
          aliases: enrich.aliases,
          cover: track.cover,
        };
      },
    });
  }

  async runDiscogsSync(): Promise<void> {
    if (!this.checkGuard()) return;
    const s = this.settings;
    if (!s.discogsToken) {
      new Notice("请先在设置里填写 Discogs Token");
      return;
    }
    const engine = new SyncEngine(
      this.app,
      s,
      this.enrichCache,
      () => this.flushEnrichCache()
    );

    await this.runWithPanel(engine, {
      sources: [
        new DiscogsSource(s.discogsToken, s.requestDelayMs),
      ],
      outputDir: s.discogsOutputDir,
      templatePath: s.discogsTemplatePath,
      builtinTemplate: getBuiltin("discogs"),
      dedupeIdField: "discogs_release_id",
      buildModel: async (track, dateAdded) => {
        await this.maybeDownloadCover(track);
        return buildDiscogsModel(track, dateAdded);
      },
      updateFields: async (track, _dateAdded) => ({
        cover: track.cover,
        format: track.format,
        label: track.discogs?.label ?? "",
        catalog_number: track.discogs?.catalogNumber ?? "",
        discogs_rating: track.discogs?.rating ?? "",
        discogs_date_added: track.discogs?.collectionDateAdded
          ? track.discogs.collectionDateAdded.slice(0, 10)
          : "",
      }),
    });
  }

  // ---- 内部 ----

  /** 开关开启时下载封面到本地,写回 track.cover 为 vault 相对路径 */
  private async maybeDownloadCover(track: {
    cover: string;
    source: string;
    sourceId: string;
  }): Promise<void> {
    const s = this.settings;
    if (!s.downloadCovers || !track.cover) return;
    if (!/^https?:\/\//i.test(track.cover)) return; // 已是本地路径
    const local = await downloadCover(
      this.app,
      track.cover,
      s.coversDir,
      track.source,
      track.sourceId
    );
    track.cover = local;
  }

  private checkGuard(): boolean {
    if (this.syncing) {
      new Notice("同步已在进行中…");
      return false;
    }
    if (!isDesktop()) {
      new Notice("本插件仅支持桌面端");
      return false;
    }
    return true;
  }

  private async runWithPanel(
    engine: SyncEngine,
    job: SyncJob
  ): Promise<void> {
    this.syncing = true;
    const modal = new SyncStatusModal(this.app);
    modal.open();
    try {
      await engine.run(job, {
        onProgress: (p) => modal.update(p),
        isCancelled: () => modal.isCancelled(),
      });
    } catch (e) {
      new Notice(`同步出错: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      this.syncing = false;
    }
  }

  private async loadPluginData(): Promise<void> {
    const data = (await this.loadData()) as PluginData | null;
    this.settings = Object.assign({}, DEFAULT_SETTINGS, data?.settings ?? {});
    this.enrichCache = new EnrichCache(data?.enrichCache ?? {});
  }

  async saveSettings(): Promise<void> {
    await this.savePluginData();
  }

  async flushEnrichCache(): Promise<void> {
    if (this.enrichCache.isDirty()) {
      await this.savePluginData();
      this.enrichCache.markClean();
    }
  }

  private async savePluginData(): Promise<void> {
    const data: PluginData = {
      settings: this.settings,
      enrichCache: this.enrichCache.toJSON(),
    };
    await this.saveData(data);
  }
}
