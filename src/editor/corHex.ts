// Uma cor como a pessoa a escolhe no quadro (matiz, saturação e brilho) e como ela a escreve (HEX).

/** h de 0 a 360; s e v de 0 a 1. */
export interface Hsv {
  h: number
  s: number
  v: number
}

/** O HEX escrito de qualquer jeito: com ou sem #, com espaços, com a transparência no fim. curto = vale também com 3 dígitos. null = não é uma cor. */
export function lerHex(txt: string, curto = false): string | null {
  const x = txt.trim().replace(/^#/, '').toLowerCase()
  if (/^([0-9a-f]{6}|[0-9a-f]{8})$/.test(x)) return '#' + x.slice(0, 6)
  return curto && /^[0-9a-f]{3}$/.test(x) ? '#' + [...x].map((c) => c + c).join('') : null
}

export function hsvDe(hex: string): Hsv {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const v = Math.max(r, g, b)
  const d = v - Math.min(r, g, b)
  const h = !d ? 0 : v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: h * 60, s: v ? d / v : 0, v }
}

export function hexDe({ h, s, v }: Hsv): string {
  const f = (n: number) => {
    const k = (n + h / 60) % 6
    return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255)
      .toString(16)
      .padStart(2, '0')
  }
  return '#' + f(5) + f(3) + f(1)
}
