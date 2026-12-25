import {homes, iceRink, landmark, lumberyard, market, onsen, park, playground, shops} from './blocks'
import {TownBuilder} from './builder'

export const SNOW_TOWN = new TownBuilder({
  id: 'snow',
  name: '雪山村',
  theme: 'snow',
  seed: 91,
  lanes: [1180, 1400, 1060, 1300],
  trees: ['pine'],
  treeColors: [0],
  fillers: ['bush', 'flowers', 'snowman', 'logpile', 'crate', 'bench', 'skirack'],
  toughPerZone: 9,
  zones: [
    {name: '松林小徑', blocks: [homes, homes, lumberyard, homes]},
    {name: '暖爐商店街', lane: 'walk', blocks: [shops(['熱可可屋', '毛帽專賣', '手套工坊'], ['起司火鍋', '薑餅屋', '蠟燭小舖']), homes, homes, shops(['雪靴行', '暖暖湯屋'], ['松果麵包', '雪花文具'])]},
    {name: '星空滑冰場', blocks: [homes, iceRink, homes, shops(['冰鞋出租', '熱狗小站', '紀念品店'], ['甜甜圈', '關東煮'])]},
    {name: '滑雪學校', blocks: [landmark('滑雪學校', 'clock'), homes, playground, homes]},
    {name: '溫泉街', lane: 'walk', blocks: [homes, onsen, onsen, shops(['溫泉饅頭', '浴衣屋'], ['牛奶小站', '按摩小屋'])]},
    {name: '伐木場', blocks: [lumberyard, homes, homes, lumberyard]},
    {name: '冬日市集', blocks: [market('冬日市集'), market('聖誕市場'), homes, park]},
    {name: '山頂教堂', blocks: [homes, landmark('山頂教堂'), iceRink, homes]}
  ]
}).build()
