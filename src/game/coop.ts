import {BALANCE} from '../config/balance'
import type {Point} from '../core/geometry'
import {HostSim, type PlayerInput} from '../core/hostSim'
import {buy, isUnlocked, newShared, townReward, washPower, washRadius, claimSteps, type Shared, type UpgradeKind} from '../core/progress'
import type {GameSave} from '../core/save'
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
  sendBinary(data: Uint8Array, meta: object, to?: string): void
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
  /** 共用進度有變動 */
  onShared?(shared: Shared): void
  /** 全隊剛賺到金幣 */
  onCoins?(amount: number): void
  /** 有人（包含自己）使用表情 */
  onEmote?(slot: number, emote: number): void
  /** 整座城鎮剛洗完 */
  onTownDone?(town: TownDef): void
}

const RESYNC_MS = 3000

/** 一場合作遊戲：房主負責結算，其他人套用房主的批次。與畫面無關。 */
export class Coop {
  world: World
  readonly players = new Map<number, PlayerState>()
  /** 加入者收到目前狀態前為 false */
  ready: boolean
  shared: Shared = newShared()
  /** 每次進度改變就加一，自動存檔用來判斷要不要寫入 */
  revision = 0
  /** 房主：各城鎮目前的狀態，換城鎮再回來時進度還在 */
  private worlds = new Map<string, World>()
  private sim = new HostSim()
  private seq = 0
  private waiting: WashBatch[] = []
  private lastSync = -Infinity
  /** 收到第幾份狀態；讀取期間有更新的一份或斷線時，舊的就作廢 */
  private snapshots = 0
  private lastTick = -1
  private lastSent = ''
  private carry = 0

  constructor(
    private link: Link,
    town: TownDef,
    private towns: readonly TownDef[],
    private events: CoopEvents
  ) {
    this.world = new World(town)
    this.ready = link.isHost
    this.worlds.set(town.id, this.world)
  }

  get radius() {
    return washRadius(this.shared)
  }

  get mySlot() {
    return this.link.slot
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
    if (!this.link.isHost) {
      // 要求或回覆都可能遺失，收到狀態前要一直重新要求
      if (!this.ready) this.requestSync()
      return
    }
    for (const [slot, p] of this.players) this.sim.setInput(slot, p)
    this.sim.power = washPower(this.shared, this.world.town.id)
    this.sim.radius = this.radius
    this.carry += elapsed
    while (this.carry >= BALANCE.wash.tickMs) {
      this.carry -= BALANCE.wash.tickMs
      const result = this.sim.tick(this.world)
      if (!result) continue
      const {batch, finished} = result
      this.seq = batch.seq
      this.revision++
      this.link.send({t: 'w', q: batch.seq, p: batch.power, r: batch.radius, s: batch.strokes} as GameMsg)
      const earned = claimSteps(this.shared, this.world, this.world.touched)
      if (finished.length) this.zonesDone(finished, earned)
      else if (earned) this.reward(earned)
    }
  }

  isUnlocked(id: string) {
    return isUnlocked(
      this.towns.map(t => t.id),
      this.shared.cleared,
      id
    )
  }

  /** 房主：帶全隊前往另一座城鎮；restart 會把該城鎮重新弄髒。 */
  travel(id: string, restart = false): boolean {
    const town = this.towns.find(t => t.id === id)
    if (!this.link.isHost || !town || !this.isUnlocked(id)) return false
    if (id === this.world.town.id && !restart) return false
    let world = restart ? undefined : this.worlds.get(id)
    if (!world) {
      this.worlds.set(id, (world = new World(town)))
      // 重新弄髒的城鎮可以再領一次
      delete this.shared.paid[id]
      this.publishShared()
    }
    this.enter(world)
    return true
  }

  /** 房主：購買升級；加入者則向房主提出。 */
  buy(kind: UpgradeKind) {
    if (!this.link.isHost) this.link.sendToHost({t: 'buy', k: kind} as GameMsg)
    else if (buy(this.shared, kind)) this.publishShared()
  }

  emote(index: number) {
    this.link.send({t: 'e', i: index} as GameMsg)
    this.events.onEmote?.(this.link.slot, index)
  }

  toSave(): GameSave {
    return {shared: this.shared, town: this.world.town.id, worlds: this.worlds}
  }

  /** 房主：以存檔取代目前進度，並同步給全隊。 */
  load(save: GameSave) {
    if (!this.link.isHost) return
    this.shared = save.shared
    this.worlds = save.worlds
    const town = this.towns.find(t => t.id === save.town) ?? this.towns[0]
    let world = this.worlds.get(town.id)
    if (!world) this.worlds.set(town.id, (world = new World(town)))
    this.enter(world)
    this.publishShared()
  }

  private enter(world: World) {
    this.world = world
    this.revision++
    this.sim.reset()
    // 跳一號：新地圖的狀態送達前，加入者會先暫存後續批次，不會套用到舊地圖
    this.seq = ++this.sim.seq
    for (const p of this.players.values()) p.spray = false
    this.events.onWorld(world)
    void this.sendSnapshot()
  }

  private zonesDone(finished: number[], earned = 0) {
    const {town, complete} = this.world
    if (this.link.isHost) {
      const bonus = complete ? townReward(town.id) : 0
      this.shared.coins += bonus
      if (complete && !this.shared.cleared.includes(town.id)) this.shared.cleared.push(town.id)
      this.reward(earned + bonus)
    }
    this.events.onZonesDone(finished)
    if (complete) this.events.onTownDone?.(town)
  }

  private reward(amount: number) {
    this.publishShared(amount)
    this.events.onCoins?.(amount)
  }

  private publishShared(earned?: number) {
    this.revision++
    this.link.send({t: 'g', g: this.shared, e: earned} as GameMsg)
    this.events.onShared?.(this.shared)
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
    this.snapshots++
    this.ready = false
    this.waiting = []
  }

  /** 房主：把目前狀態傳給剛入座或漏接資料的人；沒指定就傳給全隊。 */
  async sendSnapshot(peer?: string) {
    const meta: SnapshotMeta = {town: this.world.town.id, seq: this.seq, shared: this.shared}
    const raw = encodeWorld(this.world)
    this.link.sendBinary(await deflate(raw), meta, peer)
  }

  async onSnapshot(data: Uint8Array, meta: SnapshotMeta) {
    if (this.link.isHost) return
    this.ready = false
    const turn = ++this.snapshots
    const raw = await inflate(new Uint8Array(data))
    if (turn !== this.snapshots) return
    const town = this.towns.find(t => t.id === meta.town)
    if (!town) return
    const changed = this.world.town.id !== town.id
    const world = changed ? new World(town) : this.world
    decodeWorld(world, raw)
    this.world = world
    this.seq = meta.seq
    this.ready = true
    this.shared = meta.shared
    this.events.onShared?.(this.shared)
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
    } else if (msg.t === 'g') {
      if (slot !== 0 || this.link.isHost) return
      this.shared = msg.g
      this.events.onShared?.(this.shared)
      if (msg.e) this.events.onCoins?.(msg.e)
    } else if (msg.t === 'e') {
      if (Number.isInteger(msg.i)) this.events.onEmote?.(slot, msg.i)
    } else if (msg.t === 'buy') {
      if (this.link.isHost) this.buy(msg.k)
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
    const finished = this.world.apply(batch)
    if (finished.length) this.zonesDone(finished)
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
