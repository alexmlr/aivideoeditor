// O pedido de "Crie o template": quais imagens das referências vão para a IA e como elas são descritas, e um template pronto como ponto de
// partida das variações dele. O que a pessoa escolheu está em direcaoKit.ts.
import type { FichaKit } from './kits'
import type { CorMedida } from './paleta'

/** Um arquivo que a pessoa enviou, já lido no computador dela. */
export interface Referencia {
  nome: string
  video: boolean
  /** A miniatura (também a capa do template). */
  capa: string
  /** Ele mesmo ou, num vídeo, momentos dele: JPEG em base64. */
  imagens: string[]
  cores: CorMedida[]
}
/** Quantos arquivos ela pode enviar e quantas imagens vão para a IA. */
export const MAX_REFS = 6
export const MAX_IMAGENS_REF = 6

/** Alguns momentos do vídeo: um só é o do meio; dois, o primeiro e o último. */
const momentos = (xs: string[], n: number) => (n >= xs.length ? xs : n === 1 ? [xs[Math.floor(xs.length / 2)]] : [...xs.slice(0, n - 1), xs[xs.length - 1]])

/** Quantas imagens vão de cada arquivo: uma de cada primeiro e, sobrando lugar, mais momentos dos vídeos. */
export function quantasDeCada(refs: readonly Referencia[]): number[] {
  let livre = MAX_IMAGENS_REF
  const n = refs.map((r) => (r.imagens.length && livre > 0 ? (livre--, 1) : 0))
  for (let i = 0, parados = 0; livre > 0 && parados < refs.length; i = (i + 1) % refs.length) {
    if (n[i] && n[i] < refs[i].imagens.length) {
      n[i]++
      livre--
      parados = 0
    } else parados++
  }
  return n
}
/** O que vai de cada arquivo, por escrito também. */
export function imagensDasRefs(refs: readonly Referencia[]): { imagens: string[]; sobre: string; cores: string } {
  const quantas = quantasDeCada(refs)
  const usa = refs.filter((_, i) => quantas[i])
  const n = quantas.filter(Boolean)
  let vez = 0
  const nomes = usa.map((_, i) => {
    const de = vez + 1
    vez += n[i]
    return n[i] > 1 ? 'imagens ' + de + ' a ' + vez : 'imagem ' + de
  })
  const cor = (cs: CorMedida[]) => cs.map((c) => c.cor + ' ' + (c.parte * 100).toFixed(c.parte < 0.1 ? 1 : 0) + '%').join(', ')
  return {
    imagens: usa.flatMap((r, i) => momentos(r.imagens, n[i])),
    sobre: usa.map((r, i) => nomes[i][0].toUpperCase() + nomes[i].slice(1) + ': ' + (r.video ? (n[i] > 1 ? 'momentos de um mesmo vídeo.' : 'um momento de um vídeo.') : 'uma peça gráfica.')).join(' '),
    // (de uma só, a lista é dela; de várias, cada uma com a sua)
    cores: usa.length === 1 ? cor(usa[0].cores) : usa.map((r, i) => nomes[i] + ': ' + cor(r.cores.slice(0, 6))).join('; '),
  }
}

/** De onde ele veio, para mostrar: "arte.png" ou "arte.png e mais 2". */
export const deOnde = (refs: readonly Pick<Referencia, 'nome'>[]) =>
  !refs.length ? 'suas escolhas' : refs[0].nome + (refs.length > 1 ? ' e mais ' + (refs.length - 1) : '')

/** A ficha de um template no formato em que a IA devolve um: o ponto de partida das variações. */
export function fichaParaIA(k: FichaKit): Record<string, unknown> {
  const { id: _i, n, desc, de: _d, capa: _c, grupo: _g, ...resto } = k
  return { nome: n, descricao: desc, ...resto }
}

/** Um nome que ainda não existe: o segundo "Feira" vira "Feira 2". */
export function nomeLivre(n: string, usados: readonly string[]): string {
  const tem = new Set(usados.map((u) => u.toLocaleLowerCase('pt-BR')))
  let x = n
  for (let i = 2; tem.has(x.toLocaleLowerCase('pt-BR')); i++) x = n.slice(0, 25) + ' ' + i
  return x
}
