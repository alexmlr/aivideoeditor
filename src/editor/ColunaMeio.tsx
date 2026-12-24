// Coluna do meio de "Mídias e Motion Graphics": duas abas, Minhas mídias e Motion graphics (os templates animados, com
// categorias, estilos e sons). Com um motion selecionado (na prévia, na faixa ou na etiqueta da fala), a coluna mostra
// o editor dele; "Concluir" volta para a aba.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { create } from 'zustand'
import { MO_CATS, MO_IDS, MO_TPL } from '../core/motion'
import { MO_EST, carregarFontes, moDesenha, moFundo, type EstiloId } from './motionDesenho'
import { alternarSom, definirCategoria, definirEstilo, mudarPedido, useMotion, verRascunho, verTemplate } from './motionEstado'
import { MotionComIA } from './MotionComIA'
import { AbaIntro } from './IntroVinhetas'
import { AbaLegendas } from './LegendasAnimadas'
import { useLegendas } from './legendas'
import { EditorMotion, PainelPedido } from './MotionRoteiro'
import { usePool } from './pool'
import { PainelSkillsIA } from './PainelSkillsIA'
import { PoolMidias } from './PoolMidias'
import { soltarNoPool } from './pastasPool'
import { fecharPainelIA, useSkills } from './skillsIA'
import { useEditor } from './store'
import './midiasMotion.css'

/** sub = a parte da aba Motion graphics: ia (Motion com IA, a que abre) ou tpl (a sub-seção Templates). */
export type AbaMeio = 'midias' | 'motion' | 'legendas' | 'intro'
export const useAbaMeio = create<{ aba: AbaMeio; sub: 'ia' | 'tpl' }>(() => ({ aba: 'midias', sub: 'ia' }))

export function ColunaMeio() {
  const aba = useAbaMeio((s) => s.aba)
  const sel = useMotion((s) => s.sel)
  const m = useEditor((s) => (sel ? s.motions.find((x) => x.id === sel) : undefined))
  // a fala marcada por último (no roteiro, na coluna dos motions ou soltando um template): o painel dela fica aqui,
  // em cima dos templates
  const pedFoco = useMotion((s) => s.pedFoco)
  // Mídias com IA: o painel abre aqui dentro, no lugar de Minhas mídias
  const iaEmbutido = useSkills((s) => !!s.aberto?.embutido)
  const ped = useEditor((s) => (pedFoco != null ? s.moPeds.find((p) => p.uid === pedFoco) : undefined))
  const fala = useEditor((s) => (ped ? s.items.find((x) => x.uid === ped.uid) : undefined))
  useEffect(() => {
    carregarFontes()
  }, [])
  // marcou uma fala: a coluna vai para a aba Motion graphics
  useEffect(() => {
    if (ped) useAbaMeio.setState({ aba: 'motion' })
  }, [pedFoco, !!ped]) // eslint-disable-line react-hooks/exhaustive-deps
  const abas = <Abas editando={!!m} />
  if (m)
    return (
      <section className="pool moedcol" aria-label="Editar motion">
        {abas}
        <EditorMotion m={m} />
      </section>
    )
  const painel = ped && fala && fala.type === 'row' ? <PainelPedido it={fala} p={ped} fechar={() => useMotion.setState({ pedFoco: null })} /> : null
  if (aba === 'legendas') return <AbaLegendas abas={abas} />
  if (aba === 'intro') return <AbaIntro abas={abas} />
  if (aba === 'midias' && iaEmbutido) return <IaEmbutido abas={abas} />
  return aba === 'motion' ? <AbaMotion abas={abas} painel={painel} ped={ped?.uid ?? null} tplPed={ped?.tpl ?? null} /> : <PoolMidias abas={abas} />
}

/** Mídias com IA aberto no meio: arquivos do computador soltos aqui vão para Minhas mídias (como no próprio pool). */
function IaEmbutido({ abas }: { abas: ReactNode }) {
  const [soltando, setSoltando] = useState(false)
  const temArquivos = (e: React.DragEvent) => [...e.dataTransfer.types].includes('Files')
  return (
    <section
      className={'pool iaembpool' + (soltando ? ' soltando' : '')}
      aria-label="Mídias com IA"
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
      <PainelSkillsIA embutido />
      {soltando && (
        <div className="iasoltar" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path d="M12 16V4M7 9l5-5 5 5M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <b>Solte para enviar para Minhas mídias</b>
          <span>Imagens, vídeos e pastas</span>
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
    // trocar de aba fecha o Mídias com IA (o plano da IA continua guardado)
    if (a !== 'midias' && useSkills.getState().aberto?.embutido) fecharPainelIA()
    useAbaMeio.setState({ aba: a })
    useMotion.setState({ sel: null })
  }
  const bt = (a: AbaMeio, nome: string, n: ReactNode, ico: ReactNode) => {
    const on = aba === a && !editando
    return (
      <button type="button" role="tab" aria-selected={on} className={on ? 'on' : ''} onClick={() => ir(a)}>
        {ico}
        {nome}
        {n != null && <span>{n}</span>}
      </button>
    )
  }
  return (
    <div className="meioabas" role="tablist" aria-label="Mídias e motion graphics">
      {bt(
        'midias',
        'Minhas mídias',
        nMidias,
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="2.5" />
          <circle cx="8.5" cy="10" r="1.6" />
          <path d="M21 15l-5-5-7.5 7.5" />
        </svg>,
      )}
      {bt(
        'motion',
        'Motion graphics',
        nMotions,
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 17.5c3-1 5-4 6.5-8.5M10.5 9C12 13 15 15.5 20 16" />
          <rect x="3" y="4" width="8" height="5" rx="1.5" />
          <path d="M14 20h6" />
        </svg>,
      )}
      {bt(
        'legendas',
        'Legendas animadas',
        legOn ? <i className="meioon" title="Legendas ligadas no vídeo" /> : null,
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="2.5" />
          <path d="M7 15h4M13 15h4M7 11.5h10" />
        </svg>,
      )}
      {bt(
        'intro',
        'Intro',
        null,
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 4.5v15l7-7.5z" />
          <path d="M14 7h6M14 12h6M14 17h6" />
        </svg>,
      )}
    </div>
  )
}

/** Aba Motion graphics: estilo e sons em cima; Motion com IA (os cartões) ou a sub-seção Templates (categorias e a grade). */
/** painel = o da fala marcada (em cima); com ele aberto, clicar num template escolhe o template dessa fala. */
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
    <button key={id} type="button" className={cat === id ? 'on' : ''} aria-pressed={cat === id} title={title} onClick={() => definirCategoria(id)}>
      {nome} <span>{n}</span>
    </button>
  )
  return (
    <section className="pool mopool" aria-label="Motion graphics">
      {abas}
      {painel}
      <div className="mocab">
        <div className="moestilos" role="group" aria-label="Estilo dos motions">
          {(Object.keys(MO_EST) as EstiloId[]).map((k) => (
            <button key={k} type="button" className={k === estilo ? 'on' : ''} aria-pressed={k === estilo} onClick={() => definirEstilo(k)}>
              {MO_EST[k].n}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={'mosom' + (somOn ? ' on' : '')}
          aria-pressed={somOn}
          title={somOn ? 'Efeitos sonoros ligados: tocam na prévia e vão para a exportação' : 'Efeitos sonoros desligados'}
          onClick={alternarSom}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 10v4h3l5 4V6L7 10z" />
            {somOn ? <path d="M16 9a4 4 0 0 1 0 6M18.8 6.5a7.5 7.5 0 0 1 0 11" /> : <path d="M16 9.5l5 5M21 9.5l-5 5" />}
          </svg>
          Sons
        </button>
      </div>
      {sub === 'ia' ? (
        <MotionComIA
          tpl={
            <button type="button" className="motplbt" onClick={() => useAbaMeio.setState({ sub: 'tpl' })}>
              <span>
                <b>Templates prontos</b>
                <small>Escolha um e arraste até uma fala do roteiro</small>
              </span>
              <em>{MO_IDS.length}</em>
              <i aria-hidden="true">›</i>
            </button>
          }
        />
      ) : (
        <>
          <div className="motplcab">
            <button type="button" onClick={() => useAbaMeio.setState({ sub: 'ia' })}>
              ‹ Motion com IA
            </button>
            <b>Templates</b>
          </div>
          <div className="mocats" role="group" aria-label="Categorias de motion">
            {chip('todos', 'Todos', MO_IDS.length)}
            {MO_CATS.map(([id, n, ks]) => chip(id, n, ks.length, ks.map((k) => MO_TPL[k].n).join(', ')))}
          </div>
          <div className="mogrid" ref={gridRef}>
            {ks.map((k) => (
              <button
                key={k}
                type="button"
                className={'moth' + ((ped != null ? k === tplPed : k === tplSel) ? ' on' : '')}
                draggable
                title={MO_TPL[k].n + ' · ' + MO_TPL[k].uso}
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
                <span>
                  <b>{MO_TPL[k].n}</b>
                </span>
              </button>
            ))}
          </div>
          <p className="modica">{ped != null ? 'Clique num template para usar na fala marcada · ou arraste até outra fala' : 'Clique para ver na prévia · arraste até uma fala do roteiro para criar o motion ali'}</p>
        </>
      )}
    </section>
  )
}
