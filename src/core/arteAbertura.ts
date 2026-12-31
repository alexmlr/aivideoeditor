// A abertura (ou o encerramento) feita a partir da arte da pessoa: ela envia imagens do projeto dela, e a Zivo IA devolve uma ficha com as cores, as
// letras, o material e os elementos gráficos delas, redesenhados, e diz como eles entram em cena. A ficha é só dados: o desenho está em
// src/editor/vinhetaArte.ts, com as mesmas peças dos motions, e o som (vinhetaArteSom.ts) sai dos mesmos tempos. O movimento, o cenário e o ritmo se
// trocam à vontade depois, sem IA.
// Quando a arte é (ou tem) a logo da pessoa, a logo é a estrela: entra como ela é, com os pontos da própria arte, sem ninguém redesenhar nada
// (logo.ts a acha e recorta), e o movimento passa a ser o jeito de ela aparecer (vinhetaLogo.ts).
import { formasDe, type FormaKit } from './formasKit'
import { kitDaIA, kitGuardado, type FichaKit } from './kits'
import type { Area } from './logo'
import { fichaParaIA } from './pedidoKit'
import type { LadoVinheta, ModeloVinheta } from './vinheta'

/** O que a abertura tem além do template. A IA escolhe destas listas, e a pessoa pode trocar. */
export const OPCOES_ARTE = {
  arranjo: ['moldura', 'explode', 'gigante', 'desfile', 'lado', 'faixas', 'cartaz', 'carimbo'],
  revela: ['luz', 'partes', 'particulas', 'mergulho', 'traco', 'impacto', 'cortina', 'fatias'],
  cenario: ['liso', 'material', 'duas', 'degrade', 'raios', 'estampa', 'grade'],
  ritmo: ['calmo', 'vivo', 'rapido'],
} as const
type Op = typeof OPCOES_ARTE
export type ArranjoArte = Op['arranjo'][number]
export type RevelaArte = Op['revela'][number]
export type CenarioArte = Op['cenario'][number]
export type RitmoArte = Op['ritmo'][number]
export type ParteArte = keyof Op

/** O nome de cada opção na tela e o que ela é (também para a IA). */
export const NOMES_ARTE: { [P in ParteArte]: Record<Op[P][number], readonly [string, string]> } = {
  arranjo: {
    moldura: ['Moldura', 'os elementos chegam de todos os lados e cercam o título'],
    explode: ['Explosão', 'eles nascem juntos no meio e estouram, abrindo lugar para o título'],
    gigante: ['Mergulho', 'um elemento cresce até tomar a tela inteira, e o título aparece dentro dele'],
    desfile: ['Desfile', 'fileiras de elementos passam pela tela, e uma placa abre com o título'],
    lado: ['Lado a lado', 'o título de um lado e uma composição grande de elementos do outro'],
    faixas: ['Faixas', 'fitas com o título correndo cruzam a tela e deixam o título no meio'],
    cartaz: ['Cartaz', 'o título gigante, de ponta a ponta, com os elementos por entre as letras'],
    carimbo: ['Carimbo', 'cada elemento bate na tela, no ritmo, e o título fecha'],
  },
  revela: {
    luz: ['Feixe de luz', 'uma luz atravessa a tela e acende a logo por onde passa: serve para quase toda logo'],
    partes: ['Letra por letra', 'cada letra e o símbolo saltam para o lugar, um depois do outro: para logos de letras separadas'],
    particulas: ['Partículas', 'centenas de pontos com as cores dela voam e se juntam até formar a logo: tecnologia, ciência, magia'],
    mergulho: ['Mergulho', 'a câmera começa dentro da logo, colada na cor dela, e se afasta até ela aparecer inteira: para logos cheias'],
    traco: ['Traço', 'uma linha acesa desenha o contorno da logo, e ela se preenche: para desenhos de linhas e formas simples'],
    impacto: ['Impacto', 'a logo vem de perto da câmera e bate na tela, com tremor e uma onda: esporte, ação, notícia'],
    cortina: ['Cortinas', 'painéis nas cores dela cruzam a tela, e o último se abre com a logo: moderno e colorido'],
    fatias: ['Fatias', 'a logo chega cortada em fatias, de lados opostos, e se encaixa num estalo: moderno e elétrico'],
  },
  cenario: {
    liso: ['Cor lisa', 'a cor do fundo, limpa'],
    material: ['Material', 'o fundo de tela cheia da placa escolhida (o papel, o vidro, o néon, a tela de computador…)'],
    duas: ['Duas cores', 'a tela dividida em duas cores, com um corte inclinado'],
    degrade: ['Degradê', 'manchas das cores, que se movem devagar'],
    raios: ['Raios', 'raios que giram a partir do meio'],
    estampa: ['Estampa', 'os próprios elementos, pequenos, repetidos como uma estampa'],
    grade: ['Grade', 'linhas ou pontos que andam devagar'],
  },
  ritmo: {
    calmo: ['Calmo', 'entradas longas e suaves'],
    vivo: ['Animado', 'entradas firmes, com um pouco de mola'],
    rapido: ['Rápido', 'cortes e batidas, tudo depressa'],
  },
}
/** O que a pessoa escolhe numa abertura: com a logo dela, o movimento é o jeito de a logo aparecer. */
export const partesDaArte = (comLogo: boolean): ParteArte[] => [comLogo ? 'revela' : 'arranjo', 'cenario', 'ritmo']
/** As partes da abertura, para o pedido à IA (`logo`: a arte dela pode ter uma). */
export const partesDoPedido = (logo: boolean) => (Object.keys(OPCOES_ARTE) as ParteArte[]).filter((p) => logo || p !== 'revela')
export const opcoesArte = (logo: boolean): Partial<Op> => Object.fromEntries(partesDoPedido(logo).map((p) => [p, OPCOES_ARTE[p]]))
export const guiaArte = (logo = false) =>
  partesDoPedido(logo).map((p) => p + (p === 'revela' ? ' (como a logo da pessoa aparece)' : '') + ': ' + Object.entries(NOMES_ARTE[p]).map(([id, [, d]]) => id + ' (' + d + ')').join('; ')).join('\n')

/** A logo da pessoa, tirada da arte dela. Os pontos ficam guardados à parte, com este id (src/editor/logoArte.ts). */
export interface LogoArte {
  id: string
  w: number
  h: number
  /** A cor que havia atrás dela na arte ('' = o fundo já era transparente). */
  fundo: string
  /** As cores dela, as mais marcantes primeiro. */
  cores: string[]
  /** Em quantas partes ela se separa: as letras, o símbolo. */
  partes: number
  /** Tem uma luz ou uma sombra em volta, que só fica bem no fundo da arte. */
  difusa?: boolean
}
export interface ArteAbertura {
  /** Também é o id do modelo da vinheta que a usa: começa sempre por ARTE_. */
  id: string
  /** As cores, as letras, o material e os elementos: a mesma ficha dos templates de motion. */
  kit: FichaKit
  arranjo: ArranjoArte
  cenario: CenarioArte
  ritmo: RitmoArte
  /** Como a logo aparece. Sem uma logo no modelo, vale o arranjo. */
  revela?: RevelaArte
  logo?: LogoArte
}
/** A logo achada numa arte que a pessoa enviou. */
export interface LogoAchada {
  logo: LogoArte
  /** Onde ela está na imagem. */
  area: Area
  /** Quem a mostrou: o editor (com ou sem certeza), a pessoa ou a Zivo IA. */
  por: 'sim' | 'talvez' | 'mao' | 'ia'
  /** O fundo da arte saiu de trás dela. */
  solta: boolean
  /** Ela é a estrela da abertura. null = o editor ficou na dúvida, e a pessoa ainda não respondeu. */
  usar: boolean | null
}
/** A logo é a estrela: há uma no modelo, e a arte diz como ela aparece. */
export const comLogo = (m: Pick<ModeloVinheta, 'arte' | 'logo'>) => !!m.arte?.revela && !!m.logo
const HEX = /^#[0-9a-f]{6}$/i
/** Uma lida do que ficou guardado (undefined = não há, ou estragou). */
export function logoGuardada(j: unknown): LogoArte | undefined {
  const o = (j ?? {}) as Partial<LogoArte>
  if (typeof o.id !== 'string' || !o.id || !(Number(o.w) > 0) || !(Number(o.h) > 0)) return
  return {
    id: o.id, w: Number(o.w), h: Number(o.h), fundo: typeof o.fundo === 'string' && HEX.test(o.fundo) ? o.fundo : '',
    cores: Array.isArray(o.cores) ? o.cores.filter((c): c is string => typeof c === 'string' && HEX.test(c)).slice(0, 6) : [],
    partes: Math.max(1, Math.min(12, Math.round(Number(o.partes)) || 1)), ...(o.difusa === true && { difusa: true }),
  }
}
export const ARTE_ = 'arte-'
export const ehArte = (id: string) => id.startsWith(ARTE_)
/** Quantos elementos ela pode ter: são o principal dela. */
export const MAX_ELEMENTOS = 6
const em = <P extends ParteArte>(p: P, v: unknown): Op[P][number] | undefined => ((OPCOES_ARTE[p] as readonly string[]).includes(v as string) ? (v as Op[P][number]) : undefined)
const montar = (kit: FichaKit | null, formas: FormaKit[], o: Record<string, unknown>): ArteAbertura | null => {
  if (!kit) return null
  const { formas: _, ...resto } = kit
  const revela = em('revela', o.revela)
  return {
    id: kit.id, kit: { ...resto, ...(formas.length && { formas }) }, arranjo: em('arranjo', o.arranjo) ?? 'moldura', cenario: em('cenario', o.cenario) ?? 'liso', ritmo: em('ritmo', o.ritmo) ?? 'vivo',
    ...(revela && { revela }),
  }
}
/** A que a IA montou, conferida campo a campo (null = não veio uma ficha que sirva). */
export function arteDaIA(j: unknown, id: string, fontes: ReadonlySet<string>): ArteAbertura | null {
  const o = (j ?? {}) as Record<string, unknown>
  return montar(kitDaIA(o, id, fontes), formasDe(o.formas, MAX_ELEMENTOS), o)
}
/** Uma lida do que ficou guardado (no navegador ou no projeto). null = estragada. */
export function arteGuardada(j: unknown, fontes: ReadonlySet<string>): ArteAbertura | null {
  const o = (j ?? {}) as Partial<ArteAbertura>
  if (typeof o.id !== 'string' || !ehArte(o.id)) return null
  const a = montar(kitGuardado({ ...o.kit, id: o.id }, fontes), formasDe(o.kit?.formas, MAX_ELEMENTOS), o as Record<string, unknown>)
  const logo = logoGuardada(o.logo)
  return a && { ...a, ...(logo && { logo }) }
}
/** O modelo da vinheta que usa esta arte: as cores são sempre as dela. */
export const modeloComArte = (m: ModeloVinheta, arte: ArteAbertura): ModeloVinheta => ({ ...m, id: arte.id, arte, c1: arte.kit.cores.destaque, c2: arte.kit.cores.destaque2, c3: undefined, cf: undefined, ct: undefined })
/** A terceira cor dela, a dos detalhes, pinta alguma coisa? (Senão, trocá-la não mudaria nada.) */
export const temDetalhe = ({ kit: { formas = [] }, arranjo, cenario, logo }: ArteAbertura) =>
  !!logo || !formas.length || formas.some((f) => f.cor === 'extra') || cenario === 'degrade' || arranjo === 'explode' || arranjo === 'desfile'

// ---------- os tempos ----------
/** Quando (s) cada coisa acontece: o desenho e o som usam os mesmos. */
export interface TemposArte {
  /** Quanto as entradas se esticam (o ritmo e a pressa de uma vinheta curta). */
  k: number
  /** Cada elemento que entra. */
  els: number[]
  /** A virada: o estouro, a tela que muda de cor, a placa que abre. */
  vira?: number
  tit: number
  sub: number
}
const PRESSA: Record<RitmoArte, number> = { calmo: 1.32, vivo: 1, rapido: 0.72 }
const fila = (n: number, ini: number, passo: number) => Array.from({ length: n }, (_, i) => ini + i * passo)
type SemPressa = Omit<TemposArte, 'k' | 'sub'>
/** Com a logo: `els` = o que se mexe até ela se formar, `vira` = o instante em que ela está inteira (a pancada). */
function temposDaLogo(revela: RevelaArte, partes: number): SemPressa {
  const passo = Math.max(0.055, Math.min(0.15, 0.78 / partes))
  const fim = 0.1 + (partes - 1) * passo
  const T: Record<RevelaArte, SemPressa> = {
    luz: { els: [0.12], vira: 1.02, tit: 1.4 },
    partes: { els: fila(partes, 0.1, passo), vira: fim + 0.3, tit: fim + 0.62 },
    particulas: { els: [0.04], vira: 1.2, tit: 1.55 },
    mergulho: { els: [0], vira: 1, tit: 1.3 },
    traco: { els: fila(Math.min(partes + 1, 8), 0, 0.08), vira: 1.2, tit: 1.55 },
    impacto: { els: [0], vira: 0.44, tit: 0.98 },
    cortina: { els: fila(3, 0, 0.13), vira: 0.8, tit: 1.28 },
    fatias: { els: fila(6, 0.04, 0.055), vira: 0.76, tit: 1.14 },
  }
  return T[revela]
}
/** `comLogo`: a logo da pessoa está no modelo, e o movimento é o dela. */
export function temposDaArte({ arranjo, ritmo, kit, revela, logo }: Pick<ArteAbertura, 'arranjo' | 'ritmo' | 'kit' | 'revela' | 'logo'>, D: number, comLogo = false): TemposArte {
  const k = PRESSA[ritmo] * Math.max(0.3, Math.min(1, D / 4))
  const n = Math.max(3, kit.formas?.length ?? 0)
  const T: Record<ArranjoArte, SemPressa> = {
    moldura: { els: fila(8, 0, 0.06), tit: 0.5 },
    explode: { els: fila(Math.min(n, 5), 0.05, 0.1), vira: 0.95, tit: 1 },
    gigante: { els: [0.05], vira: 0.85, tit: 1.15 },
    desfile: { els: fila(4, 0, 0.11), vira: 0.95, tit: 1.1 },
    lado: { els: fila(Math.min(n, 5), 0.3, 0.12), vira: 0, tit: 0.5 },
    faixas: { els: fila(3, 0.02, 0.16), vira: 0.95, tit: 1.1 },
    cartaz: { els: fila(Math.min(n + 1, 6), 0.55, 0.11), tit: 0.1 },
    carimbo: { els: fila(Math.min(n, 5), 0.15, 0.24), tit: 0.15 + Math.min(n, 5) * 0.24 + 0.08 },
  }
  const t = comLogo && revela ? temposDaLogo(revela, logo?.partes ?? 5) : T[arranjo]
  return { k, els: t.els.map((x) => x * k), ...(t.vira != null && { vira: t.vira * k }), tit: t.tit * k, sub: (t.tit + 0.62) * k }
}

// ---------- o pedido ----------
/** O que a pessoa já decidiu (null = a IA decide). */
export type DirecaoArte = { [P in ParteArte]: Op[P][number] | null }
export const SEM_DIRECAO_ARTE: DirecaoArte = { arranjo: null, revela: null, cenario: null, ritmo: null }
export const direcaoArteGuardada = (j: unknown): DirecaoArte => {
  const o = (j ?? {}) as Record<string, unknown>
  return { arranjo: em('arranjo', o.arranjo) ?? null, revela: em('revela', o.revela) ?? null, cenario: em('cenario', o.cenario) ?? null, ritmo: em('ritmo', o.ritmo) ?? null }
}
export const quantasDaArte = (d: DirecaoArte, logo = false) => partesDaArte(logo).filter((p) => d[p]).length
/** O que ela escolheu vale por cima do que voltou. */
export function comDirecaoArte(a: ArteAbertura, d: DirecaoArte): ArteAbertura {
  const revela = d.revela ?? a.revela
  return { ...a, arranjo: d.arranjo ?? a.arranjo, cenario: d.cenario ?? a.cenario, ritmo: d.ritmo ?? a.ritmo, ...(revela && { revela }) }
}
/** As várias de um pedido são de fato diferentes: a que repetiria o movimento (ou o cenário) de outra fica com o próximo que ninguém usa. O que a pessoa escolheu, todas têm. */
export function semRepetirArte(as: readonly ArteAbertura[], d: DirecaoArte): ArteAbertura[] {
  const outro = <P extends 'arranjo' | 'revela' | 'cenario'>(p: P, vistos: Set<string>, v: Op[P][number]): Op[P][number] => {
    const ops = OPCOES_ARTE[p] as readonly Op[P][number][]
    const x = d[p] || !vistos.has(v) ? v : (ops.find((o) => !vistos.has(o)) ?? v)
    vistos.add(x)
    return x
  }
  const [arranjos, revelas, cenarios] = [new Set<string>(), new Set<string>(), new Set<string>()]
  return as.map((a) => ({ ...a, arranjo: outro('arranjo', arranjos, a.arranjo), ...(a.revela && { revela: outro('revela', revelas, a.revela) }), cenario: outro('cenario', cenarios, a.cenario) }))
}
/** A arte com esta logo como estrela (null = sem logo: volta a ser só os elementos). `n` = qual das de um pedido é esta. */
export function comALogo({ logo: _, revela, ...a }: ArteAbertura, logo: LogoArte | null, n = 0): ArteAbertura {
  return logo ? { ...a, logo, revela: revela ?? OPCOES_ARTE.revela[n % OPCOES_ARTE.revela.length] } : a
}

/** Onde a logo está nas imagens que vão no pedido. */
export interface LogoNoPedido {
  logo: LogoArte
  /** A imagem da arte de onde ela saiu e a que mostra só ela, ampliada (0 = não vai). */
  na: number
  so: number
}

interface PedidoArte {
  lado: LadoVinheta
  titulo: string
  sub: string
  /** O vídeo em pé (9:16). */
  pe: boolean
  dir: DirecaoArte
  quantas: number
  /** Sem uma arte enviada: a IA parte só da ideia que a pessoa escreveu. */
  semArte?: boolean
  /** A logo dela, já achada e recortada. */
  logo?: LogoNoPedido | null
  /** O editor não achou uma logo nas imagens: a IA olha também. */
  procura?: boolean
}
/** O pedido quando a logo é a estrela: a IA cria o que há em volta dela. */
function sobreALogo({ logo, na, so }: LogoNoPedido): string[] {
  const onde = [na && 'a imagem ' + na + ' é a arte da pessoa, com a logo dela', so && 'a imagem ' + so + ' é só a logo, ampliada'].filter(Boolean).join(', e ')
  return [
    'A LOGO DA PESSOA É A ESTRELA' + (onde ? ': ' + onde : '') + '. Ela aparece grande, no meio da tela, exatamente como é: o editor já a recortou da arte e a anima com os pontos originais. O seu trabalho é o mundo em volta dela.',
    '- Primeiro, olhe a logo com atenção: as cores, o jeito das curvas e dos cantos, o peso dos traços, o que ela sugere. Tudo o que você escolher tem de parecer da mesma marca.',
    '- Nunca redesenhe a logo, uma letra dela, o símbolo dela ou algo que se confunda com ela, em nenhuma forma.',
    '- cores: o fundo é uma cor em que a logo inteira aparece com força' + (logo.fundo ? ' (na arte, ela está sobre ' + logo.fundo + (logo.difusa ? ', e tem uma luz em volta que só fica bem nele: use este' : ', e esse costuma ser o melhor') + ')' : '') + '. Os destaques são as cores da própria logo' + (logo.cores.length ? ', nos tons medidos nela: ' + logo.cores.join(', ') : '') + '.',
    '- formas: de 3 a 5 enfeites que acompanham a logo sem disputar com ela. Tire-os do que há em volta dela na arte (as ondas, as linhas, os pontos) ou do jeito das curvas dela. Contornos limpos, simples, diferentes entre si, com o mais marcante primeiro. Eles ficam nos cantos, menores que a logo.',
    '- titulo (a letra): uma que combine com a da logo, sem imitar. O título vai embaixo dela, menor.',
    '- placa e textura: o material que combina com o acabamento da logo.',
    '- revela: como a logo aparece. Escolha pelo desenho dela' + (logo.partes > 1 ? ' (ela tem ' + logo.partes + ' partes soltas)' : ' (ela é uma peça só)') + ' e pelo jeito da marca. O arranjo só vale se a pessoa tirar a logo depois.',
    '- cenario e ritmo: os que deixam a logo mais bonita. Atrás dela, quanto mais limpo, melhor.',
  ]
}
/** O recado que acompanha as imagens: a IA que monta os templates passa a pensar na tela cheia da abertura. */
export function recadoArte({ lado, titulo, sub, pe, dir, quantas, semArte, logo, procura }: PedidoArte): string {
  const abre = lado === 'abre'
  const ja = partesDaArte(!!logo).filter((p) => dir[p]).map((p) => p + ' = ' + dir[p])
  const quadro = 'O KIT DESTE PEDIDO É PARA ' + (abre ? 'A ABERTURA' : 'O ENCERRAMENTO') + ' DO VÍDEO: uma animação de tela cheia, de poucos segundos, num quadro ' + (pe ? 'em pé (9:16)' : 'deitado (16:9)')
  const fim = [
    '- nome: um nome curto para ' + (abre ? 'esta abertura.' : 'este encerramento.'),
    quantas > 1 && '- Cada kit tem ' + (logo ? 'outro revela' : 'outro arranjo') + ' e outro cenario.' + (semArte ? '' : logo ? ' As cores seguem a logo em todos.' : ' As cores e os elementos seguem a referência em todos.'),
    titulo && 'O título que vai aparecer: “' + titulo + '”.' + (sub ? ' O subtítulo: “' + sub + '”.' : ''),
    ja.length && 'A pessoa já decidiu, e vale para todos os kits: ' + ja.join(', ') + '.',
  ]
  if (logo) return [quadro + ', com a logo da pessoa' + (titulo ? ' e um título' + (sub ? ' e um subtítulo' : '') : '') + '. Não há ninguém falando atrás: o que se vê é o desenho.', ...sobreALogo(logo), ...fim].filter(Boolean).join('\n')
  return [
    quadro + ', só com um título' + (sub ? ' e um subtítulo' : '') + '. Não há ninguém falando atrás: o que se vê é o desenho.',
    procura && '- Antes de tudo, veja se alguma imagem é a logo da pessoa, ou tem a logo dela: o nome ou o símbolo da marca. Uma logo entra na abertura exatamente como é, recortada da arte pelo editor. Se houver uma, ela é a estrela: as cores e a letra do título combinam com ela, os elementos são o que há em volta dela, e revela diz como ela aparece. Nunca a redesenhe, nem o símbolo ou as letras dela, em formas.',
    '- formas: aqui são o principal. ' + (semArte ? 'Crie de 4 a 6 elementos gráficos que contem do que é esse projeto' : 'Redesenhe de 4 a 6 elementos gráficos que se veem na referência, os que fazem alguém reconhecer esse projeto') + ', com o mais marcante primeiro. Eles aparecem enormes: contornos limpos, com curvas bem resolvidas' + (semArte ? '' : ', fiéis ao original') + ', diferentes entre si (um grande e cheio, um em linha, um pequeno).' + (semArte ? '' : ' O fundo da arte, os textos e as pessoas não são elementos.'),
    semArte
      ? '- cores: uma paleta com a cara desse projeto. Os destaques são as cores dos elementos: eles precisam aparecer bem sobre o fundo.'
      : '- cores: as da referência, no mesmo peso. O fundo é a cor que mais se vê nela, e os destaques são as dos elementos: eles precisam aparecer bem sobre o fundo.',
    '- titulo (a letra): ' + (semArte ? 'uma com a cara desse projeto' : 'a mais parecida com a letra dos títulos da referência') + ', e que fique bonita enorme.',
    '- placa e textura: ' + (semArte ? 'o material que mais combina' : 'o material da arte') + ', na tela inteira.',
    '- arranjo, cenario e ritmo: como a animação acontece. Escolha o que mais combina com esses elementos e com esse projeto.',
    ...fim,
  ]
    .filter(Boolean)
    .join('\n')
}

/** O que a pessoa pode pedir para mudar numa que ela já tem. O movimento, o cenário e o ritmo ela troca sozinha, na hora. */
export const MUDANCAS_ARTE = [
  { id: 'elementos', n: 'Outros elementos', ia: 'outros elementos gráficos da mesma família, mantendo as cores e as letras' },
  { id: 'fiel', n: 'Mais fiel à arte', ia: 'mais fiel à referência: elementos e cores mais próximos dela' },
  { id: 'cores', n: 'Outras cores', ia: 'outra combinação de cores, mantendo o resto' },
  { id: 'letras', n: 'Outras letras', ia: 'outras letras, mantendo as cores e os elementos' },
  { id: 'ousada', n: 'Mais ousada', ia: 'mais ousada: contraste maior, elementos e letras mais fortes' },
  { id: 'limpa', n: 'Mais limpa', ia: 'mais limpa: menos elementos, mais simples, com mais respiro' },
] as const
export type MudancaArte = (typeof MUDANCAS_ARTE)[number]['id']
export const recadoMudancas = (ids: readonly MudancaArte[], livre = '') =>
  [...MUDANCAS_ARTE.filter((m) => ids.includes(m.id)).map((m) => '- ' + m.ia), livre.trim() && '- Nas palavras da pessoa: ' + livre.trim()].filter(Boolean).join('\n') ||
  '- Livre: a mesma identidade por outros caminhos (outros elementos da mesma família, outra letra ou outro jeito das cores)'

/** Quanto do desenho dos elementos cabe na ficha de partida que vai para a IA (letras). */
const CABE_FORMAS = 4600
/** A ficha como ponto de partida das variações dela. */
export function arteParaIA({ kit, arranjo, cenario, ritmo, revela }: ArteAbertura): Record<string, unknown> {
  let soma = 0
  const formas = (kit.formas ?? []).filter((f, i) => (soma += f.d.length + 48) <= CABE_FORMAS || !i)
  return { ...fichaParaIA(kit), formas, arranjo, cenario, ritmo, ...(revela && { revela }) }
}
