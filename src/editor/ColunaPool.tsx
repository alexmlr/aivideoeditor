// Visão Pool do roteiro: a coluna de mídias ao lado do texto é a linha do tempo deitada na vertical. Cada fala ocupa a
// altura da sua linha, e a caixa de um insert começa e termina na altura do tempo dele (dentro da fala, sem encaixar
// fala por fala). Arrastar a caixa, ou as alças de cima e de baixo, muda o trecho na hora: a linha do tempo, a prévia e
// as caixinhas "+" das falas (que somem embaixo da mídia e voltam quando ela encolhe) acompanham.
import { useLayoutEffect, useRef, useState } from 'react'
import { arrastarInsert, insDe, insFaixas, limitesInsert, type HitPixabay, type HitYoutube } from '../core/inserts'
import { ed2src, src2ed } from '../core/trechos'
import type { Fala } from '../core/tipos'
import { trechosAgora, useTrechos } from './agora'
import { definirTrecho, hitAtual, verInsert, type Insert } from './buscaInserts'
import { falasMantidas } from './cobertura'
import { camadaMaisAlta, CAMADAS_VISIVEIS, rolarCamadas, soltarNoTempo, trocarMidia, useCamadas, useIniCamadas, useNumCamadas } from './insercaoPool'
import { ARRASTE_POOL, enviarParaPool, usePool } from './pool'
import { abrirMenuMidia, BotaoAudio, BotaoMais, temSom } from './MenuMidia'
import { comSnap, marcarSnap, pontosSnap, useSnap } from './snap'
import { previaAtual } from './previa'
import { fracTransicao } from './Transicoes'

/** Uma fala mantida: [a, b] em tempo editado e a faixa vertical [top, bot] da linha dela (px no conteúdo do roteiro). */
type Linha = { i: number; uid: number; a: number; b: number; top: number; bot: number }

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

export function ColunaPool() {
  const { items, fontes, fps, ranges, edDur } = useTrechos()
  // a lista do roteiro é o pai da coluna (o ref dela ainda não está ligado quando este efeito roda)
  const ref = useRef<HTMLDivElement>(null)
  const [geo, setGeo] = useState<{ linhas: Linha[]; x: number; w: number } | null>(null)
  // camadas: a área das caixas se divide em colunas (a camada 1 à esquerda)
  const n = useNumCamadas()
  const ini = useIniCamadas(n)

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
    return () => {
      ro.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [items, fontes, fps, ranges, edDur])

  if (!geo || !geo.linhas.length) return <div className="colpool" ref={ref} />
  const g = geo.linhas
  const GAP = 6
  // uma só camada: a caixa do tamanho de sempre; com mais, as colunas dividem a largura da área (no máximo 3 à vista;
  // as outras ficam ao lado e as barras de rolagem do roteiro, ligadas à linha do tempo, mostram cada uma)
  const vis = Math.min(n, CAMADAS_VISIVEIS)
  const colW = n === 1 ? 144 : Math.max(14, Math.floor((geo.w - GAP * (vis - 1)) / vis))
  const colunas = Array.from({ length: n }, (_, c) => colunaDe(c))
  const rola = n > CAMADAS_VISIVEIS
  return (
    <div
      className={'colpool' + (n > 1 ? ' camadas' : '') + (rola ? ' rola' : '')}
      ref={ref}
      style={{ left: geo.x, width: vis * colW + (vis - 1) * GAP }}
      onWheel={(e) => {
        if (!rola || !e.shiftKey) return
        rolarCamadas(useCamadas.getState().ini + Math.sign(e.deltaY || e.deltaX) * 0.5, n)
      }}
    >
      <div className="colmov" style={{ transform: 'translateX(' + -ini * (colW + GAP) + 'px)' }}>
      {colunas.map((col, c) => (
        <div key={c} className="colcam" data-camada={c} style={{ left: c * (colW + GAP), width: colW }}>
          {col.mais.map((m) => (
            <Mais key={'m' + m.uid} top={m.top} h={m.h} t={m.t} camada={c} />
          ))}
          {col.caixas.map((cx) => {
            const it = items[cx.i] as Fala
            return <CaixaInsert key={it.uid} it={it} camada={c} top={cx.top} h={cx.bot - cx.top} dur={cx.b - cx.a} g={g} />
          })}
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
    const top = Math.max(yDoTempo(g, f.a) + PAD, ant ? ant.bot + 4 : -Infinity)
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
      const alvo = (ini / (n - CAMADAS_VISIVEIS)) * max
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
          if (max > 0) rolarCamadas((el.scrollLeft / max) * (n - CAMADAS_VISIVEIS), n)
        }}
      >
        <div style={{ width: (n / CAMADAS_VISIVEIS) * 100 + '%' }} />
      </div>
      <div />
    </div>
  )
}

/** Caixinha vazia: recebe uma mídia do pool (ou do computador) a partir do instante t. */
function Mais({ top, h, t, camada }: { top: number; h: number; t: number; camada: number }) {
  const [quente, setQuente] = useState(false)
  const arqRef = useRef<HTMLInputElement>(null)
  return (
    <div
      className={'cxfala vazia' + (quente ? ' quente' : '')}
      style={{ top, height: h }}
      title="Arraste uma mídia de Minhas mídias para cá (ou clique para escolher no computador)"
      onDragOver={(e) => {
        if (![...e.dataTransfer.types].includes(ARRASTE_POOL)) return
        e.preventDefault()
        e.dataTransfer.dropEffect = 'copy'
        setQuente(true)
      }}
      onDragLeave={() => setQuente(false)}
      onDrop={(e) => {
        const id = e.dataTransfer.getData(ARRASTE_POOL)
        setQuente(false)
        usePool.setState({ arrastando: null })
        if (!id) return
        e.preventDefault()
        soltarNoTempo(t, id, camada)
      }}
      onClick={() => arqRef.current?.click()}
    >
      <span className="mais" aria-hidden="true">
        +
      </span>
      <input
        ref={arqRef}
        type="file"
        accept="image/*,video/*"
        hidden
        onClick={(e) => e.stopPropagation()}
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          const [m] = await enviarParaPool([f])
          if (m) soltarNoTempo(t, m.id, camada)
        }}
      />
    </div>
  )
}

/** A mídia de um insert: arrastar move, as alças mudam o começo e o fim, e soltar outra mídia do pool troca. */
function CaixaInsert({ it, camada, top, h, dur, g }: { it: Fala; camada: number; top: number; h: number; dur: number; g: Linha[] }) {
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
      className={'cxfala cheia' + (quente ? ' quente' : '') + (temSom(v) && v.aud ? ' audon' : '') + (snap ? ' snap-' + snap : '')}
      style={{ top, height: h }}
      title={rot + ' · arraste para mover, ou pelas alças para mudar o começo e o fim · botão direito: mais opções'}
      onPointerDown={(e) => (e.button === 2 ? e.stopPropagation() : arrastar(e, uid, 'm', g, camada))}
      onContextMenu={(e) => abrirMenuMidia(e, uid, camada)}
      onDragOver={(e) => {
        if (![...e.dataTransfer.types].includes(ARRASTE_POOL)) return
        e.preventDefault()
        e.dataTransfer.dropEffect = 'copy'
        setQuente(true)
      }}
      onDragLeave={() => setQuente(false)}
      onDrop={(e) => {
        const id = e.dataTransfer.getData(ARRASTE_POOL)
        setQuente(false)
        usePool.setState({ arrastando: null })
        if (!id) return
        e.preventDefault()
        trocarMidia(uid, id, camada)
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
  // a alça pega um pouco fora da borda: guarda a distância para a borda não pular
  const borda = lado === 'e' ? yDoTempo(g, me.a) : lado === 'd' ? yDoTempo(g, me.b) : y0
  const desvio = y0 - borda
  const t0 = tempoDoY(g, y0)
  let cy = e.clientY
  let moveu = false
  let ultimo = ''
  let raf = 0
  const aplica = () => {
    raf = 0
    const t = tempoDoY(g, yc(cy) - desvio)
    const r0 = arrastarInsert(lado, me.a, me.b, t0, t, lo, hi)
    const yb = yDoTempo(g, lado === 'd' ? r0.e : r0.s)
    const r = comSnap(lado, r0, pontos, Math.abs(tempoDoY(g, yb + 8) - tempoDoY(g, yb)), lo, hi)
    marcarSnap(uid, camada, r.lado)
    const chave = r.s.toFixed(3) + ',' + r.e.toFixed(3)
    if (chave === ultimo) return
    ultimo = chave
    definirTrecho(uid, ed2src(ranges, r.s), ed2src(ranges, r.e), camada)
    previaAtual.p?.irPara(ed2src(ranges, lado === 'd' ? r.e - 0.05 : r.s + 0.02), true)
  }
  const agenda = () => {
    if (!raf) raf = requestAnimationFrame(aplica)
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
    if (!moveu && Math.abs(yc(cy) - y0) < 4) return
    if (!moveu) {
      moveu = true
      previaAtual.p?.pause()
      document.body.classList.add(lado === 'm' ? 'movendo' : 'esticando')
    }
    agenda()
  }
  const fim = () => {
    clearInterval(rolar)
    if (raf) cancelAnimationFrame(raf)
    if (moveu) aplica()
    else if (lado === 'm') verInsert(uid, camada)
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
