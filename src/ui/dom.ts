type Props = Partial<Record<string, string | number | boolean | ((e: Event) => void)>>

/** 建立元素的小工具：on 開頭的屬性視為事件，文字一律以純文字插入。 */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props = {},
  ...children: (Node | string | null)[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v)
    else if (typeof v === 'boolean') el.toggleAttribute(k, v)
    else if (v !== undefined) el.setAttribute(k, String(v))
  }
  for (const c of children) if (c !== null) el.append(c)
  return el
}
