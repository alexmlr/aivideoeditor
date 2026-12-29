// A janela que cria com IA o som da abertura (ou do encerramento): o clima, um pedido escrito (se a pessoa quiser) e o custo embaixo
// do botão. O som sai do tamanho da vinheta e já entra nela. Abre acima do botão, como as outras janelas da etapa.
import { useEffect, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import type { LadoVinheta } from '../core/vinheta'
import { BotaoFechar } from './BotaoFechar'
import { BotaoIA } from './BotaoIA'
import { Traco } from './ControleVoz'
import { CustoEstimado } from './CustoEstimado'
import { estimarSom, somar } from './estimativaIA'
import { CLIMAS_INTRO, criarSomIntro, MAX_QUER, segundosDoSom, useSomIntro, type ClimaIntro } from './somIntro'
import { segundos } from './IntroCampos'
import { espacoToca } from './painelVoz'
import { topoAcima } from './Transicoes'
import { useVinheta } from './vinhetas'

const LARG = 430
const useJanela = create<{ lado: LadoVinheta; x: number; y: number } | null>(() => null)
export function abrirSomIA(lado: LadoVinheta, el: HTMLElement) {
  const r = el.getBoundingClientRect()
  useSomIntro.setState({ erro: '' })
  useJanela.setState({ lado, x: r.left + r.width / 2, y: r.top }, true)
}
const fechar = () => useJanela.setState(null, true)

const LAPIS = 'M4 20l1-4.2L15.8 5a1.8 1.8 0 0 1 2.55 0l.65.65a1.8 1.8 0 0 1 0 2.55L8.2 19z'
/** O ícone de cada clima. */
const IC: Record<ClimaIntro, string> = {
  epica: 'M4 19l5-9 3.5 5.5L15.5 8 21 19zM7.5 5.5h.01M12 4.5v1.5',
  tecnologia: 'M8 8h8v8H8zM10.5 4.5V8M13.5 4.5V8M10.5 16v3.5M13.5 16v3.5M4.5 10.5H8M4.5 13.5H8M16 10.5h3.5M16 13.5h3.5',
  alegre: 'M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0zM8.5 14c1 1.6 2.2 2.3 3.5 2.3s2.5-.7 3.5-2.3M9 9.5h.01M15 9.5h.01',
  elegante: 'M6 4.5h12l3 5-9 10.5L3 9.5zM3 9.5h18M9 9.5l3 10.5 3-10.5-3-5z',
  urbana: 'M4 20V10h5v10M9 20V5h6v15M15 20v-7h5v7M11.5 9h1M11.5 12.5h1',
  suspense: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM14.8 12a2.8 2.8 0 1 1-5.6 0 2.8 2.8 0 0 1 5.6 0z',
  retro: 'M4 7.5h16A1.5 1.5 0 0 1 21.5 9v7a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 16V9A1.5 1.5 0 0 1 4 7.5zM9.5 12.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM18.5 12.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM9.5 12.5h5',
  games: 'M7.5 7.5h9a5 5 0 0 1 4.9 6l-.5 2.3a2.3 2.3 0 0 1-4 1l-1.7-1.8H8.8l-1.7 1.8a2.3 2.3 0 0 1-4-1l-.5-2.3a5 5 0 0 1 4.9-6zM8 10v3M6.5 11.5h3M15.5 11.5h.01M17.5 13h.01',
}

export function JanelaSomIntro() {
  const j = useJanela()
  const ref = useRef<HTMLDivElement>(null)
  const { clima, quer, criando, pct, erro } = useSomIntro()
  const { v } = useVinheta(j?.lado ?? 'abre')
  useLayoutEffect(() => {
    if (ref.current && j) ref.current.style.top = topoAcima(j.y, ref.current.offsetHeight, 14) + 'px'
  })
  useEffect(() => {
    if (!j) return
    const fora = (e: PointerEvent) => !(e.target as HTMLElement).closest('.intsomia, .transport') && fechar()
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && fechar()
    addEventListener('pointerdown', fora, true)
    addEventListener('keydown', esc)
    return () => {
      removeEventListener('pointerdown', fora, true)
      removeEventListener('keydown', esc)
    }
  }, [j])
  useEffect(() => fechar, [])
  if (!j) return null
  const { lado } = j
  const seg = segundosDoSom(v.dur)
  const titulo = lado === 'abre' ? 'Som da abertura com Zivo IA' : 'Som do encerramento com Zivo IA'
  const criar = () => void criarSomIntro(lado).then((ok) => ok && fechar())
  return createPortal(
    <div ref={ref} className="trpainel intsomia pr-api" role="dialog" aria-label={titulo} style={{ left: Math.min(Math.max(8, j.x - LARG / 2), innerWidth - LARG - 8), top: j.y, width: LARG }}>
      <div className="trtopo">
        <b>{titulo}</b>
        <BotaoFechar aoClicar={fechar} />
      </div>
      <div className="intclimas" role="radiogroup" aria-label="Clima do som">
        {(Object.keys(CLIMAS_INTRO) as ClimaIntro[]).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={k === clima} disabled={criando} onClick={() => useSomIntro.setState({ clima: k })}>
            <Traco d={IC[k]} />
            <b>{CLIMAS_INTRO[k].n}</b>
          </button>
        ))}
      </div>
      <div className="vzcampo">
        <Traco d={LAPIS} />
        <input
          type="text"
          value={quer}
          maxLength={MAX_QUER}
          disabled={criando}
          placeholder="Quer algo específico? Ex.: guitarra no final"
          aria-label="O que mais o som deve ter (opcional)"
          onChange={(e) => useSomIntro.setState({ quer: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) criar()
            else espacoToca(e)
          }}
        />
      </div>
      <div className="vzacao">
        <BotaoIA pct={criando ? pct : null} off={criando} aoClicar={criar}>
          {criando ? 'Criando o som… ' + Math.round(pct * 100) + '%' : <>Criar som <em>de {segundos(seg)}</em></>}
        </BotaoIA>
        {erro ? <p className="vzerro" role="alert" title={erro}>{erro}</p> : <CustoEstimado est={somar({ nome: 'Som de ' + segundos(seg) + ' (ElevenLabs)', usd: estimarSom('efeito', seg) })} />}
      </div>
    </div>,
    document.body,
  )
}
