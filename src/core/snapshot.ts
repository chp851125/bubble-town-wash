import type {World} from './world'

/**
 * 污垢狀態壓縮：多數格子不是「洗乾淨」就是「還沒碰過」，
 * 這兩種只記連續長度；洗到一半的才存實際數值。
 */
const CLEAN = 0
const UNTOUCHED = 1
const RAW = 2

export function encodeWorld(world: World): Uint8Array<ArrayBuffer> {
  const out: number[] = [world.zones.length]
  for (const z of world.zones) out.push(z.done ? 1 : 0)
  for (const z of world.zones) {
    const kind = (i: number) => (z.level[i] === z.initial[i] ? UNTOUCHED : z.level[i] === 0 ? CLEAN : RAW)
    for (let i = 0; i < z.level.length; ) {
      const k = kind(i)
      let end = i + 1
      while (end < z.level.length && (kind(end) === k || (k === CLEAN && z.initial[end] === 0))) end++
      let head = (end - i) * 4 + k
      while (head > 127) {
        out.push((head & 127) | 128)
        head = Math.floor(head / 128)
      }
      out.push(head)
      if (k === RAW) for (let j = i; j < end; j++) out.push(z.level[j])
      i = end
    }
  }
  return Uint8Array.from(out)
}

/** 資料不合法時丟出錯誤，且不會改動現有狀態。 */
export function decodeWorld(world: World, data: Uint8Array) {
  if (data[0] !== world.zones.length) throw new Error('分區數量不符')
  let p = 1 + world.zones.length
  const levels = world.zones.map(z => {
    const level = new Uint8Array(z.level.length)
    for (let i = 0; i < level.length; ) {
      let head = 0
      let scale = 1
      let byte: number
      do {
        if (p >= data.length) throw new Error('狀態資料不完整')
        byte = data[p++]
        head += (byte & 127) * scale
        scale *= 128
      } while (byte & 128)
      const k = head % 4
      const len = Math.floor(head / 4)
      if (len < 1 || i + len > level.length || k > RAW) throw new Error('狀態資料損毀')
      if (k === UNTOUCHED) level.set(z.initial.subarray(i, i + len), i)
      else if (k === RAW) {
        if (p + len > data.length) throw new Error('狀態資料不完整')
        level.set(data.subarray(p, p + len), i)
        p += len
      }
      i += len
    }
    return level
  })
  world.zones.forEach((z, n) => {
    z.level.set(levels[n])
    z.remaining = levels[n].reduce((a, b) => a + b, 0)
    z.done = data[1 + n] === 1 || z.total === 0
    world.markZoneChanged(n)
  })
}

async function pipe(data: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream) {
  return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(stream)).arrayBuffer())
}

export const deflate = (d: Uint8Array<ArrayBuffer>) => pipe(d, new CompressionStream('deflate-raw'))
export const inflate = (d: Uint8Array<ArrayBuffer>) => pipe(d, new DecompressionStream('deflate-raw'))
