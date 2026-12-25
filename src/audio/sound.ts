const KEY = 'btw-muted'

type Note = [freq: number, at: number, length: number]
const MELODY: Record<string, {wave: OscillatorType; volume: number; notes: Note[]}> = {
  zone: {wave: 'triangle', volume: 0.2, notes: [[523, 0, 0.3], [659, 0.1, 0.3], [784, 0.2, 0.3], [1047, 0.3, 0.6]]},
  town: {wave: 'triangle', volume: 0.2, notes: [[523, 0, 0.25], [523, 0.15, 0.2], [659, 0.3, 0.3], [784, 0.45, 0.3], [659, 0.6, 0.25], [784, 0.75, 0.3], [1047, 0.95, 1.1], [1319, 0.95, 1.1]]},
  coin: {wave: 'sine', volume: 0.12, notes: [[988, 0.45, 0.1], [1319, 0.53, 0.35]]},
  buy: {wave: 'triangle', volume: 0.16, notes: [[440, 0, 0.12], [587, 0.08, 0.12], [880, 0.16, 0.35]]},
  emote: {wave: 'sine', volume: 0.12, notes: [[620, 0, 0.1], [830, 0.07, 0.16]]}
}
export type SoundName = keyof typeof MELODY

/** 所有音效都由程式即時合成，不使用音檔。 */
export class Sound {
  private ctx: AudioContext | null = null
  private master!: GainNode
  private spray!: GainNode
  private nextPop = 0
  muted = false
  onChange: (muted: boolean) => void = () => {}

  constructor() {
    try {
      this.muted = localStorage.getItem(KEY) === '1'
    } catch {
      /* 瀏覽器停用儲存時略過 */
    }
    // 瀏覽器規定要有使用者操作後才能發聲
    const unlock = () => this.start()
    window.addEventListener('pointerdown', unlock, {once: true})
    window.addEventListener('keydown', unlock, {once: true})
    // 切到背景分頁時畫面停止更新，聲音也一起暫停
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void this.ctx?.suspend()
      else void this.ctx?.resume()
    })
  }

  toggle() {
    this.muted = !this.muted
    if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, 0.02)
    try {
      localStorage.setItem(KEY, this.muted ? '1' : '0')
    } catch {
      /* 略過 */
    }
    this.onChange(this.muted)
  }

  play(name: SoundName) {
    const m = MELODY[name]
    for (const [freq, at, length] of m.notes) this.tone(freq, freq, at, length, m.wave, m.volume)
  }

  /** 每幀呼叫：依自己與隊友是否噴水調整水聲，並隨機冒出泡泡聲。 */
  setSpray(mine: boolean, others: number) {
    const {ctx} = this
    if (!ctx) return
    this.spray.gain.setTargetAtTime((mine ? 0.09 : 0) + Math.min(others, 2) * 0.025, ctx.currentTime, 0.05)
    if ((mine || others) && ctx.currentTime > this.nextPop) {
      this.nextPop = ctx.currentTime + 0.12 + Math.random() * 0.35
      const f = 380 + Math.random() * 500
      this.tone(f, f * 2.1, 0, 0.07, 'sine', mine ? 0.05 : 0.02)
    }
  }

  private start() {
    if (this.ctx) return
    let ctx: AudioContext
    try {
      ctx = new AudioContext()
    } catch {
      return
    }
    this.ctx = ctx
    this.master = ctx.createGain()
    this.master.gain.value = this.muted ? 0 : 1
    this.master.connect(ctx.destination)

    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const source = ctx.createBufferSource()
    source.buffer = noise
    source.loop = true
    const band = ctx.createBiquadFilter()
    band.type = 'bandpass'
    band.frequency.value = 2600
    band.Q.value = 0.5
    this.spray = ctx.createGain()
    this.spray.gain.value = 0
    source.connect(band).connect(this.spray).connect(this.master)
    source.start()
  }

  private tone(from: number, to: number, delay: number, length: number, wave: OscillatorType, volume: number) {
    const {ctx} = this
    if (!ctx || this.muted || ctx.state !== 'running') return
    const t = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = wave
    osc.frequency.setValueAtTime(from, t)
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t + length)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(volume, t + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
    osc.connect(gain).connect(this.master)
    osc.start(t)
    osc.stop(t + length + 0.02)
  }
}

export const sound = new Sound()
