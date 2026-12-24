// Enquadramento da mídia de um insert (imagem ou vídeo enviado), no mesmo modo de foco do vídeo principal; aqui a mídia pode
// ficar menor que o quadro. Atrás dela aparece o vídeo principal, no ponto da agulha. Concluir grava em v.enq (prévia, MP4 e XML).
import { useState } from 'react'
import { insDe } from '../core/inserts'
import { fonteDe } from '../core/partes'
import type { Fala } from '../core/tipos'
import { definirEnqInsert, type Insert } from './buscaInserts'
import { enqIgual, enqPadrao, geoMidia, quadroFinal, type EnqMidia } from './enquadramento'
import { FocoEnquadramento } from './FocoEnquadramento'
import { QuadroVivo } from './QuadroVivo'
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

/** Desenha o vídeo principal da prévia, já enquadrado, para ficar atrás da mídia. */
function desenharFundo(c: CanvasRenderingContext2D, W: number, H: number) {
  const p = previaAtual.p
  const fontes = useEditor.getState().fontes
  const f = p && fontes[fonteDe(fontes, p.currentTime)]
  if (!p || !f) return
  const g = geoMidia(f.enq, f.w, f.h, W, H)
  c.translate(g.cx, g.cy)
  c.rotate((g.r * Math.PI) / 180)
  c.drawImage(p.el, -g.full.width / 2, -g.full.height / 2, g.full.width, g.full.height)
}

function Janela({ uid, camada, v }: { uid: number; camada: number; v: Insert }) {
  const vertical = ehVertical(useEditor((s) => s.fontes))
  const [e, setE] = useState<EnqMidia>(() => ({ ...(v.enq || enqPadrao()) }))
  const Q = quadroFinal(vertical)
  // o vídeo da mídia, enquanto é ela que está na prévia: mostra o mesmo quadro
  const naPrevia = () => {
    const url = v.url?.split('#')[0]
    return url ? [...document.querySelectorAll<HTMLVideoElement>('.prev .insov video')].find((x) => x.src.split('#')[0] === url) : null
  }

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
      alvo={() => document.querySelector('.prev')}
      chave={uid}
      enq={e}
      w={v.w}
      h={v.h}
      vertical={vertical}
      livre
      fundo={<QuadroVivo className="enqfundo" pegar={() => previaAtual.p?.el} desenhar={desenharFundo} tam={{ w: Math.round(Q.w / 1.5), h: Math.round(Q.h / 1.5) }} />}
      aoMudar={setE}
      aoFechar={fechar}
      midia={(style) =>
        v.isVideo && v.url ? (
          <QuadroVivo
            pegar={naPrevia}
            style={style}
            reserva={<video src={v.url + '#t=' + Math.min(1, (v.dur || 2) / 3).toFixed(2)} muted playsInline preload="auto" style={style} />}
          />
        ) : (
          <img alt="" src={v.url || v.thumb || ''} style={style} />
        )
      }
    />
  )
}
