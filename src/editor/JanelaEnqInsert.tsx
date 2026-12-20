// Enquadramento da mídia de um insert (imagem ou vídeo enviado), no mesmo modo de foco do vídeo principal; aqui a mídia pode
// ficar menor que o quadro. Atrás dela aparece o vídeo principal. Concluir grava em v.enq (prévia, MP4 e XML).
import { useEffect, useState } from 'react'
import { insDe } from '../core/inserts'
import { fonteDe } from '../core/partes'
import type { Fala } from '../core/tipos'
import { definirEnqInsert, type Insert } from './buscaInserts'
import { enqIgual, enqPadrao, geoMidia, quadroFinal, type EnqMidia } from './enquadramento'
import { FocoEnquadramento, fotoDoVideo } from './FocoEnquadramento'
import { useEnqInsert } from './insercaoPool'
import { previaAtual } from './previa'
import { ehVertical, useEditor } from './store'

export function JanelaEnqInsert() {
  const uid = useEnqInsert((s) => s.uid)
  const camada = useEnqInsert((s) => s.camada)
  const it = useEditor((s) => (uid == null ? null : (s.items.find((x) => x.uid === uid) as Fala | undefined) || null))
  const v = it ? insDe(it, camada) : undefined
  if (uid == null || !v || v.kind !== 'up') return null
  return <Janela key={uid + ':' + camada} uid={uid} camada={camada} v={v as Insert} />
}

/** O vídeo principal da prévia, já enquadrado, para ficar atrás da mídia. */
function fotoDoFundo(vertical: boolean): string {
  const p = previaAtual.p
  const fontes = useEditor.getState().fontes
  const f = p && fontes[fonteDe(fontes, p.currentTime)]
  if (!p || !f) return ''
  const Q = quadroFinal(vertical)
  return fotoDoVideo(
    p.el,
    (c, W, H) => {
      const g = geoMidia(f.enq, f.w, f.h, W, H)
      c.translate(g.cx, g.cy)
      c.rotate((g.r * Math.PI) / 180)
      c.drawImage(p.el, -g.full.width / 2, -g.full.height / 2, g.full.width, g.full.height)
    },
    { w: Math.round(Q.w / 1.5), h: Math.round(Q.h / 1.5) },
  )
}

function Janela({ uid, camada, v }: { uid: number; camada: number; v: Insert }) {
  const vertical = ehVertical(useEditor((s) => s.fontes))
  const [e, setE] = useState<EnqMidia>(() => ({ ...(v.enq || enqPadrao()) }))
  const [fundo, setFundo] = useState(() => fotoDoFundo(vertical))
  // abriu antes de o vídeo principal carregar: o fundo entra quando ele tiver um quadro
  useEffect(() => {
    const el = previaAtual.p?.el
    if (fundo || !el) return
    const tentar = () => setFundo(fotoDoFundo(vertical))
    const evs = ['loadeddata', 'seeked', 'canplay']
    evs.forEach((n) => el.addEventListener(n, tentar))
    return () => evs.forEach((n) => el.removeEventListener(n, tentar))
  }, [fundo, vertical])
  const [{ alvo, foto }] = useState(() => {
    // o vídeo da mídia, se é ela que está na prévia agora: abre no mesmo quadro
    const url = v.isVideo && v.url ? v.url.split('#')[0] : ''
    const el = url ? [...document.querySelectorAll<HTMLVideoElement>('.prev .insov video')].find((x) => x.src.split('#')[0] === url) : null
    return { alvo: document.querySelector('.prev'), foto: fotoDoVideo(el) }
  })

  const fechar = (aplicar: boolean) => {
    if (aplicar && !enqIgual(v.enq || enqPadrao(), e)) {
      definirEnqInsert(uid, e, camada)
      // repinta a prévia (parada) com o enquadramento novo
      const p = previaAtual.p
      if (p) p.irPara(p.currentTime, true)
    }
    useEnqInsert.setState({ uid: null })
  }

  return (
    <FocoEnquadramento
      titulo="Enquadramento da mídia"
      alvo={alvo}
      chave={uid}
      enq={e}
      w={v.w}
      h={v.h}
      vertical={vertical}
      livre
      fundo={fundo}
      aoMudar={setE}
      aoFechar={fechar}
      midia={(style) =>
        v.isVideo && v.url && !foto ? (
          <video src={v.url + '#t=' + Math.min(1, (v.dur || 2) / 3).toFixed(2)} muted playsInline preload="auto" style={style} />
        ) : (
          <img alt="" src={foto || v.url || v.thumb || ''} style={style} />
        )
      }
    />
  )
}
