// A capa de cada vídeo curto: o começo dele, já na janela em pé. Feita no computador da pessoa, uma por vez, e guardada enquanto o clipe for o
// mesmo.
import { useEffect, useState } from 'react'
import { janelaEm, type Clipe } from '../core/clipes'
import { quadroNoTempo } from '../core/trechos'
import { medidasDe, quadrosEm } from '../media/ler'
import { trechosDaGravacao, useTrechos } from './agora'
import { janelaDoClipe, larguraJanela, limitesAgora, useClipes } from './clipes'
import { geoMidia, quadroFinal } from './enquadramento'
import { ehVertical } from './store'

/** O tamanho da capa (px). */
const [LW, LH] = [288, 512]
const feitas = new Map<string, string>()
const MAX = 40
let fila: Promise<unknown> = Promise.resolve()

async function fazer(lim: [number, number], seguir: boolean): Promise<string> {
  const { fontes, ranges, edDur } = trechosDaGravacao()
  const deitado = !ehVertical(fontes)
  const Q = quadroFinal(!deitado)
  // (um instante depois do começo: a pessoa já está falando)
  const x = Math.min(lim[0] + 0.6, (lim[0] + lim[1]) / 2)
  const { k, t } = quadroNoTempo(fontes, ranges, x)
  const f = fontes[k]
  if (!f || !edDur) return ''
  const janela = janelaEm(await janelaDoClipe(lim, seguir), x - lim[0])
  for await (const q of quadrosEm({ file: f.file, url: f.url, toca: !!(f.ok || f.proxy) }, [t], deitado ? 960 : 480)) {
    if (!q) break
    const [w, h] = medidasDe(q)
    const cv = document.createElement('canvas')
    cv.width = LW
    cv.height = LH
    const c = cv.getContext('2d')!
    c.fillRect(0, 0, LW, LH)
    // o quadro final do vídeo, com a janela em pé por cima dele
    const larg = larguraJanela(fontes)
    const z = LH / Q.h
    c.setTransform(z, 0, 0, z, LW / 2 - (deitado ? Math.min(1 - larg / 2, Math.max(larg / 2, janela)) : 0.5) * Q.w * z, 0)
    const g = geoMidia(f.enq, f.w || w, f.h || h, Q.w, Q.h)
    c.translate(g.cx, g.cy)
    c.rotate((g.r * Math.PI) / 180)
    c.drawImage(q, -g.full.width / 2, -g.full.height / 2, g.full.width, g.full.height)
    return cv.toDataURL('image/jpeg', 0.82)
  }
  return ''
}

/** As capas destes clipes, na ordem; elas chegam uma a uma ('' = não deu para fazer). */
export function usePosters(lista: Clipe[]): (string | undefined)[] {
  const [, mudou] = useState(0)
  const seguir = useClipes((s) => s.seguir)
  const { fontes } = useTrechos()
  const chaves = lista.map((c) => {
    const lim = limitesAgora(c)
    return lim ? { lim, k: lim.map((x) => x.toFixed(1)).join() + seguir + fontes.map((f) => [f.id, f.enq.z, f.enq.ox, f.enq.oy, f.enq.r ?? 0].join()).join('|') } : null
  })
  const pedidas = chaves.map((x) => x?.k).join(';')
  useEffect(() => {
    let vale = true
    for (const x of chaves) {
      if (!x || feitas.has(x.k)) continue
      fila = fila.then(async () => {
        if (!vale) return
        // (enquanto esperava, ela pode ter ficado pronta para a lista de antes: aí só falta mostrar)
        if (!feitas.has(x.k)) {
          const src = await fazer(x.lim, seguir).catch(() => '')
          feitas.set(x.k, src)
          for (const k of feitas.keys()) if (feitas.size > MAX) feitas.delete(k)
        }
        if (vale) mudou((n) => n + 1)
      })
    }
    return () => {
      vale = false
    }
  }, [pedidas]) // eslint-disable-line react-hooks/exhaustive-deps
  return chaves.map((x) => (x ? feitas.get(x.k) : undefined))
}
