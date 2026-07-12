// 多来源抽象接口(第二阶段 Discogs 扩展点)
import type { RawTrack } from "../types";

export interface MusicSource {
  /** 来源标识,如 "netease" | "discogs" */
  readonly id: string;
  /** 配置是否齐全(缺路径/token 则跳过该来源) */
  isConfigured(): boolean;
  /** 产出统一的 RawTrack 数组(未 enrich) */
  collect(): Promise<RawTrack[]>;
}
