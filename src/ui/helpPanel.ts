import {h} from './dom'

const KEYS: [string, string][] = [
  ['W A S D', '移動'],
  ['滑鼠', '瞄準'],
  ['左鍵', '噴水（按住，或點一下開關）'],
  ['Q', '切換噴水方式'],
  ['F', '找髒污'],
  ['1 到 6', '表情'],
  ['M', '靜音']
]

/** 操作說明。 */
export class HelpPanel {
  readonly button = h('button', {type: 'button', onClick: () => this.root.showModal()}, '說明')
  readonly root = h(
    'dialog',
    {class: 'panel'},
    h('div', {class: 'row'}, h('h2', {}, '怎麼玩'), h('button', {type: 'button', class: 'plain small', onClick: () => this.root.close()}, '關閉')),
    h('dl', {class: 'keys'}, ...KEYS.flatMap(([key, text]) => [h('dt', {}, key), h('dd', {}, text)])),
    h('p', {}, '把褐色的髒污沖掉，分區每洗 10% 就有金幣，可以買全隊共用的升級。'),
    h('p', {}, '紫色的頑固污垢很難洗，兩個人一起沖同一處會快很多。'),
    h('p', {}, '整座城鎮洗乾淨後，下一座就會解鎖。小地圖上褐色的地方就是還沒洗的。找不到最後的髒污時按 F：剩下的地方會閃黃光，畫面外的用箭頭指路。')
  )
}
