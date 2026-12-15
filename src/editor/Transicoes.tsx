// Transições dos inserts: o botão de cada lado da mídia (entrada e saída) põe ou tira a transição padrão, e o botão
// pequeno embaixo dele abre o menu com as transições disponíveis. Por enquanto só a Dissolução Cruzada.
// Vale para o bloco da linha do tempo e para a caixa do roteiro (é o mesmo dado: v.tr do insert).
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import { insDe, quadrosEmS, slideDx, slideFora, TRANSICAO_DURACOES, TRANSICAO_PADRAO, type TipoTransicao, type Transicao } from '../core/inserts'
import { definirTransicao, type Insert } from './buscaInserts'
import { useEditor } from './store'

export const TRANSICOES: { id: TipoTransicao; nome: string }[] = [
  { id: 'dissolve', nome: 'Dissolução Cruzada' },
  { id: 'slide', nome: 'Slide para a direita' },
]
const PADRAO: Transicao = { tipo: 'dissolve', quadros: TRANSICAO_PADRAO }
const nomeDe = (t: TipoTransicao) => TRANSICOES.find((x) => x.id === t)?.nome || t
/** "0,2s" */
export const fmtDurTr = (q: number) => quadrosEmS(q).toFixed(1).replace('.', ',') + 's'
const rotulo = (t: Transicao) => nomeDe(t.tipo) + ' · ' + fmtDurTr(t.quadros)

type Lado = 'e' | 'd'
/** No menu: 'ed' = a mesma transição na entrada e na saída. */
type LadoMenu = Lado | 'ed'
const useMenuTr = create<{ uid: number; camada: number; lado: LadoMenu; x: number; y: number; junta?: boolean } | null>(() => null)

/** Abre o menu de transições de um lado, com a ponta em (x, y) (usado pelo menu do botão direito). */
/** junta: a entrada de uma mídia colada na anterior (a transição entre as duas). */
export function abrirMenuTransicao(uid: number, camada: number, lado: LadoMenu, x: number, y: number, junta = false) {
  useMenuTr.setState({ uid, camada, lado, x, y, junta }, true)
}

/**
 * Opacidade da mídia no instante t (tempo T) do trecho rg, com as transições do insert (prévia). A conta é feita no
 * tempo editado (paraEd), como no XML e no MP4: o fim do trecho pode cair num pedaço cortado.
 */
export function alfaTransicao(v: Insert, t: number, rg: [number, number], paraEd: (x: number) => number = (x) => x): number {
  const tr = v.tr
  if (!tr) return 1
  const e = paraEd(t)
  let a = 1
  if (tr.e && tr.e.tipo !== 'slide') a = Math.min(a, (e - paraEd(rg[0])) / quadrosEmS(tr.e.quadros))
  if (tr.d && tr.d.tipo !== 'slide') a = Math.min(a, (paraEd(rg[1]) - e) / quadrosEmS(tr.d.quadros))
  return Math.max(0, Math.min(1, a))
}

/** Slide para a direita: quanto o centro da mídia anda agora (em frações da largura do quadro); qa = largura/altura do quadro. */
export function deslocTransicao(v: Insert, t: number, rg: [number, number], paraEd: (x: number) => number = (x) => x, qa = 16 / 9): number {
  const tr = v.tr
  if (!tr || (tr.e?.tipo !== 'slide' && tr.d?.tipo !== 'slide')) return 0
  const q = v.enq || { z: 1, ox: 0, oy: 0 }
  const lw = q.z * Math.max(1, (v.w || 16) / (v.h || 9) / qa)
  const e = paraEd(t)
  const pE = tr.e?.tipo === 'slide' ? (e - paraEd(rg[0])) / quadrosEmS(tr.e.quadros) : null
  const pD = tr.d?.tipo === 'slide' ? (paraEd(rg[1]) - e) / quadrosEmS(tr.d.quadros) : null
  return slideDx(pE, pD, slideFora('e', 0.5 + q.ox, lw, q.c), slideFora('d', 0.5 + q.ox, lw, q.c))
}

/** Parte da mídia (0 a 1) que a transição ocupa, para desenhar a marca no bloco. */
export const fracTransicao = (dur: number, t: Transicao) => Math.min(0.5, quadrosEmS(t.quadros) / Math.max(0.01, dur))

/** Botão de transição de um lado (com o botão do menu embaixo, ou ao lado na caixa do roteiro). */
export function BotoesTransicao({ uid, camada = 0, v, lado, className = '' }: { uid: number; camada?: number; v: Insert; lado: Lado; className?: string }) {
  const atual = v.tr?.[lado]
  const onde = lado === 'e' ? 'de entrada' : 'de saída'
  return (
    <div className={'trbts ' + lado + ' ' + className} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        className={'trb' + (atual ? ' ativo' : '')}
        aria-pressed={!!atual}
        aria-label={atual ? 'Tirar a transição ' + onde : 'Inserir transição ' + onde + ' (' + rotulo(PADRAO) + ')'}
        title={atual ? rotulo(atual) + ' ' + onde + ' · clique para tirar' : 'Inserir transição ' + onde + ' (' + rotulo(PADRAO) + ')'}
        onClick={() => definirTransicao(uid, lado, atual ? null : PADRAO, camada)}
      >
        <IconeTransicao />
      </button>
      <button
        type="button"
        className="trm"
        aria-label={'Escolher a transição ' + onde}
        title={'Escolher a transição ' + onde}
        onClick={(e) => {
          const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
          const m = useMenuTr.getState()
          if (m && m.uid === uid && m.camada === camada && m.lado === lado) useMenuTr.setState(null, true)
          else useMenuTr.setState({ uid, camada, lado, x: r.left + r.width / 2, y: r.bottom + 6 }, true)
        }}
      >
        <svg viewBox="0 0 12 12" aria-hidden="true">
          <path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  )
}

/** Menu flutuante com as transições (um por tela; fica no body para não ser cortado pela faixa). */
export function MenuTransicao() {
  const m = useMenuTr()
  const items = useEditor((s) => s.items)
  useEffect(() => {
    if (!m) return
    const fora = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest('.trmenu, .trbts .trm')) useMenuTr.setState(null, true)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && useMenuTr.setState(null, true)
    addEventListener('pointerdown', fora, true)
    addEventListener('keydown', esc)
    return () => {
      removeEventListener('pointerdown', fora, true)
      removeEventListener('keydown', esc)
    }
  }, [m])
  if (!m) return null
  const it = items.find((x) => x.uid === m.uid)
  const v = it && it.type === 'row' ? (insDe(it, m.camada) as Insert | undefined) : undefined
  if (!v || v.kind === 'ap') return null
  // entrada e saída: vale quando as duas pontas têm a mesma transição
  const iguais = (a?: Transicao, b?: Transicao) => !!a && !!b && a.tipo === b.tipo && a.quadros === b.quadros
  const atual = m.lado === 'ed' ? (iguais(v.tr?.e, v.tr?.d) ? v.tr!.e : !v.tr?.e && !v.tr?.d ? undefined : null) : v.tr?.[m.lado]
  // escolher fica aberto: dá para trocar a duração e ver na prévia; fecha clicando fora ou com Esc
  const escolhe = (t: Transicao | null) => {
    if (m.lado !== 'ed') return definirTransicao(m.uid, m.lado, t, m.camada)
    definirTransicao(m.uid, 'e', t, m.camada)
    definirTransicao(m.uid, 'd', t, m.camada)
  }
  const x = Math.min(Math.max(8, m.x - 170), innerWidth - 348)
  const y = m.y + 150 > innerHeight ? m.y - 162 : m.y
  return createPortal(
    <div className="trmenu" role="menu" style={{ left: x, top: y }}>
      <div className="trtit">{m.junta ? 'Transição entre as mídias' : m.lado === 'e' ? 'Transição de entrada' : m.lado === 'd' ? 'Transição de saída' : 'Transição de entrada e saída'}</div>
      {TRANSICOES.map((t) => {
        const on = atual?.tipo === t.id
        return (
          <div key={t.id} className={'trlin' + (on ? ' on' : '')}>
            <button type="button" className="trnome" onClick={() => escolhe({ tipo: t.id, quadros: on ? atual!.quadros : TRANSICAO_PADRAO })}>
              <IconeTransicao />
              <span>{t.nome}</span>
            </button>
            <div className="trdur" role="group" aria-label={'Duração da ' + t.nome}>
              {TRANSICAO_DURACOES.map((q) => {
                const sel = on && atual!.quadros === q
                return (
                  <button
                    key={q}
                    type="button"
                    role="menuitemradio"
                    aria-checked={sel}
                    className={sel ? 'on' : ''}
                    title={q === TRANSICAO_DURACOES[0] ? 'Rápida' : q === TRANSICAO_DURACOES[TRANSICAO_DURACOES.length - 1] ? 'Longa' : 'Média'}
                    onClick={() => escolhe({ tipo: t.id, quadros: q })}
                  >
                    {fmtDurTr(q)}
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
      <div className={'trlin' + (atual === undefined ? ' on' : '')}>
        <button type="button" className="trnome" role="menuitemradio" aria-checked={atual === undefined} onClick={() => escolhe(null)}>
          <span className="trsem" aria-hidden="true" />
          <span>Sem transição</span>
        </button>
      </div>
    </div>,
    document.body,
  )
}

export const IconeTransicao = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <rect x="3.5" y="5.5" width="17" height="13" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
    <path d="M12 5.5h6.5a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H12z" fill="currentColor" opacity=".55" />
    <path d="M8 5.5v13M12 5.5v13" stroke="currentColor" strokeWidth="1.2" opacity=".6" />
  </svg>
)
