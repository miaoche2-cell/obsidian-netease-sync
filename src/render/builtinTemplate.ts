// 内置标准模板,与验收过的 _sample_out.md 完全一致。
// 占位符 {{key}} 由 templateEngine 替换。列表字段在 frontmatter 用 YAML 列表、
// 在正文用逗号分隔,由引擎按上下文处理(见 templateEngine.ts)。

export const BUILTIN_TEMPLATE = `---
title: {{title}}
artist: {{artist}}
aliases:
{{aliases}}
year: "{{year}}"
date_published: {{datePublished}}
album: {{album}}
duration: {{duration}}
genre:
{{genre}}
region: {{region}}
netease_id: "{{neteaseId}}"
url: {{url}}
cover: {{cover}}
format: {{format}}
source: {{source}}
tags:
{{tags}}
rating:
mytags:
date_added: {{dateAdded}}
---

> [!info]+ 基本信息
> <div style="display: grid; grid-template-columns: 200px auto; gap: 20px;">
> <div>
>
> {{coverEmbed}}
> </div>
> <div>
>
> **🎵 歌名**：《{{title}}》
> **🎤 歌手**：\`= this.artist\`
> **💿 专辑**：\`= this.album\`
> **📅 发行**：{{datePublished}}
> **⏱ 时长**：\`= this.duration\`
> **🎼 流派**：\`= this.genre\`
> **🌍 地区**：\`= this.region\`
> **💛 个人评分**：\`= this.rating\`
> **🏷️ 标签**：\`= this.tags\`
> **📌 我的标签**：\`= this.mytags\`
> **🔗 网易云**：[{{title}}]({{url}})
> **🕐 创建**：{{dateAdded}}
> </div>
> </div>

## 我的评论


## 歌词

{{lyrics}}
`;
