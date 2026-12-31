// As cores da abertura (e do encerramento): quais são, qual delas pinta o ponto em que a pessoa clicou, a que está aberta para trocar e a que o mouse
// aponta. Quem mostra é JanelaCor.tsx (todas à vista e a janelinha de uma), PainelCores.tsx (as paletas) e vinhetaNaTela.ts (na prévia).
import { create } from 'zustand'
import { temDetalhe } from '../core/arteAbertura'
import type { Lugar } from '../core/escrito'
import { contraste, mistura, terceiraCor } from '../core/kits'
import type { LadoVinheta, ModeloVinheta, Vinheta } from '../core/vinheta'
import { versaoFontes } from './fontesMo'
import { guardadas } from './guardadas'
import { corDaArea, corDeProva, corEm, distancia, mapear, type MapaCores } from './mapaCores'
import { coresDoFundo, desenharVinheta, modeloDe } from './vinhetaDesenho'
import { terceira } from './vinhetaBase'
import { imagensDo } from './vinhetaPrevia'

export type Cores = Pick<ModeloVinheta, 'c1' | 'c2' | 'c3' | 'cf' | 'ct'>
export const VAGAS = [
  ['c1', 'Primária', 'Cor primária'],
  ['c2', 'Secundária', 'Cor secundária'],
  ['c3', 'Terciária', 'Cor terciária'],
  ['cf', 'Fundo', 'Cor do fundo'],
  ['ct', 'Texto', 'Cor do texto'],
] as const
export type Vaga = (typeof VAGAS)[number][0]
export const nomeDaVaga = (k: Vaga) => VAGAS.find((x) => x[0] === k)![2]

/** As cores como elas aparecem no desenho: por cima de uma foto (ou do vídeo da pessoa), o texto automático é claro. */
export const asCores = ({ modelo: m, midia }: Pick<Vinheta, 'modelo' | 'midia'>): Record<Vaga, string> => {
  const M = modeloDe(m)
  const { cf, ct } = coresDoFundo(M, m)
  return { c1: m.c1, c2: m.c2, c3: m.c3 ?? m.arte?.kit.cores.extra ?? terceira(m), cf, ct: m.ct ?? (midia || (m.foto && !M.emoldura) ? '#ffffff' : ct) }
}
/** As que se trocam: num vídeo da pessoa com o título por cima, não há fundo nem detalhes para pintar, e nem toda arte tem detalhes. */
export const vagasDe = ({ modelo: { arte }, midia }: Pick<Vinheta, 'modelo' | 'midia'>) =>
  VAGAS.filter(([k]) => (k === 'cf' ? !midia : k !== 'c3' || (!midia && (!arte || temDetalhe(arte)))))
/** Uma paleta nesta abertura. Nas feitas da arte da pessoa, a terciária que sumiria no fundo dá lugar à primária mais clara ou mais escura. */
export function daPaleta(m: Pick<ModeloVinheta, 'id' | 'arte'>, { c1, c2, c3, cf, ct }: Cores): Cores {
  const terc = terceiraCor([c1, c2, c3])
  if (!m.arte) return { c1, c2, c3: terc, cf, ct }
  const fundo = coresDoFundo(modeloDe(m), { c1, c2, cf }).cf
  const le = [terc, mistura(c1, '#ffffff', 0.5)].find((c) => contraste(c, fundo) >= 1.7)
  return { c1, c2, c3: le ?? mistura(c1, '#000000', 0.4), cf, ct }
}

// ---------- qual delas pinta cada ponto ----------
const MAIOR = 384
let folha: CanvasRenderingContext2D | null = null
function pontos(v: Vinheta, x: number, w: number, h: number, cores: Cores): Uint8ClampedArray {
  folha ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  folha.canvas.width = w
  folha.canvas.height = h
  desenharVinheta(folha, w, h, x, { ...v, modelo: { ...v.modelo, ...cores } }, imagensDo(v))
  return folha.getImageData(0, 0, w, h).data
}
const mapas = guardadas<MapaCores>(3)
const depende = (v: Vinheta, x: number, Q: { w: number }) => {
  const img = imagensDo(v)
  return [v.modelo, !!v.midia, v.dur, Math.round(x * 1000), Q.w, [img.logo, img.foto].map((i) => !!i?.complete && !!i.naturalWidth).join(), versaoFontes.v]
}
/** O mapa deste instante já está feito: perguntar por um ponto não custa nada. */
export const temMapa = (v: Vinheta, x: number, Q: { w: number }) => mapas.tem(depende(v, x, Q))
/** O mapa das cores da vinheta, x s depois de ela começar (os números são os das `vagasDe` dela). */
export function mapaDe(v: Vinheta, x: number, Q: { w: number; h: number }): MapaCores {
  return mapas(depende(v, x, Q), () => {
    const k = MAIOR / Math.max(Q.w, Q.h)
    const [w, h] = [Math.round(Q.w * k), Math.round(Q.h * k)]
    const q = asCores(v)
    const base = pontos(v, x, w, h, q)
    return mapear(
      w,
      h,
      base,
      vagasDe(v).map(([vaga]) => {
        const p = corDeProva(q[vaga])
        return { d: pontos(v, x, w, h, { ...q, [vaga]: p }), longe: distancia(q[vaga], p) }
      }),
    )
  })
}
const daLista = (v: Vinheta, n: number): Vaga | null => vagasDe(v)[n]?.[0] ?? null
/** A cor do ponto (px do quadro). null = ali não há nenhuma delas. */
export const corNoPonto = (v: Vinheta, x: number, Q: { w: number; h: number }, p: { x: number; y: number }) => daLista(v, corEm(mapaDe(v, x, Q), p.x / Q.w, p.y / Q.h))
/** A cor das letras de um texto que está neste lugar. */
export function corDoTexto(v: Vinheta, x: number, Q: { w: number; h: number }, l: Lugar): Vaga {
  const m = mapaDe(v, x, Q)
  const [a, b] = [m.w / Q.w, m.h / Q.h]
  const fundo = vagasDe(v).findIndex(([k]) => k === 'cf')
  return daLista(v, corDaArea(m, l.x0 * a, l.y0 * b, l.x1 * a, l.y1 * b, [fundo])) ?? 'ct'
}

// ---------- a que está aberta e a que o mouse aponta ----------
/** O que a janelinha não tapa: o botão que a abriu ou a prévia, na altura do clique (px da tela). `x` = o clique: com a prévia na tela toda, ela
 *  fica ao lado dele. */
export interface Ancora {
  x0: number
  y0: number
  x1: number
  y1: number
  x?: number
}
export const useCorDela = create<{ aberta: { lado: LadoVinheta; vaga: Vaga; de: Ancora } | null; aponta: { lado: LadoVinheta; vaga: Vaga } | null }>(() => ({ aberta: null, aponta: null }))
export const abrirCor = (lado: LadoVinheta, vaga: Vaga, de: Ancora) => useCorDela.setState({ aberta: { lado, vaga, de }, aponta: null })
export const fecharCor = () => useCorDela.getState().aberta && useCorDela.setState({ aberta: null, aponta: null })
/** O mouse está em cima desta cor: na prévia, só o que ela pinta continua aceso (null = saiu). */
export function apontarCor(lado: LadoVinheta, vaga: Vaga | null) {
  const { aponta } = useCorDela.getState()
  if (aponta?.vaga === vaga && aponta?.lado === lado) return
  if (vaga || aponta) useCorDela.setState({ aponta: vaga && { lado, vaga } })
}
