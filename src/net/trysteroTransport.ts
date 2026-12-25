import {joinRoom} from 'trystero'
import {APP_ID} from '../config/app'
import type {Connect} from './transport'
import {loadTurn} from './turn'

/** 同一房號必須等前一次完全離開才能再加入。 */
let leaving: Promise<void> = Promise.resolve()

export const connectTrystero: Connect = ({roomId, password}, handlers) => {
  const turn = loadTurn()
  let closed = false
  const ready = leaving.then(() => {
    if (closed) return null
    const room = joinRoom(
      {
        appId: APP_ID,
        password,
        // 每個分頁都是獨立玩家；座位保留改由遊戲自己的識別碼處理
        identity: 'none',
        relayConfig: {warnOnRelayFailure: false},
        ...(turn ? {turnConfig: [{urls: turn.url, username: turn.username, credential: turn.credential}]} : {})
      },
      roomId
    )
    const text = room.makeAction<string>('msg')
    const binary = room.makeAction<Uint8Array>('bin')
    text.onMessage((data, {peerId}) => {
      try {
        handlers.onMessage(JSON.parse(data), peerId)
      } catch (e) {
        console.warn('忽略無法處理的訊息', e)
      }
    })
    binary.onMessage((data, {peerId, metadata}) => handlers.onBinary(data, metadata, peerId))
    room.onPeerJoin(({peerId}) => handlers.onJoin(peerId))
    room.onPeerLeave(({peerId}) => handlers.onLeave(peerId))
    room.onError(e => {
      if (e.code === 'decrypt-failed') handlers.onError('wrong-password')
      else if (e.code === 'peer-connect-failed') handlers.onError('connect-failed')
      else if (e.code === 'relay-failed') handlers.onError('relay-failed')
    })
    return {room, text, binary}
  })
  ready.catch(e => {
    console.error(e)
    handlers.onError('relay-failed')
  })

  // 對方剛好離線時傳送會失敗，離線事件會另外處理
  const quiet = (p: Promise<void> | undefined) => p?.catch(() => {})
  return {
    send: (msg, to) => void ready.then(r => quiet(r?.text.send(JSON.stringify(msg), to ? {target: to} : undefined))).catch(() => {}),
    sendBinary: (data, meta, to) =>
      void ready.then(r => quiet(r?.binary.send(data, {target: to ?? null, metadata: meta as Record<string, number>}))).catch(() => {}),
    leave: () => {
      closed = true
      leaving = ready.then(r => r?.room.leave()).catch(() => {})
      return leaving
    }
  }
}
