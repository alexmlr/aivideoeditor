// Coluna do meio de "Mídias e Motion Graphics", em quatro abas: Minhas mídias, Aberturas (a abertura e o encerramento), Motion graphics
// (a criação com a IA e os templates) e Legendas animadas. Com um texto marcado no roteiro, a aba Motion graphics mostra o criador
// (CriarMotion.tsx); com um motion selecionado (na prévia, na faixa ou na coluna do roteiro), a coluna mostra o editor dele, e
// "Concluir" volta para a aba.
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { create } from 'zustand'
import { KITS } from '../core/kits'
import { useKits } from './kits'
import { JanelaTemplates } from './GaleriaTemplates'
import { KitsMotion } from './KitsMotion'
import { alternarSom, useMotion } from './motionEstado'
import { fecharGerar, useGerar } from './geracaoIA'
import { GerarMidias } from './GerarMidias'
import { MotionComIA } from './MotionComIA'
import { AbaLegendas } from './LegendasAnimadas'
import { useLegendas } from './legendas'
import { Traco } from './ControleVoz'
import { Escolha } from './PecasMeio'
import { ConviteMarcar, CriarMotion } from './CriarMotion'
import { EditorMotion } from './EditorMotion'
import { usePool } from './pool'
import { PoolMidias } from './PoolMidias'
import { soltarNoPool } from './pastasPool'
import { useEditor } from './store'
import './midiasMotion.css'
import './pool.css'
import './editarMidia.css'
// (por último: ela traz as folhas de estilo do Tratamento de áudio, que vêm depois das de cima)
import { AbaIntro } from './IntroVinhetas'

/** sub = a parte da aba Motion graphics: ia (a criação com a IA, a que abre) ou kits (os templates). */
export type AbaMeio = 'midias' | 'motion' | 'legendas' | 'intro'
const ABAS: AbaMeio[] = ['midias', 'intro', 'motion', 'legendas']
export const useAbaMeio = create<{ aba: AbaMeio; sub: 'ia' | 'kits' }>(() => ({ aba: 'midias', sub: 'ia' }))

export function ColunaMeio() {
  const aba = useAbaMeio((s) => s.aba)
  const sel = useMotion((s) => s.sel)
  const m = useEditor((s) => (sel ? s.motions.find((x) => x.id === sel) : undefined))
  // a fala marcada por último (no roteiro, na coluna dos motions ou soltando um motion do template)
  const pedFoco = useMotion((s) => s.pedFoco)
  // Gerar mídias com IA: abre aqui dentro, no lugar de Minhas mídias
  const gerar = useGerar((s) => s.aberto)
  const ped = useEditor((s) => (pedFoco != null ? s.moPeds.find((p) => p.uid === pedFoco) : undefined))
  // a que espera a pessoa passar o marca-texto nas palavras
  const marcando = useMotion((s) => s.marcando)
  const uid = ped?.uid ?? marcando
  const fala = useEditor((s) => (uid != null ? s.items.find((x) => x.uid === uid) : undefined))
  // ao sair da etapa, o painel de gerar fecha, e nenhuma fala fica à espera
  useEffect(
    () => () => {
      fecharGerar()
      if (useMotion.getState().marcando != null) useMotion.setState({ marcando: null })
    },
    [],
  )
  // marcou uma fala: a coluna vai para a aba Motion graphics
  useEffect(() => {
    if (ped) useAbaMeio.setState({ aba: 'motion' })
  }, [pedFoco, !!ped]) // eslint-disable-line react-hooks/exhaustive-deps
  const abas = <Abas editando={!!m} />
  if (m)
    return (
      <section className="pool moedcol pr-local" aria-label="Editar motion">
        {abas}
        <EditorMotion key={m.id} m={m} />
        <JanelaTemplates />
      </section>
    )
  const criando = fala?.type !== 'row' ? null : ped ? <CriarMotion key={ped.uid} it={fala} p={ped} /> : <ConviteMarcar key={fala.uid} it={fala} />
  if (aba === 'legendas') return <AbaLegendas abas={abas} />
  if (aba === 'intro') return <AbaIntro abas={abas} />
  if (aba === 'midias' && gerar) return <AbaGerar abas={abas} />
  return aba === 'motion' ? <AbaMotion abas={abas} criando={criando} /> : <PoolMidias abas={abas} />
}

/** Gerar mídias com IA aberto no meio: arquivos do computador soltos aqui vão para Minhas mídias (como no próprio pool). */
function AbaGerar({ abas }: { abas: ReactNode }) {
  const [soltando, setSoltando] = useState(false)
  const temArquivos = (e: React.DragEvent) => [...e.dataTransfer.types].includes('Files')
  return (
    <section
      className={'pool' + (soltando ? ' soltando' : '')}
      aria-label="Gerar mídias com IA"
      onDragOver={(e) => {
        if (!temArquivos(e)) return
        e.preventDefault()
        setSoltando(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setSoltando(false)
      }}
      onDrop={(e) => {
        if (!temArquivos(e)) return
        e.preventDefault()
        setSoltando(false)
        void soltarNoPool(e.dataTransfer, null)
      }}
    >
      {abas}
      <GerarMidias />
      {soltando && (
        <div className="poolsolta" aria-hidden="true">
          <Traco d="M12 16V4M7 9l5-5 5 5M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15" />
          <span>
            Solte para enviar para <b>Minhas mídias</b>
          </span>
        </div>
      )}
    </section>
  )
}

function Abas({ editando }: { editando: boolean }) {
  const aba = useAbaMeio((s) => s.aba)
  const nMidias = usePool((s) => s.midias.length)
  const nMotions = useEditor((s) => s.motions.length)
  const legOn = useLegendas((s) => s.on)
  const ir = (a: AbaMeio) => {
    // trocar de aba fecha o Gerar mídias com IA (o plano da IA continua guardado)
    if (a !== 'midias') fecharGerar()
    useMotion.setState({ sel: null, prevTpl: null, marcando: null, ...(a === aba && { pedFoco: null }) })
    useAbaMeio.setState({ aba: a })
  }
  const bt = (a: AbaMeio, nome: string, n: ReactNode, ico: ReactNode) => (
    <button type="button" role="tab" aria-selected={aba === a && !editando} onClick={() => ir(a)}>
      {ico}
      {nome}
      {n}
    </button>
  )
  return (
    <div
      className={'meioabas pr-local' + (editando ? ' nenhuma' : '')}
      role="tablist"
      aria-label="Mídias e motion graphics"
      style={{ '--i': ABAS.indexOf(aba) } as CSSProperties}
    >
      {bt(
        'midias',
        'Minhas mídias',
        nMidias > 0 && <em>{nMidias}</em>,
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="2.5" />
          <circle cx="8.5" cy="10" r="1.6" />
          <path d="M21 15l-5-5-7.5 7.5" />
        </svg>,
      )}
      {bt(
        'intro',
        'Aberturas',
        null,
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 4.5v15l7-7.5z" />
          <path d="M14 7h6M14 12h6M14 17h6" />
        </svg>,
      )}
      {bt(
        'motion',
        'Motion graphics',
        nMotions > 0 && <em>{nMotions}</em>,
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 17.5c3-1 5-4 6.5-8.5M10.5 9C12 13 15 15.5 20 16" />
          <rect x="3" y="4" width="8" height="5" rx="1.5" />
          <path d="M14 20h6" />
        </svg>,
      )}
      {bt(
        'legendas',
        'Legendas animadas',
        legOn && <i title="Legendas ligadas no vídeo" />,
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="2.5" />
          <path d="M7 15h4M13 15h4M7 11.5h10" />
        </svg>,
      )}
    </div>
  )
}

/** Aba Motion graphics: a criação com a IA ou os templates, com os sons em cima. criando = o motion do texto marcado toma o lugar deles. */
function AbaMotion({ abas, criando }: { abas: ReactNode; criando: ReactNode }) {
  const somOn = useMotion((s) => s.somOn)
  const sub = useAbaMeio((s) => s.sub)
  const nKits = useKits((s) => s.meus.length) + KITS.length
  if (criando)
    return (
      <section className="pool mopool pr-local" aria-label="Criar motion">
        {abas}
        {criando}
        <JanelaTemplates />
      </section>
    )
  return (
    <section className="pool mopool pr-local" aria-label="Motion graphics">
      {abas}
      <div className="mebarra">
        <Escolha
          rotulo="Criar motions"
          atual={sub}
          escolher={(s) => {
            useAbaMeio.setState({ sub: s })
            useMotion.setState({ prevTpl: null })
          }}
          opcoes={[
            { id: 'ia', n: 'Com IA', ia: true },
            {
              id: 'kits',
              n: (
                <>
                  Templates<small>{nKits}</small>
                </>
              ),
            },
          ]}
        />
        <button
          type="button"
          className="mesom"
          aria-pressed={somOn}
          aria-label="Sons dos motions"
          title={somOn ? 'Efeitos sonoros ligados: tocam na prévia e vão para a exportação' : 'Efeitos sonoros desligados'}
          onClick={alternarSom}
        >
          <Traco d={'M4 10v4h3l5 4V6l-5 4z' + (somOn ? 'M16 9a4 4 0 0 1 0 6M18.8 6.5a7.5 7.5 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5')} />
          <span>Sons</span>
        </button>
      </div>
      {sub === 'ia' ? <MotionComIA /> : <KitsMotion />}
      <JanelaTemplates />
    </section>
  )
}
