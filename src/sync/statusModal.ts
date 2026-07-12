// 同步状态面板:实时进度 + 停止按钮
import { App, Modal } from "obsidian";
import type { SyncProgress } from "../types";

export class SyncStatusModal extends Modal {
  private cancelled = false;
  private onStop?: () => void;

  // UI 元素
  private phaseEl!: HTMLElement;
  private barFill!: HTMLElement;
  private countEl!: HTMLElement;
  private currentEl!: HTMLElement;
  private statEl!: HTMLElement;
  private stopBtn!: HTMLButtonElement;

  constructor(app: App, onStop?: () => void) {
    super(app);
    this.onStop = onStop;
  }

  isCancelled(): boolean {
    return this.cancelled;
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("netease-sync-status");

    contentEl.createEl("h3", { text: "网易云音乐同步" });

    this.phaseEl = contentEl.createEl("div", {
      cls: "ns-phase",
      text: "准备中…",
    });

    // 进度条
    const barWrap = contentEl.createEl("div", { cls: "ns-bar" });
    this.barFill = barWrap.createEl("div", { cls: "ns-bar-fill" });

    this.countEl = contentEl.createEl("div", { cls: "ns-count", text: "0 / 0" });
    this.currentEl = contentEl.createEl("div", { cls: "ns-current", text: "" });
    this.statEl = contentEl.createEl("div", { cls: "ns-stat", text: "" });

    // 按钮
    const btnRow = contentEl.createEl("div", { cls: "ns-btn-row" });
    this.stopBtn = btnRow.createEl("button", { text: "停止", cls: "mod-warning" });
    this.stopBtn.onclick = () => {
      this.cancelled = true;
      this.stopBtn.disabled = true;
      this.stopBtn.setText("正在停止…");
      this.onStop?.();
    };
  }

  update(p: SyncProgress): void {
    const pct = p.total > 0 ? Math.round((p.current / p.total) * 100) : 0;
    this.phaseEl.setText(p.phase);
    this.barFill.style.width = `${pct}%`;
    this.countEl.setText(`${p.current} / ${p.total}  (${pct}%)`);
    this.currentEl.setText(p.currentTitle ? `当前:${p.currentTitle}` : "");
    const r = p.report;
    this.statEl.setText(
      `新建 ${r.created}｜更新 ${r.updated}｜跳过重复 ${r.skippedDup}｜跳过已存在 ${r.skippedExist}｜错误 ${r.errors}`
    );

    if (p.done) {
      this.barFill.addClass(p.cancelled ? "ns-cancelled" : "ns-done");
      this.stopBtn.setText("关闭");
      this.stopBtn.disabled = false;
      this.stopBtn.removeClass("mod-warning");
      this.stopBtn.addClass("mod-cta");
      this.stopBtn.onclick = () => this.close();
    }
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
