/**
 * 用 Worker 計時：房主把分頁切到背景時，一般計時器會被瀏覽器大幅放慢，
 * 其他人的清洗就會卡住。
 */
export function startTicker(ms: number, tick: () => void): () => void {
  try {
    const url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`], {type: 'text/javascript'}))
    const worker = new Worker(url)
    URL.revokeObjectURL(url)
    worker.onmessage = tick
    return () => worker.terminate()
  } catch {
    const id = setInterval(tick, ms)
    return () => clearInterval(id)
  }
}
