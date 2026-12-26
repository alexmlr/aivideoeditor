// Coluna do meio de "Mídias e Motion Graphics", em quatro abas: Minhas mídias, Abertura (a abertura e o encerramento), Motion graphics
// (as funções de IA e os templates animados, com estilo e sons) e Legendas animadas. Com um motion selecionado (na prévia, na faixa ou
// na etiqueta da fala), a coluna mostra o editor dele; "Concluir" volta para a aba.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { create } from 'zustand'
import { MO_CATS, MO_IDS, MO_TPL } from '../core/motion'
import { MO_EST, carregarFontes, moDesenha, moFundo, type EstiloId } from './motionDesenho'
import { alternarSom, definirCategoria, definirEstilo, mudarPedido, useMotion, verRascunho, verTemplate } from './motionEstado'
import { fecharGerar, useGerar } from './geracaoIA'
import { GerarMidias } from './GerarMidias'
import { MotionComIA } from './MotionComIA'
import { AbaLegendas } from './LegendasAnimadas'
import { useLegendas } from './legendas'
import { Traco } from './ControleVoz'
import { Escolha } from './PecasMeio'
import { EditorMotion, PainelPedido } from './MotionRoteiro'
import { usePool } from './pool'
import { PoolMidias } from './PoolMidias'
import { soltarNoPool } from './pastasPool'
import { useEditor } from './store'
import maoArrastar from './img/mao-arrastar.png'
import './midiasMotion.css'
import './pool.css'
import './editarMidia.css'
// (por último: ela traz as folhas de estilo do Tratamento de áudio, que vêm depois das de cima)
import { AbaIntro } from './IntroVinhetas'

/** sub = a parte da aba Motion graphics: ia (o que a IA faz, a que abre) ou tpl (os templates prontos). */
export type AbaMeio = 'midias' | 'motion' | 'legendas' | 'intro'
const ABAS: AbaMeio[] = ['midias', 'intro', 'motion', 'legendas']
export const useAbaMeio = create<{ aba: AbaMeio; sub: 'ia' | 'tpl' }>(() => ({ aba: 'midias', sub: 'ia' }))

export function ColunaMeio() {
  const aba = useAbaMeio((s) => s.aba)
  const sel = useMotion((s) => s.sel)
  const m = useEditor((s) => (sel ? s.motions.find((x) => x.id === sel) : undefined))
  // a fala marcada por último (no roteiro, na coluna dos motions ou soltando um template): o painel dela fica aqui,
  // em cima dos templates
  const pedFoco = useMotion((s) => s.pedFoco)
  // Gerar mídias com IA: abre aqui dentro, no lugar de Minhas mídias
  const gerar = useGerar((s) => s.aberto)
  const ped = useEditor((s) => (pedFoco != null ? s.moPeds.find((p) => p.uid === pedFoco) : undefined))
  const fala = useEditor((s) => (ped ? s.items.find((x) => x.uid === ped.uid) : undefined))
  useEffect(() => {
    carregarFontes()
    // ao sair da etapa, o painel de gerar fecha
    return fecharGerar
  }, [])
  // marcou uma fala: a coluna vai para a aba Motion graphics
  useEffect(() => {
    if (ped) useAbaMeio.setState({ aba: 'motion' })
  }, [pedFoco, !!ped]) // eslint-disable-line react-hooks/exhaustive-deps
  const abas = <Abas editando={!!m} />
  if (m)
    return (
      <section className="pool moedcol pr-local" aria-label="Editar motion">
        {abas}
        <EditorMotion m={m} />
      </section>
    )
  const painel = ped && fala && fala.type === 'row' ? <PainelPedido it={fala} p={ped} fechar={() => useMotion.setState({ pedFoco: null })} /> : null
  if (aba === 'legendas') return <AbaLegendas abas={abas} />
  if (aba === 'intro') return <AbaIntro abas={abas} />
  if (aba === 'midias' && gerar) return <AbaGerar abas={abas} />
  return aba === 'motion' ? <AbaMotion abas={abas} painel={painel} ped={ped?.uid ?? null} tplPed={ped?.tpl ?? null} /> : <PoolMidias abas={abas} />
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
    useAbaMeio.setState({ aba: a })
    useMotion.setState({ sel: null })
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
        'Abertura',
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

/**
 * Aba Motion graphics: as funções de IA ou os templates (categorias e a grade), com o estilo e os sons em cima. painel = o da
 * fala marcada; com ele aberto, clicar num template escolhe o template dessa fala.
 */
function AbaMotion({ abas, painel, ped, tplPed }: { abas: ReactNode; painel: ReactNode; ped: number | null; tplPed: string | null }) {
  const cat = useMotion((s) => s.cat)
  const estilo = useMotion((s) => s.estilo)
  const somOn = useMotion((s) => s.somOn)
  const tplSel = useMotion((s) => s.tplSel)
  const sub = useAbaMeio((s) => s.sub)
  const thumb = useEditor((s) => s.fontes[0]?.thumb || null)
  const gridRef = useRef<HTMLDivElement>(null)
  const c = MO_CATS.find((x) => x[0] === cat)
  const ks = c ? c[2] : MO_IDS

  // miniaturas animadas (cada uma com um atraso, para não andarem juntas)
  useEffect(() => {
    let raf = 0
    let ult = 0
    const laco = (now: number) => {
      raf = requestAnimationFrame(laco)
      if (now - ult < 30) return
      ult = now
      const g = gridRef.current
      if (!g) return
      const est = useMotion.getState().estilo
      g.querySelectorAll<HTMLCanvasElement>('canvas[data-k]').forEach((cv, i) => {
        const k = cv.dataset.k as keyof typeof MO_TPL
        const T = MO_TPL[k]
        const cx = cv.getContext('2d')!
        cx.setTransform(cv.width / 1920, 0, 0, cv.width / 1920, 0, 0)
        moFundo(cx, thumb)
        const t = (now / 1000 + i * 0.37) % (T.dur + 0.8)
        try {
          moDesenha(cx, { tpl: k, campos: T.demo, dur: T.dur }, t, est)
        } catch (e) {
          console.error(e)
        }
      })
    }
    raf = requestAnimationFrame(laco)
    return () => cancelAnimationFrame(raf)
  }, [thumb])

  // trocar de categoria: a grade volta ao começo
  useEffect(() => {
    if (gridRef.current) gridRef.current.scrollTop = 0
  }, [cat])

  const chip = (id: string, nome: string, n: number, title?: string) => (
    <button key={id} type="button" aria-pressed={cat === id} title={title} onClick={() => definirCategoria(id)}>
      {nome}
      <small>{n}</small>
    </button>
  )
  return (
    <section className="pool mopool pr-local" aria-label="Motion graphics">
      {abas}
      {painel}
      <div className="mebarra">
        <Escolha
          rotulo="Criar motions"
          atual={sub}
          escolher={(s) => useAbaMeio.setState({ sub: s })}
          opcoes={[
            { id: 'ia', n: 'Com IA', ia: true },
            {
              id: 'tpl',
              n: (
                <>
                  Templates<small>{MO_IDS.length}</small>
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
      <div className="meestilos" role="radiogroup" aria-label="Estilo dos motions">
        {(Object.keys(MO_EST) as EstiloId[]).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={k === estilo} title={'Estilo dos motions: ' + MO_EST[k].n} style={{ '--bg': MO_EST[k].bg, '--tx': MO_EST[k].tx, '--ac': MO_EST[k].ac } as CSSProperties} onClick={() => definirEstilo(k)}>
            <i aria-hidden="true">Aa</i>
            <span>{MO_EST[k].n}</span>
          </button>
        ))}
      </div>
      {sub === 'ia' ? (
        <MotionComIA />
      ) : (
        <>
          {/* na coluna estreita as categorias ficam numa linha só: a roda do mouse anda por elas */}
          <div className="mecats" role="group" aria-label="Categorias de motion" onWheel={(e) => (e.currentTarget.scrollLeft += e.deltaY)}>
            {chip('todos', 'Todos', MO_IDS.length)}
            {MO_CATS.map(([id, n, ks]) => chip(id, n, ks.length, ks.map((k) => MO_TPL[k].n).join(', ')))}
          </div>
          <div className="merol" ref={gridRef}>
            <div className="metpls">
              {ks.map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={ped != null ? k === tplPed : k === tplSel}
                  draggable
                  title={MO_TPL[k].n + ' · ' + MO_TPL[k].uso + '\n' + (ped != null ? 'Clique para usar na fala marcada' : 'Clique para ver na prévia') + ' ou arraste até uma fala'}
                  onClick={() => {
                    if (ped == null) return verTemplate(k)
                    mudarPedido(ped, { tpl: k })
                    verRascunho(ped)
                  }}
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/x-motion', k)
                    e.dataTransfer.effectAllowed = 'copy'
                  }}
                >
                  <canvas data-k={k} width={320} height={180} />
                  <b>{MO_TPL[k].n}</b>
                </button>
              ))}
            </div>
            <div className="poolmarca" aria-hidden="true">
              <p>
                <span className="mao">
                  <img src={maoArrastar} alt="" width={18} height={18} draggable={false} />
                  Arraste
                </span>{' '}
                um template até uma fala do roteiro
              </p>
            </div>
          </div>
        </>
      )}
    </section>
  )
}
