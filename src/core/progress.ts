/** 全隊共用、由房主保管的進度。 */
export interface Shared {
  /** 已經整座洗完過的城鎮 */
  cleared: string[]
}

export const newShared = (): Shared => ({cleared: []})

/** 第一座永遠開放；其餘要先洗完前一座。 */
export function isUnlocked(order: readonly string[], cleared: readonly string[], id: string): boolean {
  const at = order.indexOf(id)
  return at === 0 || (at > 0 && cleared.includes(order[at - 1]))
}
