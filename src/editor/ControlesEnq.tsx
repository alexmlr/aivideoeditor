// Upload: o enquadramento ao lado do quadro. Três prontos, com o próprio vídeo da pessoa dentro (o médio e o close já em volta do rosto dela),
// o zoom, que é um cartão que desliza (como no Tratamento de áudio), e, com várias partes, o botão que leva o ajuste para todas. O que muda
// aqui já fica valendo: não há o que aplicar. Lendo o vídeo, aparecem parados.
import { useEffect, useState, type CSSProperties } from 'react'
import { Traco } from './ControleVoz'
import { enqEstilo, enqPadrao, quadroFinal } from './enquadramento'
import { enqPronto, nitidoAte, PRONTOS, qualPronto } from './enqPronto'
import type { Caixa } from './motionLugar'
import { Regua } from './PecasMeio'
import { rostoDaParte } from './rostos'
import type { Enquadramento, FonteVideo } from './store'

const IC_ZOOM = 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.4 15.4L20 20M10.5 8v5M8 10.5h5'
const IC_CENTRO = 'M12 3.5v4M12 16.5v4M3.5 12h4M16.5 12h4M12 14.4a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8z'
const IC_TODAS = 'M12 4l8 4.2-8 4.2-8-4.2zM4.6 12.2L12 16l7.4-3.8M4.6 16L12 19.8l7.4-3.8'
const IC_CERTO = 'M6 12.5l4 4 8-9'
const IC_VIDEO = 'M5.5 6h8A2.5 2.5 0 0 1 16 8.5v7a2.5 2.5 0 0 1-2.5 2.5h-8A2.5 2.5 0 0 1 3 15.5v-7A2.5 2.5 0 0 1 5.5 6zM16 10.5l5-3v9l-5-3z'

interface Props {
  /** A parte escolhida (sem ela, ou ainda lendo: tudo parado). */
  fonte?: FonteVideo
  vertical: boolean
  /** Quantas partes há e quantas estão com este enquadramento. */
  partes?: number
  iguais?: number
  zoomMin?: number
  mudar?: (e: Enquadramento) => void
  aTodas?: () => void
}

/** Onde está o rosto de quem fala nesta parte (null = não há, ou ainda não foi olhado). */
function useRostoDaParte(f: FonteVideo | undefined): Caixa | null {
  const [achado, setAchado] = useState<{ file: File; r: Caixa | null } | null>(null)
  const pronta = !!f?.dur && !!(f.ok || f.proxy)
  useEffect(() => {
    if (!f || !pronta) return
    let vivo = true
    void rostoDaParte(f).then((r) => vivo && setAchado({ file: f.file, r }))
    return () => {
      vivo = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f?.file, pronta])
  return achado && achado.file === f?.file ? achado.r : null
}

export function ControlesEnq({ fonte: f, vertical, partes = 1, iguais = 1, zoomMin = 1, mudar, aTodas }: Props) {
  const parado = !f || !mudar
  const rosto = useRostoDaParte(parado ? undefined : f)
  const e = f?.enq ?? enqPadrao()
  const Q = quadroFinal(vertical)
  const atual = parado ? null : qualPronto(e, rosto, f.w, f.h, vertical)
  const nitido = nitidoAte(f?.w, f?.h, vertical)
  const todas = iguais >= partes
  return (
    <div className={'uajustes pr-local' + (vertical ? ' pe' : '') + (parado ? ' parado' : '')} inert={parado}>
      <div className="enqprontos" role="radiogroup" aria-label="Enquadramentos prontos">
        {PRONTOS.map((p) => (
          <button key={p.id} type="button" role="radio" aria-checked={atual === p.id} title={p.dica} onClick={() => f && mudar?.(enqPronto(p.id, rosto, f.w, f.h, vertical))}>
            <span style={{ aspectRatio: Q.w + '/' + Q.h }}>
              {f?.thumb ? <img alt="" src={f.thumb} draggable={false} style={enqEstilo(enqPronto(p.id, rosto, f.w, f.h, vertical), f.w, f.h, Q.w, Q.h) as CSSProperties} /> : <Traco d={IC_VIDEO} />}
            </span>
            <b>{p.n}</b>
          </button>
        ))}
      </div>
      <div className="enqfino">
        <div className="enqzoom">
          <Regua
            d={IC_ZOOM}
            nome="Zoom"
            nota={nitido > 1.05 ? 'nítido até ' + Math.floor(nitido * 20) * 5 + '%' : undefined}
            aria-label="Zoom"
            txt={Math.round(e.z * 100) + '%'}
            v={Math.round(e.z * 100)}
            min={Math.ceil(Math.round(zoomMin * 1e4) / 100)}
            max={300}
            disabled={parado}
            mudar={(v) => mudar?.({ ...e, z: v / 100 })}
          />
          <button type="button" className="mebtr" aria-label="Centralizar" title="Centralizar o vídeo no quadro" onClick={() => mudar?.({ ...e, ox: 0, oy: 0 })}>
            <Traco d={IC_CENTRO} />
          </button>
        </div>
        {partes > 1 && (
          <button type="button" className={'vzgrad local enqtodas' + (todas ? ' feito' : '')} aria-disabled={todas} title={todas ? undefined : 'As outras partes ficam com o mesmo zoom e a mesma posição desta'} onClick={() => !todas && aTodas?.()}>
            <Traco d={todas ? IC_CERTO : IC_TODAS} />
            <span>{todas ? `Igual nas ${partes} partes` : 'Aplicar em todas as partes'}</span>
          </button>
        )}
      </div>
    </div>
  )
}
