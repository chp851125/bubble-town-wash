import {BALANCE} from '../config/balance'
import {nextCost, UPGRADE_KINDS, type Shared, type UpgradeKind} from '../core/progress'
import {h} from './dom'

const TEXT: Record<UpgradeKind, [name: string, effect: string]> = {
  pressure: ['水壓', '污垢洗得更快'],
  width: ['噴頭寬度', '水花範圍更大'],
  speed: ['移動速度', '走路更快']
}

/** 升級店：金幣與升級全隊共用。 */
export class ShopPanel {
  readonly button = h('button', {type: 'button', onClick: () => this.root.showModal()}, '升級')
  private list = h('ul', {class: 'towns'})
  private coins = h('b')
  readonly root = h(
    'dialog',
    {class: 'panel'},
    h('div', {class: 'row'}, h('h2', {}, '升級'), h('button', {type: 'button', class: 'plain small', onClick: () => this.root.close()}, '關閉')),
    this.list,
    h('p', {class: 'hint'}, '全隊共用金幣與升級。分區每洗 10% 就有金幣。目前有 ', this.coins, ' 枚。')
  )

  constructor(private onBuy: (k: UpgradeKind) => void) {}

  update(shared: Shared) {
    this.coins.textContent = String(shared.coins)
    this.list.replaceChildren(
      ...UPGRADE_KINDS.map(k => {
        const cost = nextCost(shared, k)
        const max = BALANCE.upgrades[k].costs.length
        const pips = h('span', {class: 'pips', role: 'img', 'aria-label': `第 ${shared.up[k]} 級，共 ${max} 級`})
        for (let i = 0; i < max; i++) pips.append(h('i', {class: i < shared.up[k] ? 'on' : ''}))
        return h(
          'li',
          {},
          h('div', {}, h('b', {}, TEXT[k][0]), h('span', {class: 'hint'}, TEXT[k][1]), pips),
          h('button', {type: 'button', class: 'primary small', disabled: cost === null || shared.coins < cost, onClick: () => this.onBuy(k)}, cost === null ? '已滿級' : `${cost} 金幣`)
        )
      })
    )
  }
}
