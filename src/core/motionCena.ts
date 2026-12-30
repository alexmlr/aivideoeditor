// Os momentos de impacto: motions de tela cheia em que a imagem de quem fala também entra em cena (numa moldura, num celular, numa página
// de jornal…), com o fundo do template e elementos animados. Aqui ficam o que cada um é, como preencher os textos dele a partir da fala
// e o que a IA precisa saber para achar esses momentos no vídeo. O desenho está em src/editor/motionCenas*.ts.
import type { Campos, MetaTpl } from './motion'

export const CENA_IDS = ['xq', 'xd', 'xz', 'xp', 'xc', 'xw', 'xm', 'xv', 'xr', 'xh', 'xn', 'xl', 'xg', 'xj', 'xk', 'xo', 'xi', 'xy'] as const
export type CenaId = (typeof CENA_IDS)[number]
export const ehCena = (k: unknown): k is CenaId => (CENA_IDS as readonly unknown[]).includes(k)

type Dados = Omit<MetaTpl, 'cheia' | 'cena' | 'vivo'>
const DADOS: Record<CenaId, Dados> = {
  xq: {
    n: 'Quadro com manchete', uso: 'A imagem numa moldura e a ideia ao lado', dur: 5, campos: [['rotulo', 'Rótulo'], ['titulo', 'Título'], ['texto', 'Texto', true]],
    demo: { rotulo: 'O segredo', titulo: 'Ninguém compra o que *não entende*', texto: 'Explique em uma frase.' },
  },
  xn: { n: 'Número gigante', uso: 'O dado que surpreende, contando na tela', dur: 4.5, campos: [['numero', 'Número'], ['legenda', 'Legenda']], demo: { numero: '87%', legenda: 'desistem nos primeiros segundos' } },
  xz: { n: 'Zoom de impacto', uso: 'O rosto de perto, com a palavra enorme', dur: 3, campos: [['texto', 'Palavra ou frase curta']], demo: { texto: 'Pare agora' } },
  xp: { n: 'Palavra gigante', uso: 'Uma palavra que passa por trás e pela frente', dur: 4, campos: [['texto', 'Palavra'], ['legenda', 'Legenda']], demo: { texto: 'Atenção', legenda: 'é o que todo mundo disputa' } },
  xd: {
    n: 'Tela dividida', uso: 'A imagem de um lado, a lista do outro', dur: 6, campos: [['titulo', 'Título'], ['itens', 'Itens (um por linha)', true]],
    demo: { titulo: 'O que muda tudo', itens: 'Uma ideia por vídeo\nGancho na abertura\nCorte sem pausa' },
  },
  xi: { n: 'Frase de efeito', uso: 'A frase que fica, com quem a disse', dur: 5.5, campos: [['texto', 'Frase', true], ['nome', 'Quem disse']], demo: { texto: 'Quem fala com todo mundo não fala com *ninguém*.', nome: 'Ana Souza' } },
  xh: {
    n: 'Holofote', uso: 'Tudo escurece em volta do rosto', dur: 5, campos: [['titulo', 'Título'], ['texto', 'Texto', true]],
    demo: { titulo: 'Preste atenção nisso', texto: 'É aqui que a maioria erra.' },
  },
  xk: { n: 'Cinema', uso: 'Barras de cinema e título que abre', dur: 5, campos: [['titulo', 'Título'], ['subtitulo', 'Subtítulo']], demo: { titulo: 'O dia em que tudo mudou', subtitulo: 'uma história real' } },
  xo: {
    n: 'Mito ou verdade', uso: 'O que se pensa e o que é de fato', dur: 6,
    campos: [['rotulo', 'Rótulo do errado'], ['texto', 'O que se pensa', true], ['rotulo2', 'Rótulo do certo'], ['texto2', 'O que é de fato', true]],
    demo: { rotulo: 'Mito', texto: 'Precisa de câmera cara', rotulo2: 'Verdade', texto2: 'Precisa de luz e de uma boa ideia' },
  },
  xy: {
    n: 'Disparada', uso: 'Crescimento, recorde ou virada', dur: 5, campos: [['titulo', 'Título'], ['numero', 'Número'], ['legenda', 'Legenda']],
    demo: { titulo: 'Em seis meses', numero: '12 mil', legenda: 'novos seguidores' },
  },
  xc: { n: 'Colagem', uso: 'Papéis rasgados, foto com fita e rabiscos', dur: 5, campos: [['rotulo', 'Rótulo'], ['titulo', 'Título']], demo: { rotulo: 'bastidores', titulo: 'Comecei sem saber de nada' } },
  xg: { n: 'Gibi', uso: 'Quadrinho com explosão', dur: 3.5, campos: [['texto', 'Palavra da explosão'], ['titulo', 'Quadro de texto']], demo: { texto: 'Uau!', titulo: 'Ninguém esperava por isso' } },
  xl: { n: 'Letreiro', uso: 'Fitas com a frase correndo', dur: 4, campos: [['texto', 'Frase curta']], demo: { texto: 'Isso muda tudo' } },
  xj: {
    n: 'Primeira página', uso: 'O fato vira manchete de jornal', dur: 5.5, campos: [['rotulo', 'Nome do jornal'], ['titulo', 'Manchete', true], ['texto', 'Linha de apoio', true]],
    demo: { rotulo: 'Notícia', titulo: 'Vídeo simples passa de um milhão', texto: 'Gravado com o celular, em um único dia.' },
  },
  xw: { n: 'Página na internet', uso: 'O navegador, o endereço e um aviso', dur: 5, campos: [['titulo', 'Endereço ou busca'], ['texto', 'Aviso']], demo: { titulo: 'como prender a atenção', texto: 'Resposta: os 3 primeiros segundos' } },
  xm: {
    n: 'No celular', uso: 'A imagem no celular, com curtidas subindo', dur: 5, campos: [['titulo', 'Título'], ['texto', 'Texto', true], ['numero', 'Curtidas (número)']],
    demo: { titulo: 'O vídeo que *estourou*', texto: 'Foi o mais simples de todos.', numero: '48 mil' },
  },
  xv: { n: 'TV antiga', uso: 'Lembrança, ou como era antes', dur: 5, campos: [['rotulo', 'Rótulo'], ['titulo', 'Título']], demo: { rotulo: 'Antigamente', titulo: 'Só a TV decidia o que você via' } },
  xr: {
    n: 'Círculo com anéis', uso: 'A imagem num círculo, com anéis que giram', dur: 5, campos: [['titulo', 'Título'], ['texto', 'Texto', true]],
    demo: { titulo: 'O centro de tudo é a *história*', texto: 'O resto só ajuda a contar.' },
  },
}
/** Na ordem da tela: os que servem para quase todo vídeo vêm primeiro. */
export const CENAS_NA_TELA = Object.keys(DADOS) as CenaId[]
export const CENAS_TPL = Object.fromEntries(CENA_IDS.map((k) => [k, { ...DADOS[k], cheia: true, cena: true, vivo: true }])) as Record<CenaId, MetaTpl>
/** Tempo mínimo de cada uma (s). */
export const CENA_DUR_MIN: Record<CenaId, number> = { xq: 4, xd: 4.5, xz: 2.2, xp: 3, xc: 4, xw: 4, xm: 4, xv: 4, xr: 4, xh: 3.5, xn: 3.5, xl: 3, xg: 2.6, xj: 4.5, xk: 3.5, xo: 5, xi: 4, xy: 4 }

/** O texto de apoio de cada cena: ela continua inteira sem ele. */
export const APOIO_CENA: Partial<Record<CenaId, string>> = { xq: 'texto', xw: 'texto', xm: 'texto', xr: 'texto', xh: 'texto', xj: 'texto', xk: 'subtitulo', xp: 'legenda', xn: 'legenda', xy: 'legenda', xi: 'nome' }
/** Uma cena tem força porque é curta. Passa de CENA_ATE só pelos textos que ainda estão sendo ditos, e de CENA_LONGA, só pelos principais (s). */
export const CENA_ATE = 8
export const CENA_LONGA = 11
/** Nem os principais a seguram mais do que isto: ela entra só no fim, já com o que foi dito, e o resto aparece na hora dele (s). */
export const CENA_MAX = 15
/** As que mostram mais de uma coisa, os pontos ou os dois lados: a pessoa pode levar um tempo para chegar à última. */
export const CENA_PARTES: readonly CenaId[] = ['xd', 'xo']

/** Os textos a partir de um pedaço da fala (rascunho na hora e quando a IA não responde). palavra = a palavra-chave dele; num = o número dito. */
export function camposDaCena(tpl: CenaId, limpo: string, o: { bn: string; palavra: string; itens: () => string; num: string; legenda: string; lados: [string, string] }): Campos {
  const ws = limpo.split(/\s+/).filter(Boolean)
  const de = (a: number, b: number) => ws.slice(a, b).join(' ')
  const curta = ws.length <= 4 ? limpo : o.palavra
  switch (tpl) {
    case 'xq':
      return { rotulo: o.bn, titulo: de(0, 8), texto: de(8, 20) }
    case 'xd':
      return { titulo: o.bn || 'Em resumo', itens: o.itens() }
    case 'xz':
    case 'xl':
      return { texto: curta }
    case 'xp':
      return { texto: o.palavra, legenda: ws.length > 1 ? de(0, 7) : '' }
    case 'xc':
    case 'xv':
      return { rotulo: o.bn, titulo: de(0, 9) }
    case 'xw':
      return { titulo: de(0, 6).toLocaleLowerCase('pt-BR'), texto: de(6, 16) }
    case 'xm':
      return { titulo: de(0, 7), texto: de(7, 17), numero: o.num }
    case 'xr':
    case 'xh':
      return { titulo: de(0, 7), texto: de(7, 20) }
    case 'xn':
      return { numero: o.num || '100%', legenda: o.legenda }
    case 'xg':
      return { texto: o.palavra, titulo: ws.length > 1 ? de(0, 7) : '' }
    case 'xj':
      return { rotulo: 'Notícia', titulo: de(0, 10), texto: de(10, 24) }
    case 'xk':
      return { titulo: de(0, 6), subtitulo: de(6, 13) }
    case 'xo':
      return { rotulo: 'Mito', texto: o.lados[0], rotulo2: 'Verdade', texto2: o.lados[1] }
    case 'xi':
      return { texto: limpo.length > 130 ? limpo.slice(0, 130).replace(/\s+\S*$/, '') + '…' : limpo, nome: '' }
    case 'xy':
      return { titulo: o.bn || de(0, 4), numero: o.num || '100%', legenda: o.legenda }
  }
}

// ---------- o que a IA precisa saber ----------
/** Como preencher cada uma. */
export const GUIA_CENA: Record<CenaId, string> = {
  xq: 'a ideia principal do momento: rótulo de 1 a 3 palavras, título de até 7 e, se couber, texto de até 12.',
  xd: 'a fala enumera ou resume pontos um logo depois do outro (se cada um vem com uma explicação comprida, o momento é de outra cena): título de até 4 palavras e de 2 a 4 itens de até 5, um por linha.',
  xz: 'a palavra ou a frase de mais força, com 1 a 3 palavras (ex.: "Pare agora").',
  xp: 'UMA palavra que resume o momento, enorme, e legenda de até 6 palavras (ou vazia).',
  xc: 'uma história, um bastidor ou uma lembrança: rótulo de 1 a 3 palavras e título de até 7.',
  xw: 'algo que se vê ou se procura na internet: título = a busca ou o endereço, até 5 palavras; texto = o aviso que aparece, até 8.',
  xm: 'algo que acontece no celular ou nas redes: título de até 6 palavras, texto de até 9 e numero = o número dito (senão, vazio).',
  xv: 'o passado, a nostalgia ou como era antes: rótulo de 1 a 3 palavras (ex.: "Antigamente") e título de até 7.',
  xr: 'uma ideia central: título de até 6 palavras e texto de até 12.',
  xh: 'um conselho sério, uma pausa ou uma revelação: título de até 6 palavras e texto de até 12.',
  xn: 'o número que impressiona, como foi dito (ex.: "87%", "R$ 12 mil"), e legenda de até 6 palavras.',
  xl: 'um aviso ou um bordão que corre nas fitas, de 1 a 4 palavras.',
  xg: 'uma reação ou uma surpresa: texto de 1 ou 2 palavras (ex.: "Uau!") e título de até 6.',
  xj: 'um fato forte em forma de manchete: rótulo = o nome do jornal, 1 ou 2 palavras (ex.: "Notícia"), título de até 8 e texto de até 14.',
  xk: 'emoção, ou o começo de uma história: título de até 6 palavras e subtítulo de até 6.',
  xo: 'uma crença errada e a certa, ditas uma logo depois da outra: rotulo e rotulo2 de 1 ou 2 palavras (ex.: "Mito" e "Verdade"), texto e texto2 de até 9 palavras cada.',
  xi: 'a frase mais marcante, como foi dita, até 18 palavras; nome = quem a disse, se foi dito (senão, vazio).',
  xy: 'crescimento, recorde ou virada: título de até 4 palavras, numero = o resultado dito e legenda de até 5.',
}
/** De quantos em quantos segundos vale um momento de impacto, no vídeo deitado e no vídeo em pé. */
const CADA_IMPACTO: [number, number] = [45, 14]
export const IMPACTOS_MAX = 12
/** O máximo num vídeo com `falas` falas: um a cada três. */
export const tetoImpactos = (falas: number) => (falas ? Math.min(IMPACTOS_MAX, Math.max(1, Math.floor(falas / 3))) : 0)
/** Quantos cabem num vídeo de `dur` segundos com `falas` falas, já descontando os `tem` que ele tem. (No curtinho, pelo menos um.) */
export const quantosImpactos = (dur: number, falas: number, emPe = false, tem = 0) =>
  Math.max(0, Math.min(tetoImpactos(falas), Math.max(1, Math.round(dur / CADA_IMPACTO[emPe ? 1 : 0]))) - tem)

/** O que a pessoa quer dos momentos de impacto. ids vazio = a IA escolhe entre todas as cenas; n null = quantos couberem. */
export interface GostoImpacto {
  on: boolean
  /** Só eles, sem os outros motions. */
  so: boolean
  ids: CenaId[]
  n: number | null
}
export const SEM_IMPACTO: GostoImpacto = { on: false, so: false, ids: [], n: null }
/** O que estava guardado no navegador, conferido. */
export function gostoImpacto(x: unknown): GostoImpacto {
  const o = (x && typeof x === 'object' ? x : {}) as Partial<Record<keyof GostoImpacto, unknown>>
  const n = Math.round(Number(o.n))
  return { on: o.on === true, so: o.so === true, ids: Array.isArray(o.ids) ? CENAS_NA_TELA.filter((k) => (o.ids as unknown[]).includes(k)) : [], n: n >= 1 && n <= IMPACTOS_MAX ? n : null }
}
/** O que a IA procura e como espalha: vai no guia do pedido. `n` = quantos ela marca (0 = ela decide); `so` = o pedido é só deles. */
export function guiaImpacto(n: number, ids: readonly CenaId[], emPe: boolean, so: boolean): string {
  return `MOMENTOS DE IMPACTO:
Os tipos ${ids.join(', ')} são cenas de tela cheia: a imagem de quem fala entra numa moldura (ou a câmera chega mais perto), com fundo e elementos animados. Elas marcam os pontos altos do vídeo e só têm força porque são raras.
- ${!n ? `Num vídeo cabem poucas: no máximo uma a cada ${emPe ? 20 : 60} segundos.` : so ? `Marque ${n === 1 ? 'o momento mais forte' : `os ${n} momentos mais fortes`}, e só eles. Menos, se o vídeo não tiver tantos.` : `Do total pedido, ${n === 1 ? 'exatamente 1 é uma cena dessas' : `exatamente ${n} são cenas dessas`}; os outros são dos demais tipos.`}
- São pontos altos: a revelação da ideia principal, uma virada ou uma contradição ("mas a verdade é que…"), um número que surpreende, o antes e o depois, a frase que a pessoa vai querer repetir, o pico de emoção, a promessa cumprida. Uma explicação comum não é.
- Leia a transcrição inteira antes de escolher e compare as falas entre si: ficam as mais fortes, e não as primeiras.
- Espalhe: pelo menos ${emPe ? 7 : 20} segundos entre uma cena e outra, e nenhuma nos primeiros ${emPe ? 3 : 8} segundos.
- Cada cena dura de 3 a 7 segundos: "trecho" é a frase forte, com 18 palavras no máximo. De uma frase comprida, fique só com a parte mais forte, e escreva na cena só o que é dito nesse trecho.
- Escolha o tipo pelo que é dito, e não pelo gosto: número vai em cena de número, contradição em cena de dois lados, história em cena de história. ${ids.length > 2 ? 'Varie: nunca duas iguais seguidas.' : ''}`.trimEnd()
}
