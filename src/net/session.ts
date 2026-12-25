import {MAX_PLAYERS} from '../config/app'
import {cleanName} from './nickname'
import {PROTOCOL, type RoomMsg, type RosterEntry} from './protocol'
import type {Connect, RoomConfig, Transport, TransportError} from './transport'

export type CloseReason =
  | 'not-found'
  | 'wrong-password'
  | 'room-full'
  | 'room-taken'
  | 'host-left'
  | 'connect-failed'
  | 'relay-failed'
  | 'version'
  | 'left'

export const CLOSE_TEXT: Record<CloseReason, string> = {
  'not-found': '找不到房間，請確認房號與密碼',
  'wrong-password': '密碼錯誤，請再確認一次',
  'room-full': `房間已滿（最多 ${MAX_PLAYERS} 人）`,
  'room-taken': '剛好撞到別人的房號，請再建立一次',
  'host-left': '房主已離開，房間關閉了',
  'connect-failed': '找到房間，但網路環境擋住了直接連線。請換個網路，或在進階設定填寫 TURN',
  'relay-failed': '連不上配對伺服器，請檢查網路後再試一次',
  version: '你和房主的遊戲版本不同，請雙方都重新整理網頁',
  left: ''
}

export type SessionState = 'searching' | 'playing' | 'reconnecting' | 'closed'

export const TIMING = {
  /** 加入後多久找不到房主就放棄 */
  findHostMs: 30_000,
  /** 出現密碼解不開後，再等多久確認不是別人輸錯 */
  passwordGraceMs: 5_000,
  /** 與房主斷線後，等待重新連上的時間 */
  reconnectMs: 25_000
}

/** 房間管理訊息或遊戲訊息 */
type AnyMsg = {t: string; [key: string]: unknown}

export interface SessionEvents {
  onState(state: SessionState, reason?: CloseReason): void
  onRoster(players: RosterEntry[]): void
  /** 遊戲訊息：來自房主或其他玩家 */
  onMessage?(msg: AnyMsg, peer: string): void
  onBinary?(data: Uint8Array, meta: unknown, peer: string): void
  /** 房主端：有人入座（含重連），該傳目前狀態給他 */
  onSeated?(slot: number, peer: string): void
}

const HOST_ID = 'host'

/**
 * 房間流程。Trystero 沒有房主概念，因此由開房者自行宣告，
 * 其他人收到宣告後才向他報到入座。
 */
export class Session {
  state: SessionState = 'searching'
  slot = 0
  hostPeer: string | null = null
  roster: RosterEntry[] = []
  private transport: Transport
  private timer: ReturnType<typeof setTimeout> | undefined
  private lastError: TransportError | null = null
  private since = Date.now()
  private nonce = Math.floor(Math.random() * 2 ** 31)
  private seats = new Map<string, number>()

  constructor(
    readonly isHost: boolean,
    readonly config: RoomConfig,
    private cid: string,
    connect: Connect,
    private events: SessionEvents,
    private name = ''
  ) {
    this.transport = connect(config, {
      onJoin: p => this.peerJoined(p),
      onLeave: p => this.peerLeft(p),
      onMessage: (m, p) => this.message(m as RoomMsg, p),
      onBinary: (d, m, p) => p === this.hostPeer && this.events.onBinary?.(d, m, p),
      onError: e => this.transportError(e)
    })
    if (isHost) {
      this.state = 'playing'
      this.roster = [{slot: 0, peer: HOST_ID, name: cleanName(name)}]
    } else this.wait(TIMING.findHostMs, () => this.giveUp())
  }

  send(msg: AnyMsg, to?: string) {
    if (this.state !== 'closed') this.transport.send(msg, to)
  }

  sendToHost(msg: AnyMsg) {
    if (this.hostPeer) this.send(msg, this.hostPeer)
  }

  sendBinary(data: Uint8Array, meta: object, to?: string) {
    this.transport.sendBinary(data, meta, to)
  }

  slotOf(peer: string): number | undefined {
    if (!this.isHost && peer === this.hostPeer) return 0
    return this.roster.find(r => r.peer === peer)?.slot
  }

  leave() {
    if (this.isHost) this.send({t: 'bye'})
    this.close('left')
  }

  private setState(state: SessionState, reason?: CloseReason) {
    this.state = state
    this.events.onState(state, reason)
  }

  private wait(ms: number, then: () => void) {
    clearTimeout(this.timer)
    this.timer = setTimeout(then, ms)
  }

  private close(reason: CloseReason) {
    if (this.state === 'closed') return
    clearTimeout(this.timer)
    this.setState('closed', reason)
    // 留一點時間讓「房主離開」送達其他人
    if (this.isHost) setTimeout(() => void this.transport.leave(), 250)
    else void this.transport.leave()
  }

  private giveUp() {
    if (this.state === 'reconnecting') return this.close('host-left')
    if (this.lastError === 'wrong-password') return this.close('wrong-password')
    if (this.lastError === 'connect-failed') return this.close('connect-failed')
    if (this.lastError === 'relay-failed') return this.close('relay-failed')
    this.close('not-found')
  }

  private transportError(e: TransportError) {
    // 房主與已入座的玩家也會看到別人輸錯密碼，不能因此被踢出
    if (this.isHost || this.state !== 'searching') return
    if (e === 'wrong-password' && this.lastError !== 'wrong-password') this.wait(TIMING.passwordGraceMs, () => this.giveUp())
    if (this.lastError !== 'wrong-password') this.lastError = e
  }

  private peerJoined(peer: string) {
    if (this.state === 'closed') return
    if (this.isHost) this.announce(peer)
    else this.send({t: 'who'}, peer)
  }

  private announce(peer: string) {
    this.send({t: 'host', since: this.since, nonce: this.nonce} satisfies RoomMsg, peer)
  }

  private peerLeft(peer: string) {
    if (this.state === 'closed') return
    if (this.isHost) {
      const before = this.roster.length
      this.roster = this.roster.filter(r => r.peer !== peer)
      if (this.roster.length !== before) this.publishRoster()
    } else if (peer === this.hostPeer) {
      this.hostPeer = null
      if (this.state === 'playing') this.setState('reconnecting')
      this.wait(TIMING.reconnectMs, () => this.giveUp())
    }
  }

  private message(msg: RoomMsg, peer: string) {
    if (this.state === 'closed' || typeof msg?.t !== 'string') return
    switch (msg.t) {
      case 'who':
        if (this.isHost) this.announce(peer)
        return
      case 'host':
        if (!this.isHost) {
          if (this.hostPeer === null || this.hostPeer === peer) {
            this.hostPeer = peer
            this.send({t: 'join', cid: this.cid, v: PROTOCOL, name: this.name} satisfies RoomMsg, peer)
          }
        } else if (msg.since < this.since || (msg.since === this.since && msg.nonce < this.nonce)) this.close('room-taken')
        return
      case 'join':
        if (this.isHost) this.seat(msg.cid, msg.v, msg.name, peer)
        return
      case 'welcome':
        if (peer !== this.hostPeer) return
        clearTimeout(this.timer)
        this.slot = msg.slot
        this.setState('playing')
        return
      case 'reject':
        if (peer === this.hostPeer) this.close(msg.why === 'full' ? 'room-full' : 'version')
        return
      case 'roster':
        if (peer !== this.hostPeer) return
        this.roster = msg.players
        this.events.onRoster(this.roster)
        return
      case 'bye':
        if (peer === this.hostPeer) this.close('host-left')
        return
      default:
        this.events.onMessage?.(msg, peer)
    }
  }

  private seat(cid: string, version: number, name: string, peer: string) {
    if (version !== PROTOCOL) return this.send({t: 'reject', why: 'version'} satisfies RoomMsg, peer)
    const old = this.seats.get(cid)
    // 報到訊息可能重複送達，已入座就只回覆座位
    if (old !== undefined && this.roster.some(r => r.peer === peer && r.slot === old)) return this.send({t: 'welcome', slot: old}, peer)
    // 同一人重連時舊連線可能還沒斷，直接讓新連線接手原座位
    this.roster = this.roster.filter(r => r.peer !== peer && !(old !== undefined && r.slot === old && this.ownerOf(r.slot) === cid))
    const taken = new Set(this.roster.map(r => r.slot))
    const slot = old !== undefined && !taken.has(old) ? old : [1, 2, 3].find(s => s < MAX_PLAYERS && !taken.has(s))
    if (slot === undefined) return this.send({t: 'reject', why: 'full'} satisfies RoomMsg, peer)
    for (const [id, s] of this.seats) if (s === slot) this.seats.delete(id)
    this.seats.set(cid, slot)
    this.roster.push({slot, peer, name: cleanName(name)})
    this.send({t: 'welcome', slot} satisfies RoomMsg, peer)
    this.publishRoster()
    this.events.onSeated?.(slot, peer)
  }

  private ownerOf(slot: number) {
    for (const [id, s] of this.seats) if (s === slot) return id
    return undefined
  }

  private publishRoster() {
    this.roster.sort((a, b) => a.slot - b.slot)
    this.send({t: 'roster', players: this.roster} satisfies RoomMsg)
    this.events.onRoster(this.roster)
  }
}
