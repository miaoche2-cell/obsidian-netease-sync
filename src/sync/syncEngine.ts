// 同步编排:遍历来源 → 去重 → enrich/build → 渲染 → 写盘 → 进度回调 + 可取消
// 通过 SyncJob 抽象来源差异(模板/输出目录/去重键/模型构造),run() 保持通用。
import { App, Notice, TFile, normalizePath } from "obsidian";
import type { MusicSyncSettings } from "../settings";
import type { MusicSource } from "../sources/source";
import type { RawTrack, RenderModel, SyncReport, SyncProgress } from "../types";
import { EnrichCache } from "../enrich/enrichCache";
import { lookupArtistGenre } from "../enrich/lastfm";
import { lookupSongAlias } from "../enrich/neteaseApi";
import { buildExistingIdMap } from "./dedupe";
import { buildRenderModel, buildDiscogsModel } from "../render/model";
import {
  renderTemplate,
  getBuiltinTemplate,
  getDiscogsTemplate,
} from "../render/templateEngine";
import { noteFileName } from "../util/filename";

function sleep(ms: number): Promise<void> {
  return new Promise((r) => window.setTimeout(r, ms));
}

export interface SyncHooks {
  onProgress?: (p: SyncProgress) => void;
  isCancelled?: () => boolean;
}

/** 一次同步任务的配置:抽象网易云 / Discogs 的差异 */
export interface SyncJob {
  sources: MusicSource[];
  outputDir: string;
  templatePath: string; // vault 内路径,空=用内置
  builtinTemplate: string; // 该来源的内置模板
  dedupeIdField: string; // frontmatter 去重键,如 "netease_id"
  /** 构造 RenderModel;网易云会用到 enrich(异步) */
  buildModel: (track: RawTrack, dateAdded: string) => Promise<RenderModel>;
  /** 覆盖模式更新的字段;返回要写入 frontmatter 的键值 */
  updateFields: (
    track: RawTrack,
    dateAdded: string
  ) => Promise<Record<string, unknown>>;
}

export class SyncEngine {
  private hooks: SyncHooks = {};

  constructor(
    private app: App,
    private settings: MusicSyncSettings,
    private cache: EnrichCache,
    private flushCache: () => Promise<void>
  ) {}

  async run(job: SyncJob, hooks: SyncHooks = {}): Promise<SyncReport> {
    this.hooks = hooks;
    const report: SyncReport = {
      total: 0,
      created: 0,
      updated: 0,
      skippedDup: 0,
      skippedExist: 0,
      errors: 0,
    };

    const emit = (patch: Partial<SyncProgress>) => {
      this.hooks.onProgress?.({
        phase: "同步中",
        current: 0,
        total: report.total,
        report,
        done: false,
        cancelled: false,
        ...patch,
      });
    };
    const cancelled = () => this.hooks.isCancelled?.() ?? false;

    const template = await this.loadTemplate(job.templatePath, job.builtinTemplate);

    const outDir = normalizePath(job.outputDir);
    await this.ensureFolder(outDir);

    const existing = this.settings.dedupe
      ? buildExistingIdMap(this.app, outDir, [job.dedupeIdField])
      : new Map<string, TFile>();

    const dateAdded = window.moment().format("YYYY-MM-DD");
    const seenIds = new Set<string>();

    try {
      emit({ phase: "收集中", current: 0, total: 0 });
      const allTracks: RawTrack[] = [];
      for (const src of job.sources) {
        if (!src.isConfigured()) continue;
        try {
          const tracks = await src.collect();
          allTracks.push(...tracks);
        } catch (e) {
          new Notice(`来源 ${src.id} 读取失败: ${errMsg(e)}`);
        }
      }
      report.total = allTracks.length;
      emit({ phase: "同步中", current: 0, total: report.total });

      let i = 0;
      for (const track of allTracks) {
        if (cancelled()) {
          this.hooks.onProgress?.({
            phase: "已停止",
            current: i,
            total: report.total,
            report,
            done: true,
            cancelled: true,
          });
          await this.flushCache();
          return report;
        }
        i++;
        try {
          if (seenIds.has(track.sourceId)) {
            report.skippedDup++;
            continue;
          }
          seenIds.add(track.sourceId);

          if (this.settings.dedupe && existing.has(track.sourceId)) {
            if (!this.settings.overwriteExisting) {
              report.skippedExist++;
              continue;
            }
            const fields = await job.updateFields(track, dateAdded);
            await this.updateFrontmatter(existing.get(track.sourceId)!, fields);
            report.updated++;
          } else {
            const model = await job.buildModel(track, dateAdded);
            const content = renderTemplate(template, model);
            const fname = noteFileName(
              track.title,
              track.artists.join(", "),
              track.sourceId,
              !this.settings.dedupe
            );
            await this.writeNote(outDir, fname, content);
            report.created++;
          }
        } catch {
          report.errors++;
        }

        emit({ current: i, currentTitle: track.title });
      }

      await this.flushCache();
      this.hooks.onProgress?.({
        phase: "完成",
        current: report.total,
        total: report.total,
        report,
        done: true,
        cancelled: false,
      });
    } catch (e) {
      this.hooks.onProgress?.({
        phase: "出错",
        current: 0,
        total: report.total,
        report,
        done: true,
        cancelled: false,
      });
      new Notice(`同步失败: ${errMsg(e)}`);
      throw e;
    }

    return report;
  }

  /** 网易云 enrich:Last.fm 流派/地区 + 网易云别名(带缓存) */
  async enrichNetease(track: RawTrack): Promise<{
    genre: string[];
    region: string;
    aliases: string[];
  }> {
    const s = this.settings;
    let genre: string[] = [];
    let region = "";

    const mainArtist = track.artists[0];
    if (s.enableLastfm && s.lastfmApiKey && mainArtist) {
      const cached = this.cache.getArtist(mainArtist);
      if (cached) {
        genre = cached.genre;
        region = cached.region;
      } else {
        const r = await lookupArtistGenre(mainArtist, s.lastfmApiKey, s.genreLimit);
        genre = r.genre;
        region = r.region;
        this.cache.setArtist(mainArtist, { genre, region });
        if (s.requestDelayMs > 0) await sleep(s.requestDelayMs);
      }
    }

    let aliases: string[] = [];
    const cachedA = this.cache.getSongAlias(track.sourceId);
    if (cachedA) {
      aliases = cachedA;
    } else {
      aliases = await lookupSongAlias(track.sourceId);
      this.cache.setSongAlias(track.sourceId, aliases);
      if (s.requestDelayMs > 0) await sleep(s.requestDelayMs);
    }

    return { genre, region, aliases };
  }

  private async loadTemplate(p: string, builtin: string): Promise<string> {
    if (p) {
      const f = this.app.vault.getAbstractFileByPath(p);
      if (f instanceof TFile) {
        try {
          return await this.app.vault.read(f);
        } catch {
          new Notice(`模板读取失败,使用内置模板: ${p}`);
        }
      } else {
        new Notice(`模板文件不存在,使用内置模板: ${p}`);
      }
    }
    return builtin;
  }

  private async ensureFolder(dir: string): Promise<void> {
    if (!dir) return;
    const parts = dir.split("/");
    let cur = "";
    for (const part of parts) {
      cur = cur ? `${cur}/${part}` : part;
      if (!this.app.vault.getAbstractFileByPath(cur)) {
        try {
          await this.app.vault.createFolder(cur);
        } catch {
          // 已存在则忽略
        }
      }
    }
  }

  private async writeNote(dir: string, fname: string, content: string): Promise<void> {
    const path = dir ? `${dir}/${fname}` : fname;
    const existing = this.app.vault.getAbstractFileByPath(path);
    if (existing instanceof TFile) {
      await this.app.vault.modify(existing, content);
    } else {
      await this.app.vault.create(path, content);
    }
  }

  // 覆盖模式:只更新派生字段,保留用户手填内容
  private async updateFrontmatter(
    file: TFile,
    fields: Record<string, unknown>
  ): Promise<void> {
    await this.app.fileManager.processFrontMatter(
      file,
      (fm: Record<string, unknown>) => {
        for (const [k, v] of Object.entries(fields)) {
          fm[k] = v;
        }
      }
    );
  }
}

export function getBuiltin(kind: "netease" | "discogs"): string {
  return kind === "discogs" ? getDiscogsTemplate() : getBuiltinTemplate();
}

export { buildRenderModel, buildDiscogsModel };

function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
