// O vídeo pronto, com tudo no lugar dele: é o que a prévia da Finalização mostra (tocadorFinal.ts) e o que a exportação desenha. Um clipe
// (Reels e Shorts) é um pedaço dele num quadro em pé: a câmera vista pela janela que segue o rosto, as mídias, os motions e a legenda no
// lugar que têm na tela em pé, e o gancho no alto.
import { caixaNaJanela, enqEmPe, enqNaJanela, janelaEm, recortar, type AjustesClipe, type Clipe, type Enq, type LugarNoClipe, type PassoJanela, type Tamanho } from '../core/clipes'
import type { Motion } from '../core/motion'
import type { Intervalo } from '../core/tipos'
import { src2ed } from '../core/trechos'
import type { Vinheta } from '../core/vinheta'
import { trechosDaGravacao, trechosDoVideo } from './agora'
import { janelaDoClipe } from './clipes'
import { legendaDaDub } from './dubEstado'
import { quadroFinal } from './enquadramento'
import { falasDaGravacao } from './falasVideo'
import { prepararGancho, tempoGancho, type Gancho } from './gancho'
import { aplicarJuntas, midiasPorCamada, type Ativo, type Rabo } from './juntas'
import { planejarLegenda, prepararLegenda, type LegendaPronta, type PlanoLeg } from './legendaDesenho'
import { LARG_MIN, largLegenda, tamanhoLegenda, useLegendas, type CfgLeg } from './legendas'
import { soEmArquivo, traducaoDoVideo } from './legendasIdiomas'
import { prepararFontesMo, quadroMo } from './motionDesenho'
import { juntarCaixas, type Caixa } from './motionLugar'
import { janelasDosMotions } from './motionPrevia'
import { cabecasNoTempo, olharRostos } from './rostos'
import { ehVertical, useEditor, type FonteVideo } from './store'
import { situarNoIdioma, vinhetasNoIdioma } from './telaTraduzida'

const EM_PE: Tamanho = { w: 1080, h: 1920 }

export interface MotionNaCena {
  id: string
  m: Motion
  /** Quando ele entra (s da cena). */
  inicio: number
}
export interface CenaPronta {
  fontes: FonteVideo[]
  ranges: Intervalo[]
  edDur: number
  /** O quadro do vídeo (px). */
  Q: Tamanho
  /** O enquadramento da parte k no instante x (s da cena). Sem isto, o da parte. */
  enqEm?: (k: number, x: number) => Enq
  motions: MotionNaCena[]
  /** A abertura e o encerramento. */
  vinhetas: Vinheta[]
  legenda: LegendaPronta | null
  gancho: Gancho | null
  /** Num vídeo curto: os lugares que a pessoa escolheu e que já estão nesta cena. */
  ajustes?: AjustesClipe
}
export interface MidiasNaCena {
  camadas: Ativo[][]
  rabos: Rabo[][]
}

// ---------- o vídeo inteiro ----------

/** As legendas do vídeo (null = não há o que escrever). dub = as do que a voz dublada diz. */
export async function legendaDoVideo(dub?: string | null): Promise<PlanoLeg | null> {
  const trad = dub ? legendaDaDub(dub) : traducaoDoVideo()
  if (soEmArquivo(dub ?? trad?.id)) return null
  const video = trechosDoVideo()
  const { items, fontes, ranges, edDur } = video
  const vertical = ehVertical(fontes)
  const { w: W, h: H } = quadroFinal(vertical)
  const motions = useEditor.getState().motions.map((m) => situarNoIdioma(m, video, dub))
  await prepararFontesMo(motions)
  const p = await planejarLegenda({
    items, fontes, W, H, ranges, edDur, trad,
    cfg: useLegendas.getState(),
    motions: janelasDosMotions(motions, { ranges, edDur }, quadroMo(vertical)),
  })
  return p.passos.some((x) => x.b >= 0) ? p : null
}
const prontaDe = async (p: PlanoLeg | null) => p && (await prepararLegenda(p))

export const midiasDoVideo = (): MidiasNaCena => aplicarJuntas(midiasPorCamada(trechosDoVideo()))
/** O vídeo como ele sai. dub = com a voz dublada neste idioma (sem ela, a gravada). */
export async function videoPronto({ legendas, dub }: { legendas: boolean; dub?: string | null }): Promise<CenaPronta> {
  const video = trechosDoVideo()
  const { fontes, ranges, edDur } = video
  const motions = useEditor.getState().motions.map((m) => situarNoIdioma(m, video, dub))
  const vinhetas = vinhetasNoIdioma(dub)
  await prepararFontesMo(motions)
  return {
    fontes, ranges, edDur, Q: quadroFinal(ehVertical(fontes)), vinhetas,
    motions: motions.map((m) => ({ id: m.id, m, inicio: src2ed(ranges, edDur, m.srcT) })),
    legenda: legendas ? await prontaDe(await legendaDoVideo(dub)) : null,
    gancho: null,
  }
}

// ---------- um clipe ----------

/** A legenda no vídeo em pé: a de um vídeo deitado fica no meio, maior e acima dos botões do aplicativo. em = onde a pessoa a deixou. */
export function cfgDoClipe(cfg: CfgLeg, deitado: boolean, em?: LugarNoClipe): CfgLeg {
  const base = deitado ? { ...cfg, x: 50, y: 70, larg: null, tam: Math.min(200, Math.round(cfg.tam * (cfg.estilo === 'palavra' || cfg.estilo === 'letra' ? 1.15 : 1.35))) } : cfg
  if (!em) return base
  // (fora do meio, a linha encurta: ela nunca é cortada na beirada)
  const cabe = Math.max(LARG_MIN, Math.round(200 * Math.min(em.x, 1 - em.x)) - 4)
  const posta = { ...base, x: em.x * 100, tam: Math.round(base.tam * em.s), larg: Math.min(largLegenda(base, true), cabe) }
  const meia = Math.min(48, tamanhoLegenda(posta, true).h / 2 + 1)
  return { ...posta, y: Math.max(meia, Math.min(100 - meia, em.y * 100)) }
}
/** Um motion que entra em cima da hora de acabar não chega a ser lido; o que vem de antes do começo já entra pela metade. */
const NO_FIM = 0.8
const ANTES = 0.25
/** Os motions que aparecem num pedaço do vídeo, e quando cada um entra nele (s). */
export function motionsDoClipe([x0, x1]: [number, number]): { m: Motion; inicio: number }[] {
  const { ranges, edDur } = trechosDaGravacao()
  return useEditor
    .getState()
    .motions.map((m) => ({ m, inicio: src2ed(ranges, edDur, m.srcT) - x0 }))
    .filter(({ inicio }) => inicio >= -ANTES && inicio <= x1 - x0 - NO_FIM)
}

/** Onde uma caixa do quadro aparece na janela, nestes instantes (px do vídeo em pé). */
function naJanela(cs: Caixa[], xs: number[], passos: PassoJanela[], Q: Tamanho): Caixa[] {
  return juntarCaixas(cs.flatMap((c) => xs.map((x) => caixaNaJanela(c, janelaEm(passos, x), Q, EM_PE)).filter((r) => r.x1 - r.x0 > 2)))
}

/** O que um clipe tem de diferente do vídeo. */
export interface JeitoClipe {
  seguir: boolean
  legendas: boolean
  gancho: boolean
}
/** O clipe como um vídeo à parte. lim = onde ele está no vídeo sem a abertura (s). */
export async function clipePronto(c: Pick<Clipe, 'gancho' | 'ajustes'>, lim: [number, number], jeito: JeitoClipe): Promise<CenaPronta> {
  const grav = trechosDaGravacao()
  const { items, fontes } = grav
  const [x0, x1] = lim
  const { ranges, edDur } = recortar(grav.ranges, x0, x1)
  const Q = quadroFinal(ehVertical(fontes))
  const deitado = Q.w > Q.h
  const passos = await janelaDoClipe(lim, jeito.seguir)
  const mexidos = c.ajustes?.motions
  const dele = motionsDoClipe(lim).flatMap(({ m, inicio }) => {
    const a = mexidos?.[m.id]
    return a?.fora ? [] : [{ m: a?.campos ? { ...m, campos: a.campos } : m, inicio }]
  })
  await Promise.all([prepararFontesMo(dele.map((x) => situarNoIdioma(x.m, grav))), olharRostos(dele.map((x) => x.m), grav)])
  const naCena: MotionNaCena[] = dele.map(({ m, inicio }) => {
    const s = situarNoIdioma(m, grav)
    const xf = mexidos?.[m.id]?.xf
    if (!deitado) return { id: m.id, m: xf ? { ...s, xf } : s, inicio }
    // (o lugar escolhido no vídeo deitado não existe na tela em pé: ele volta para o do tipo, longe do rosto)
    const rostos = naJanela(s.rostos ?? [], [inicio, inicio + m.dur / 2, inicio + m.dur], passos, Q)
    return { id: m.id, m: { ...s, xf, lugar: undefined, rostos }, inicio }
  })
  const cfg = cfgDoClipe(useLegendas.getState(), deitado, c.ajustes?.legenda)
  let plano: PlanoLeg | null = null
  const trad = traducaoDoVideo()
  if (jeito.legendas && !soEmArquivo(trad?.id)) {
    const janelas = janelasDosMotions(naCena.map((x) => x.m), grav, EM_PE).map((j) => ({ ...j, de: j.de - x0, ate: j.ate - x0 }))
    // (só as falas dele: a legenda fica na tela até a palavra seguinte, e a da fala de antes apareceria no primeiro instante)
    const dele = new Set(falasDaGravacao().filter((f) => f.w1 > x0 + 0.05 && f.w0 < x1 - 0.05).map((f) => f.uid))
    plano = await planejarLegenda({ items: items.filter((it) => 'uid' in it && dele.has(it.uid)), fontes, trad, cfg, W: EM_PE.w, H: EM_PE.h, ranges, edDur, motions: janelas })
    if (!plano.passos.some((x) => x.b >= 0)) plano = null
  }
  let gancho: Gancho | null = null
  const ate = jeito.gancho && c.gancho.trim() ? tempoGancho(edDur, naCena) : 0
  if (ate) {
    const xs = [0.05, 0.25, 0.5, 0.75, 0.95].map((u) => u * ate)
    const cabecas = await cabecasNoTempo({ fontes, ranges, edDur }, xs)
    const rostos = juntarCaixas(cabecas.flatMap((cs, i) => naJanela(cs, [xs[i]], passos, Q)))
    // (com a legenda levada para o alto, ele fica embaixo dela)
    const pe = plano && cfg.y > 45 ? ((cfg.y - tamanhoLegenda(cfg, true).h / 2) / 100) * EM_PE.h : EM_PE.h * 0.8
    gancho = await prepararGancho(c.gancho, { W: EM_PE.w, H: EM_PE.h, ate, rostos, pe, fonte: cfg.fonte === 'roboto' ? 'montserrat' : cfg.fonte, em: c.ajustes?.gancho })
  }
  return {
    fontes, ranges, edDur, Q: EM_PE,
    enqEm: deitado
      ? (k, x) => {
          const f = fontes[k]
          return enqNaJanela(f.enq, f.w || Q.w, f.h || Q.h, janelaEm(passos, x), Q, EM_PE)
        }
      : undefined,
    motions: naCena,
    vinhetas: [],
    legenda: await prontaDe(plano),
    gancho,
    ajustes: c.ajustes,
  }
}

/** O enquadramento de uma mídia do vídeo no clipe dele. */
export function enqDaMidia(e: Enq | undefined, w: number | undefined, h: number | undefined): Enq | undefined {
  const Q = quadroFinal(ehVertical(useEditor.getState().fontes))
  return Q.w <= Q.h || !e || !w || !h ? e : enqEmPe(e, w, h, Q, EM_PE)
}
/** As mídias que aparecem no clipe, no tempo dele. */
export function midiasDoClipe([x0, x1]: [number, number]): MidiasNaCena {
  return aplicarJuntas(
    midiasPorCamada(trechosDaGravacao()).map((l) =>
      l.flatMap(({ v, rg: [a, b], uid }): Ativo[] => (b <= x0 || a >= x1 ? [] : [{ uid, rg: [a - x0, b - x0], v: { ...v, enq: enqDaMidia(v.enq, v.w, v.h) } }])),
    ),
  )
}
