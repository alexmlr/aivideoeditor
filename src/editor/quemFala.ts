// A imagem de quem fala nas miniaturas dos momentos de impacto: a do vídeo da pessoa, com o enquadramento que ela escolheu e o rosto achado
// no próprio computador (media/rosto.ts). Sem vídeo, entra uma silhueta.
import { useEffect, useState } from 'react'
import { rostosNaImagem } from '../media/rosto'
import { geoMidia, enqPadrao } from './enquadramento'
import { imagemDe } from './miniaturas'
import type { Pintor } from './motionCenas'
import { quadroMo } from './motionDesenho'
import { cabecaToda, type Caixa } from './motionLugar'
import { noQuadro } from './rostos'
import { ehVertical, useEditor, type FonteVideo } from './store'

export interface QuemFala {
  pinta: Pintor
  rostos: Caixa[]
}

/** Um busto num fundo de estúdio, no quadro w × h. */
function silhueta(w: number, h: number): { cv: HTMLCanvasElement; rosto: Caixa } {
  const cv = document.createElement('canvas')
  const k = 640 / Math.max(w, h)
  cv.width = Math.round(w * k)
  cv.height = Math.round(h * k)
  const c = cv.getContext('2d')!
  c.scale(k, k)
  const f = c.createLinearGradient(0, 0, w, h)
  f.addColorStop(0, '#4d5a7c')
  f.addColorStop(1, '#1d2336')
  c.fillStyle = f
  c.fillRect(0, 0, w, h)
  const r = Math.min(w, h) * 0.15
  const [x, y] = [w / 2, h * 0.4]
  c.fillStyle = '#8f9cc0'
  c.beginPath()
  c.ellipse(x, y, r, r * 1.22, 0, 0, 7)
  c.fill()
  c.beginPath()
  c.moveTo(x - r * 2.7, h)
  c.bezierCurveTo(x - r * 2.6, y + r * 1.9, x - r * 1.2, y + r * 1.75, x, y + r * 1.75)
  c.bezierCurveTo(x + r * 1.2, y + r * 1.75, x + r * 2.6, y + r * 1.9, x + r * 2.7, h)
  c.fill()
  return { cv, rosto: { x0: x - r * 1.3, x1: x + r * 1.3, y0: y - r * 1.45, y1: y + r * 1.35 } }
}

const rostosDe = new WeakMap<HTMLImageElement, Promise<Caixa[]>>()
function rostosDela(im: HTMLImageElement): Promise<Caixa[]> {
  let p = rostosDe.get(im)
  if (!p) rostosDe.set(im, (p = rostosNaImagem(im).catch(() => [])))
  return p
}

async function montar(f: Pick<FonteVideo, 'thumb' | 'enq' | 'w' | 'h'> | undefined, vertical: boolean): Promise<QuemFala> {
  const Q = quadroMo(vertical)
  const im = await imagemDe(f?.thumb || null)
  if (!f || !im) {
    const { cv, rosto } = silhueta(Q.w, Q.h)
    return { rostos: [rosto], pinta: (c, p) => c.drawImage(cv, p.x, p.y, Q.w * p.s, Q.h * p.s) }
  }
  const { full: g, cx, cy, r } = geoMidia(f.enq ?? enqPadrao(), f.w || im.naturalWidth, f.h || im.naturalHeight, Q.w, Q.h)
  return {
    rostos: (await rostosDela(im)).map((x) => noQuadro(cabecaToda(x), f, Q)).filter((x) => x.x1 > x.x0 && x.y1 > x.y0),
    pinta: (c, p) => {
      c.save()
      c.translate(p.x, p.y)
      c.scale(p.s, p.s)
      c.translate(cx, cy)
      c.rotate((r * Math.PI) / 180)
      c.drawImage(im, g.left - cx, g.top - cy, g.width, g.height)
      c.restore()
    },
  }
}

let guardado: { chave: string; quem: Promise<QuemFala> } | null = null
/** Quem aparece no começo do vídeo, pronto para entrar numa cena. null = ainda chegando. */
export function useQuemFala(): QuemFala | null {
  const f = useEditor((s) => s.fontes[0])
  const pe = useEditor((s) => ehVertical(s.fontes))
  const [q, setQ] = useState<QuemFala | null>(null)
  const chave = JSON.stringify([pe, f?.thumb?.length, f?.name, f?.size, f?.w, f?.h, f?.enq])
  useEffect(() => {
    let vale = true
    if (guardado?.chave !== chave) guardado = { chave, quem: montar(f, pe) }
    void guardado.quem.then((x) => vale && setQ(x))
    return () => {
      vale = false
    }
  }, [chave]) // eslint-disable-line react-hooks/exhaustive-deps
  return q
}
