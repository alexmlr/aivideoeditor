// As três cores vivas que mais aparecem numa imagem: o vídeo da pessoa ou o logo dela. É tudo medido no computador.
import { useEffect, useState } from 'react'
import { emTres, type TresCores } from '../core/kits'

const EM_HEX = (n: number[]) => '#' + n.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('')
/** As três cores vivas que mais aparecem numa imagem (null = ela é quase toda cinza). */
async function coresDaImagem(src: string): Promise<TresCores | null> {
  const im = new Image()
  im.src = src
  await im.decode()
  const c = Object.assign(document.createElement('canvas'), { width: 48, height: 48 }).getContext('2d', { willReadFrequently: true })!
  c.drawImage(im, 0, 0, 48, 48)
  const { data } = c.getImageData(0, 0, 48, 48)
  const faixas = Array.from({ length: 18 }, () => [0, 0, 0, 0])
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b, a] = data.subarray(i, i + 4)
    const max = Math.max(r, g, b)
    const d = max - Math.min(r, g, b)
    if (a < 128 || max < 50 || d < 36) continue
    const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
    const peso = (d / max) * (max / 255)
    const f = faixas[Math.floor(h * 3) % 18]
    f[0] += r * peso
    f[1] += g * peso
    f[2] += b * peso
    f[3] += peso
  }
  const total = faixas.reduce((s, f) => s + f[3], 0)
  if (total < 12) return null
  // mais viva e mais clara que a média: a do vídeo costuma ser apagada
  const cor = (f: number[]) => {
    const [r, g, b] = f.slice(0, 3).map((x) => x / f[3])
    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    const k = 235 / max
    return EM_HEX([r, g, b].map((x) => (max - (max - x) * Math.min(3, (max * 0.78) / Math.max(1, max - min))) * k))
  }
  const [a, ...resto] = faixas.map((f, i) => ({ f, i })).sort((x, y) => y.f[3] - x.f[3])
  const outra = (de: number[]) => resto.find(({ f, i }) => f[3] > total * 0.04 && de.every((d) => Math.min(Math.abs(i - d), 18 - Math.abs(i - d)) >= 2))
  const b = outra([a.i])
  const t = b && outra([a.i, b.i])
  return emTres([cor(a.f), b ? cor(b.f) : '#ffffff', t && cor(t.f)])
}
/** As cores desta imagem (null enquanto ela é lida, ou se for quase toda cinza). */
export function useCoresDe(src?: string | null): TresCores | null {
  const [cores, setCores] = useState<{ src: string; c: TresCores | null } | null>(null)
  useEffect(() => {
    if (!src) return
    let vivo = true
    coresDaImagem(src).then((c) => vivo && setCores({ src, c }), () => undefined)
    return () => {
      vivo = false
    }
  }, [src])
  return src && cores?.src === src ? cores.c : null
}
