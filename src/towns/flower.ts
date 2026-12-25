import {farm, homes, landmark, market, park, parking, playground, shops} from './blocks'
import {TownBuilder} from './builder'

export const FLOWER_TOWN = new TownBuilder({
  id: 'flower',
  name: '花花住宅區',
  theme: 'flower',
  seed: 20,
  lanes: [1060, 1330, 1180, 1400],
  trees: ['tree'],
  treeColors: [0, 0, 0, 1, 1, 2],
  fillers: ['bush', 'bush', 'flowers', 'flowers', 'veg', 'bench', 'laundry', 'crate'],
  toughPerZone: 7,
  zones: [
    {name: '櫻花巷', blocks: [homes, homes, park, homes]},
    {name: '麵包商店街', lane: 'walk', blocks: [shops(['花花麵包坊', '小鹿書店', '晴天咖啡'], ['彩虹糖果', '阿福文具', '裁縫小舖']), homes, homes, shops(['幸福花店', '雲朵甜點'], ['好味餐館', '木馬玩具'])]},
    {name: '鐘樓廣場', blocks: [landmark('鎮公所', 'clock'), shops(['中央藥局', '晨光鞋店', '老屋茶行'], ['快樂理髮', '藍莓果醬', '郵便局']), homes, park]},
    {name: '向陽坡', blocks: [homes, farm, homes, homes]},
    {name: '菜園農舍', blocks: [farm, homes, homes, farm]},
    {name: '小學路', blocks: [landmark('花花小學'), playground, homes, homes]},
    {name: '星期天市集', lane: 'walk', blocks: [market('星期天市集'), homes, shops(['手作陶藝', '起司之家'], ['果汁吧', '毛線球']), market('跳蚤市場')]},
    {name: '噴泉公園', blocks: [park, homes, parking(['腳踏車行', '洗衣小屋', '五金行']), park]}
  ]
}).build()
