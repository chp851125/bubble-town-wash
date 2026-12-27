/** 訊息格式有不相容的改動時加一，避免新舊版本混在同一房。 */
export const PROTOCOL = 5

export interface RosterEntry {
  slot: number
  peer: string
  /** 玩家暱稱，沒填是空字串 */
  name: string
}

/** 房間管理訊息。 */
export type RoomMsg =
  | {t: 'who'}
  | {t: 'host'; since: number; nonce: number}
  | {t: 'join'; cid: string; v: number; name: string}
  | {t: 'welcome'; slot: number}
  | {t: 'reject'; why: 'full' | 'version' | 'moved'}
  | {t: 'roster'; players: RosterEntry[]}
  | {t: 'bye'}
