// Coluna do meio de "Mídias, Trilha Sonora, Efeitos e Motion", em seis abas: Minhas mídias, Controle de Efeitos (os controles do que está escolhido na
// linha do tempo: clicar em algo já a abre), Aberturas (Vinhetas) (a abertura e o encerramento), Motion Graphics (a criação com a IA e os templates), Trilha e
// Efeitos Sonoros e Legendas Animadas. Com um texto marcado no roteiro, a aba Motion Graphics mostra o criador (CriarMotion.tsx).
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { KITS } from '../core/kits'
import { useAbaMeio, type AbaMeio } from './abaMeio'
import { useAlvo } from './controle'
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
import { CriarTemplate } from './CriarTemplate'
import { IconeVidro } from './IconesVidro'
import { Pasta } from './Pasta'
import { carregarPool, usePool } from './pool'
import { PoolMidias } from './PoolMidias'
import { soltarNoPool } from './pastasPool'
import { useEditor } from './store'
import './midiasMotion.css'
import './pool.css'
import './editarMidia.css'
// (por último: ela traz as folhas de estilo do Tratamento da Voz, que vêm depois das de cima)
import { AbaAberturas } from './AbaAberturas'
import { AbaSons } from './AbaSons'
import { AbaEfeitos } from './AbaEfeitos'

const ABAS: AbaMeio[] = ['midias', 'efeitos', 'intro', 'motion', 'sons', 'legendas']

export function ColunaMeio() {
  const aba = useAbaMeio((s) => s.aba)
  // a fala marcada por último (no roteiro, na coluna dos motions ou soltando um motion do template)
  const pedFoco = useMotion((s) => s.pedFoco)
  // Gerar mídias com Zivo IA: abre aqui dentro, no lugar de Minhas mídias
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
  // marcou uma fala: a coluna vai para a aba Motion Graphics (o clique num trecho já marcado abre no Controle de Efeitos)
  useEffect(() => {
    if (ped && useAbaMeio.getState().aba !== 'efeitos') useAbaMeio.setState({ aba: 'motion' })
  }, [pedFoco, !!ped]) // eslint-disable-line react-hooks/exhaustive-deps
  const abas = <Abas />
  const criando = fala?.type !== 'row' ? null : ped ? <CriarMotion key={ped.uid} it={fala} p={ped} /> : <ConviteMarcar key={fala.uid} it={fala} />
  if (aba === 'efeitos') return <AbaEfeitos abas={abas} />
  if (aba === 'legendas') return <AbaLegendas abas={abas} />
  if (aba === 'intro') return <AbaAberturas abas={abas} />
  if (aba === 'sons') return <AbaSons abas={abas} />
  if (aba === 'midias' && gerar) return <AbaGerar abas={abas} />
  return aba === 'motion' ? <AbaMotion abas={abas} criando={criando} /> : <PoolMidias abas={abas} />
}

/** Gerar mídias com Zivo IA aberto no meio: arquivos do computador soltos aqui vão para Minhas mídias (como no próprio pool). */
function AbaGerar({ abas }: { abas: ReactNode }) {
  const [soltando, setSoltando] = useState(false)
  const temArquivos = (e: React.DragEvent) => [...e.dataTransfer.types].includes('Files')
  return (
    <section
      className={'pool' + (soltando ? ' soltando' : '')}
      aria-label="Gerar mídias com Zivo IA"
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

/** As abas: a de Minhas mídias é a própria pasta da pessoa, com as mídias mais novas dela à vista. */
function Abas() {
  const aba = useAbaMeio((s) => s.aba)
  const alvo = useAlvo()
  const midias = usePool((s) => s.midias)
  const fotos = useMemo(() => midias.flatMap((m) => m.thumb || []).slice(0, 3).reverse(), [midias])
  useEffect(() => void carregarPool(), [])
  const nMotions = useEditor((s) => s.motions.length)
  const legOn = useLegendas((s) => s.on)
  const nSons = useEditor((s) => s.sons.length)
  const ir = (a: AbaMeio) => {
    // trocar de aba fecha o Gerar mídias com Zivo IA (o plano da IA continua guardado)
    if (a !== 'midias') fecharGerar()
    useMotion.setState({ prevTpl: null, marcando: null, ...(a === aba && { pedFoco: null }) })
    useAbaMeio.setState({ aba: a, antes: null })
  }
  // (na coluna estreita entra o nome curto)
  const bt = (a: AbaMeio, nome: string, curto: ReactNode, ico: ReactNode, selo: ReactNode) => (
    <button type="button" role="tab" aria-selected={aba === a} aria-label={nome} title={nome} className={'ma-' + a} onClick={() => ir(a)}>
      <span className="maico" aria-hidden="true">
        {ico}
        {selo}
      </span>
      <span className="manome">{nome}</span>
      <span className="macurto">{curto}</span>
    </button>
  )
  return (
    <div
      className="mabas pr-local"
      role="tablist"
      aria-label="Mídias, controle de efeitos, aberturas, motions, trilha e legendas"
      style={{ '--i': ABAS.indexOf(aba) } as CSSProperties}
    >
      {bt('midias', 'Minhas mídias', 'Mídias', <Pasta fotos={fotos} />, midias.length > 0 && <em>{midias.length}</em>)}
      {bt('efeitos', 'Controle de Efeitos', 'Efeitos', <IconeVidro k="efeitos" />, alvo && <i title="Tem algo escolhido na linha do tempo" />)}
      {bt('intro', 'Aberturas (Vinhetas)', <>Aberturas<small>(Vinhetas)</small></>, <IconeVidro k="abertura" />, null)}
      {bt('motion', 'Motion Graphics', 'Motion', <IconeVidro k="motions" />, nMotions > 0 && <em>{nMotions}</em>)}
      {bt('sons', 'Trilha e Efeitos Sonoros', 'Trilha', <IconeVidro k="trilha" />, nSons > 0 && <em>{nSons}</em>)}
      {bt('legendas', 'Legendas Animadas', 'Legendas', <IconeVidro k="legendas" />, legOn && <i title="Legendas ligadas no vídeo" />)}
    </div>
  )
}

/** Aba Motion Graphics: os templates, a criação de um novo ou os motions com a IA, com os sons em cima. criando = o motion do texto marcado toma o lugar deles. */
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
    <section className="pool mopool pr-local" aria-label="Motion Graphics">
      {abas}
      <div className="mebarra motres">
        <Escolha
          rotulo="Motion Graphics"
          atual={sub}
          escolher={(s) => {
            useAbaMeio.setState({ sub: s })
            useMotion.setState({ prevTpl: null })
          }}
          opcoes={[
            {
              id: 'kits',
              n: (
                <>
                  Templates<small>{nKits}</small>
                </>
              ),
            },
            { id: 'criar', n: 'Crie o template', ia: true, dica: 'A Zivo IA cria um template com o visual da sua marca' },
            { id: 'ia', n: 'Com Zivo IA', ia: true, dica: 'A Zivo IA cria os motions no seu vídeo' },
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
      {sub === 'ia' ? <MotionComIA /> : sub === 'criar' ? <CriarTemplate /> : <KitsMotion />}
      <JanelaTemplates />
    </section>
  )
}
