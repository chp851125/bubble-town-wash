export type TransportError = 'wrong-password' | 'connect-failed' | 'relay-failed'

export interface TransportHandlers {
  onJoin(peer: string): void
  onLeave(peer: string): void
  onMessage(msg: unknown, peer: string): void
  onBinary(data: Uint8Array, meta: unknown, peer: string): void
  onError(error: TransportError): void
}

/** 連線層介面；測試用假的實作即可驗證房間流程。 */
export interface Transport {
  send(msg: object, to?: string): void
  sendBinary(data: Uint8Array, meta: object, to?: string): void
  leave(): Promise<void>
}

export interface RoomConfig {
  roomId: string
  password: string
}

export type Connect = (config: RoomConfig, handlers: TransportHandlers) => Transport
