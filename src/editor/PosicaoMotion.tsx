// Editor do motion → a posição: o quadro do vídeo em miniatura, com o rosto de quem fala e o motion onde eles estão. A pessoa escolhe uma
// das nove partes, ou deixa com o editor: ele acha o lugar livre mais perto, sempre longe do rosto.
import type { Motion } from '../core/motion'
import { useTrechos } from './agora'
import { Traco } from './ControleVoz'
import { moBBox, moBoxTela, moXfEm, type Quadro } from './motionDesenho'
import { mudarMotion } from './motionEstado'
import { porCima, type Caixa } from './motionLugar'
import { situar } from './motionSituado'
import { useRostos } from './rostos'

const H = ['esq', 'centro', 'dir'] as const
const V = ['topo', 'meio', 'base'] as const
const NOME = { esq: 'esquerda', centro: 'centro', dir: 'direita', topo: 'em cima', meio: 'no meio', base: 'embaixo' }
const IC_ROSTO = 'M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M9 10v.5M15 10v.5M9 14.5c.8.8 1.8 1.2 3 1.2s2.2-.4 3-1.2'

/** A silhueta de quem fala, a partir da cabeça. */
function Pessoa({ c: { x0, y0, x1, y1 }, chao }: { c: Caixa; chao: number }) {
  const [x, w, h] = [(x0 + x1) / 2, x1 - x0, y1 - y0]
  return (
    <>
      <ellipse cx={x} cy={(y0 + y1) / 2} rx={w * 0.45} ry={h * 0.48} />
      <path d={`M${x - w * 1.5} ${chao}C${x - w * 1.4} ${y1 + h * 0.3} ${x - w * 0.6} ${y1 + h * 0.06} ${x} ${y1 + h * 0.06}S${x + w * 1.4} ${y1 + h * 0.3} ${x + w * 1.5} ${chao}z`} />
    </>
  )
}

export function PosicaoMotion({ m, Q }: { m: Motion; Q: Quadro }) {
  const tr = useTrechos()
  useRostos((s) => s.v)
  const no = situar(m, tr)
  const rostos = no.rostos ?? []
  const z = moBBox(no, Q)
  const b = moBoxTela(no, Q)
  const aqui = porCima(b, rostos) > 0
  return (
    <div className="mepos">
      <div className={'meposg' + (Q.h > Q.w ? ' pe' : '')} role="group" aria-label="Posição no quadro">
        <svg viewBox={`0 0 ${Q.w} ${Q.h}`} preserveAspectRatio="none" aria-hidden="true">
          {rostos.map((c) => (
            <Pessoa key={c.x0 + '-' + c.y0} c={c} chao={Q.h} />
          ))}
          <rect x={b.x0} y={b.y0} width={b.x1 - b.x0} height={b.y1 - b.y0} rx={Q.w * 0.02} vectorEffect="non-scaling-stroke" />
        </svg>
        {V.map((v) =>
          H.map((lado) => {
            const x = moXfEm(no, Q, lado, v)!
            const cobre = porCima({ x0: x.x + z.x0 * x.s, y0: x.y + z.y0 * x.s, x1: x.x + z.x1 * x.s, y1: x.y + z.y1 * x.s }, rostos) > 0
            const nome = 'Encostar ' + NOME[v] + ', ' + NOME[lado] + (cobre ? ' (cobre o rosto)' : '')
            return (
              <button key={lado + v} type="button" className={cobre ? 'cobre' : undefined} title={nome} aria-label={nome} onClick={() => mudarMotion(m.id, { xf: x })}>
                <i />
              </button>
            )
          }),
        )}
      </div>
      <button
        type="button"
        className={'meposa' + (m.xf && aqui ? ' cobre' : '')}
        aria-pressed={!m.xf}
        title={m.xf ? (aqui ? 'Aqui ele cobre o rosto. ' : '') + 'Clique para o editor achar o lugar, longe do rosto' : 'O editor acha o lugar livre mais perto, longe do rosto de quem fala'}
        onClick={() => mudarMotion(m.id, { xf: undefined })}
      >
        <Traco d={IC_ROSTO} />
        Longe do rosto
      </button>
    </div>
  )
}
