// Discogs 实体唱片内置模板。字段对齐用户现有 Discogs 笔记,视觉风格对齐网易云模板。
// 占位符由 templateEngine 替换。列表字段(genre/styles/tags)独占行→YAML列表,行内→逗号分隔。

export const DISCOGS_TEMPLATE = `---
title: {{title}}
artist: {{artist}}
year: "{{year}}"
released: {{released}}
released_formatted: {{releasedFormatted}}
country: {{country}}
discogs_release_id: "{{discogsReleaseId}}"
catalog_number: {{catalogNumber}}
barcode: "{{barcode}}"
label: {{label}}
format: {{format}}
format_quantity: {{formatQuantity}}
weight: {{weight}}
genre:
{{genre}}
styles:
{{styles}}
discogs_rating: "{{discogsRating}}"
discogs_date_added: {{discogsDateAdded}}
url: {{url}}
cover: {{cover}}
source: {{source}}
tags:
{{tags}}
myRating:
myTags:
date_added: {{dateAdded}}
---

> [!info]+ 唱片信息
> <div style="display: grid; grid-template-columns: 200px auto; gap: 20px;">
> <div>
>
> {{coverEmbed}}
> </div>
> <div>
>
> **💿 专辑**：《{{title}}》
> **🎤 艺术家**：\`= this.artist\`
> **📅 年份**：{{year}}
> **🌍 发行国**：\`= this.country\`
> **🏷 厂牌**：\`= this.label\`
> **🔢 编号**：\`= this.catalog_number\`
> **📊 条码**：\`= this.barcode\`
> **📀 载体**：\`= this.format\`
> **🎼 流派**：\`= this.genre\`
> **🎨 风格**：\`= this.styles\`
> **⭐ Discogs 评分**：\`= this.discogs_rating\`
> **💛 个人评分**：\`= this.myRating\`
> **📌 我的标签**：\`= this.myTags\`
> **🔗 Discogs**：[{{title}}]({{url}})
> **🕐 收藏于**：{{discogsDateAdded}}
> </div>
> </div>

## 社区数据

{{communityStats}}

## 版本说明

{{notes}}

## 制作人员

{{credits}}

## 我的评论


## 曲目

{{tracklist}}

## 视频

{{videos}}
`;
