import {BALANCE} from '../config/balance'

export type UpgradeKind = keyof typeof BALANCE.upgrades
export const UPGRADE_KINDS = Object.keys(BALANCE.upgrades) as UpgradeKind[]

/** 全隊共用、由房主保管的進度。 */
export interface Shared {
  coins: number
  up: Record<UpgradeKind, number>
  /** 已經整座洗完過的城鎮 */
  cleared: string[]
}

export const newShared = (): Shared => ({coins: 0, up: {pressure: 0, width: 0, speed: 0}, cleared: []})

/** 第一座永遠開放；其餘要先洗完前一座。 */
export function isUnlocked(order: readonly string[], cleared: readonly string[], id: string): boolean {
  const at = order.indexOf(id)
  return at === 0 || (at > 0 && cleared.includes(order[at - 1]))
}

const factor = (s: Shared, k: UpgradeKind) => 1 + s.up[k] * BALANCE.upgrades[k].step
const townBalance = (id: string) => BALANCE.towns[id] ?? {resist: 1, zoneCoins: 100, townCoins: 200}

export const washPower = (s: Shared, town: string) => (BALANCE.wash.power * factor(s, 'pressure')) / townBalance(town).resist
export const washRadius = (s: Shared) => BALANCE.wash.radius * factor(s, 'width')
export const walkSpeed = (s: Shared) => BALANCE.player.speed * factor(s, 'speed')

export const zoneReward = (town: string) => townBalance(town).zoneCoins
export const townReward = (town: string) => townBalance(town).townCoins

/** 下一級的價格；已滿級回傳 null。 */
export const nextCost = (s: Shared, k: UpgradeKind): number | null => BALANCE.upgrades[k].costs[s.up[k]] ?? null

/** 金幣足夠且未滿級才會購買。 */
export function buy(s: Shared, k: UpgradeKind): boolean {
  const cost = UPGRADE_KINDS.includes(k) ? nextCost(s, k) : null
  if (cost === null || s.coins < cost) return false
  s.coins -= cost
  s.up[k]++
  return true
}

/** 檢查外來的進度資料，數值不合理就修正到合法範圍。 */
export function sanitizeShared(raw: unknown, order: readonly string[]): Shared {
  const r = (raw ?? {}) as Partial<Shared>
  const int = (v: unknown, max: number) => (Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v as number))) : 0)
  const out = newShared()
  out.coins = int(r.coins, 9_999_999)
  for (const k of UPGRADE_KINDS) out.up[k] = int(r.up?.[k], BALANCE.upgrades[k].costs.length)
  if (Array.isArray(r.cleared)) out.cleared = order.filter(id => r.cleared!.includes(id))
  return out
}
