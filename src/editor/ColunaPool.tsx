// Visão Pool do roteiro: a coluna de mídias ao lado do texto é a linha do tempo deitada na vertical. Cada fala ocupa a
// altura da sua linha, e a caixa de um insert começa e termina na altura do tempo dele (dentro da fala, sem encaixar
// fala por fala). Arrastar a caixa, ou as alças de cima e de baixo, muda o trecho na hora: a linha do tempo, a prévia e
// as caixinhas "+" das falas (que somem embaixo da mídia e voltam quando ela encolhe) acompanham. Arrastar a caixa para a
// coluna de outra camada muda a mídia de camada (se couber ali sem sobrepor outra mídia); para além da última coluna,
// aparece a sugestão de uma camada nova (some se voltar).
import { useLayoutEffect, useRef, useState } from 'react'
import { arrastarInsert, CAMADAS_MAX, insDe, insFaixas, limitesInsert, type HitPixabay, type HitYoutube } from '../core/inserts'
import { ed2src, src2ed } from '../core/trechos'
import type { Fala } from '../core/tipos'
import { trechosAgora, useTrechos } from './agora'
import { definirTrecho, hitAtual, verInsert, type Insert } from './buscaInserts'
import { falasMantidas } from './cobertura'
import {
  adicionarCamada, camadaLivre, camadaMaisAlta, CAMADAS_VISIVEIS, fantVista, limparPool, marcarMovCamada, moverParaCamada, passarPool, pedeCamadaNova, rolarCamadas, soltarDoPool,
  useCamadas, useFantPool, useIniCamadas, useMovCamada, useNumCamadas, type MovCamada,
} from './insercaoPool'
import { ARRASTE_POOL, idsArrastados, usePool, useSelPool } from './pool'
import { abrirMenuMidia, BotaoAudio, BotaoMais, temSom } from './MenuMidia'
import { comSnap, marcarSnap, pontosSnap, useSnap } from './snap'
import { irParaFala, largarMira, mirarFala } from './irFala'
import { previaAtual } from './previa'
import { JUNTA } from './juntas'
import { bordasTransicao, fracTransicao, hovMidia, Losango } from './Transicoes'

/** Uma fala mantida: [a, b] em tempo editado e a faixa vertical [top, bot] da linha dela (px no conteúdo do roteiro). */
export type Linha = { i: number; uid: number; a: number; b: number; top: number; bot: number }

const PAD = 6 // folga entre a caixa e a borda da linha
const MIN_H = 40 // insert muito curto ainda aparece
const MAIS_H = 84 // caixinha "+" inteira
const MAIS_MIN = 40 // menor que isso, a caixinha "+" some

/** Altura (px) do instante t (tempo editado). Entre duas falas (trecho cortado), fica no topo da próxima. */
export function yDoTempo(g: Linha[], t: number): number {
  for (const f of g) {
    if (t < f.a) return f.top
    if (t <= f.b) return f.top + ((t - f.a) / Math.max(0.001, f.b - f.a)) * (f.bot - f.top)
  }
  return g.length ? g[g.length - 1].bot : 0
}

/** O inverso: o instante (tempo editado) na altura y. */
export function tempoDoY(g: Linha[], y: number): number {
  for (const f of g) {
    if (y < f.top) return f.a
    if (y <= f.bot) return f.a + ((y - f.top) / Math.max(1, f.bot - f.top)) * (f.b - f.a)
  }
  return g.length ? g[g.length - 1].b : 0
}

/** Onde fica cada fala mantida na lista do roteiro (e a área das caixas ao lado do texto), medido de novo quando o
 *  roteiro ou a lista mudam de tamanho. ref = um elemento dentro da lista (.rot). */
export function useLinhasRoteiro(ref: React.RefObject<HTMLElement | null>) {
  const { items, fontes, fps, ranges, edDur } = useTrechos()
  const [geo, setGeo] = useState<{ linhas: Linha[]; x: number; w: number } | null>(null)
  // mede onde fica cada fala na lista (de novo quando o roteiro muda ou a lista muda de tamanho)
  useLayoutEffect(() => {
    const rot = ref.current?.closest<HTMLElement>('.rot')
    if (!rot) return
    let raf = 0
    let tentativas = 0
    const mede = () => {
      const r0 = rot.getBoundingClientRect()
      const base = rot.scrollTop - r0.top
      let x = 0
      let w = 0
      const linhas: Linha[] = []
      for (const f of falasMantidas(items, fontes, fps)) {
        const vc = rot.querySelector<HTMLElement>('.row[data-i="' + f.i + '"] > .vc')
        if (!vc || !vc.offsetParent) continue
        const r = vc.getBoundingClientRect()
        if (!x) {
          x = Math.round(r.left - r0.left + 12)
          w = Math.round(r.width - 24)
        }
        linhas.push({ i: f.i, uid: f.uid, a: src2ed(ranges, edDur, f.a), b: src2ed(ranges, edDur, f.b), top: Math.round(r.top + base), bot: Math.round(r.bottom + base) })
      }
      const novo = { linhas, x, w }
      setGeo((g) => (g && JSON.stringify(g) === JSON.stringify(novo) ? g : novo))
      // a lista ainda não está na tela (a etapa acabou de abrir): mede de novo no próximo quadro
      if (!linhas.length && tentativas++ < 120) raf = requestAnimationFrame(mede)
    }
    mede()
    const ro = new ResizeObserver(() => mede())
    ro.observe(rot)
    rot.querySelectorAll('.row').forEach((r) => ro.observe(r))
    // (a coluna das caixas também pode mudar de largura com a linha do mesmo tamanho)
    const col = rot.querySelector('.row > .vc')
    if (col) ro.observe(col)
    return () => {
      ro.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [items, fontes, fps, ranges, edDur])
  return geo
}

export function ColunaPool() {
  const { items, fontes, fps, ranges, edDur } = useTrechos()
  // a lista do roteiro é o pai da coluna (o ref dela ainda não está ligado quando este efeito roda)
  const ref = useRef<HTMLDivElement>(null)
  const geo = useLinhasRoteiro(ref)
  // camadas: a área das caixas se divide em colunas (a camada 1 à esquerda)
  const n = useNumCamadas()
  const ini = useIniCamadas(n)
  // mídia arrastada para outra camada: o fantasma dela na coluna de destino
  const mov = useMovCamada((s) => s.alvo)
  const snap = useSnap()
  // mídia de Minhas mídias passando por cima (daqui ou da linha do tempo): o fantasma dela onde vai entrar
  const fantP = useFantPool((s) => s.f)
  const fant = fantP ? { ...fantP, ...fantVista(fantP) } : null
  const nLev = useSelPool((s) => s.levando.length)


  if (!geo || !geo.linhas.length) return <div className="colpool" ref={ref} />
  const g = geo.linhas
  const GAP = 6
  // uma só camada: a caixa do tamanho de sempre; com mais, as colunas dividem a largura da área (no máximo 3 à vista;
  // as outras ficam ao lado e as barras de rolagem do roteiro, ligadas à linha do tempo, mostram cada uma)
  // mídia arrastada para além da última coluna (aqui ou acima da camada de cima na linha do tempo): coluna sugerida
  const sugerida = pedeCamadaNova(n, fantP, mov)
  const nv = sugerida ? n + 1 : n
  const vis = Math.min(nv, CAMADAS_VISIVEIS)
  const colW = nv === 1 ? 144 : Math.max(14, Math.floor((geo.w - GAP * (vis - 1)) / vis))
  const colunas = Array.from({ length: nv }, (_, c) => (c < n ? colunaDe(c) : { caixas: [], mais: [] }))
  const rola = nv > CAMADAS_VISIVEIS
  // a coluna sugerida fica à vista
  const iniV = sugerida ? Math.max(ini, nv - CAMADAS_VISIVEIS) : ini
  // como na linha do tempo (a camada de cima primeiro): a camada mais alta fica à esquerda e a Camada 1 à direita
  const xCol = (c: number) => (nv - 1 - c) * (colW + GAP)
  const altura = g[g.length - 1].bot
  // ímã: a linha na altura onde grudou (todas as colunas) e as caixas de outras mídias com a borda ali
  const snapY = snap ? yDoTempo(g, snap.t) : null
  return (
    <div
      className={'colpool' + (nv > 1 ? ' camadas' : '') + (rola ? ' rola' : '')}
      ref={ref}
      style={{ left: geo.x, width: vis * colW + (vis - 1) * GAP }}
      onWheel={(e) => {
        if (!rola || !e.shiftKey) return
        rolarCamadas(useCamadas.getState().ini - Math.sign(e.deltaY || e.deltaX) * 0.5, n)
      }}
    >
      {snapY != null && <i className="cxsnapline" style={{ top: snapY }} />}
      <div className="colmov" style={{ transform: 'translateX(' + -(nv - vis - iniV) * (colW + GAP) + 'px)' }}>
      {sugerida && (
        <div className="colsug" style={{ left: xCol(n), width: colW, height: altura }}>
          <span>{'Camada ' + (n + 1) + ' · nova'}</span>
        </div>
      )}
      {colunas.map((col, c) => (
        <div key={c} className="colcam" data-camada={c} style={{ left: xCol(c), width: colW }}>
          {col.mais.map((m) => (
            <Mais key={'m' + m.uid} top={m.top} h={m.h} t={m.t} i={g.find((f) => f.uid === m.uid)?.i ?? -1} camada={c} g={g} />
          ))}
          {col.caixas.map((cx) => {
            const it = items[cx.i] as Fala
            const outra = !!snap && !(snap.uid === it.uid && snap.camada === c)
            const alvo = outra ? (Math.abs(cx.a - snap!.t) < 0.02 ? 's' : Math.abs(cx.b - snap!.t) < 0.02 ? 'e' : null) : null
            return <CaixaInsert key={it.uid} it={it} camada={c} top={cx.top} h={cx.bot - cx.top} dur={cx.b - cx.a} g={g} saindo={!!mov && mov.uid === it.uid && mov.de === c} alvoSnap={alvo} />
          })}
          {/* losangos de transição no canto das caixas (o da junção de duas mídias coladas fica no meio do vão) */}
          {c < n &&
            bordasTransicao(col.caixas, items, c).map((bd) => {
              const cx = col.caixas.find((k) => k.i === bd.i)
              if (!cx) return null
              const dep = bd.junta ? col.caixas.find((k) => k !== cx && Math.abs(k.a - bd.t) < 0.02) : null
              const y = bd.lado === 'e' ? cx.top : dep ? (cx.bot + dep.top) / 2 : cx.bot
              return <Losango key={bd.uid + bd.lado} b={bd} camada={c} style={{ top: y, left: Math.min(16, colW / 2) }} />
            })}
          {fant && fant.camada === c && (() => {
            const top = yDoTempo(g, fant.a) + PAD
            return (
              <div className="cxfant pool" style={{ top, height: Math.max(MIN_H, yDoTempo(g, fant.b) - PAD - top) }}>
                <span>{(fant.rot || 'solte aqui') + (nLev > 1 ? ' (' + nLev + ' mídias)' : '')}</span>
              </div>
            )
          })()}
          {mov && mov.camada === c && (() => {
            const top = yDoTempo(g, mov.a) + PAD
            return (
              <div className={'cxfant' + (mov.ok ? '' : ' nao')} style={{ top, height: Math.max(MIN_H, yDoTempo(g, mov.b) - PAD - top) }}>
                <span>{mov.nova ? 'solte para criar a Camada ' + (c + 1) : mov.ok ? 'mover para a Camada ' + (c + 1) : 'não cabe: já tem mídia aqui'}</span>
              </div>
            )
          })()}
        </div>
      ))}
      </div>
    </div>
  )

  function colunaDe(camada: number) {
  // em ordem de tempo; uma mídia curta (com a altura mínima) não passa por cima da seguinte: a seguinte desce
  const caixas: (ReturnType<typeof insFaixas>[number] & { top: number; bot: number })[] = []
  for (const f of insFaixas(items, fontes, ranges, edDur, fps, camada).sort((p, q) => p.a - q.a)) {
    const ant = caixas[caixas.length - 1]
    // colada na de antes (o fim dela é o começo desta): as caixas encostam, como na linha do tempo
    const colada = !!ant && Math.abs(ant.b - f.a) < JUNTA
    if (colada) ant.bot = Math.max(ant.top + MIN_H, yDoTempo(g, f.a))
    const top = colada ? ant.bot : Math.max(yDoTempo(g, f.a) + PAD, ant ? ant.bot + 4 : -Infinity)
    caixas.push({ ...f, top, bot: Math.max(top + MIN_H, yDoTempo(g, f.b) - PAD) })
  }

  // caixinha "+" de cada fala, no espaço da linha que sobra fora das mídias (em cima; senão, embaixo delas)
  const mais: { uid: number; top: number; h: number; t: number }[] = []
  for (const f of g) {
    const sob = caixas.filter((c) => c.bot > f.top && c.top < f.bot).sort((p, q) => p.top - q.top)
    let ini = f.top + 10
    let fim = f.bot - 10
    let t = f.a
    if (sob.length) {
      if (sob[0].top - 8 - ini >= MAIS_MIN) fim = sob[0].top - 8
      else {
        const u = sob[sob.length - 1]
        ini = u.bot + 8
        t = Math.min(f.b, Math.max(f.a, u.b))
      }
    }
    const h = Math.min(MAIS_H, fim - ini)
    if (h >= MAIS_MIN) mais.push({ uid: f.uid, top: ini, h, t })
  }
  return { caixas, mais }
  }
}

/**
 * Barra de rolagem das camadas no roteiro (em cima e embaixo da lista), quando há mais de 3. As duas e a rolagem da
 * linha do tempo andam juntas.
 */
export function BarraCamadas({ lugar }: { lugar: 'cima' | 'baixo' }) {
  const n = useNumCamadas()
  const ref = useRef<HTMLDivElement>(null)
  const rola = n > CAMADAS_VISIVEIS
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !rola) return
    const poe = () => {
      const max = el.scrollWidth - el.clientWidth
      const ini = Math.max(0, Math.min(n - CAMADAS_VISIVEIS, useCamadas.getState().ini))
      // a camada mais alta fica à esquerda: a barra no começo mostra as de cima
      const alvo = max - (ini / (n - CAMADAS_VISIVEIS)) * max
      if (Math.abs(el.scrollLeft - alvo) > 1) {
        el.scrollLeft = alvo
        el.dataset.prog = String(el.scrollLeft) // o scroll que isso dispara não volta para o estado
      }
    }
    poe()
    return useCamadas.subscribe(poe)
  }, [rola, n])
  if (!rola) return null
  return (
    <div className={'barcam ' + lugar}>
      <div />
      <div
        className="barcamrola"
        ref={ref}
        aria-label="Rolar as camadas"
        onScroll={(e) => {
          const el = e.currentTarget
          if (el.dataset.prog != null && Math.abs(+el.dataset.prog - el.scrollLeft) <= 1) return
          delete el.dataset.prog
          const max = el.scrollWidth - el.clientWidth
          if (max > 0) rolarCamadas(((max - el.scrollLeft) / max) * (n - CAMADAS_VISIVEIS), n)
        }}
      >
        <div style={{ width: (n / CAMADAS_VISIVEIS) * 100 + '%' }} />
      </div>
      <div />
    </div>
  )
}

/** Ímã do arraste vindo do pool no roteiro: a uns 12 px na altura y. */
const tolY = (g: Linha[], y: number) => Math.abs(tempoDoY(g, y + 12) - tempoDoY(g, y))
/** Saiu de uma caixa para fora da coluna: o fantasma do pool some. */
const saiuDaColuna = (e: React.DragEvent) => {
  if (!(e.relatedTarget as Element | null)?.closest?.('.colpool')) limparPool()
}

/** Caixinha vazia: recebe uma mídia arrastada de Minhas mídias, a partir do instante t; o clique leva a agulha ao começo da
 *  fala i (a da linha dela). */
function Mais({ top, h, t, i, camada, g }: { top: number; h: number; t: number; i: number; camada: number; g: Linha[] }) {
  const [quente, setQuente] = useState(false)
  return (
    <div
      className={'cxfala vazia' + (quente ? ' quente' : '')}
      style={{ top, height: h }}
      onClick={() => irParaFala(i)}
      onMouseMove={(e) => (e.movementX || e.movementY) && mirarFala(i)}
      onMouseLeave={largarMira}
      onDragOver={(e) => {
        if (![...e.dataTransfer.types].includes(ARRASTE_POOL)) return
        e.preventDefault()
        e.dataTransfer.dropEffect = 'copy'
        setQuente(true)
        const m = usePool.getState().arrastando
        if (m) passarPool(t, m, camada, tolY(g, top))
      }}
      onDragLeave={(e) => {
        setQuente(false)
        saiuDaColuna(e)
      }}
      onDrop={(e) => {
        const ids = idsArrastados(e.dataTransfer)
        const m = usePool.getState().arrastando
        const x = m ? (passarPool(t, m, camada, tolY(g, top)) ?? t) : t
        setQuente(false)
        limparPool()
        usePool.setState({ arrastando: null })
        if (!ids.length) return
        e.preventDefault()
        soltarDoPool(x, ids, camada)
      }}
    >
      <span className="mais" aria-hidden="true">
        +
      </span>
      <span className="cxdica">Arraste ou insira uma mídia para cá</span>
    </div>
  )
}

/** A mídia de um insert: arrastar move, as alças mudam o começo e o fim; outra mídia do pool solta em cima vai para a camada de cima. */
/** A altura do ponteiro na lista do roteiro (com a rolagem). */
function yNaLista(e: React.DragEvent) {
  const rot = (e.currentTarget as HTMLElement).closest<HTMLElement>('.rot')
  return rot ? e.clientY - rot.getBoundingClientRect().top + rot.scrollTop : 0
}

function CaixaInsert({ it, camada, top, h, dur, g, saindo, alvoSnap }: { it: Fala; camada: number; top: number; h: number; dur: number; g: Linha[]; saindo: boolean; alvoSnap: 's' | 'e' | null }) {
  const uid = it.uid!
  const v = insDe(it, camada) as Insert
  const [quente, setQuente] = useState(false)
  const snap = useSnap((s) => (s && s.uid === uid && s.camada === camada ? s.lado : null))
  let th: string | null = null
  let rot = ''
  if (v.kind === 'up') {
    th = v.thumb || null
    rot = v.name || 'Enviado'
  } else if (v.kind === 'stock') {
    rot = 'Banco · ' + (v.q || '')
  } else if (v.kind === 'yt') {
    th = hitAtual<HitYoutube>(v)?.thumb || null
    rot = 'YouTube CC · ' + (v.q || '')
  }
  const hp = v.kind === 'stock' ? hitAtual<HitPixabay>(v) : null
  return (
    <div
      className={'cxfala cheia' + (quente ? ' quente' : '') + (temSom(v) && v.aud ? ' audon' : '') + (snap ? ' snap-' + snap : '') + (alvoSnap ? ' snapalvo-' + alvoSnap : '') + (saindo ? ' saindo' : '')}
      style={{ top, height: h }}
      title={rot + ' · arraste para mover, ou pelas alças para mudar o começo e o fim · botão direito: mais opções'}
      onPointerDown={(e) => (e.button === 2 ? e.stopPropagation() : arrastar(e, uid, 'm', g, camada))}
      onContextMenu={(e) => abrirMenuMidia(e, uid, camada)}
      onPointerEnter={() => hovMidia(camada, uid)}
      onPointerLeave={() => hovMidia(camada, null)}
      onDragOver={(e) => {
        if (![...e.dataTransfer.types].includes(ARRASTE_POOL)) return
        e.preventDefault()
        e.dataTransfer.dropEffect = 'copy'
        setQuente(true)
        const m = usePool.getState().arrastando
        const y = yNaLista(e)
        if (m) passarPool(tempoDoY(g, y), m, camada, tolY(g, y))
      }}
      onDragLeave={(e) => {
        setQuente(false)
        saiuDaColuna(e)
      }}
      onDrop={(e) => {
        const ids = idsArrastados(e.dataTransfer)
        const m = usePool.getState().arrastando
        // o instante sob o ponteiro, com o ímã (a mídia nova não troca esta: vai para a camada de cima)
        const y = yNaLista(e)
        const x = m ? (passarPool(tempoDoY(g, y), m, camada, tolY(g, y)) ?? tempoDoY(g, y)) : tempoDoY(g, y)
        setQuente(false)
        limparPool()
        usePool.setState({ arrastando: null })
        if (!ids.length) return
        e.preventDefault()
        soltarDoPool(x, ids, camada)
      }}
    >
      {th ? (
        <img alt="" src={th} draggable={false} />
      ) : hp ? (
        <video muted playsInline preload="metadata" src={(hp.tiny || hp.small) + '#t=1'} />
      ) : (
        <span className="cxrot">{rot}</span>
      )}
      {(['e', 'd'] as const).map((l) =>
        v.tr?.[l] ? <i key={'fx' + l} className={'trfx v ' + l} style={{ height: fracTransicao(dur, v.tr[l]!) * 100 + '%' }} /> : null,
      )}
      <i className="cxh ini" title="Arraste para mudar o começo" onPointerDown={(e) => arrastar(e, uid, 'e', g, camada)} />
      <i className="cxh fim" title="Arraste para mudar o fim" onPointerDown={(e) => arrastar(e, uid, 'd', g, camada)} />
      {/* opções da mídia (enquadramento, remover, opacidade, transições) num botão só */}
      <BotaoMais uid={uid} camada={camada} className="cxmais" />
      <BotaoAudio uid={uid} camada={camada} v={v} className="cxaud" />
    </div>
  )
}

/**
 * Arraste na coluna (como o do bloco na linha do tempo): 'm' move a mídia inteira, 'e' puxa o começo, 'd' puxa o fim.
 * Grava o trecho a cada quadro; sem mexer, é um clique (mostra a mídia na prévia). Perto da borda, o roteiro rola.
 */
function arrastar(e: React.PointerEvent, uid: number, lado: 'm' | 'e' | 'd', g: Linha[], camada: number) {
  if (e.button !== 0) return
  e.stopPropagation()
  e.preventDefault()
  const rot = (e.currentTarget as HTMLElement).closest<HTMLElement>('.rot')
  if (!rot) return
  const yc = (cy: number) => cy - rot.getBoundingClientRect().top + rot.scrollTop
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  const i = items.findIndex((x) => x.uid === uid)
  const faixas = insFaixas(items, fontes, ranges, edDur, fps, camada)
  const me = faixas.find((f) => f.i === i)
  if (!me) return
  const [lo, hi] = limitesInsert(faixas, i, me.a, me.b, edDur)
  // ímã: as bordas das outras mídias (todas as camadas), a uns 8 px
  const nCam = Math.max(useCamadas.getState().n, camadaMaisAlta(items) + 1, 1)
  const pontos = pontosSnap(Array.from({ length: nCam }, (_, c) => (c === camada ? faixas : insFaixas(items, fontes, ranges, edDur, fps, c))), camada, i)
  const y0 = yc(e.clientY)
  const x0 = e.clientX
  const todas = Array.from({ length: nCam }, (_, c) => (c === camada ? faixas : insFaixas(items, fontes, ranges, edDur, fps, c)))
  /**
   * A coluna de camada sob o ponteiro (só ao mover), lida da tela (a coluna sugerida conta). A camada mais alta fica
   * à esquerda: arrastando para a esquerda até perto da borda (ou para fora dela), sugere uma camada nova; fora das
   * colunas, à direita: a própria.
   */
  const pool = rot.querySelector<HTMLElement>('.colpool')
  const camadaSob = (cx: number) => {
    if (lado !== 'm' || !pool) return camada
    const p = pool.getBoundingClientRect()
    const podeNova = nCam < CAMADAS_MAX && cx < x0 - 12
    if (podeNova && cx < p.left + 4) return nCam
    for (const col of pool.querySelectorAll<HTMLElement>('.colcam')) {
      const r = col.getBoundingClientRect()
      if (r.right <= p.left || r.left >= p.right) continue // fora da vista (rolada)
      if (cx >= r.left && cx <= r.right) {
        const c = Number(col.dataset.camada)
        // já na borda esquerda da coluna mais à esquerda: a camada nova
        if (podeNova && c < nCam && cx < Math.max(r.left, p.left) + Math.min(16, r.width / 4) && r.left <= p.left + 1) return nCam
        return c
      }
    }
    return camada
  }
  // movendo para outra camada: o fantasma lá; a mídia fica no lugar até soltar
  let alvo: MovCamada | null = null
  // a alça pega um pouco fora da borda: guarda a distância para a borda não pular
  const borda = lado === 'e' ? yDoTempo(g, me.a) : lado === 'd' ? yDoTempo(g, me.b) : y0
  const desvio = y0 - borda
  const t0 = tempoDoY(g, y0)
  let cy = e.clientY
  let cx = e.clientX
  let moveu = false
  let ultimo = ''
  let raf = 0
  let eraNova = false
  const aplica = () => {
    raf = 0
    const cam = camadaSob(cx)
    // a coluna sugerida entra ou sai: as colunas mudam de lugar, então lê de novo depois de redesenhar
    const nova = cam >= nCam && cam !== camada
    if (nova !== eraNova) {
      eraNova = nova
      requestAnimationFrame(() => requestAnimationFrame(agenda))
    }
    if (cam !== camada && cam >= 0 && cam <= nCam) {
      if (!alvo && ultimo) {
        // saiu da coluna: a mídia volta ao trecho original enquanto o fantasma anda na outra
        ultimo = ''
        marcarSnap(uid, camada, undefined)
        definirTrecho(uid, ed2src(ranges, me.a), ed2src(ranges, me.b), camada)
      }
      const len = me.b - me.a
      const a0 = Math.max(0, Math.min(edDur - len, me.a + tempoDoY(g, yc(cy)) - t0))
      const ya = yDoTempo(g, a0)
      const r = comSnap('m', { s: a0, e: a0 + len }, pontos, Math.abs(tempoDoY(g, ya + 8) - tempoDoY(g, ya)), 0, edDur)
      alvo = { uid, de: camada, camada: cam, a: r.s, b: r.e, ok: nova || camadaLivre(todas[cam], r.s, r.e), nova }
      marcarMovCamada(alvo)
      return
    }
    if (alvo) {
      alvo = null
      marcarMovCamada(null)
    }
    const t = tempoDoY(g, yc(cy) - desvio)
    const r0 = arrastarInsert(lado, me.a, me.b, t0, t, lo, hi)
    const yb = yDoTempo(g, lado === 'd' ? r0.e : r0.s)
    const r = comSnap(lado, r0, pontos, Math.abs(tempoDoY(g, yb + 8) - tempoDoY(g, yb)), lo, hi)
    marcarSnap(uid, camada, r.lado, r.lado === 's' ? r.s : r.e)
    const chave = r.s.toFixed(3) + ',' + r.e.toFixed(3)
    if (chave === ultimo) return
    ultimo = chave
    definirTrecho(uid, ed2src(ranges, r.s), ed2src(ranges, r.e), camada)
    previaAtual.p?.irPara(ed2src(ranges, lado === 'd' ? r.e - 0.05 : r.s + 0.02), true)
  }
  let acabou = false
  const agenda = () => {
    if (!raf && !acabou) raf = requestAnimationFrame(aplica)
  }
  const rolar = window.setInterval(() => {
    if (!moveu) return
    const r = rot.getBoundingClientRect()
    const d = cy < r.top + 16 ? -10 : cy > r.bottom - 16 ? 10 : 0
    if (d) {
      rot.scrollTop += d
      agenda()
    }
  }, 30)
  const mv = (ev: PointerEvent) => {
    cy = ev.clientY
    cx = ev.clientX
    if (!moveu && Math.hypot(yc(cy) - y0, cx - x0) < 4) return
    if (!moveu) {
      moveu = true
      previaAtual.p?.pause()
      document.body.classList.add(lado === 'm' ? 'movendo' : 'esticando')
    }
    agenda()
  }
  const fim = () => {
    acabou = true
    clearInterval(rolar)
    if (raf) cancelAnimationFrame(raf)
    if (moveu) aplica()
    else if (lado === 'm') verInsert(uid, camada)
    if (alvo) {
      // soltou em outra coluna: muda de camada se couber (sem sobrepor outra mídia); senão fica onde estava
      const m = alvo
      alvo = null
      marcarMovCamada(null)
      if (m.ok && m.nova) adicionarCamada()
      if (m.ok) moverParaCamada(uid, camada, m.camada, m.a, m.b)
    }
    marcarSnap(uid, camada, undefined)
    document.body.classList.remove('esticando', 'movendo')
    removeEventListener('pointermove', mv)
    removeEventListener('pointerup', fim)
    removeEventListener('pointercancel', fim)
  }
  addEventListener('pointermove', mv)
  addEventListener('pointerup', fim)
  addEventListener('pointercancel', fim)
}
