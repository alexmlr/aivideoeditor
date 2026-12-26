// Transições dos inserts: o botão de cada lado da mídia (entrada e saída) põe ou tira a transição padrão, e o botão
// pequeno embaixo dele abre o menu com as transições disponíveis. Por enquanto só a Dissolução Cruzada.
// Vale para o bloco da linha do tempo e para a caixa do roteiro (é o mesmo dado: v.tr do insert).
import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import { insDe, insRange, quadrosEmS, slideDx, slideFora, zoomEfeito, TRANSICAO_DURACOES, TRANSICAO_PADRAO, type HitYoutube, type TipoTransicao, type Transicao } from '../core/inserts'
import { src2ed } from '../core/trechos'
import type { Fala, ItemRoteiro } from '../core/tipos'
import { trechosAgora } from './agora'
import { BotaoFechar } from './BotaoFechar'
import { definirTransicao, hitAtual, insRotulo, type Insert } from './buscaInserts'
import { Traco } from './ControleVoz'
import { selecionarMidia } from './insercaoPool'
import { JUNTA } from './juntas'
import { Regua } from './PecasMeio'
import { useEditor } from './store'
import './transicoes.css'

export const TRANSICOES: { id: TipoTransicao; nome: string; dica: string }[] = [
  { id: 'dissolve', nome: 'Dissolução Cruzada', dica: 'Uma vira a outra' },
  { id: 'slide', nome: 'Slide para a direita', dica: 'Entra deslizando' },
]
const PADRAO: Transicao = { tipo: 'dissolve', quadros: TRANSICAO_PADRAO }
const nomeDe = (t: TipoTransicao) => TRANSICOES.find((x) => x.id === t)?.nome || t
/** "0,2s" */
export const fmtDurTr = (q: number) => quadrosEmS(q).toFixed(1).replace('.', ',') + 's'
const rotulo = (t: Transicao) => nomeDe(t.tipo) + ' · ' + fmtDurTr(t.quadros)

type Lado = 'e' | 'd'
/** No menu: 'ed' = a mesma transição na entrada e na saída. */
type LadoMenu = Lado | 'ed'
const useMenuTr = create<{ uid: number; camada: number; lado: LadoMenu; x: number; y: number; junta?: boolean } | null>(() => null)

/**
 * Topo de um menu que abre acima do ponto y (o ponteiro): a borda de baixo fica logo acima dele. Sem espaço em cima,
 * abre embaixo do ponto (e nunca passa da tela).
 */
export function topoAcima(y: number, h: number, folga = 32): number {
  const cima = y - h - folga
  if (cima >= 8) return cima
  return Math.max(8, Math.min(y + folga, innerHeight - h - 8))
}

/** Abre o menu de transições de um lado, com a ponta em (x, y) (usado pelo menu do botão direito). */
/** junta: a entrada de uma mídia colada na anterior (a transição entre as duas). */
export function abrirMenuTransicao(uid: number, camada: number, lado: LadoMenu, x: number, y: number, junta = false) {
  useMenuTr.setState({ uid, camada, lado, x, y, junta }, true)
}

/**
 * Opacidade da mídia no instante t (tempo T) do trecho rg, com as transições do insert (prévia). A conta é feita no
 * tempo editado (paraEd), como no XML e no MP4: o fim do trecho pode cair num pedaço cortado.
 */
export function alfaTransicao(v: Insert, t: number, rg: [number, number], paraEd: (x: number) => number = (x) => x): number {
  const tr = v.tr
  if (!tr) return 1
  const e = paraEd(t)
  let a = 1
  if (tr.e && tr.e.tipo !== 'slide') a = Math.min(a, (e - paraEd(rg[0])) / quadrosEmS(tr.e.quadros))
  if (tr.d && tr.d.tipo !== 'slide') a = Math.min(a, (paraEd(rg[1]) - e) / quadrosEmS(tr.d.quadros))
  return Math.max(0, Math.min(1, a))
}

/** Zoom lento da mídia agora (multiplica o zoom do enquadramento): o quanto da mídia já passou, no tempo editado. */
export function zoomAgora(v: Insert, t: number, rg: [number, number], paraEd: (x: number) => number = (x) => x): number {
  if (!v.ef) return 1
  const a = paraEd(rg[0])
  const b = paraEd(rg[1])
  return zoomEfeito(v.ef, b > a ? (paraEd(t) - a) / (b - a) : 0)
}

/** Slide para a direita: quanto o centro da mídia anda agora (em frações da largura do quadro); qa = largura/altura do quadro. */
export function deslocTransicao(v: Insert, t: number, rg: [number, number], paraEd: (x: number) => number = (x) => x, qa = 16 / 9): number {
  const tr = v.tr
  if (!tr || (tr.e?.tipo !== 'slide' && tr.d?.tipo !== 'slide')) return 0
  const q = v.enq || { z: 1, ox: 0, oy: 0 }
  const lw = q.z * Math.max(1, (v.w || 16) / (v.h || 9) / qa)
  const e = paraEd(t)
  const pE = tr.e?.tipo === 'slide' ? (e - paraEd(rg[0])) / quadrosEmS(tr.e.quadros) : null
  const pD = tr.d?.tipo === 'slide' ? (paraEd(rg[1]) - e) / quadrosEmS(tr.d.quadros) : null
  return slideDx(pE, pD, slideFora('e', 0.5 + q.ox, lw, q.c), slideFora('d', 0.5 + q.ox, lw, q.c))
}

// ---------- losangos de transição nas bordas das mídias (linha do tempo e roteiro) ----------

/** Mídia com o mouse em cima (na linha do tempo ou no roteiro): os losangos de transição dela aparecem nas duas. */
export const useHovMidia = create<{ camada: number; uid: number } | null>(() => null)
export function hovMidia(camada: number, uid: number | null) {
  const a = useHovMidia.getState()
  if (uid == null) {
    if (a && a.camada === camada) useHovMidia.setState(null, true)
  } else if (!a || a.uid !== uid || a.camada !== camada) useHovMidia.setState({ camada, uid }, true)
}

/**
 * Uma borda onde cabe uma transição: o começo (e) ou o fim (d) de uma mídia. Duas mídias coladas têm uma junção só
 * (junta: uids = [a de antes, a de depois]). tem = já tem transição ali.
 */
export type Borda = { t: number; uid: number; lado: Lado; junta: boolean; tem: boolean; uids: number[]; i: number }

/** As bordas das mídias de uma camada (faixas em tempo editado), em ordem de tempo. */
export function bordasTransicao(faixas: { i: number; a: number; b: number }[], items: ItemRoteiro[], camada: number): Borda[] {
  const fs = [...faixas].sort((p, q) => p.a - q.a)
  const tr = (i: number) => (insDe(items[i] as Fala, camada) as Insert | undefined)?.tr
  const uid = (i: number) => (items[i] as Fala).uid!
  const out: Borda[] = []
  for (const f of fs) {
    const antes = fs.find((g) => g !== f && Math.abs(g.b - f.a) < JUNTA)
    const depois = fs.find((g) => g !== f && Math.abs(g.a - f.b) < JUNTA)
    if (!antes) out.push({ t: f.a, uid: uid(f.i), lado: 'e', junta: false, tem: !!tr(f.i)?.e, uids: [uid(f.i)], i: f.i })
    if (depois) out.push({ t: f.b, uid: uid(f.i), lado: 'd', junta: true, tem: !!(tr(f.i)?.d || tr(depois.i)?.e), uids: [uid(f.i), uid(depois.i)], i: f.i })
    else out.push({ t: f.b, uid: uid(f.i), lado: 'd', junta: false, tem: !!tr(f.i)?.d, uids: [uid(f.i)], i: f.i })
  }
  return out
}

/** Abre o painel de transição de uma borda (na junção, a transição é uma só: fica na entrada da mídia de depois). */
export function abrirTransicaoBorda(b: Borda, camada: number, x: number, y: number) {
  if (!b.junta) return abrirMenuTransicao(b.uid, camada, b.lado, x, y)
  const [ua, ub] = b.uids
  const items = useEditor.getState().items
  const va = insDe(items.find((it) => it.uid === ua) as Fala, camada) as Insert | undefined
  const vb = insDe(items.find((it) => it.uid === ub) as Fala, camada) as Insert | undefined
  // uma transição antiga na saída da de antes passa para a entrada da de depois
  if (va?.tr?.d) {
    if (!vb?.tr?.e) definirTransicao(ub, 'e', va.tr.d, camada)
    definirTransicao(ua, 'd', null, camada)
  }
  abrirMenuTransicao(ub, camada, 'e', x, y, true)
}

/**
 * Losango da transição numa borda: aparece com o mouse em cima da mídia (ou sempre, se já tem transição ali); clique
 * abre o painel. A borda em si é a alça de mudar o tamanho.
 */
export function Losango({ b, camada, style }: { b: Borda; camada: number; style: CSSProperties }) {
  const hov = useHovMidia((s) => !!s && s.camada === camada && b.uids.includes(s.uid))
  const aberto = useMenuTr((m) => !!m && m.camada === camada && (b.junta ? m.uid === b.uids[1] && m.lado === 'e' : m.uid === b.uid && m.lado === b.lado))
  if (!b.tem && !hov && !aberto) return null
  const rot = b.junta ? 'Transição entre as mídias' : b.lado === 'e' ? 'Transição de entrada' : 'Transição de saída'
  return (
    <button
      type="button"
      className={'trlos ' + b.lado + (b.tem ? ' tem' : '') + (b.junta ? ' junta' : '') + (aberto ? ' on' : '')}
      style={style}
      data-rot={rot}
      aria-label={rot}
      onPointerEnter={() => hovMidia(camada, b.uids[0])}
      onPointerLeave={() => hovMidia(camada, null)}
      onPointerDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        selecionarMidia({ uid: b.junta ? b.uids[1] : b.uid, camada })
        const r = e.currentTarget.getBoundingClientRect()
        abrirTransicaoBorda(b, camada, r.left + r.width / 2, r.top)
      }}
    >
      <i aria-hidden="true">
        <SimboloTransicao />
      </i>
    </button>
  )
}

/** O símbolo das transições: duas mídias sobrepostas (A passando para B). */
export function SimboloTransicao() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <rect x="1.4" y="3.4" width="8" height="9.2" rx="2.3" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <rect x="6.6" y="3.4" width="8" height="9.2" rx="2.3" fill="currentColor" fillOpacity=".28" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  )
}

/** Parte da mídia (0 a 1) que a transição ocupa, para desenhar a marca no bloco. */
export const fracTransicao = (dur: number, t: Transicao) => Math.min(0.5, quadrosEmS(t.quadros) / Math.max(0.01, dur))

/** Botão de transição de um lado (com o botão do menu embaixo, ou ao lado na caixa do roteiro). */
export function BotoesTransicao({ uid, camada = 0, v, lado, className = '' }: { uid: number; camada?: number; v: Insert; lado: Lado; className?: string }) {
  const atual = v.tr?.[lado]
  const onde = lado === 'e' ? 'de entrada' : 'de saída'
  return (
    <div className={'trbts ' + lado + ' ' + className} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        className={'trb' + (atual ? ' ativo' : '')}
        aria-pressed={!!atual}
        aria-label={atual ? 'Tirar a transição ' + onde : 'Inserir transição ' + onde + ' (' + rotulo(PADRAO) + ')'}
        title={atual ? rotulo(atual) + ' ' + onde + ' · clique para tirar' : 'Inserir transição ' + onde + ' (' + rotulo(PADRAO) + ')'}
        onClick={() => definirTransicao(uid, lado, atual ? null : PADRAO, camada)}
      >
        <IconeTransicao />
      </button>
      <button
        type="button"
        className="trm"
        aria-label={'Escolher a transição ' + onde}
        title={'Escolher a transição ' + onde}
        onClick={(e) => {
          const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
          const m = useMenuTr.getState()
          if (m && m.uid === uid && m.camada === camada && m.lado === lado) useMenuTr.setState(null, true)
          else useMenuTr.setState({ uid, camada, lado, x: r.left + r.width / 2, y: r.top - 2 }, true)
        }}
      >
        <svg viewBox="0 0 12 12" aria-hidden="true">
          <path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  )
}

/** Duração da transição: de 0,1 s a 2 s (em quadros a 29,97). */
const Q_MIN = 3
const Q_MAX = 60

/** Imagem que representa a mídia no painel (miniatura da enviada ou do YouTube); sem ela, um bloco colorido. */
function capaDe(v?: Insert): string | null {
  if (!v) return null
  if (v.kind === 'up') return v.thumb || (!v.isVideo ? v.url || null : null)
  if (v.kind === 'yt') return hitAtual<HitYoutube>(v)?.thumb || null
  return null
}

/** A mídia da mesma camada que termina onde esta começa (a de antes, numa junção). */
function midiaAntes(uid: number, camada: number): Insert | undefined {
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  const it = items.find((x) => x.uid === uid)
  if (!it || it.type !== 'row') return undefined
  const rb = insRange(it, fontes, fps, camada)
  if (!rb) return undefined
  const ini = src2ed(ranges, edDur, rb[0])
  for (const x of items) {
    if (x.type !== 'row' || x === it) continue
    const ra = insRange(x, fontes, fps, camada)
    if (ra && Math.abs(src2ed(ranges, edDur, ra[1]) - ini) < 0.02) return insDe(x, camada) as Insert
  }
  return undefined
}

/** Miniatura animada de uma transição: a mídia A vira a B (em loop enquanto o cartão está aceso). */
function AnimTransicao({ tipo, a, b }: { tipo: TipoTransicao | null; a: string | null; b: string | null }) {
  const fundo = (src: string | null, cor: string) => (src ? { backgroundImage: 'url("' + src + '")' } : { background: cor })
  return (
    <span className={'tranim ' + (tipo || 'nenhuma')} aria-hidden="true">
      <i className="ta" style={fundo(a, 'linear-gradient(135deg,#5b4bb7,#2d2a52)')} />
      {tipo && <i className="tb" style={fundo(b, 'linear-gradient(135deg,#e07ab8,#7a5cf0)')} />}
      {!tipo && <i className="tb corte" style={fundo(b, 'linear-gradient(135deg,#e07ab8,#7a5cf0)')} />}
    </span>
  )
}

/** Uma mídia (ou o vídeo) na passagem. topo = a que aparece por cima: é ela que surge ou some aos poucos. */
interface Lateral {
  src: string | null
  nome: string
  topo?: boolean
}

/** As mídias que a transição liga, lado a lado; entre elas, o trecho em que uma vira a outra, do tamanho da duração.
 *  trs = a transição de cada encontro. */
function Passagem({ partes, trs }: { partes: Lateral[]; trs: (Transicao | undefined)[] }) {
  const marcos = partes.length === 3 ? [0, 29, 71, 100] : [0, 50, 100]
  const largura = (i: number) => (trs[i] ? 16 + (trs[i].quadros / Q_MAX) * 108 : 0) + 'px'
  const lugar = (i: number) => ({ '--l': marcos[i] + '%', '--r': marcos[i + 1] + '%', '--zl': i ? largura(i - 1) : '0px', '--zr': i < trs.length ? largura(i) : '0px' }) as CSSProperties
  return (
    <div className="trjunta" aria-hidden="true">
      {partes.map((p, i) => (
        <i key={i} className={'trclip' + (p.topo ? ' topo' : '')} style={{ ...lugar(i), ...(p.src && { backgroundImage: 'url("' + p.src + '")' }) }} />
      ))}
      {partes.map((p, i) => (
        <span key={i} className="trnome" style={lugar(i)}>
          <small>{p.nome}</small>
        </span>
      ))}
      {trs.map((t, i) => (
        <span key={i} className={'trsimb' + (t ? ' tem' : '')} style={{ left: marcos[i + 1] + '%' }}>
          <SimboloTransicao />
        </span>
      ))}
    </div>
  )
}

/** Painel das transições (um por tela; fica no body para não ser cortado pela faixa): prévias, duração e remover. */
export function MenuTransicao() {
  const m = useMenuTr()
  const items = useEditor((s) => s.items)
  // abre acima do ponto (o ponteiro ou o botão que abriu); só desce se não couber em cima
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (ref.current && m) ref.current.style.top = topoAcima(m.y, ref.current.offsetHeight) + 'px'
  })
  useEffect(() => {
    if (!m) return
    const fora = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest('.trpainel, .trbts .trm')) useMenuTr.setState(null, true)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && useMenuTr.setState(null, true)
    addEventListener('pointerdown', fora, true)
    addEventListener('keydown', esc)
    return () => {
      removeEventListener('pointerdown', fora, true)
      removeEventListener('keydown', esc)
    }
  }, [m])
  if (!m) return null
  const it = items.find((x) => x.uid === m.uid)
  const v = it && it.type === 'row' ? (insDe(it, m.camada) as Insert | undefined) : undefined
  if (!v || v.kind === 'ap') return null
  const fechar = () => useMenuTr.setState(null, true)
  // entrada e saída: vale quando as duas pontas têm a mesma transição
  const iguais = (a?: Transicao, b?: Transicao) => !!a && !!b && a.tipo === b.tipo && a.quadros === b.quadros
  const atual = m.lado === 'ed' ? (iguais(v.tr?.e, v.tr?.d) ? v.tr!.e : !v.tr?.e && !v.tr?.d ? undefined : null) : v.tr?.[m.lado]
  // escolher fica aberto: dá para trocar a duração e ver na prévia; fecha no ✕, em Pronto, clicando fora ou com Esc
  const escolhe = (t: Transicao | null) => {
    if (m.lado !== 'ed') return definirTransicao(m.uid, m.lado, t, m.camada)
    definirTransicao(m.uid, 'e', t, m.camada)
    definirTransicao(m.uid, 'd', t, m.camada)
  }
  // quem aparece nas prévias: na junção, a mídia de antes e esta; na entrada, o vídeo e esta; na saída, esta e o vídeo
  const anterior = m.junta ? midiaAntes(m.uid, m.camada) : undefined
  // o vídeo do apresentador (a miniatura da parte)
  const video: Lateral = { src: useEditor.getState().fontes[0]?.thumb || null, nome: 'Vídeo' }
  const esta: Lateral = { src: capaDe(v), nome: insRotulo(v), topo: true }
  const antes: Lateral = m.junta ? { src: capaDe(anterior), nome: anterior ? insRotulo(anterior) : 'Mídia de antes' } : video
  const partes = m.lado === 'ed' ? [video, esta, video] : m.lado === 'd' ? [esta, video] : [antes, esta]
  const [ca, cb] = [partes[0].src, partes[1].src]
  const titulo = m.junta ? 'Transição entre as mídias' : m.lado === 'e' ? 'Transição de entrada' : m.lado === 'd' ? 'Transição de saída' : 'Transição de entrada e saída'
  const quadros = atual?.quadros ?? TRANSICAO_PADRAO
  const W = 484
  const x = Math.min(Math.max(8, m.x - W / 2), innerWidth - W - 8)
  const cartao = (tipo: TipoTransicao | null, nome: string, dica: string) => {
    const on = tipo ? atual?.tipo === tipo : atual === undefined
    return (
      <button key={nome} type="button" role="radio" aria-checked={on} className={'trcartao' + (on ? ' on' : '')} onClick={() => escolhe(tipo && { tipo, quadros })}>
        <AnimTransicao tipo={tipo} a={ca} b={cb} />
        <b>{nome}</b>
        <small>{dica}</small>
      </button>
    )
  }
  return createPortal(
    <div ref={ref} className="trpainel pr-local" role="dialog" aria-label={titulo} style={{ left: x, top: m.y, width: W }}>
      <div className="trtopo">
        <b>{titulo}</b>
        <BotaoFechar aoClicar={fechar} />
      </div>
      <Passagem partes={partes} trs={m.lado === 'ed' ? [v.tr?.e, v.tr?.d] : [v.tr?.[m.lado]]} />
      <div className="trcartoes" role="radiogroup" aria-label="Tipo de transição">
        {TRANSICOES.map((t) => cartao(t.id, t.nome, t.dica))}
        {cartao(null, 'Nenhuma', 'Corte seco')}
      </div>
      {atual === null && <p className="trnota">A entrada e a saída estão diferentes: escolher aqui deixa as duas iguais.</p>}
      <div className="trdura">
        <Regua
          d="M12 7.5V12l3 2M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17"
          nome="Duração"
          txt={fmtDurTr(quadros)}
          v={quadros}
          min={Q_MIN}
          max={Q_MAX}
          step={1}
          disabled={!atual}
          mudar={(q) => atual && escolhe({ ...atual, quadros: q })}
        />
        {TRANSICAO_DURACOES.map((q) => (
          <button key={q} type="button" disabled={!atual} aria-pressed={atual?.quadros === q} className={atual?.quadros === q ? 'on' : ''} onClick={() => atual && escolhe({ ...atual, quadros: q })}>
            {fmtDurTr(q)}
          </button>
        ))}
      </div>
      <footer className="trpe">
        <button type="button" className="trremover" disabled={!atual && atual !== null} onClick={() => escolhe(null)}>
          <Traco d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
          Remover transição
        </button>
        <button type="button" className="trok" onClick={fechar}>
          Pronto
        </button>
      </footer>
    </div>,
    document.body,
  )
}

export const IconeTransicao = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <rect x="3.5" y="5.5" width="17" height="13" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
    <path d="M12 5.5h6.5a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H12z" fill="currentColor" opacity=".55" />
    <path d="M8 5.5v13M12 5.5v13" stroke="currentColor" strokeWidth="1.2" opacity=".6" />
  </svg>
)
