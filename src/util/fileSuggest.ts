// 给文本输入框挂"输入即搜索"的 .md 文件建议(类似 Obsidian 打开文件)
import { AbstractInputSuggest, App, TFile } from "obsidian";

export class MdFileSuggest extends AbstractInputSuggest<TFile> {
  private inputEl: HTMLInputElement;
  private onPick: (path: string) => void;

  constructor(app: App, inputEl: HTMLInputElement, onPick: (path: string) => void) {
    super(app, inputEl);
    this.inputEl = inputEl;
    this.onPick = onPick;
  }

  getSuggestions(query: string): TFile[] {
    const q = query.toLowerCase();
    const files = this.app.vault.getMarkdownFiles();
    const matched = q
      ? files.filter((f) => f.path.toLowerCase().includes(q))
      : files;
    // 路径排序,最多给 50 条,避免长列表
    return matched
      .sort((a, b) => a.path.localeCompare(b.path))
      .slice(0, 50);
  }

  renderSuggestion(file: TFile, el: HTMLElement): void {
    el.createEl("div", { text: file.basename });
    el.createEl("small", { text: file.path, cls: "ns-suggest-path" });
  }

  selectSuggestion(file: TFile): void {
    this.inputEl.value = file.path;
    this.onPick(file.path);
    this.close();
  }
}
