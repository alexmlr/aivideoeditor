// O palco do estúdio (Estudio.tsx): o quadro do vídeo com o desenho em cima. A pessoa clica no que quer mudar, arrasta, estica pelas alças e gira; as linhas
// de encaixe aparecem quando algo se alinha. Tudo é desenhado num canvas; as alças são de HTML, em cima dele.
import { useEffect, useRef, useState, type CSSProperties, type DragEvent, type MouseEvent, type PointerEvent } from 'react'
import { acertou, camadaEm, camadasNa, caixaDas, escolhidas, esticar, esticarJuntas, girar, giroAte, imas, LADO, mover, vizinhas, type Alca, type Ponto } from '../core/estudio'
import { ehTexto, lugarCheio, quadroDoDesenho, type CamadaLivre, type DesenhoLivre } from '../core/motionLivre'
import { Traco } from './ControleVoz'
import {
  alinharEscolhidas, alternar, apagarEscolhidas, arrastar, desfazer, distribuirEscolhidas, duplicarEscolhidas, escolher, escreverEm, instanteAgora, letrasChegaram, ordenarEscolhidas,
  pararEstudio, porForma, porImagem, porTexto, refazer, relogio, useEstudio,
} from './estudioEstado'
import { abrirMenuCamada, fecharMenuCamada } from './EstudioMenu'
import { IC } from './EstudioPecas'
import { versaoFontes } from './fontesMo'
import { IconeLixeira } from './IconeLixeira'
import { moDesenha, quadroMo } from './motionDesenho'
import { ondeFoiFeito } from './motionEstado'
import { motionDe, pecaDo } from './motionLivre'
import { useVertical } from './MiniMotion'
import { medida } from './partidas'
import { useQuadroDaAgulha, type QuemFala } from './quemFala'

type C2 = CanvasRenderingContext2D
/** O fundo do palco quando não há o vídeo atrás. */
function liso(c: C2, w: number, h: number) {
  const g = c.createLinearGradient(0, 0, w, h)
  g.addColorStop(0, '#47506b')
  g.addColorStop(1, '#232939')
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
}
/** O desenho no palco: parado, tocando inteiro ou com uma camada só chegando. */
function pintar(c: C2, d: DesenhoLivre, t: number | null, so: string | null, m: ReturnType<typeof motionDe>) {
  if (t == null) pecaDo(d).parado(c)
  else if (so) pecaDo(d).parado(c, { id: so, t })
  else moDesenha(c, { ...m, xf: ondeFoiFeito(d) }, t, quadroMo(d.pe))
}
const CURSORES = ['ns-resize', 'nesw-resize', 'ew-resize', 'nwse-resize']
/** A seta do mouse de uma alça, já com o giro da camada. */
function cursorDe(a: Alca, giro = 0): string {
  const [x, y] = LADO[a]
  const g = (Math.atan2(x, -y) * 180) / Math.PI + giro
  return CURSORES[((Math.round(g / 45) % 4) + 4) % 4]
}
/** As alças que servem para esta camada, no tamanho em que ela está na tela. */
function alcasDe(c: CamadaLivre, w: number, h: number): Alca[] {
  if (c.tipo === 'forma' && c.qual === 'linha') return ['w', 'e']
  const lados: Alca[] = [...(h > 30 ? (['w', 'e'] as const) : []), ...(w > 44 && !ehTexto(c) ? (['n', 's'] as const) : [])]
  return ['nw', 'ne', 'se', 'sw', ...lados]
}
/** Onde fica a alça de girar: em cima, embaixo quando em cima não há lugar ou dentro dela, quando ela ocupa o quadro todo. */
function ondeGira(c: CamadaLivre, k: number, alto: number): string | undefined {
  const l = lugarCheio(c)
  if (l.y * k > 16) return undefined
  return (alto - l.y - l.h) * k > 16 ? 'embaixo' : 'dentro'
}
/** Pontos que o mouse anda antes de o clique virar arrasto, a distância em que o ímã pega e a folga para acertar o que é fino. */
const [ANDA, PEGA, PERTO] = [4, 7, 5]

interface Gesto {
  tipo: 'move' | 'alca' | 'giro' | 'laco'
  gesto: string
  base: DesenhoLivre
  ids: string[]
  /** Onde ele começou: no quadro e na tela. */
  p0: Ponto
  c0: Ponto
  andou: boolean
  a?: Alca
  /** O que está embaixo do cursor: num clique sem arrastar, é ele o escolhido. */
  sob?: string | null
  soma?: boolean
}
let nGesto = 0

export function Palco() {
  const d = useEstudio((s) => s.d)!
  const sel = useEstudio((s) => s.sel)
  const quem = useQuadroDaAgulha()
  const peDoVideo = useVertical()
  const [semVideo, setSemVideo] = useState(false)
  const atras = !semVideo && d.pe === peDoVideo ? quem : null
  const Q = quadroDoDesenho(d.pe)

  // o tamanho do quadro na tela
  const quadro = useRef<HTMLDivElement>(null)
  const cv = useRef<HTMLCanvasElement>(null)
  const [larg, setLarg] = useState(0)
  useEffect(() => {
    const el = quadro.current
    if (!el) return
    const v = new ResizeObserver(() => setLarg(el.clientWidth))
    v.observe(el)
    return () => v.disconnect()
  }, [])
  const k = larg / Q.w

  // o desenho: um laço só, que pinta quando algo mudou
  const agora = useRef<{ larg: number; atras: QuemFala | null }>({ larg: 0, atras: null })
  useEffect(() => {
    agora.current = { larg, atras }
  })
  useEffect(() => {
    let raf = 0
    let visto: unknown[] = []
    let fundo: HTMLCanvasElement | null = null
    let doFundo: unknown[] = []
    let m: ReturnType<typeof motionDe> | null = null
    const igual = (a: unknown[], b: unknown[]) => a.length === b.length && a.every((x, i) => x === b[i])
    const laco = () => {
      raf = requestAnimationFrame(laco)
      letrasChegaram()
      const t = instanteAgora()
      const { d, tocando } = useEstudio.getState()
      const el = cv.current
      const { larg, atras } = agora.current
      if (!d || !el || !larg) return
      // (com o motion andando, as alças saem da frente)
      quadro.current!.classList.toggle('anda', t != null)
      for (const f of relogio.ouvem) f(t, d.dur)
      const chave = [d, t, relogio.so, larg, atras, versaoFontes.v, tocando]
      if (igual(chave, visto)) return
      visto = chave
      const Q = quadroDoDesenho(d.pe)
      const L = Math.round(larg * Math.min(2, devicePixelRatio || 1))
      const A = Math.round((L * Q.h) / Q.w)
      if (el.width !== L || el.height !== A) [el.width, el.height] = [L, A]
      if (!fundo || !igual(doFundo, [L, A, atras])) {
        doFundo = [L, A, atras]
        fundo = Object.assign(document.createElement('canvas'), { width: L, height: A })
        const f = fundo.getContext('2d')!
        f.scale(L / Q.w, L / Q.w)
        if (atras) atras.pinta(f, { x: 0, y: 0, s: 1 })
        else liso(f, Q.w, Q.h)
      }
      const c = el.getContext('2d')!
      c.setTransform(1, 0, 0, 1, 0, 0)
      c.globalAlpha = 1
      c.drawImage(fundo, 0, 0)
      c.setTransform(L / Q.w, 0, 0, L / Q.w, 0, 0)
      if (m?.livre !== d) m = motionDe(d)
      try {
        pintar(c, d, t, relogio.so, m)
      } catch (e) {
        console.error(e)
      }
    }
    raf = requestAnimationFrame(laco)
    return () => cancelAnimationFrame(raf)
  }, [])

  // ---------- o mouse ----------
  const g = useRef<Gesto | null>(null)
  const [passa, setPassa] = useState<string | null>(null)
  const [guias, setGuias] = useState<{ gx: number[]; gy: number[] } | null>(null)
  const [laco, setLaco] = useState<{ a: Ponto; b: Ponto } | null>(null)
  const ponto = (e: { clientX: number; clientY: number }): Ponto => {
    const r = quadro.current!.getBoundingClientRect()
    return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k }
  }
  const aoDescer = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !k) return
    pararEstudio()
    fecharMenuCamada()
    const alca = (e.target as HTMLElement).dataset.a as Alca | 'giro' | undefined
    const p = ponto(e)
    const st = useEstudio.getState()
    const d = st.d!
    let base = d
    let ids = st.sel
    const novo = (x: Partial<Gesto> & Pick<Gesto, 'tipo'>) => {
      g.current = { gesto: 'g' + ++nGesto, base, ids, p0: p, c0: { x: e.clientX, y: e.clientY }, andou: false, ...x }
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    if (alca) return novo(alca === 'giro' ? { tipo: 'giro' } : { tipo: 'alca', a: alca })
    const c = camadaEm(d, p, PERTO / k)
    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      if (c) alternar(c.id)
      else novo({ tipo: 'laco', soma: true })
      return
    }
    // dentro de uma que já está escolhida, é ela que anda, mesmo com outra por cima
    const minha = escolhidas(d, ids).some((x) => acertou(x, p, PERTO / k))
    if (!minha && !c) return novo({ tipo: 'laco' })
    if (!minha) escolher((ids = [c!.id]))
    if (e.altKey) {
      // Alt: a cópia sai andando, e a original fica
      duplicarEscolhidas()
      const n = useEstudio.getState()
      ids = n.sel
      base = mover(n.d!, ids, -32, -32)
    }
    novo({ tipo: 'move', sob: c?.id ?? null })
  }
  const aoMover = (e: PointerEvent<HTMLDivElement>) => {
    if (!k) return
    const p = ponto(e)
    const x = g.current
    if (!x) {
      if (e.buttons || (e.target as HTMLElement).dataset.a) return setPassa(null)
      return setPassa(camadaEm(d, p, PERTO / k)?.id ?? null)
    }
    if (!x.andou && Math.hypot(e.clientX - x.c0.x, e.clientY - x.c0.y) < ANDA) return
    x.andou = true
    const { base, ids } = x
    // (com Ctrl, sem o ímã)
    const tol = e.ctrlKey || e.metaKey ? 0 : PEGA / k
    if (x.tipo === 'laco') {
      setLaco({ a: x.p0, b: p })
      const dentro = camadasNa(base, x.p0, p)
      return escolher(x.soma ? [...new Set([...ids, ...dentro])] : dentro)
    }
    if (x.tipo === 'giro') return arrastar(girar(base, ids, giroAte(escolhidas(base, ids)[0], p, e.shiftKey ? 15 : 0)), base, x.gesto)
    if (x.tipo === 'move') {
      let [dx, dy] = [p.x - x.p0.x, p.y - x.p0.y]
      // Shift: só na horizontal ou só na vertical
      if (e.shiftKey) [dx, dy] = Math.abs(dx) > Math.abs(dy) ? [dx, 0] : [0, dy]
      const b = caixaDas(base, ids)!
      const im = imas({ x0: b.x0 + dx, y0: b.y0 + dy, x1: b.x1 + dx, y1: b.y1 + dy }, vizinhas(base, ids), base.pe, tol)
      setGuias(tol ? im : null)
      return arrastar(mover(base, ids, Math.round(dx + im.dx), Math.round(dy + im.dy)), base, x.gesto)
    }
    const a = x.a!
    const c = escolhidas(base, ids)[0]
    if (ids.length > 1) return arrastar(esticarJuntas(base, ids, a, p), base, x.gesto)
    let q = p
    if (tol && !c.giro && !e.altKey) {
      const [hx, hy] = LADO[a]
      const l = lugarCheio(c)
      const f = { x: hx > 0 ? l.x : l.x + l.w, y: hy > 0 ? l.y : l.y + l.h }
      const viz = vizinhas(base, ids)
      if (hx && hy && (!e.shiftKey || ehTexto(c))) {
        // pelo canto ele cresce em proporção: o canto para na linha mais perto, num eixo ou no outro
        const s = ((p.x - f.x) * hx * l.w + (p.y - f.y) * hy * l.h) / (l.w * l.w + l.h * l.h)
        const u = { x: f.x + hx * l.w * s, y: f.y + hy * l.h * s }
        const im = imas({ x0: u.x, y0: u.y, x1: u.x, y1: u.y }, viz, base.pe, tol, [0])
        const [sx, sy] = [im.gx.length ? s + (im.dx * hx) / l.w : null, im.gy.length ? s + (im.dy * hy) / l.h : null]
        const n = sx != null && (sy == null || Math.abs(im.dx) <= Math.abs(im.dy)) ? sx : sy
        q = { x: f.x + hx * l.w * (n ?? s), y: f.y + hy * l.h * (n ?? s) }
        setGuias({ gx: n != null && n === sx ? im.gx : [], gy: n != null && n === sy ? im.gy : [] })
      } else {
        const im = imas({ x0: p.x, y0: p.y, x1: p.x, y1: p.y }, viz, base.pe, tol, hx ? [0] : [], hy ? [0] : [])
        q = { x: p.x + im.dx, y: p.y + im.dy }
        setGuias(im)
      }
    } else setGuias(null)
    const n = esticar(c, a, q, { meio: e.altKey, solto: e.shiftKey })
    const feita = ehTexto(n) ? medida(n, base.pe, e.altKey ? [0, 0] : [-LADO[a][0], -LADO[a][1] || -1]) : n
    arrastar({ ...base, camadas: base.camadas.map((o) => (o.id === c.id ? feita : o)) }, base, x.gesto)
  }
  const aoSoltar = () => {
    const x = g.current
    g.current = null
    setGuias(null)
    setLaco(null)
    if (!x || x.andou) return
    if (x.tipo === 'laco' && !x.soma) escolher([])
    else if (x.tipo === 'move' && x.sob) escolher([x.sob])
  }
  const duplo = (e: MouseEvent) => {
    if ((e.target as HTMLElement).dataset.a) return
    const c = camadaEm(d, ponto(e), PERTO / k)
    if (c && ehTexto(c)) escreverEm(c.id)
  }
  const botaoDireito = (e: MouseEvent<HTMLDivElement>) => {
    e.preventDefault()
    pararEstudio()
    const c = camadaEm(d, ponto(e), PERTO / k)
    if (c) abrirMenuCamada(e, c.id)
    else fecharMenuCamada()
  }
  const [solta, setSolta] = useState(false)
  const arrasta = (on: boolean) => (e: DragEvent) => {
    if (![...e.dataTransfer.types].includes('Files')) return
    e.preventDefault()
    setSolta(on)
  }

  const minhas = escolhidas(d, sel)
  const uma = minhas.length === 1 ? minhas[0] : null
  const sob = passa && !sel.includes(passa) ? d.camadas.find((c) => c.id === passa) : undefined
  const emTela = (l: { x: number; y: number; w: number; h: number; giro?: number }): CSSProperties => ({ left: l.x * k, top: l.y * k, width: l.w * k, height: l.h * k, ...(l.giro && { rotate: l.giro + 'deg' }) })
  const varias = minhas.length > 1 ? caixaDas(d, sel) : null
  return (
    <div className="estpalcao">
      <Barra n={minhas.length} atras={!!atras} podeAtras={d.pe === peDoVideo} verAtras={() => setSemVideo(!semVideo)} />
      <div
        className={'estpalco' + (solta ? ' solta' : '') + (passa ? ' pega' : '')}
        onPointerDown={aoDescer}
        onPointerMove={aoMover}
        onPointerUp={aoSoltar}
        onPointerCancel={aoSoltar}
        onPointerLeave={() => setPassa(null)}
        onDoubleClick={duplo}
        onContextMenu={botaoDireito}
        onDragOver={arrasta(true)}
        onDragLeave={(e) => e.currentTarget.contains(e.relatedTarget as Node) || setSolta(false)}
        onDrop={(e) => {
          arrasta(false)(e)
          const f = [...e.dataTransfer.files][0]
          if (f) void porImagem(f)
        }}
      >
        <div className="estquadro" ref={quadro} style={{ '--w': Q.w, '--h': Q.h } as CSSProperties}>
          <canvas ref={cv} aria-label="O motion" role="img" />
          {!d.camadas.length && <Vazio />}
          <div className="estmarcas" aria-hidden="true">
            {sob && <i className="estpassa" style={emTela(lugarCheio(sob))} />}
            {varias && minhas.map((c) => <i key={c.id} className="estpassa" style={emTela(lugarCheio(c))} />)}
            {uma && (
              <div className="estsel" style={emTela(lugarCheio(uma))}>
                {alcasDe(uma, lugarCheio(uma).w * k, lugarCheio(uma).h * k).map((a) => (
                  <i key={a} data-a={a} style={{ cursor: cursorDe(a, uma.giro) }} />
                ))}
                <i data-a="giro" title="Girar" className={ondeGira(uma, k, Q.h)}>
                  <Traco d={IC.giro} />
                </i>
              </div>
            )}
            {varias && (
              <div className="estsel varias" style={emTela({ x: varias.x0, y: varias.y0, w: varias.x1 - varias.x0, h: varias.y1 - varias.y0 })}>
                {(['nw', 'ne', 'se', 'sw'] as const).map((a) => (
                  <i key={a} data-a={a} style={{ cursor: cursorDe(a) }} />
                ))}
              </div>
            )}
            {guias?.gx.map((x) => <i key={'x' + x} className="estguia v" style={{ left: x * k }} />)}
            {guias?.gy.map((y) => <i key={'y' + y} className="estguia h" style={{ top: y * k }} />)}
            {laco && <i className="estlaco" style={{ left: Math.min(laco.a.x, laco.b.x) * k, top: Math.min(laco.a.y, laco.b.y) * k, width: Math.abs(laco.a.x - laco.b.x) * k, height: Math.abs(laco.a.y - laco.b.y) * k }} />}
          </div>
        </div>
      </div>
    </div>
  )
}

/** O quadro vazio: por onde começar. */
const Vazio = () => (
  <div className="estvazio" onPointerDown={(e) => e.stopPropagation()}>
    <b>O quadro é seu</b>
    <span>Ponha o primeiro elemento. Você pode misturar quantos quiser.</span>
    <div>
      <button type="button" className="mebt cheio" onClick={() => porTexto()}>
        <Traco d={IC.texto} />
        Texto
      </button>
      <button type="button" className="mebt" onClick={() => porForma('ret')}>
        <Traco d="M6.5 6h11A1.5 1.5 0 0 1 19 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 16.5v-9A1.5 1.5 0 0 1 6.5 6z" />
        Forma
      </button>
    </div>
  </div>
)

// ---------- a barra de cima ----------
const ALINHAR = [['esq', 'Alinhar à esquerda'], ['centro', 'Centralizar na largura'], ['dir', 'Alinhar à direita'], ['topo', 'Alinhar em cima'], ['meio', 'Centralizar na altura'], ['base', 'Alinhar embaixo']] as const
function Barra({ n, atras, podeAtras, verAtras }: { n: number; atras: boolean; podeAtras: boolean; verAtras: () => void }) {
  const podeD = useEstudio((s) => s.antes.length > 0)
  const podeR = useEstudio((s) => s.depois.length > 0)
  const tem = n > 0
  return (
    <div className="estbarra" role="toolbar" aria-label="Ferramentas">
      <div>
        <button type="button" disabled={!podeD} aria-label="Desfazer" title="Desfazer (Ctrl+Z)" onClick={desfazer}>
          <Traco d={IC.desfazer} />
        </button>
        <button type="button" disabled={!podeR} aria-label="Refazer" title="Refazer (Ctrl+Shift+Z)" onClick={refazer}>
          <Traco d={IC.refazer} />
        </button>
      </div>
      <div className={tem ? undefined : 'quieta'}>
        {ALINHAR.map(([a, nome]) => (
          <button key={a} type="button" disabled={!tem} aria-label={nome} title={nome + (n > 1 ? ' entre elas' : ' no quadro')} onClick={() => alinharEscolhidas(a)}>
            <Traco d={IC[a]} />
          </button>
        ))}
        {n > 2 && (
          <>
            <button type="button" aria-label="Mesmo espaço na largura" title="Mesmo espaço entre elas, na largura" onClick={() => distribuirEscolhidas('h')}>
              <Traco d={IC.espacoH} />
            </button>
            <button type="button" aria-label="Mesmo espaço na altura" title="Mesmo espaço entre elas, na altura" onClick={() => distribuirEscolhidas('v')}>
              <Traco d={IC.espacoV} />
            </button>
          </>
        )}
      </div>
      <div className={tem ? undefined : 'quieta'}>
        <button type="button" disabled={!tem} aria-label="Trazer para a frente" title="Trazer para a frente" onClick={() => ordenarEscolhidas('sobe')}>
          <Traco d={IC.frente} />
        </button>
        <button type="button" disabled={!tem} aria-label="Levar para trás" title="Levar para trás" onClick={() => ordenarEscolhidas('desce')}>
          <Traco d={IC.tras} />
        </button>
        <button type="button" disabled={!tem} aria-label="Duplicar" title="Duplicar (Ctrl+D)" onClick={duplicarEscolhidas}>
          <Traco d={IC.duplicar} />
        </button>
        <button type="button" className="tira" disabled={!tem} aria-label="Excluir" title="Excluir (Delete)" onClick={() => apagarEscolhidas()}>
          <IconeLixeira />
        </button>
      </div>
      {podeAtras && (
        <div className="fim">
          <button type="button" aria-pressed={atras} aria-label="Ver o vídeo atrás" title={atras ? 'Esconder o vídeo de trás' : 'Mostrar o vídeo atrás'} onClick={verAtras}>
            <Traco d={IC.olho} />
          </button>
        </div>
      )}
    </div>
  )
}
