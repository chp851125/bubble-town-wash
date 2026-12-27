import type {Connect, TransportError, TransportHandlers} from '../src/net/transport'

interface Peer {
  id: string
  password: string
  handlers: TransportHandlers
}

/** 記憶體內的假網路：同房號同密碼的人互相看得到。 */
export class FakeNet {
  private rooms = new Map<string, Peer[]>()
  private n = 0
  sent = 0
  /** 模擬訊息遺失 */
  lose: (msg: {t: string}) => boolean = () => false
  /** 密碼不符時誰會知道；真實套件只通知其中一端 */
  tells: 'both' | 'older' = 'both'

  connect: Connect = ({roomId, password}, handlers) => {
    const me: Peer = {id: `p${++this.n}`, password, handlers}
    const peers = this.rooms.get(roomId) ?? []
    this.rooms.set(roomId, peers)
    const others = () => peers.filter(p => p !== me && p.password === password && peers.includes(me))
    queueMicrotask(() => {
      for (const p of peers) if (p.password !== password) this.error(p, me)
      peers.push(me)
      for (const p of others()) {
        p.handlers.onJoin(me.id)
        handlers.onJoin(p.id)
      }
    })
    const deliver = (to: string | undefined, fn: (p: Peer) => void) => {
      for (const p of others()) if (!to || p.id === to) queueMicrotask(() => peers.includes(p) && fn(p))
    }
    return {
      send: (msg, to) => {
        this.sent++
        if (this.lose(msg as {t: string})) return
        const copy = JSON.stringify(msg)
        deliver(to, p => p.handlers.onMessage(JSON.parse(copy), me.id))
      },
      sendBinary: (data, meta, to) => {
        const copy = data.slice()
        deliver(to, p => p.handlers.onBinary(copy, JSON.parse(JSON.stringify(meta)), me.id))
      },
      leave: async () => this.drop(roomId, me.id)
    }
  }

  private error(a: Peer, b: Peer) {
    const e: TransportError = 'wrong-password'
    a.handlers.onError(e)
    if (this.tells === 'both') b.handlers.onError(e)
  }

  /** 模擬斷線 */
  drop(roomId: string, id: string) {
    const peers = this.rooms.get(roomId)!
    const at = peers.findIndex(p => p.id === id)
    if (at < 0) return
    const [gone] = peers.splice(at, 1)
    for (const p of peers) if (p.password === gone.password) p.handlers.onLeave(id)
  }
}
