// Um quadro grande do vídeo, com o enquadramento da pessoa: é a capa das telas que mostram como a publicação fica. Lido no computador dela, uma
// vez por edição.
import { useEffect, useState } from 'react'
import { quadroNoTempo } from '../core/trechos'
import { quadrosEm, medidasDe } from '../media/ler'
import { trechosDaGravacao, useTrechos } from './agora'
import { geoMidia, quadroFinal } from './enquadramento'
import { ehVertical, type FonteVideo } from './store'

/** O lado maior dele (px). */
const LADO = 1120

/** O quadro da parte `f` no segundo `t` dela, como ele sai no vídeo ('' = não deu para ler). */
export async function quadroComoSai(f: FonteVideo, t: number, emPe: boolean, lado = LADO): Promise<string> {
  const Q = quadroFinal(emPe)
  const z = lado / Math.max(Q.w, Q.h)
  for await (const q of quadrosEm({ file: f.file, url: f.url, toca: !!(f.ok || f.proxy) }, [t], Math.round(Q.w * z))) {
    if (!q) break
    const [w, h] = medidasDe(q)
    const cv = document.createElement('canvas')
    cv.width = Math.round(Q.w * z)
    cv.height = Math.round(Q.h * z)
    const c = cv.getContext('2d')!
    c.fillRect(0, 0, cv.width, cv.height)
    c.scale(z, z)
    const g = geoMidia(f.enq, f.w || w, f.h || h, Q.w, Q.h)
    c.translate(g.cx, g.cy)
    c.rotate((g.r * Math.PI) / 180)
    c.drawImage(q, -g.full.width / 2, -g.full.height / 2, g.full.width, g.full.height)
    return cv.toDataURL('image/jpeg', 0.86)
  }
  return ''
}

let ultimo: { de: unknown[]; src: Promise<string>; pronto?: string } | null = null
export function useQuadroGrande(): string | undefined {
  const { fontes } = useTrechos()
  const { ranges, edDur } = trechosDaGravacao()
  const [, chegou] = useState(0)
  useEffect(() => {
    if (!edDur) return
    const de = [ranges, fontes]
    if (!ultimo?.de.every((x, i) => x === de[i])) {
      const { k, t } = quadroNoTempo(fontes, ranges, Math.min(edDur * 0.2, 8))
      const novo: typeof ultimo = { de, src: fontes[k] ? quadroComoSai(fontes[k], t, ehVertical(fontes)).catch(() => '') : Promise.resolve('') }
      novo.src.then((s) => (novo.pronto = s))
      ultimo = novo
    }
    let vale = true
    void ultimo!.src.then(() => vale && chegou((n) => n + 1))
    return () => {
      vale = false
    }
  }, [ranges, fontes, edDur])
  // (enquanto o novo não vem, o de antes serve)
  return ultimo?.pronto || undefined
}
