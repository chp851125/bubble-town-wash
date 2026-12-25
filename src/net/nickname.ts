export const NAME_MAX = 10

/** 整理玩家暱稱：拿掉控制字元與多餘空白，超過長度就截掉。 */
export function cleanName(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  const text = raw.replace(/\s+/g, ' ').replace(/\p{C}/gu, '').trim()
  return [...text].slice(0, NAME_MAX).join('').trim()
}
