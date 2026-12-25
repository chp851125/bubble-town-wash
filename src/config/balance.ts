/**
 * 所有會影響手感與遊玩時間的數值都在這裡。
 * 想讓一座城鎮洗快一點：調高 wash.power 或 wash.radius。
 */
export const BALANCE = {
  /** 地圖尺寸：面積越大洗越久。 */
  map: {
    cell: 5,
    /** 城鎮圖樣的縮放：越小建築越小、同畫面看到越多東西。 */
    artScale: 0.5,
    zoneW: 1280,
    zoneH: 960
  },
  wash: {
    /** 房主每隔幾毫秒結算一次清洗。 */
    tickMs: 100,
    /** 每次結算在水柱中心扣掉的髒度（一格最髒為 255）。 */
    power: 80,
    /** 水花半徑（像素）。 */
    radius: 26,
    /** 水柱最遠距離（像素）。 */
    range: 190,
    /** 水花邊緣的力道比例，中心為 1。 */
    edgeFalloff: 0.45,
    /** 頑固污垢：單人沖洗時的效率。 */
    toughSolo: 0.22,
    /** 頑固污垢：兩人以上同時沖洗時的效率。 */
    toughTogether: 1.2,
    /** 分區剩餘髒度低於此比例就自動收尾，不必找最後一點污垢。 */
    finishAt: 0.02
  },
  player: {
    speed: 165
  },
  /** 各城鎮：resist 越大越難洗（抵銷升級），stepCoins 為分區每洗 10% 的獎勵，townCoins 為整座洗完的獎勵。 */
  towns: {
    flower: {resist: 1, stepCoins: 15, townCoins: 200},
    harbor: {resist: 1.65, stepCoins: 20, townCoins: 300},
    snow: {resist: 2.4, stepCoins: 30, townCoins: 500}
  } as Record<string, {resist: number; stepCoins: number; townCoins: number}>,
  /** 升級：costs 為每一級的價格，step 為每級增加的比例。 */
  upgrades: {
    pressure: {costs: [80, 140, 220, 320, 450], step: 0.18},
    width: {costs: [80, 140, 220, 320, 450], step: 0.08},
    speed: {costs: [60, 100, 160, 240, 340], step: 0.1}
  }
}
