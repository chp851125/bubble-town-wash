import type {Shared, UpgradeKind} from '../core/progress'
import type {Stroke} from '../core/world'

/** 遊戲中的訊息，欄位名稱刻意縮短以節省流量。 */
export type GameMsg =
  /** 玩家位置與瞄準點；w 為 1 代表正在噴水 */
  | {t: 'p'; x: number; y: number; a: number; b: number; w: 0 | 1}
  /** 房主結算的清洗批次 */
  | {t: 'w'; q: number; p: number; r: number; s: Stroke[]}
  /** 房主公布的共用進度 */
  | {t: 'g'; g: Shared; e?: number}
  /** 表情 */
  | {t: 'e'; i: number}
  /** 加入者請房主購買升級 */
  | {t: 'buy'; k: UpgradeKind}
  /** 加入者漏接批次時，請房主重傳目前狀態 */
  | {t: 'sync'}

export interface SnapshotMeta {
  town: string
  seq: number
  shared: Shared
}
