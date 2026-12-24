// A prévia do plano da IA (Gerar com IA › Preencher os trechos vazios) na linha do tempo: cada mídia planejada aparece
// tracejada, em roxo (API), onde vai entrar. Passando o mouse, abre o plano dela por cima: a fala, a cena (para editar)
// e se entra na geração; o clique leva a agulha para lá. Nada é gerado aqui: a geração sai do painel Mídias com IA.
import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ed2src } from '../core/trechos'
import { trechosAgora } from './agora'
import { useAbaMeio } from './ColunaMeio'
import { fmtT } from './enquadramento'
import { duracaoEfetiva, mudarItemPlano, useGeracaoIA, type ItemPlano } from './geracaoIA'
import { motorGuardado, motorHF } from './higgsfield'
import { IconeIA } from './IconeIA'
import { ondeDaIA } from './insercaoPool'
import { previaAtual } from './previa'
import { abrirPainelIA, useSkills } from './skillsIA'

/** O tipo, o motor e a duração escolhidos no painel (os mesmos que a geração vai usar). */
function useOpcoesGerar() {
  const g = useSkills((s) => s.valores.gerar)
  const tipo: 'imagem' | 'video' = g?.tipoHF === 'video' ? 'video' : 'imagem'
  const motor = (g?.['motor-' + tipo] as string | undefined) ?? motorGuardado(tipo)
  const dur = duracaoEfetiva({ motor, duracao: Number(g?.dur ?? 5) })
  return { tipo, motor, dur }
}

/** Os fantasmas do plano na Camada 1 (dentro da faixa dela). */
export function PlanoNaFaixa({ edDur }: { edDur: number }) {
  const plano = useGeracaoIA((s) => s.plano)
  const { tipo, motor, dur } = useOpcoesGerar()
  const [aberto, setAberto] = useState<{ uid: number; r: DOMRect } | null>(null)
  const fecha = useRef(0)
  if (!plano?.length || !(edDur > 0)) return null
  const segura = () => window.clearTimeout(fecha.current)
  const solta = () => {
    segura()
    fecha.current = window.setTimeout(() => setAberto(null), 220)
  }
  // onde cada uma entraria agora (o mesmo cálculo da inserção pela IA); uma não passa por cima da seguinte
  const m = { video: tipo === 'video', dur: tipo === 'video' ? dur : undefined }
  const pos = plano.map((it) => {
    const p = ondeDaIA(it.ini, m, 0)
    return { it, a: p?.a ?? it.ini, b: p?.b ?? Math.min(edDur, it.ini + 4) }
  })
  pos.forEach((p, k) => {
    const prox = pos[k + 1]
    if (prox && p.b > prox.a) p.b = Math.max(p.a + 0.3, prox.a)
  })
  const item = aberto ? plano.find((it) => it.uid === aberto.uid) : undefined
  return (
    <>
      {pos.map(({ it, a, b }) => (
        <div
          key={it.uid}
          className={'iplano' + (it.usar ? '' : ' fora') + (aberto?.uid === it.uid ? ' on' : '')}
          style={{ left: (a / edDur) * 100 + '%', width: ((b - a) / edDur) * 100 + '%' }}
          onPointerEnter={(e) => {
            segura()
            setAberto({ uid: it.uid, r: e.currentTarget.getBoundingClientRect() })
          }}
          onPointerLeave={solta}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation()
            const { ranges } = trechosAgora()
            previaAtual.p?.irPara(ed2src(ranges, a + 0.02), true)
          }}
        >
          <IconeIA />
          <span>{it.cena_pt}</span>
        </div>
      ))}
      {item && aberto && createPortal(<PlanoPop it={item} r={aberto.r} tipo={tipo} motor={motor} dur={dur} segura={segura} solta={solta} />, document.body)}
    </>
  )
}

/**
 * As mídias do plano sendo geradas (Gerar N imagens/vídeos): cada uma fica no lugar onde vai entrar, enchendo de roxo
 * com o andamento; quando fica pronta, a mídia de verdade entra no lugar dela.
 */
export function GerandoNaFaixa({ edDur }: { edDur: number }) {
  const gerando = useGeracaoIA((s) => s.gerando)
  const { tipo, dur } = useOpcoesGerar()
  if (!gerando?.length || !(edDur > 0)) return null
  const m = { video: tipo === 'video', dur: tipo === 'video' ? dur : undefined }
  const pos = [...gerando]
    .sort((x, y) => x.ini - y.ini)
    .map((g) => {
      const p = ondeDaIA(g.ini, m, 0)
      return { g, a: p?.a ?? g.ini, b: p?.b ?? Math.min(edDur, g.ini + 4) }
    })
  pos.forEach((p, k) => {
    const prox = pos[k + 1]
    if (prox && p.b > prox.a) p.b = Math.max(p.a + 0.3, prox.a)
  })
  return (
    <>
      {pos.map(({ g, a, b }) => (
        <div
          key={g.uid}
          className={'iplano gerando pr-api' + (g.estado === 'fila' ? ' fila' : '')}
          style={{ left: (a / edDur) * 100 + '%', width: ((b - a) / edDur) * 100 + '%' }}
          title={(g.estado === 'fila' ? 'Na fila: ' : 'Gerando: ') + g.cena_pt}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <i className="ipfill" style={{ width: g.pct * 100 + '%' }} />
          <IconeIA />
          <span>{g.estado === 'fila' ? 'Na fila' : Math.round(g.pct * 100) + '%'}</span>
        </div>
      ))}
    </>
  )
}

/** O plano de uma mídia, aberto por cima do fantasma (acima dele, com folga). */
function PlanoPop({
  it,
  r,
  tipo,
  motor,
  dur,
  segura,
  solta,
}: {
  it: ItemPlano
  r: DOMRect
  tipo: 'imagem' | 'video'
  motor: string
  dur: number
  segura: () => void
  solta: () => void
}) {
  const painelAberto = useSkills((s) => s.aberto?.embutido && s.atual === 'gerar')
  const L = 340
  const x = Math.max(12, Math.min(window.innerWidth - L - 12, r.left + r.width / 2 - L / 2))
  return (
    <div className="planopop" style={{ left: x, bottom: window.innerHeight - r.top + 14, width: L }} onPointerEnter={segura} onPointerLeave={solta}>
      <div className="ppcab">
        <span className="ppico" aria-hidden="true">
          <IconeIA />
        </span>
        <div>
          <b>Mídia planejada pela IA</b>
          <small>
            {fmtT(it.ini)} · {tipo === 'video' ? 'Vídeo de ' + dur + ' s' : 'Imagem'} · {motorHF(motor)?.nome ?? 'Higgsfield'}
          </small>
        </div>
      </div>
      <q className="ppfala">{it.fala}</q>
      <label className="pprot" htmlFor={'ppcena' + it.uid}>
        O que a mídia vai mostrar
      </label>
      <textarea id={'ppcena' + it.uid} rows={3} maxLength={1500} value={it.cena_pt} disabled={!it.usar} onChange={(e) => mudarItemPlano(it.uid, { cena_pt: e.target.value })} />
      <div className="pppe">
        <label className="ppusar">
          <input type="checkbox" checked={it.usar} onChange={(e) => mudarItemPlano(it.uid, { usar: e.target.checked })} />
          Gerar esta mídia
        </label>
        {!painelAberto && (
          <button
            type="button"
            onClick={() => {
              useAbaMeio.setState({ aba: 'midias' })
              abrirPainelIA(['gerar'], 'Gerar com IA', 'Imagens e vídeos criados pela IA; entram na pasta Geradas com IA', 'gerar', true)
            }}
          >
            Abrir o plano
          </button>
        )}
      </div>
    </div>
  )
}
