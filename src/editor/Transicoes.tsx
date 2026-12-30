// As transições das mídias: o marcador de cada ponta (ou do encontro de duas), que aparece na linha do tempo, e o editor delas, na aba Controle de
// Efeitos (AbaEfeitos.tsx), com as prévias animadas e a duração. É o mesmo dado: v.tr do insert.
import type { CSSProperties } from 'react'
import { create } from 'zustand'
import { insDe, insRange, quadrosEmS, slideDx, slideFora, zoomEfeito, TRANSICAO_DURACOES, TRANSICAO_PADRAO, type TipoTransicao, type Transicao } from '../core/inserts'
import { src2ed } from '../core/trechos'
import type { Fala, ItemRoteiro } from '../core/tipos'
import { trechosAgora } from './agora'
import { definirTransicao, insertAtual, insRotulo, type Insert } from './buscaInserts'
import { controlarTransicao, useControle, useTransicaoAberta, type LadoTr } from './controle'
import type { RefMidia } from './insercaoPool'
import { JUNTA } from './juntas'
import { Escolha, Regua } from './PecasMeio'
import { useEditor } from './store'
import './transicoes.css'

export const TRANSICOES: { id: TipoTransicao; nome: string; dica: string }[] = [
  { id: 'dissolve', nome: 'Dissolução Cruzada', dica: 'Uma vira a outra' },
  { id: 'slide', nome: 'Slide para a direita', dica: 'Entra deslizando' },
]
/** "0,2s" */
export const fmtDurTr = (q: number) => quadrosEmS(q).toFixed(1).replace('.', ',') + 's'
/** "Dissolução Cruzada · 0,2s" */
export const nomeTransicao = (t: Transicao) => (TRANSICOES.find((x) => x.id === t.tipo)?.nome || t.tipo) + ' · ' + fmtDurTr(t.quadros)

type Lado = 'e' | 'd'

/**
 * Topo de um menu que abre acima do ponto y (o ponteiro): a borda de baixo fica logo acima dele. Sem espaço em cima,
 * abre embaixo do ponto (e nunca passa da tela).
 */
export function topoAcima(y: number, h: number, folga = 32): number {
  const cima = y - h - folga
  if (cima >= 8) return cima
  return Math.max(8, Math.min(y + folga, innerHeight - h - 8))
}

/** Opacidade da mídia no instante x do vídeo editado, com as transições dela; rg = o trecho dela, também no vídeo editado. */
export function alfaTransicao(v: Insert, x: number, rg: [number, number]): number {
  const tr = v.tr
  if (!tr) return 1
  let a = 1
  if (tr.e && tr.e.tipo !== 'slide') a = Math.min(a, (x - rg[0]) / quadrosEmS(tr.e.quadros))
  if (tr.d && tr.d.tipo !== 'slide') a = Math.min(a, (rg[1] - x) / quadrosEmS(tr.d.quadros))
  return Math.max(0, Math.min(1, a))
}

/** Zoom lento da mídia agora (multiplica o zoom do enquadramento): o quanto da mídia já passou. */
export const zoomAgora = (v: Insert, x: number, [a, b]: [number, number]): number => (v.ef ? zoomEfeito(v.ef, b > a ? (x - a) / (b - a) : 0) : 1)

/** Slide para a direita: quanto o centro da mídia anda agora (em frações da largura do quadro); qa = largura/altura do quadro. */
export function deslocTransicao(v: Insert, x: number, rg: [number, number], qa = 16 / 9): number {
  const tr = v.tr
  if (!tr || (tr.e?.tipo !== 'slide' && tr.d?.tipo !== 'slide')) return 0
  const q = v.enq || { z: 1, ox: 0, oy: 0 }
  const lw = q.z * Math.max(1, (v.w || 16) / (v.h || 9) / qa)
  const pE = tr.e?.tipo === 'slide' ? (x - rg[0]) / quadrosEmS(tr.e.quadros) : null
  const pD = tr.d?.tipo === 'slide' ? (rg[1] - x) / quadrosEmS(tr.d.quadros) : null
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

/**
 * A transição de uma ponta da mídia. No encontro de duas coladas ela é uma só, e mora na entrada da de depois: uma que estava na saída da de antes
 * passa para lá quando é mudada. vizinha = a mídia do outro lado do encontro.
 */
function ponta({ uid, camada }: RefMidia, lado: Lado) {
  const { antes, depois } = coladas({ uid, camada })
  const [dona, outra] = lado === 'e' ? [uid, antes] : [depois, uid]
  return {
    vizinha: lado === 'e' ? antes : depois,
    tr: (dona != null ? insertAtual(dona, camada)?.tr?.e : undefined) ?? (outra != null ? insertAtual(outra, camada)?.tr?.d : undefined),
    por(t: Transicao | null) {
      if (dona != null) definirTransicao(dona, 'e', t, camada)
      if (outra != null && (dona == null || insertAtual(outra, camada)?.tr?.d)) definirTransicao(outra, 'd', dona == null ? t : null, camada)
    },
  }
}

/**
 * Losango da transição numa borda: aparece com o mouse em cima da mídia (ou sempre, se já tem transição ali); clique
 * abre a transição no Controle de Efeitos. A borda em si é a alça de mudar o tamanho.
 */
export function Losango({ b, camada, style }: { b: Borda; camada: number; style: CSSProperties }) {
  const hov = useHovMidia((s) => !!s && s.camada === camada && b.uids.includes(s.uid))
  const aberto = useTransicaoAberta(b.junta ? b.uids[1] : b.uid, camada, b.junta ? 'e' : b.lado)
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
        // (no encontro de duas, a transição é a entrada da de depois)
        if (b.junta) controlarTransicao(b.uids[1], camada, 'e')
        else controlarTransicao(b.uid, camada, b.lado)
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

/** Duração da transição: de 0,1 s a 2 s (em quadros a 29,97). */
const Q_MIN = 3
const Q_MAX = 60

/** Imagem que representa a mídia no painel; sem ela, um bloco colorido. */
const capaDe = (v?: Insert): string | null => v?.thumb || (v && !v.isVideo && v.url) || null

/** As mídias da mesma camada coladas nesta: a que termina onde ela começa e a que começa onde ela termina (uid). */
function coladas({ uid, camada }: RefMidia): { antes?: number; depois?: number } {
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  const faixa = (it: ItemRoteiro) => (it.type === 'row' ? insRange(it, fontes, fps, camada)?.map((T) => src2ed(ranges, edDur, T)) : undefined)
  const it = items.find((x) => x.uid === uid)
  const f = it && faixa(it)
  if (!f) return {}
  const r: { antes?: number; depois?: number } = {}
  for (const x of items) {
    const g = x !== it && faixa(x)
    if (!g) continue
    if (Math.abs(g[1] - f[0]) < JUNTA) r.antes = x.uid
    if (Math.abs(g[0] - f[1]) < JUNTA) r.depois = x.uid
  }
  return r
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

const LADOS: [LadoTr, string, string][] = [
  ['ed', 'Entrada e saída', 'A mesma transição nas duas pontas'],
  ['e', 'Entrada', 'Como a mídia aparece'],
  ['d', 'Saída', 'Como a mídia some'],
]

/** O editor da transição das mídias escolhidas: a ponta, a passagem desenhada, os tipos com a prévia animada e a duração. */
export function EditorTransicao({ alvos, ver }: { alvos: RefMidia[]; /** Toca a passagem na prévia. */ ver: (lado: LadoTr) => void }) {
  const lado = useControle((s) => s.lado)
  const { uid, camada } = alvos[0]
  const v = insertAtual(uid, camada)
  if (!v || v.kind === 'ap') return null
  const so = alvos.length === 1
  const pontas = alvos.flatMap((r) => (lado === 'ed' ? (['e', 'd'] as const) : [lado]).map((l) => ponta(r, l)))
  // undefined = corte seco; null = as pontas (ou as mídias) estão diferentes
  const uma = pontas[0].tr
  const atual = pontas.every(({ tr }) => tr?.tipo === uma?.tipo && tr?.quadros === uma?.quadros) ? uma : null
  const escolhe = (t: Transicao | null) => pontas.forEach((p) => p.por(t))
  // quem aparece na passagem: a mídia e, de cada lado, a que está colada nela ou o vídeo
  const lateral = (x: Insert, topo?: boolean): Lateral => ({ src: capaDe(x), nome: insRotulo(x), topo })
  const doLado = (u?: number): Lateral => {
    const x = u != null && so ? insertAtual(u, camada) : null
    return x ? lateral(x) : { src: useEditor.getState().fontes[0]?.thumb || null, nome: 'Vídeo' }
  }
  const esta = lateral(v, true)
  const partes = lado === 'ed' ? [doLado(pontas[0].vizinha), esta, doLado(pontas[1].vizinha)] : lado === 'd' ? [esta, doLado(pontas[0].vizinha)] : [doLado(pontas[0].vizinha), esta]
  const quadros = atual?.quadros ?? TRANSICAO_PADRAO
  const cartao = (tipo: TipoTransicao | null, nome: string, dica: string) => {
    const on = tipo ? atual?.tipo === tipo : atual === undefined
    return (
      <button key={nome} type="button" role="radio" aria-checked={on} className={'trcartao' + (on ? ' on' : '')} onClick={() => (escolhe(tipo && { tipo, quadros }), tipo && requestAnimationFrame(() => ver(lado)))}>
        <AnimTransicao tipo={tipo} a={partes[0].src} b={partes[1].src} />
        <b>{nome}</b>
        <small>{dica}</small>
      </button>
    )
  }
  return (
    <div className="cetr">
      <Escolha rotulo="Em que ponta" atual={lado} escolher={(lado) => useControle.setState({ lado })} opcoes={LADOS.map(([id, n, dica]) => ({ id, n, dica, peso: id === 'ed' ? 1.4 : 1 }))} />
      <Passagem partes={partes} trs={partes.slice(1).map((_, i) => (so ? pontas[i].tr : (atual ?? undefined)))} />
      <div className="trcartoes" role="radiogroup" aria-label="Tipo de transição">
        {TRANSICOES.map((t) => cartao(t.id, t.nome, t.dica))}
        {cartao(null, 'Nenhuma', 'Corte seco')}
      </div>
      {atual === null && <p className="trnota">{so ? 'A entrada e a saída estão diferentes: escolher aqui deixa as duas iguais.' : 'Elas estão diferentes: escolher aqui deixa todas iguais.'}</p>}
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
          onPointerUp={() => atual && ver(lado)}
        />
        {TRANSICAO_DURACOES.map((q) => (
          <button key={q} type="button" disabled={!atual} aria-pressed={atual?.quadros === q} className={atual?.quadros === q ? 'on' : ''} onClick={() => atual && (escolhe({ ...atual, quadros: q }), requestAnimationFrame(() => ver(lado)))}>
            {fmtDurTr(q)}
          </button>
        ))}
      </div>
    </div>
  )
}
