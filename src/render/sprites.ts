import type Phaser from 'phaser'
import {drawEmote, EMOTES, EMOTE_SIZE} from './emotes'
import {Pen, type Ctx} from './pen'

/** 四位玩家外型完全相同，只用顏色區分。 */
export const HEROES = [
  {name: '小黃', color: '#f0b429', css: '#f0b429'},
  {name: '小藍', color: '#3b8fd1', css: '#3b8fd1'},
  {name: '小粉', color: '#e8709a', css: '#e8709a'},
  {name: '小紫', color: '#8f6cc9', css: '#8f6cc9'}
] as const

export const HERO_SIZE = {w: 60, h: 92}

/** step：0 站立，1、2 為走路的左右腳。 */
export function drawHero(c: Ctx, index: number, step: number) {
  const p = new Pen(c)
  const {color} = HEROES[index]
  c.save()
  c.translate(HERO_SIZE.w / 2, HERO_SIZE.h - 8)
  const l = step === 1 ? -5 : 0
  const r = step === 2 ? -5 : 0
  p.rr(-11, -20 + l, 10, 21, 4, '#5d5266', 3)
  p.rr(1, -20 + r, 10, 21, 4, '#5d5266', 3)
  p.rr(-14, -49, 28, 34, [12, 12, 7, 7], color, 3)
  p.rr(-13, -27, 26, 4, 0, 'rgba(255,255,255,.75)', 0)
  p.el(0, -61, 13.5, 13.5, '#ffe3c4', 3)
  // 同色安全帽
  c.beginPath()
  c.arc(0, -63, 14, Math.PI, 0)
  c.closePath()
  p.paint(color, 3)
  p.rr(-3, -65, 21, 5, 2.5, color, 2.5)
  p.el(3, -56, 1.8, 2.4, '#4a3630', 0)
  p.el(9, -56, 1.8, 2.4, '#4a3630', 0)
  c.restore()
}

function bubble(c: Ctx, r: number) {
  const m = r + 2
  const q = c.createRadialGradient(m - r * 0.3, m - r * 0.3, r * 0.1, m, m, r)
  q.addColorStop(0, 'rgba(255,255,255,.15)')
  q.addColorStop(0.75, 'rgba(200,232,255,.3)')
  q.addColorStop(1, 'rgba(238,190,255,.7)')
  c.beginPath()
  c.arc(m, m, r, 0, Math.PI * 2)
  c.fillStyle = q
  c.fill()
  c.strokeStyle = 'rgba(255,255,255,.95)'
  c.lineWidth = 1.6
  c.stroke()
  c.beginPath()
  c.ellipse(m - r * 0.4, m - r * 0.45, r * 0.24, r * 0.14, -0.7, 0, Math.PI * 2)
  c.fillStyle = '#fff'
  c.fill()
}

function star(c: Ctx, r: number) {
  c.beginPath()
  for (let k = 0; k < 8; k++) {
    const d = k % 2 ? r * 0.3 : r
    c.lineTo(r + Math.cos((k * Math.PI) / 4) * d, r + Math.sin((k * Math.PI) / 4) * d)
  }
  c.closePath()
  c.fillStyle = '#fffbe0'
  c.fill()
}

export function makeTextures(scene: Phaser.Scene) {
  const make = (key: string, w: number, h: number, draw: (c: Ctx) => void) => {
    if (scene.textures.exists(key)) return
    const t = scene.textures.createCanvas(key, w, h)!
    draw(t.getContext())
    t.refresh()
  }
  HEROES.forEach((_, i) => {
    for (let step = 0; step < 3; step++) make(`hero-${i}-${step}`, HERO_SIZE.w, HERO_SIZE.h, c => drawHero(c, i, step))
  })
  EMOTES.forEach((_, i) => make(`emote-${i}`, EMOTE_SIZE, EMOTE_SIZE, c => drawEmote(c, i)))
  make('gun', 52, 20, c => {
    const p = new Pen(c)
    p.rr(2, 6, 14, 9, 4, '#ff8f6b', 2.5)
    p.rr(14, 7, 28, 6, 2, '#5d5266', 2.5)
    p.rr(40, 4, 9, 12, 3, '#ffffff', 2.5)
  })
  make('shadow', 60, 24, c => new Pen(c).shadow(30, 12, 19, 7))
  make('bubble', 36, 36, c => bubble(c, 16))
  make('star', 24, 24, c => star(c, 12))
  make('drop', 14, 14, c => {
    new Pen(c).el(7, 7, 6, 6, '#bfeafd', 0)
    new Pen(c).el(5, 5, 2, 2, '#ffffff', 0)
  })
}
