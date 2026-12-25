/**
 * 所有會影響手感與遊玩時間的數值都在這裡。
 * 想讓一座城鎮洗快一點：調高 wash.power 或 wash.radius。
 */
export const BALANCE = {
  /** 地圖尺寸：面積越大洗越久。 */
  map: {
    cell: 8,
    zoneW: 1280,
    zoneH: 960
  },
  wash: {
    /** 房主每隔幾毫秒結算一次清洗。 */
    tickMs: 100,
    /** 每次結算在水柱中心扣掉的髒度（一格最髒為 255）。 */
    power: 60,
    /** 水花半徑（像素）。 */
    radius: 26,
    /** 水柱最遠距離（像素）。 */
    range: 260,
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
    speed: 210
  }
}
