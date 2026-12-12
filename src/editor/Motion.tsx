// Etapa Motion (igual ao protótipo): o roteiro com o texto mantido, onde se marca o que vira motion; o preview com os
// motions desenhados por cima (e o gizmo para mover/redimensionar); a faixa dos motions na linha do tempo; o cartão
// dos templates (miniaturas animadas, estilos e sons) e, embaixo do roteiro, "Gerar motions com a IA".
import { useEffect, useRef } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { MO_CATS, MO_IDS, MO_TPL, moFalasIA, moPedInfo, moPedidosIA, moTextoPedidos, moTextoRoteiro } from '../core/motion'
import { useTrechos } from './agora'
import { CustoEstimado, useEhAdmin } from './CustoEstimado'
import { estimarMotion, somar } from './estimativaIA'
import { previaAtual } from './previa'
import { MO_EST, carregarFontes, moDesenha, moFundo, type EstiloId } from './motionDesenho'
import { alternarSom, definirCategoria, definirEstilo, gerarComIA, useMotion, verTemplate } from './motionEstado'
import { useEditor } from './store'
import { TelaEdicao } from './TelaEdicao'

export function Motion() {
  const pronto = useEditor((s) => s.pronto)
  const insertsOk = useEditor((s) => s.insertsOk)
  useEffect(() => {
    carregarFontes()
  }, [])
  if (!pronto || !insertsOk) return <Navigate to="/editor" replace />
  return (
    <TelaEdicao
      etapa="mo"
      modo="mo"
      titulo="Insira os motions"
      texto="Selecione as palavras no roteiro (clique ou arraste; clique no espaço vazio da fala para marcar a fala inteira) e, ao final, clique em Gerar motions com a IA. Sem nada marcado, a IA lê o roteiro inteiro e escolhe onde entram."
      cartao={<CartaoTemplates />}
      direita={<PainelGerar />}
      lateral={<Categorias />}
    />
  )
}

/** Categorias dos templates (na lateral, embaixo de "Motion"): a grade mostra só os da categoria escolhida. */
function Categorias() {
  const cat = useMotion((s) => s.cat)
  const bt = (id: string, nome: string, n: number, title?: string) => (
    <button key={id} type="button" className={cat === id ? 'on' : ''} aria-pressed={cat === id} title={title} onClick={() => definirCategoria(id)}>
      {nome} <small>{n}</small>
    </button>
  )
  return (
    <div className="mocats" role="group" aria-label="Categorias de motion">
      {bt('todos', 'Todos', MO_IDS.length)}
      {MO_CATS.map(([id, n, ks]) => bt(id, n, ks.length, ks.map((k) => MO_TPL[k].n).join(', ')))}
    </div>
  )
}

function CartaoTemplates() {
  const cat = useMotion((s) => s.cat)
  const estilo = useMotion((s) => s.estilo)
  const somOn = useMotion((s) => s.somOn)
  const tplSel = useMotion((s) => s.tplSel)
  const thumb = useEditor((s) => s.fontes[0]?.thumb || null)
  const gridRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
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

  // trocar de categoria: a grade volta ao começo e o cartão pisca
  const primeira = useRef(true)
  useEffect(() => {
    if (gridRef.current) gridRef.current.scrollLeft = 0
    if (primeira.current) {
      primeira.current = false
      return
    }
    const pn = cardRef.current
    if (!pn) return
    pn.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    pn.classList.remove('mo-pisca')
    void pn.offsetWidth
    pn.classList.add('mo-pisca')
  }, [cat])

  return (
    <div className="card motpl" ref={cardRef}>
      <div className="motop">
        <b>
          Templates <span>{c ? '· ' + c[1] : ''}</span>
        </b>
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
          title={somOn ? 'Efeitos sonoros ligados: tocam no preview e vão para a exportação' : 'Efeitos sonoros desligados'}
          onClick={alternarSom}
        >
          {somOn ? '🔊 Sons' : '🔇 Sons'}
        </button>
        <small>clique para ver no preview · arraste até a fala para fixar o template dela</small>
      </div>
      <div className="mogrid" ref={gridRef}>
        {ks.map((k) => (
          <button
            key={k}
            type="button"
            className={'moth' + (k === tplSel ? ' on' : '')}
            draggable
            title={MO_TPL[k].n + ' · ' + MO_TPL[k].uso}
            onClick={() => verTemplate(k)}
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
    </div>
  )
}

/** Embaixo do roteiro: "Gerar motions com a IA" (com as falas marcadas, ou o roteiro inteiro sem nada marcado). */
function PainelGerar() {
  const { items, ranges, edDur } = useTrechos()
  const peds = useEditor((s) => s.moPeds)
  const nMotions = useEditor((s) => s.motions.length)
  const ocupado = useMotion((s) => s.ocupado)
  const barra = useMotion((s) => s.barra)
  const msg = useMotion((s) => s.msg)
  const nav = useNavigate()
  const n = peds.filter((p) => {
    const it = items.find((x) => x.uid === p.uid)
    return it && it.type === 'row' && moPedInfo(it, p.sel, ranges, edDur)
  }).length
  const temFalas = moFalasIA(items).length > 0
  const admin = useEhAdmin()
  const motions = useEditor((s) => s.motions)
  let custo = null
  if (admin && temFalas && !ocupado) {
    // o mesmo texto que gerarComIA manda: as falas marcadas ou, sem nada marcado, o roteiro inteiro
    const pedsIA = moPedidosIA(items, peds, ranges, edDur)
    custo = pedsIA.length
      ? somar({ nome: 'Motions das falas marcadas (Claude)', usd: estimarMotion(moTextoPedidos(items, pedsIA).length, 'pedidos', pedsIA.length) })
      : somar({ nome: 'Motions do roteiro inteiro (Claude)', usd: estimarMotion(moTextoRoteiro(items, motions, ranges, edDur).length, 'auto') })
  }
  return (
    <div className="modir">
      {barra && (
        <div className="mobar" role="status">
          <div className="vbarl">
            <span>{barra.txt}</span>
            <b>{Math.round(barra.pct * 100)}%</b>
          </div>
          <div className="vbart">
            <i style={{ width: barra.pct * 100 + '%' }} />
          </div>
        </div>
      )}
      <button
        type="button"
        className="export mogerar"
        id="moGerar"
        disabled={ocupado || !temFalas}
        title={n ? 'Cria os motions das falas marcadas' : 'A IA lê o roteiro inteiro, escolhe onde entram motions e já aplica'}
        onClick={() => gerarComIA()}
      >
        {ocupado ? 'Gerando…' : '✦ Gerar motions com a IA' + (n ? ' (' + n + ' marcado' + (n > 1 ? 's' : '') + ')' : '')}
      </button>
      <CustoEstimado est={custo} />
      <div className="sub" id="moGerMsg">
        {msg}
      </div>
      <button
        type="button"
        className="export moexp"
        id="irExportar"
        onClick={() => {
          previaAtual.p?.pause()
          useEditor.getState().set({ motionOk: true })
          nav('/exportacao')
        }}
      >
        Ir para a exportação
      </button>
      <div className="sub">
        {nMotions} motion{nMotions === 1 ? '' : 's'} no vídeo · na exportação saem o XML (Premiere e DaVinci) e o MP4 final.
      </div>
    </div>
  )
}
