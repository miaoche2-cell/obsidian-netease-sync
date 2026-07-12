import { App, PluginSettingTab, Setting, Notice, normalizePath } from "obsidian";
import type NeteaseSyncPlugin from "./main";
import { MdFileSuggest } from "./util/fileSuggest";

export interface MusicSyncSettings {
  cacheDir: string; // MusicLyricApp cache 绝对路径(vault 外)
  outputDir: string; // vault 内相对路径
  templatePath: string; // vault 内模板 .md 路径,空=用内置模板
  lastfmApiKey: string;
  discogsToken: string; // 第二阶段用
  discogsOutputDir: string; // 第二阶段:实体唱片笔记输出目录
  discogsTemplatePath: string; // 第二阶段:Discogs 模板,空=内置
  enableLastfm: boolean;
  dedupe: boolean; // 去重开关
  overwriteExisting: boolean; // 命中时是否更新
  requestDelayMs: number;
  genreLimit: number;
  downloadCovers: boolean; // 下载封面到本地(否则用在线 URL)
  coversDir: string; // 封面本地目录(vault 内相对路径)
}

export const DEFAULT_SETTINGS: MusicSyncSettings = {
  cacheDir: "",
  outputDir: "书影音/书影音游播/music",
  templatePath: "",
  lastfmApiKey: "",
  discogsToken: "",
  discogsOutputDir: "书影音/唱片",
  discogsTemplatePath: "",
  enableLastfm: true,
  dedupe: true,
  overwriteExisting: false,
  requestDelayMs: 400,
  genreLimit: 6,
  downloadCovers: false,
  coversDir: "书影音/covers",
};

export class MusicSyncSettingTab extends PluginSettingTab {
  plugin: NeteaseSyncPlugin;

  constructor(app: App, plugin: NeteaseSyncPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "网易云音乐同步" });

    // ---- 路径 ----
    containerEl.createEl("h3", { text: "路径" });

    new Setting(containerEl)
      .setName("缓存目录")
      .setDesc("MusicLyricApp 的 cache 文件夹绝对路径(在 vault 外,用系统路径)")
      .addText((t) =>
        t
          .setPlaceholder("C:\\Users\\...\\MusicLyricApp\\cache")
          .setValue(this.plugin.settings.cacheDir)
          .onChange(async (v) => {
            this.plugin.settings.cacheDir = v.trim();
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("输出目录")
      .setDesc("生成的笔记存放位置(vault 内相对路径)")
      .addText((t) =>
        t
          .setPlaceholder("书影音/书影音游播/music")
          .setValue(this.plugin.settings.outputDir)
          .onChange(async (v) => {
            this.plugin.settings.outputDir = normalizePath(v.trim());
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("模板文件")
      .setDesc("输入关键词搜索 vault 内的 .md 文件并选择。留空则用内置标准模板(与样本一致)")
      .addText((t) => {
        t.setPlaceholder("留空=内置模板;或输入关键词搜索…")
          .setValue(this.plugin.settings.templatePath)
          .onChange(async (v) => {
            this.plugin.settings.templatePath = v.trim();
            await this.plugin.saveSettings();
          });
        new MdFileSuggest(this.app, t.inputEl, async (path) => {
          this.plugin.settings.templatePath = path;
          await this.plugin.saveSettings();
        });
      });

    // ---- API ----
    containerEl.createEl("h3", { text: "API" });

    new Setting(containerEl)
      .setName("Last.fm API Key")
      .setDesc("用于查询歌手流派/地区。免费申请:https://www.last.fm/api/account/create。留空或关闭下方开关则跳过流派查询")
      .addText((t) => {
        t.setValue(this.plugin.settings.lastfmApiKey).onChange(async (v) => {
          this.plugin.settings.lastfmApiKey = v.trim();
          await this.plugin.saveSettings();
        });
        t.inputEl.type = "password";
      });

    new Setting(containerEl)
      .setName("启用 Last.fm 流派查询")
      .addToggle((tg) =>
        tg.setValue(this.plugin.settings.enableLastfm).onChange(async (v) => {
          this.plugin.settings.enableLastfm = v;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("Discogs Token")
      .setDesc("第二阶段实体唱片同步用(当前未启用)")
      .addText((t) => {
        t.setValue(this.plugin.settings.discogsToken).onChange(async (v) => {
          this.plugin.settings.discogsToken = v.trim();
          await this.plugin.saveSettings();
        });
        t.inputEl.type = "password";
      });

    // ---- Discogs 路径(第二阶段) ----
    containerEl.createEl("h3", { text: "Discogs(第二阶段,当前未启用)" });

    new Setting(containerEl)
      .setName("Discogs 输出目录")
      .setDesc("实体唱片笔记的存放位置(与网易云分开,vault 内相对路径)")
      .addText((t) =>
        t
          .setPlaceholder("书影音/唱片")
          .setValue(this.plugin.settings.discogsOutputDir)
          .onChange(async (v) => {
            this.plugin.settings.discogsOutputDir = normalizePath(v.trim());
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Discogs 模板文件")
      .setDesc("输入关键词搜索 .md 文件。留空则用内置 Discogs 模板")
      .addText((t) => {
        t.setPlaceholder("留空=内置模板;或输入关键词搜索…")
          .setValue(this.plugin.settings.discogsTemplatePath)
          .onChange(async (v) => {
            this.plugin.settings.discogsTemplatePath = v.trim();
            await this.plugin.saveSettings();
          });
        new MdFileSuggest(this.app, t.inputEl, async (path) => {
          this.plugin.settings.discogsTemplatePath = path;
          await this.plugin.saveSettings();
        });
      });

    // ---- 同步选项 ----
    containerEl.createEl("h3", { text: "同步选项" });

    new Setting(containerEl)
      .setName("去重")
      .setDesc("按 netease_id 跳过已存在的笔记。关闭则全部生成(文件名带 id 后缀)")
      .addToggle((tg) =>
        tg.setValue(this.plugin.settings.dedupe).onChange(async (v) => {
          this.plugin.settings.dedupe = v;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("覆盖已存在")
      .setDesc(
        "去重命中时:关闭=跳过;开启=只更新流派/地区/别名/封面,保留你手填的评分/标签/评论"
      )
      .addToggle((tg) =>
        tg.setValue(this.plugin.settings.overwriteExisting).onChange(async (v) => {
          this.plugin.settings.overwriteExisting = v;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("网易云请求间隔 (ms)")
      .setDesc("礼貌限速,避免请求过快")
      .addSlider((sl) =>
        sl
          .setLimits(0, 2000, 100)
          .setValue(this.plugin.settings.requestDelayMs)
          .setDynamicTooltip()
          .onChange(async (v) => {
            this.plugin.settings.requestDelayMs = v;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("流派数量上限")
      .addSlider((sl) =>
        sl
          .setLimits(1, 10, 1)
          .setValue(this.plugin.settings.genreLimit)
          .setDynamicTooltip()
          .onChange(async (v) => {
            this.plugin.settings.genreLimit = v;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("下载封面到本地")
      .setDesc(
        "关闭:笔记 cover 用在线 URL(快、省空间)。开启:下载图片到下方目录,离线可看、永久保存"
      )
      .addToggle((tg) =>
        tg.setValue(this.plugin.settings.downloadCovers).onChange(async (v) => {
          this.plugin.settings.downloadCovers = v;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("封面本地目录")
      .setDesc("下载封面的存放位置(vault 内相对路径),仅当上方开关开启时生效")
      .addText((t) =>
        t
          .setPlaceholder("书影音/covers")
          .setValue(this.plugin.settings.coversDir)
          .onChange(async (v) => {
            this.plugin.settings.coversDir = normalizePath(v.trim());
            await this.plugin.saveSettings();
          })
      );

    // ---- 操作 ----
    containerEl.createEl("h3", { text: "操作" });

    new Setting(containerEl)
      .setName("立即同步")
      .setDesc("网易云:读缓存生成歌曲笔记;Discogs:拉取收藏生成唱片笔记")
      .addButton((b) =>
        b
          .setButtonText("同步网易云")
          .setCta()
          .onClick(() => this.plugin.runNeteaseSync())
      )
      .addButton((b) =>
        b
          .setButtonText("同步 Discogs")
          .onClick(() => this.plugin.runDiscogsSync())
      );

    new Setting(containerEl)
      .setName("清空增强缓存")
      .setDesc("清除已缓存的歌手流派/歌曲别名,下次同步重新查询")
      .addButton((b) =>
        b.setButtonText("清空").onClick(async () => {
          this.plugin.enrichCache.clear();
          await this.plugin.flushEnrichCache();
          new Notice("增强缓存已清空");
        })
      );
  }
}
