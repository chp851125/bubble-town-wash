import {sanitizeShared, type Shared} from './progress'
import {decodeWorld, deflate, encodeWorld, inflate} from './snapshot'
import type {TownDef} from './town'
import {World} from './world'

/** 完整進度：共用資料、目前城鎮，以及去過的每座城鎮的污垢狀態。 */
export interface GameSave {
  shared: Shared
  town: string
  worlds: Map<string, World>
}

const PREFIX = 'BTW1.'
/** 沒有壓縮的版本，只用在自動存檔 */
const RAW_PREFIX = 'BTW1R.'

/** FNV-1a 檢查碼，用來發現少貼或貼錯。 */
function checksum(data: Uint8Array): number {
  let h = 2166136261
  for (const b of data) h = Math.imul(h ^ b, 16777619)
  return h >>> 0
}

function toBase64(data: Uint8Array): string {
  let s = ''
  for (let i = 0; i < data.length; i += 8192) s += String.fromCharCode(...data.subarray(i, i + 8192))
  return btoa(s).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

const fromBase64 = (s: string) => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0))

function pack(save: GameSave): Uint8Array<ArrayBuffer> {
  const parts = [...save.worlds].map(([id, w]) => [id, encodeWorld(w)] as const)
  const head = new TextEncoder().encode(JSON.stringify({s: save.shared, t: save.town, w: parts.map(([id, d]) => [id, d.length])}))
  const raw = new Uint8Array(4 + head.length + parts.reduce((n, [, d]) => n + d.length, 0))
  new DataView(raw.buffer).setUint32(0, head.length)
  raw.set(head, 4)
  let at = 4 + head.length
  for (const [, d] of parts) {
    raw.set(d, at)
    at += d.length
  }
  return raw
}

/** 產生存檔碼。污垢狀態在第一個 await 之前就取好，之後繼續遊玩不會影響內容。 */
export async function encodeSave(save: GameSave): Promise<string> {
  const raw = pack(save)
  return `${PREFIX}${checksum(raw).toString(36)}.${toBase64(await deflate(raw))}`
}

/** 不壓縮、立刻完成：網頁要關閉時等不到非同步的壓縮。 */
export function encodeSaveNow(save: GameSave): string {
  const raw = pack(save)
  return `${RAW_PREFIX}${checksum(raw).toString(36)}.${toBase64(raw)}`
}

/** 讀取存檔碼；格式錯誤或內容損毀時丟出錯誤。 */
export async function decodeSave(code: string, towns: readonly TownDef[]): Promise<GameSave> {
  const text = code.replace(/\s+/g, '')
  const prefix = [PREFIX, RAW_PREFIX].find(p => text.startsWith(p))
  const [sum, body] = prefix ? text.slice(prefix.length).split('.') : []
  if (!sum || !body) throw new Error('不是有效的存檔碼')
  const data = fromBase64(body)
  const raw = prefix === PREFIX ? await inflate(data) : data
  if (checksum(raw).toString(36) !== sum) throw new Error('存檔碼不完整')
  const headLength = new DataView(raw.buffer).getUint32(0)
  const head = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + headLength))) as {s: unknown; t: string; w: [string, number][]}
  const worlds = new Map<string, World>()
  let at = 4 + headLength
  for (const [id, length] of head.w) {
    const town = towns.find(t => t.id === id)
    if (town) {
      const world = new World(town)
      decodeWorld(world, raw.subarray(at, at + length))
      worlds.set(id, world)
    }
    at += length
  }
  const order = towns.map(t => t.id)
  return {shared: sanitizeShared(head.s, order), town: worlds.has(head.t) ? head.t : order[0], worlds}
}
