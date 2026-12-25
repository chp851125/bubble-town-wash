import {BALANCE} from '../config/balance'
import type {Point} from '../core/geometry'
import {HostSim, type PlayerInput} from '../core/hostSim'
import {decodeWorld, deflate, encodeWorld, inflate} from '../core/snapshot'
import type {TownDef} from '../core/town'
import {World, type WashBatch} from '../core/world'
import type {RosterEntry} from '../net/protocol'
import type {GameMsg, SnapshotMeta} from './messages'

/** Coop 只需要連線的這幾個能力，方便測試。 */
export interface Link {
  readonly isHost: boolean
  readonly slot: number
  send(msg: {t: string}, to?: string): void
  sendToHost(msg: {t: string}): void
  sendBinary(data: Uint8Array, meta: object, to: string): void
  slotOf(peer: string): number | undefined
}

export interface PlayerState extends PlayerInput {
  /** 畫面上平滑移動後的位置 */
  view: Point
  moving: boolean
}

export interface CoopEvents {
  onWorld(world: World): void
  onZonesDone(zones: number[]): void
}

const RESYNC_MS = 3000

/** 一場合作遊戲：房主負責結算，其他人套用房主的批次。與畫面無關。 */
export class Coop {
  world: World
  readonly players = new Map<number, PlayerState>()
  /** 加入者收到目前狀態前為 false */
  ready: boolean
  radius = BALANCE.wash.radius
  private sim = new HostSim()
  private seq = 0
  private waiting: WashBatch[] = []
  private lastSync = -Infinity
  private lastTick = -1
  private lastSent = ''
  private carry = 0

  constructor(
    private link: Link,
    town: TownDef,
    private findTown: (id: string) => TownDef | undefined,
    private events: CoopEvents
  ) {
    this.world = new World(town)
    this.ready = link.isHost
  }

  get me(): PlayerState {
    return this.ensure(this.link.slot)
  }

  setLocal(input: PlayerInput, moving: boolean) {
    const me = this.me
    Object.assign(me, input)
    me.view = {x: input.x, y: input.y}
    me.moving = moving
  }

  /** 固定頻率呼叫；now 為毫秒。 */
  tick(now: number) {
    const elapsed = this.lastTick < 0 ? 0 : Math.min(1000, now - this.lastTick)
    this.lastTick = now
    this.sendPosition()
    if (!this.link.isHost) return
    for (const [slot, p] of this.players) this.sim.setInput(slot, p)
    this.carry += elapsed
    while (this.carry >= BALANCE.wash.tickMs) {
      this.carry -= BALANCE.wash.tickMs
      const result = this.sim.tick(this.world)
      if (!result) continue
      const {batch, finished} = result
      this.seq = batch.seq
      this.link.send({t: 'w', q: batch.seq, p: batch.power, r: batch.radius, s: batch.strokes} as GameMsg)
      if (finished.length) this.events.onZonesDone(finished)
    }
  }

  /** 讓其他玩家的移動看起來平滑。 */
  smooth(dt: number) {
    const k = Math.min(1, dt * 14)
    for (const [slot, p] of this.players) {
      if (slot === this.link.slot) continue
      const dx = p.x - p.view.x
      const dy = p.y - p.view.y
      p.moving = dx * dx + dy * dy > 4
      // 差距太大代表剛加入或換地圖，直接就位
      if (dx * dx + dy * dy > 400 * 400) p.view = {x: p.x, y: p.y}
      else p.view = {x: p.view.x + dx * k, y: p.view.y + dy * k}
    }
  }

  onRoster(players: RosterEntry[]) {
    const slots = new Set(players.map(p => p.slot))
    for (const slot of [...this.players.keys()])
      if (!slots.has(slot) && slot !== this.link.slot) {
        this.players.delete(slot)
        this.sim.remove(slot)
      }
    // 名單變動代表可能有新人，重新報告一次自己的位置
    this.lastSent = ''
  }

  onDisconnected() {
    this.ready = false
    this.waiting = []
  }

  /** 房主：把目前狀態傳給剛入座或漏接資料的人。 */
  async sendSnapshot(peer: string) {
    const meta: SnapshotMeta = {town: this.world.town.id, seq: this.seq}
    const raw = encodeWorld(this.world)
    this.link.sendBinary(await deflate(raw), meta, peer)
  }

  async onSnapshot(data: Uint8Array, meta: SnapshotMeta) {
    if (this.link.isHost) return
    this.ready = false
    const raw = await inflate(new Uint8Array(data))
    const town = this.findTown(meta.town)
    if (!town) return
    const changed = this.world.town.id !== town.id
    const world = changed ? new World(town) : this.world
    decodeWorld(world, raw)
    this.world = world
    this.seq = meta.seq
    this.ready = true
    if (changed) this.events.onWorld(world)
    const queued = this.waiting
    this.waiting = []
    for (const b of queued) this.receive(b)
  }

  onMessage(msg: GameMsg, peer: string) {
    const slot = this.link.slotOf(peer)
    if (slot === undefined) return
    if (msg.t === 'p') {
      const p = this.ensure(slot)
      const fresh = p.x === 0 && p.y === 0
      const {w, h} = this.world.size
      if (![msg.x, msg.y, msg.a, msg.b].every(Number.isFinite)) return
      p.x = Math.min(w, Math.max(0, msg.x))
      p.y = Math.min(h, Math.max(0, msg.y))
      p.aimX = msg.a
      p.aimY = msg.b
      p.spray = msg.w === 1
      if (fresh) p.view = {x: p.x, y: p.y}
    } else if (msg.t === 'w') {
      if (slot === 0 && !this.link.isHost) this.receive({seq: msg.q, power: msg.p, radius: msg.r, strokes: msg.s})
    } else if (msg.t === 'sync' && this.link.isHost) void this.sendSnapshot(peer)
  }

  private receive(batch: WashBatch) {
    if (!this.ready) {
      this.waiting.push(batch)
      return
    }
    if (batch.seq <= this.seq) return
    if (batch.seq !== this.seq + 1) {
      this.ready = false
      this.waiting.push(batch)
      this.requestSync()
      return
    }
    this.seq = batch.seq
    this.radius = batch.radius
    const finished = this.world.apply(batch)
    if (finished.length) this.events.onZonesDone(finished)
  }

  private requestSync() {
    const now = Date.now()
    if (now - this.lastSync < RESYNC_MS) return
    this.lastSync = now
    this.link.sendToHost({t: 'sync'})
  }

  private sendPosition() {
    const me = this.players.get(this.link.slot)
    if (!me) return
    const msg: GameMsg = {
      t: 'p',
      x: Math.round(me.x),
      y: Math.round(me.y),
      a: Math.round(me.aimX),
      b: Math.round(me.aimY),
      w: me.spray ? 1 : 0
    }
    const key = JSON.stringify(msg)
    if (key === this.lastSent) return
    this.lastSent = key
    this.link.send(msg)
  }

  private ensure(slot: number): PlayerState {
    let p = this.players.get(slot)
    if (!p) {
      p = {x: 0, y: 0, aimX: 0, aimY: 0, spray: false, view: {x: 0, y: 0}, moving: false}
      this.players.set(slot, p)
    }
    return p
  }
}
