// A abertura e o encerramento na linha do tempo: um bloco na altura toda da faixa das mídias, com os quadros dela em fila, a alça que
// muda os segundos (a fala anda junto) e o símbolo da transição na emenda. Arrastando a abertura, ela vai para depois de uma das primeiras
// falas; e o que se arrasta até ela (arrasteAbertura.ts) troca a imagem, a transição ou o som. Na faixa da fala, a fala só ocupa o que é dela.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import type { Intervalo } from '../core/tipos'
import { soDela, ZONA, type LadoVinheta, type Vinheta } from '../core/vinheta'
import { ed2src, src2ed } from '../core/trechos'
import { trechosAgora } from './agora'
import { useLevado, useLugar, type Levado } from './arrasteAbertura'
import { useAbaMeio } from './ColunaMeio'
import { Traco } from './ControleVoz'
import { useIntroIA } from './iaIntro'
import { IconeIA } from './IconeIA'
import { definirSelVarias, selecionarMidia } from './insercaoPool'
import { falasDeGancho, nomeDoLugar } from './lugarAbertura'
import { useMotion } from './motionEstado'
import { usePool } from './pool'
import { IconeLixeira } from './PoolMidias'
import { previaAtual } from './previa'
import { useSonsIA } from './sonsIA'
import { ehVertical, useEditor } from './store'
import { SimboloTransicao, topoAcima } from './Transicoes'
import { desenharModelo, fontesDoModelo, instanteBom } from './vinhetaDesenho'
import { imagensDo } from './vinhetaPrevia'
import { inserirVinheta, irNaVinheta, irParaLado, limitesDur, mudarVinheta, NOME_LADO, noVideo, removerVinheta, selecionarVinheta, useIntro, useSelVinheta, verPassagem, verVinheta, type ParteIntro } from './vinhetas'
import './vinheta.css'

const segundos = (s: number) => s.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' s'

/** Escolhe a vinheta e abre a aba Aberturas nela. */
export function abrirIntro(lado: LadoVinheta, parte: ParteIntro = useIntro.getState().parte) {
  selecionarMidia(null)
  definirSelVarias([])
  useSonsIA.setState({ sel: '' })
  useMotion.setState({ sel: null, pedFoco: null })
  selecionarVinheta(lado)
  irParaLado(lado)
  useIntro.setState({ parte })
  useAbaMeio.setState({ aba: 'intro' })
}

const LADOS = ['abre', 'fecha'] as const
/** A parte da aba que cuida do que foi solto. */
const PARTE: Record<Levado['o'], ParteIntro> = { imagem: 'visual', transicao: 'passagem', som: 'som' }

/** O convite nas pontas da faixa das mídias, no lugar em que ela entraria: um clique (ou soltar algo nele) põe a abertura (ou o
 *  encerramento) no vídeo. `livre` = quantos px não têm mídia no começo e no fim da faixa. */
export function ConvitesVinheta({ livre }: { livre: [number, number] }) {
  const tem = useEditor((s) => s.vinhetas.map((v) => v.lado).join())
  const vem = useLevado((s) => !!s.x)
  // (arrastando uma mídia, a faixa é dela: os convites sobem para cima da faixa)
  const midia = usePool((s) => !!s.arrastando)
  if (midia) return null
  return <>{LADOS.map((lado, i) => (tem.includes(lado) || (!vem && livre[i] < 40) ? null : <Convite key={lado} lado={lado} curto={!vem && livre[i] < 136} />))}</>
}
function Convite({ lado, curto }: { lado: LadoVinheta; curto?: boolean }) {
  const lugar = useLugar(lado, (o) => abrirIntro(lado, PARTE[o]))
  const cria = useIntroIA((s) => (s.indo?.lado === lado ? s.indo.pct : s.pensando?.lado === lado ? s.pensando.pct : null))
  const classe = 'tconv ' + lado + (curto ? ' curto' : '')
  // a IA está criando a que vai entrar aqui: o convite se enche de roxo com o andamento
  if (cria != null)
    return (
      <button type="button" className={classe + ' indo pr-api'} title="A IA está criando: clique para ver" onPointerDown={(e) => e.stopPropagation()} onClick={() => abrirIntro(lado, 'visual')}>
        <i className="ipfill" style={{ width: cria * 100 + '%' }} />
        <IconeIA />
        <span>Criando… {Math.round(cria * 100)}%</span>
      </button>
    )
  return (
    <button
      type="button"
      className={classe + (lugar.x ? ' alvo' : '') + (lugar.em ? ' em' : '') + (lugar.outro ? ' nao' : '')}
      {...lugar.alvo}
      title={lado === 'abre' ? 'Pôr uma abertura antes da fala' : 'Pôr um encerramento depois da última fala'}
      aria-label={lado === 'abre' ? 'Pôr uma abertura' : 'Pôr um encerramento'}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={() => {
        abrirIntro(lado, 'visual')
        inserirVinheta(lado)
      }}
    >
      <Traco d={lugar.x ? 'M12 4v12M7 11.5l5 5 5-5M5 20h14' : 'M12 5v14M5 12h14'} />
      <span>
        {NOME_LADO[lado]}
        {lugar.x && <small>solte aqui</small>}
      </span>
    </button>
  )
}
/** A IA está criando a que vai tomar o lugar desta (ou o fundo dela): o bloco se enche de roxo com o andamento. */
function Refazendo({ lado }: { lado: LadoVinheta }) {
  const pct = useIntroIA((s) => (s.indo?.lado === lado ? s.indo.pct : null))
  if (pct == null) return null
  return (
    <span className="vcria pr-api">
      <i className="ipfill" style={{ width: pct * 100 + '%' }} />
      <IconeIA />
      <b>{Math.round(pct * 100)}%</b>
    </span>
  )
}

export function VinhetasNaLinha({ ranges, edDur }: { ranges: Intervalo[]; edDur: number }) {
  const vs = useEditor((s) => s.vinhetas)
  const midia = usePool((s) => !!s.arrastando)
  // os pedaços da fala entre as vinhetas
  const falas: [number, number][] = []
  let a = 0
  for (const r of ranges) {
    if (!r.vazio) continue
    const [x, y] = [r.acc + (r.pre ?? 0), r.acc + (r.e - r.s) - (r.pos ?? 0)]
    if (x - a > 0.01) falas.push([a, x])
    a = y
  }
  if (edDur - a > 0.01) falas.push([a, edDur])
  const pc = (x: number) => (x / edDur) * 100 + '%'
  return (
    <>
      {falas.length > 0 && ranges.some((r) => r.vazio) && falas.map(([x, y]) => <i key={x} className="tfala" style={{ left: pc(x), width: pc(y - x) }} />)}
      {ranges.map((r) => {
        const v = r.vazio && vs.find((y) => y.lado === r.vazio)
        return v ? <Bloco key={v.lado} v={v} r={r} ranges={ranges} edDur={edDur} /> : null
      })}
      {/* uma mídia de Minhas mídias vem vindo: os convites sobem, e a faixa fica livre para ela entrar como insert */}
      {midia && <div className="vdocas">{LADOS.map((l) => (vs.some((v) => v.lado === l) ? <i key={l} /> : <Convite key={l} lado={l} />))}</div>}
    </>
  )
}

/** O que o bloco diz enquanto algo vem para ele. */
const TROCA: Record<Levado['o'], string> = { imagem: 'Trocar a imagem', transicao: 'Trocar a transição', som: 'Trocar o som' }
function Bloco({ v, r, ranges, edDur }: { v: Vinheta; r: Intervalo; ranges: Intervalo[]; edDur: number }) {
  const { lado } = v
  const abre = lado === 'abre'
  const on = useSelVinheta((s) => s.lado === lado)
  const menu = useMenuVinheta((s) => s?.lado === lado)
  const ref = useRef<HTMLDivElement>(null)
  const [puxando, setPuxando] = useState(false)
  const lugar = useLugar(lado, (o) => abrirIntro(lado, PARTE[o]))
  // levando a abertura para outro lugar: quanto ela andou (px), depois de quantas falas entraria e em que ponto (s do vídeo editado)
  const [indo, setIndo] = useState<{ dx: number; n: number; x: number } | null>(null)
  const len = r.e - r.s
  const pc = (x: number) => (x / edDur) * 100 + '%'
  // a emenda com a fala: a da abertura é no fim dela; a do encerramento, no começo
  const emenda = abre ? r.acc + len - (r.pos ?? 0) / 2 : r.acc + (r.pre ?? 0) / 2
  const temEmenda = abre ? r.acc + len < edDur - 0.01 : r.acc > 0.01
  const aoPonto = (clientX: number) => {
    const q = ref.current!.getBoundingClientRect()
    const x = r.acc + Math.max(0, Math.min(1, (clientX - q.left) / q.width)) * len
    previaAtual.p?.irPara(x > soDela(r)[1] && abre ? ed2src(ranges, x) : ZONA[lado] + Math.min(len - 0.02, x - r.acc), true)
  }
  // puxar a borda que encosta na fala: ela segue o ponteiro, e a fala anda (ou recua) junto
  const puxar = (e: React.PointerEvent) => {
    if (e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    const tl = ref.current!.parentElement!.getBoundingClientRect()
    const x0 = (e.clientX - tl.left) / tl.width
    const borda = abre ? (r.acc + len) / edDur : r.acc / edDur
    const resto = edDur - v.dur
    const [min, max] = limitesDur(v)
    let alvo = v.dur
    let quadro = 0
    const grava = () => {
      quadro = 0
      if (noVideo(lado)?.dur !== alvo) mudarVinheta(lado, { dur: alvo })
      // a prévia mostra a ponta que está sendo puxada
      irNaVinheta(lado, abre ? alvo - 0.05 : 0.02)
    }
    const mv = (ev: PointerEvent) => {
      const p = Math.max(0.0005, Math.min(0.98, borda + (ev.clientX - tl.left) / tl.width - x0))
      // o vídeo cresce junto com ela: a conta é a que deixa a borda embaixo do ponteiro
      const s = abre ? (p * resto - r.acc) / (1 - p) : (resto * (1 - p)) / p
      const inteiro = Math.round(s)
      const n = Math.max(min, Math.min(max, !ev.altKey && Math.abs(s - inteiro) < 0.12 ? inteiro : Math.round(s * 10) / 10))
      if (n === alvo) return
      alvo = n
      setPuxando(true)
      if (!quadro) quadro = requestAnimationFrame(grava)
    }
    const up = () => {
      removeEventListener('pointermove', mv)
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', up)
      if (quadro) {
        cancelAnimationFrame(quadro)
        grava()
      }
      setPuxando(false)
      document.body.classList.remove('puxandovin')
    }
    document.body.classList.add('puxandovin')
    abrirIntro(lado)
    addEventListener('pointermove', mv)
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
  }
  // arrastar o bloco da abertura: ela vai para o começo ou para depois de uma das primeiras falas, a que estiver mais perto do ponteiro
  const levar = (e: React.PointerEvent) => {
    const { items, fontes, fps } = trechosAgora()
    const lugares = [{ uid: undefined, x: 0 }, ...falasDeGancho(items, fontes, fps).map((f) => ({ uid: f.uid, x: src2ed(ranges, edDur, f.b) }))]
    if (lugares.length < 2) return
    const x0 = e.clientX
    const era = Math.max(0, lugares.findIndex((l) => l.uid === v.depois))
    let n = era
    let foi = false
    const mv = (ev: PointerEvent) => {
      if (!foi && Math.abs(ev.clientX - x0) < 6) return
      foi = true
      const q = ref.current!.parentElement!.getBoundingClientRect()
      const t = ((ev.clientX - q.left) / q.width) * edDur
      // (onde ela já está, o lugar é o bloco inteiro)
      const longe = (k: number) => (k === era ? Math.max(r.acc - t, t - r.acc - len, 0) : Math.abs(t - lugares[k].x))
      n = lugares.reduce((m, _, k) => (longe(k) < longe(m) ? k : m), era)
      setIndo({ dx: ev.clientX - x0, n, x: lugares[n].x })
      document.body.classList.add('levandovin')
    }
    const fim = (ev: PointerEvent) => {
      removeEventListener('pointermove', mv)
      removeEventListener('pointerup', fim)
      removeEventListener('pointercancel', fim)
      document.body.classList.remove('levandovin')
      setIndo(null)
      if (!foi || n === era || ev.type !== 'pointerup') return
      mudarVinheta('abre', { depois: lugares[n].uid })
      verPassagem('abre')
    }
    addEventListener('pointermove', mv)
    addEventListener('pointerup', fim)
    addEventListener('pointercancel', fim)
  }
  const nome = NOME_LADO[lado]
  return (
    <>
      <div
        ref={ref}
        className={'vib ' + lado + (on || menu ? ' on' : '') + (puxando ? ' puxando' : '') + (indo ? ' indo' : '') + (lugar.x ? ' alvo' : '') + (lugar.em ? ' em' : '')}
        style={{ left: pc(r.acc), width: pc(len), '--c1': v.modelo.c1, '--c2': v.modelo.c2, transform: indo ? 'translateX(' + indo.dx + 'px)' : undefined } as React.CSSProperties}
        {...lugar.alvo}
        role="button"
        tabIndex={-1}
        aria-label={nome + ', ' + segundos(v.dur)}
        title={nome + ' · ' + segundos(v.dur) + ' · clique para editar; ' + (abre ? 'arraste para ela entrar depois de uma fala; ' : '') + 'puxe a borda para mudar os segundos'}
        onPointerDown={(e) => {
          e.stopPropagation()
          if (e.button !== 0 || document.body.classList.contains('enq-aberto')) return
          e.preventDefault()
          abrirIntro(lado)
          aoPonto(e.clientX)
          if (abre) levar(e)
        }}
        onContextMenu={(e) => {
          e.preventDefault()
          e.stopPropagation()
          selecionarVinheta(lado)
          useMenuVinheta.setState({ lado, x: e.clientX, y: e.clientY }, true)
        }}
      >
        <Tira v={v} />
        {r.pre ? <i className="vpassa e" style={{ width: (r.pre / len) * 100 + '%' }} /> : null}
        {r.pos ? <i className="vpassa d" style={{ width: (r.pos / len) * 100 + '%' }} /> : null}
        <span className="vrot">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={abre ? 'M5 4.5v15l7-7.5zM14 7h6M14 12h6M14 17h6' : 'M19 4.5v15l-7-7.5zM4 7h6M4 12h6M4 17h6'} />
          </svg>
          <b>{nome}</b>
          <em>{segundos(v.dur)}</em>
        </span>
        <Refazendo lado={lado} />
        <i className={'valca ' + (abre ? 'd' : 'e')} title={'Puxe para mudar os segundos (' + segundos(v.dur) + ')'} onPointerDown={puxar} />
      </div>
      {indo && (
        <i className={'vlugar' + (indo.x < 0.01 ? ' ini' : '')} style={{ left: pc(indo.x) }}>
          <b>{nomeDoLugar(indo.n)}</b>
        </i>
      )}
      {lugar.x && (
        <span className={'vsolta ' + lado + (lugar.em ? ' em' : '')} style={abre ? { left: pc(r.acc) } : { right: pc(edDur - r.acc - len) }}>
          {TROCA[lugar.x.o]}
        </span>
      )}
      {temEmenda && !puxando && !indo && (
        <button
          type="button"
          className={'trlos vemenda' + (v.passa.tipo !== 'corte' ? ' tem' : '') + (lugar.x?.o === 'transicao' ? ' alvo' : '')}
          style={{ left: pc(emenda) }}
          {...lugar.alvo}
          data-rot={abre ? 'Como a abertura passa para o vídeo' : 'Como o vídeo passa para o encerramento'}
          aria-label={'Transição ' + (abre ? 'da abertura para o vídeo' : 'do vídeo para o encerramento')}
          onPointerDown={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation()
            abrirIntro(lado, 'passagem')
          }}
        >
          <i aria-hidden="true">
            <SimboloTransicao />
          </i>
        </button>
      )}
    </>
  )
}

/** Os quadros da vinheta em fila, do começo ao fim dela; num bloco estreito, um quadro só, cortado no meio. */
function Tira({ v }: { v: Vinheta }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const vert = useEditor((s) => ehVertical(s.fontes))
  const [tam, setTam] = useState('')
  const [fontes, setFontes] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current?.parentElement
    if (!el) return
    const mede = () => setTam(el.clientWidth + 'x' + el.clientHeight)
    mede()
    const ro = new ResizeObserver(mede)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    let vivo = true
    void fontesDoModelo(v.modelo.id).then(() => vivo && setFontes((n) => n + 1))
    return () => {
      vivo = false
    }
  }, [v.modelo.id])
  const { modelo, midia, dur } = v
  useEffect(() => {
    const cv = ref.current
    const [w, h] = tam.split('x').map(Number)
    if (!cv || !w || !h) return
    let vivo = true
    const desenha = () => {
      if (!vivo) return
      const k = Math.min(2, devicePixelRatio || 1)
      cv.width = Math.round(w * k)
      cv.height = Math.round(h * k)
      const c = cv.getContext('2d')!
      const lq = h * (vert ? 9 / 16 : 16 / 9)
      const n = Math.max(1, Math.min(24, Math.round(w / lq)))
      const peca = w / n
      const img = imagensDo(v)
      let capa: HTMLImageElement | null = null
      if (midia) {
        capa = new Image()
        capa.src = midia.thumb || midia.url
      }
      const pinta = () => {
        if (!vivo) return
        for (let i = 0; i < n; i++) {
          c.save()
          c.scale(k, k)
          c.beginPath()
          c.rect(i * peca, 0, peca + 0.5, h)
          c.clip()
          // (o quadro cobre a peça, pelo meio)
          const lw = Math.max(lq, peca)
          const lh = lw / (vert ? 9 / 16 : 16 / 9)
          c.translate(i * peca + (peca - lw) / 2, (h - lh) / 2)
          // (o título por cima do arquivo não se lê neste tamanho: fica só a imagem)
          if (capa) {
            const e = Math.max(lw / capa.naturalWidth, lh / capa.naturalHeight)
            c.drawImage(capa, (lw - capa.naturalWidth * e) / 2, (lh - capa.naturalHeight * e) / 2, capa.naturalWidth * e, capa.naturalHeight * e)
          } else desenharModelo(c, lw, lh, n === 1 ? instanteBom(modelo.id, dur) : ((i + 0.6) / n) * dur, dur, modelo, img)
          c.restore()
          if (i) {
            c.fillStyle = 'rgba(8,6,18,.55)'
            c.fillRect(Math.round(i * peca * k) - 1, 0, Math.max(1, k), cv.height)
          }
        }
      }
      if (capa) capa.decode().then(pinta, () => undefined)
      else pinta()
    }
    // (puxando a borda ela muda a cada quadro: desenha no próximo respiro da página)
    const q = requestAnimationFrame(desenha)
    // o logo e a foto podem chegar depois
    const ims = midia ? [] : Object.values(imagensDo(v)).filter((im): im is HTMLImageElement => !!im && !im.complete)
    ims.forEach((im) => im.addEventListener('load', desenha))
    return () => {
      vivo = false
      cancelAnimationFrame(q)
      ims.forEach((im) => im.removeEventListener('load', desenha))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelo, midia, dur, tam, vert, fontes])
  return <canvas ref={ref} className="vtira" aria-hidden="true" />
}

// ---------- o menu (botão direito) ----------
const useMenuVinheta = create<{ lado: LadoVinheta; x: number; y: number } | null>(() => null)
const fechar = () => useMenuVinheta.setState(null, true)
/** Abre o menu da vinheta (também na prévia). */
export const abrirMenuVinheta = (lado: LadoVinheta, x: number, y: number) => useMenuVinheta.setState({ lado, x, y }, true)

export function MenuVinheta() {
  const m = useMenuVinheta()
  const v = useEditor((s) => (m ? s.vinhetas.find((x) => x.lado === m.lado) : undefined))
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (ref.current && m) ref.current.style.top = topoAcima(m.y, ref.current.offsetHeight) + 'px'
  })
  useEffect(() => {
    if (!m) return
    const fora = (e: PointerEvent) => !(e.target as HTMLElement).closest('.mmenu') && fechar()
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && fechar()
    addEventListener('pointerdown', fora, true)
    addEventListener('keydown', esc)
    addEventListener('scroll', fechar, true)
    addEventListener('resize', fechar)
    return () => {
      removeEventListener('pointerdown', fora, true)
      removeEventListener('keydown', esc)
      removeEventListener('scroll', fechar, true)
      removeEventListener('resize', fechar)
    }
  }, [m])
  useEffect(() => fechar, [])
  if (!m || !v) return null
  const { lado } = m
  const W = 252
  const bt = (nome: string, d: string, f: () => void) => (
    <button
      type="button"
      role="menuitem"
      onClick={() => {
        fechar()
        f()
      }}
    >
      <span className="mmic">
        <Traco d={d} />
      </span>
      {nome}
    </button>
  )
  return createPortal(
    <div ref={ref} className="mmenu mmmo" role="menu" style={{ left: Math.min(m.x, innerWidth - W - 8), top: m.y, width: W }} onContextMenu={(e) => e.preventDefault()}>
      <div className="mmmotit">
        <b>{NOME_LADO[lado]}</b>
        <small>{segundos(v.dur)}</small>
      </div>
      {bt('Editar ' + (lado === 'abre' ? 'a abertura' : 'o encerramento'), 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4', () => abrirIntro(lado, 'visual'))}
      {bt('Ver no preview', 'M8 5.5v13l10.5-6.5z', () => verVinheta(lado))}
      <div className="mmsep" />
      {bt('Transição', 'M3.5 6.5h9v11h-9zM11.5 6.5h9v11h-9z', () => abrirIntro(lado, 'passagem'))}
      {bt('Som e trilha', 'M9 18V6l11-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM20 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z', () => abrirIntro(lado, 'som'))}
      <div className="mmsep" />
      <button
        type="button"
        role="menuitem"
        className="mmdel"
        onClick={() => {
          fechar()
          removerVinheta(lado)
        }}
      >
        <span className="mmic">
          <IconeLixeira />
        </span>
        {'Tirar ' + (lado === 'abre' ? 'a abertura' : 'o encerramento')}
        <kbd className="mmkbd">Delete</kbd>
      </button>
    </div>,
    document.body,
  )
}
