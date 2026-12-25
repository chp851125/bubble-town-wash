/** 訊息格式有不相容的改動時加一，避免新舊版本混在同一房。 */
export const PROTOCOL = 2

export interface RosterEntry {
  slot: number
  peer: string
}

/** 房間管理訊息。 */
export type RoomMsg =
  | {t: 'who'}
  | {t: 'host'; since: number; nonce: number}
  | {t: 'join'; cid: string; v: number}
  | {t: 'welcome'; slot: number}
  | {t: 'reject'; why: 'full' | 'version'}
  | {t: 'roster'; players: RosterEntry[]}
  | {t: 'bye'}
