// Os templates dos motions (no código, "kits"): cada um é um visual completo (cores, letras, placa, jeito de entrar, marcas, gráficos e
// sons) que veste todos os tipos de motion. A ficha é só dados: os prontos (kitsProntos.ts), os que a IA cria a partir de um arquivo
// da pessoa e os ajustes de cor e de fonte passam pelo mesmo desenho (src/editor/motionPecas.ts).
import { formasDe, type FormaKit } from './formasKit'
import type { TextoMo } from './motion'
import { desenhoGuardado, vestirDesenho, type DesenhoLivre } from './motionLivre'
import { KITS, KIT_PADRAO } from './kitsProntos'

export { KITS, KIT_PADRAO }

/** O que cada parte de um kit pode ser. A IA escolhe destas listas. */
export const OPCOES_KIT = {
  /** O fundo dos textos. */
  placa: [
    'solida', 'vidro', 'contorno', 'papel', 'linhas', 'faixa', 'tecnica', 'degrade', 'rabisco', 'listras', 'janela', 'nada',
    // luz e materiais
    'opala', 'cromo', 'balao', 'aero', 'neon', 'synth', 'holo', 'calor', 'ouro', 'strass',
    // telas
    'cyber', 'vhs', 'pixel', 'terminal', 'matriz', 'embarque', 'planta', 'feixe', 'relevo', 'conversa', 'podcast', 'telejornal', 'campeonato', 'mapa', 'planilha',
    // papel e feito à mão
    'riso', 'jornal', 'recado', 'album', 'recortes', 'lousa', 'pincel', 'aquarela', 'grafite', 'gibi', 'manga', 'cupom', 'ingresso', 'bordado',
    // formas
    'suico', 'bauhaus', 'memphis', 'deco', 'botanico', 'cinetico', 'viral', 'fio', 'gotico', 'executivo', 'nuvem', 'retrospecto',
  ],
  /** Como as palavras chegam. */
  entrada: ['sobe', 'mascara', 'mola', 'corte', 'digita', 'foco', 'escreve', 'estica', 'embaralha', 'abre', 'glitch', 'pisca', 'vira', 'cai', 'onda', 'zoom', 'desliza'],
  /** Como as letras dos títulos são pintadas. */
  acabamento: ['liso', 'neon', 'contorno', 'chroma', 'sobreposto', 'dura', 'relevo', 'metal'],
  /** Como uma palavra importante se destaca. */
  enfase: ['marca', 'caixa', 'sublinha', 'cor', 'circulo', 'italico', 'degrade', 'colchete', 'brilho', 'onda', 'pincel', 'sombra', 'raios'],
  /** O rótulo pequeno em cima dos títulos. */
  selo: ['pilula', 'caixa', 'colchete', 'fita', 'linha', 'rabisco', 'etiqueta', 'carimbo', 'dymo', 'neon', 'seta', 'balao', 'estrela', 'ponto', 'barra'],
  /** O marcador das listas. */
  marca: ['disco', 'quadrado', 'numero', 'rabisco', 'traco', 'pixel', 'estrela', 'seta', 'anel', 'bolha', 'losango', 'cruz', 'coracao'],
  /** O traço dos gráficos e das barras. */
  grafico: ['macio', 'blocos', 'fino', 'rabisco', 'listrado', 'neon', 'pontos', 'hachura', 'relevo'],
  /** A assinatura do Lettering. */
  letra: [
    'recorte', 'vidro', 'blocos', 'mascara', 'selecao', 'eco', 'codigo', 'degrade', 'contorno', 'abre', 'camadas', 'janela',
    'cromo', 'balao', 'gel', 'neon', 'sol', 'holo', 'calor', 'ouro', 'strass', 'glitch', 'fitavhs', 'pixel', 'ascii', 'led', 'flap', 'planta', 'brilho', 'relevo', 'fala', 'onda',
    'urgente', 'camisa', 'rota', 'celulas', 'riso', 'jornal', 'notas', 'polaroid', 'tesoura', 'giz', 'pincel', 'aquarela', 'spray', 'gibi', 'manga', 'cupom', 'ingresso', 'bordado',
    'suico', 'bauhaus', 'confete', 'deco', 'ramos', 'cinetico', 'viral', 'fio', 'gotico', 'arcoiris', 'discos',
  ],
  textura: ['nenhuma', 'papel', 'grao', 'grade', 'pontos', 'pautado', 'reticula', 'varredura', 'tecido', 'toner'],
  saida: ['volta', 'some', 'sobe', 'desce', 'lado', 'encolhe', 'desliga', 'glitch', 'estoura', 'gira'],
  som: ['suave', 'papel', 'vidro', 'pop', 'grave', 'digital', 'lapis', 'cinema', 'retro', 'janela', 'neon', 'fliper', 'metal', 'carimbo', 'spray', 'giz', 'bolha', 'placar', 'noticia', 'magia', 'flap', 'impressora'],
} as const
type Op = typeof OPCOES_KIT
export type PlacaKit = Op['placa'][number]
export type EntradaKit = Op['entrada'][number]
export type AcabamentoKit = Op['acabamento'][number]
export type EnfaseKit = Op['enfase'][number]
export type SeloKit = Op['selo'][number]
export type MarcaKit = Op['marca'][number]
export type GraficoKit = Op['grafico'][number]
export type LetraKit = Op['letra'][number]
export type TexturaKit = Op['textura'][number]
export type SaidaKit = Op['saida'][number]
export type SomKit = Op['som'][number]
/** As doze primeiras placas: cada uma arruma os tipos de motion de um jeito (motionTipos.ts). */
export type Arranjo = 'solida' | 'vidro' | 'contorno' | 'papel' | 'linhas' | 'faixa' | 'tecnica' | 'degrade' | 'rabisco' | 'listras' | 'janela' | 'nada'
/** As outras se arrumam como uma delas e só têm o desenho próprio: por isso qualquer template tem todos os tipos. */
const ARRANJOS: Record<Exclude<PlacaKit, Arranjo>, Arranjo> = {
  opala: 'vidro', cromo: 'vidro', balao: 'solida', aero: 'vidro', neon: 'vidro', synth: 'vidro', holo: 'solida', calor: 'vidro', ouro: 'linhas', strass: 'vidro',
  cyber: 'tecnica', vhs: 'solida', pixel: 'solida', terminal: 'tecnica', matriz: 'tecnica', embarque: 'faixa', planta: 'tecnica', feixe: 'solida', relevo: 'solida', conversa: 'solida',
  podcast: 'vidro', telejornal: 'faixa', campeonato: 'contorno', mapa: 'solida', planilha: 'linhas',
  riso: 'solida', jornal: 'linhas', recado: 'contorno', album: 'papel', recortes: 'solida', lousa: 'rabisco',
  pincel: 'faixa', aquarela: 'linhas', grafite: 'contorno', gibi: 'contorno', manga: 'contorno', cupom: 'linhas', ingresso: 'solida', bordado: 'contorno',
  suico: 'linhas', bauhaus: 'solida', memphis: 'contorno', deco: 'linhas', botanico: 'linhas', cinetico: 'faixa', viral: 'nada', fio: 'nada', gotico: 'linhas',
  executivo: 'solida', nuvem: 'contorno', retrospecto: 'solida',
}
export const arranjoDe = (p: PlacaKit): Arranjo => (ARRANJOS as Partial<Record<PlacaKit, Arranjo>>)[p] ?? (p as Arranjo)
/** As que são só um contorno aceso no escuro: as peças coloridas são vazadas e é o texto delas que leva a cor. */
const VAZADAS: ReadonlySet<PlacaKit> = new Set<PlacaKit>(['neon', 'terminal', 'matriz', 'planta'])
export const vazada = (p: PlacaKit) => VAZADAS.has(p)
/** Os assuntos da galeria. */
export const GRUPOS_KIT = [['limpo', 'Limpos'], ['impacto', 'Impacto'], ['luz', 'Luz e 3D'], ['tela', 'Telas'], ['mao', 'Papel e à mão'], ['retro', 'Retrô'], ['elegante', 'Elegantes']] as const
export type GrupoKit = (typeof GRUPOS_KIT)[number][0]
/** Sem acento nem maiúscula, para comparar na busca. */
export const simples = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
/** Os templates de um estilo (null = todos) ou, com algo na busca, os que têm todas as palavras dela no nome, na descrição ou no estilo. */
export function filtrarKits(ks: readonly FichaKit[], grupo: GrupoKit | null, busca = ''): FichaKit[] {
  const ps = simples(busca).split(/\s+/).filter(Boolean)
  if (!ps.length) return ks.filter((k) => !grupo || k.grupo === grupo)
  return ks.filter((k) => {
    const t = simples([k.n, k.desc, GRUPOS_KIT.find(([g]) => g === k.grupo)?.[1] ?? ''].join(' '))
    return ps.every((p) => t.includes(p))
  })
}

/** As cores de um kit (#rrggbb). `extra` só aparece nos enfeites. */
export interface CoresKit {
  fundo: string
  tinta: string
  destaque: string
  destaque2: string
  extra: string
}
/** Os ids das fontes (src/editor/fontesMo.ts): os títulos, os textos e os detalhes (rótulos, legendas). */
export interface FontesKit {
  titulo: string
  texto: string
  detalhe: string
}
export interface FichaKit {
  id: string
  n: string
  /** Uma linha que diz como ele é. */
  desc: string
  cores: CoresKit
  fontes: FontesKit
  pesos: { titulo: number; texto: number; detalhe: number }
  /** Títulos em maiúsculas. */
  caixa: boolean
  acabamento: AcabamentoKit
  /** Espaço entre as letras dos títulos (em frações do tamanho). */
  esp: number
  /** Cantos e contorno das placas (px do quadro). */
  raio: number
  traco: number
  /** Quanto o fundo cobre o vídeo (0 a 1). */
  opaco: number
  placa: PlacaKit
  entrada: EntradaKit
  enfase: EnfaseKit
  selo: SeloKit
  marca: MarcaKit
  grafico: GraficoKit
  letra: LetraKit
  textura: TexturaKit
  saida: SaidaKit
  som: SomKit
  /** Cada linha do título numa tira própria, e cada item das listas na sua placa. */
  tiras: boolean
  soltos: boolean
  /** Desenhos por segundo (0 = todos os quadros): 12 dá o jeito de animação feita à mão. */
  quadros: number
  /** O assunto dele na galeria (só os prontos). */
  grupo?: GrupoKit
  /** Os elementos gráficos tirados da referência da pessoa. */
  formas?: FormaKit[]
  /** Criado pela IA a partir deste arquivo, e a miniatura dele. */
  de?: string
  capa?: string
  /** O motion que a pessoa fez do zero e guardou como template: ele é um dos tipos, e os outros se vestem com a mesma cara. */
  livre?: DesenhoLivre
}

// ---------- cores ----------
export type RGB = [number, number, number]
export const HEX = /^#[0-9a-f]{6}$/i
export function rgbDe(h: string): RGB {
  const n = parseInt(String(h).slice(1), 16) || 0
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const hexDe = (c: number[]) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')
/** A cor a, com k (0 a 1) da b. */
export function mistura(a: string, b: string, k: number): string {
  const x = rgbDe(a)
  const y = rgbDe(b)
  return hexDe(x.map((v, i) => v + (y[i] - v) * k))
}
export const alfa = (h: string, a: number) => 'rgba(' + rgbDe(h).join(',') + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')'
/** O brilho que o olho percebe (0 a 1). */
export function brilho(h: string): number {
  const [r, g, b] = rgbDe(h).map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
/** O contraste entre duas cores (1 a 21). */
export function contraste(a: string, b: string): number {
  const x = brilho(a)
  const y = brilho(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
const PRETO = '#14121a'
const BRANCO = '#ffffff'
/** A cor de texto que se lê por cima desta. */
export const sobreCor = (h: string) => (contraste(h, BRANCO) >= contraste(h, PRETO) * 0.72 ? BRANCO : PRETO)
/** Quanto de cor ela tem (0 = cinza). */
const viva = (h: string) => {
  const c = rgbDe(h)
  const m = Math.max(...c)
  return m ? (m - Math.min(...c)) / m : 0
}
const PRETO_FUNDO = '#0b0a12'

/** Um esquema de cores, em todo lugar do editor: a primária, a secundária e a terciária. (Sem a terciária, ela sai das outras duas: terceiraCor.) */
export type Esquema = [string, string, string?]
export type TresCores = [string, string, string]
export const NOMES_COR = ['Primária', 'Secundária', 'Terciária'] as const
/** O que cada uma pinta, dito para a pessoa. */
export const PAPEL_COR = ['a que mais aparece: os destaques e as formas grandes', 'faz par com a primária: os apoios e os degradês', 'os detalhes: enfeites, brilhos e pontos de luz'] as const
/** Quanta cor ela mostra (0 = branco, cinza ou preto). */
const croma = (h: string) => {
  const c = rgbDe(h)
  return (Math.max(...c) - Math.min(...c)) / 255
}
const longe = (a: string, b: string) => {
  const y = rgbDe(b)
  return rgbDe(a).reduce((s, v, i) => s + Math.abs(v - y[i]), 0) > 120
}
/** A terciária: a escolhida ou, sem ela, o meio do caminho entre as outras duas (se a mistura perde a cor, um tom claro ou escuro da primária). */
export function terceiraCor([a, b, c]: Esquema): string {
  if (c) return c
  const meio = mistura(a, b, 0.5)
  if (longe(a, meio) && longe(b, meio) && croma(meio) >= Math.max(croma(a), croma(b)) * 0.5) return meio
  const clara = mistura(a, BRANCO, 0.55)
  return longe(a, clara) && longe(b, clara) ? clara : mistura(a, PRETO_FUNDO, 0.45)
}
export const emTres = (c: Esquema): TresCores => [c[0], c[1], terceiraCor(c)]
/**
 * As duas cores que lembram o template fora dos motions (na abertura, no encerramento e na palavra acesa da legenda): a primeira que tem cor
 * de verdade (há destaques pretos e brancos, e aí a cor dele está no fundo) e outra que não se confunde com ela nem some no escuro.
 */
export function coresVivas(c: CoresKit): [string, string] {
  const aparece = (x: string) => contraste(x, PRETO_FUNDO) >= 3
  const todas = [c.destaque, c.destaque2, c.fundo, c.extra]
  const a = todas.find((x) => croma(x) >= 0.15) ?? todas.find(aparece) ?? c.destaque
  const clara = mistura(a, BRANCO, 0.6)
  return [a, [...todas, c.tinta].find((x) => longe(a, x) && aparece(x)) ?? (longe(a, clara) ? clara : mistura(a, PRETO_FUNDO, 0.35))]
}
/** As três do template: as duas vivas e a dos detalhes dele (ou outra dele que não se confunda com elas). */
export function tresVivas(c: CoresKit): TresCores {
  const [a, b] = coresVivas(c)
  const outra = [c.extra, c.destaque2, c.destaque, c.fundo].find((x) => croma(x) >= 0.15 && longe(a, x) && longe(b, x) && contraste(x, PRETO_FUNDO) >= 2)
  return emTres([a, b, outra])
}
/** O mesmo para um par escolhido (as cores da marca ou as do vídeo de referência): um preto dá lugar a um tom da outra. */
export const parVivo = ([a, b]: Esquema) => coresVivas({ destaque: a, destaque2: b, fundo: a, extra: b, tinta: b })
/** As três de um esquema escolhido, com o preto do par já trocado. */
export const tresDoEsquema = (e: Esquema): TresCores => emTres([...parVivo(e), e[2]])
/** A partir daqui (0 a 1), a cor do template está na placa (um amarelo, um vermelho chapado), e não nos destaques. */
const PLACA_VIVA = 0.5
/**
 * As cores do template trocadas pelo par da pessoa (as cores da marca ou as do vídeo de referência). Ele entra no lugar dos destaques;
 * quando é a placa que tem a cor, a primeira vai para ela e a segunda é o destaque. O que era preto ou branco continua como está. A terciária,
 * quando vem, fica com os detalhes (ou, na placa colorida, com o segundo destaque).
 */
export function coresNoPar(c: CoresKit, [a, b, t]: Esquema): CoresKit {
  if (croma(c.fundo) < PLACA_VIVA) return { ...c, destaque: a, destaque2: b, ...(t && { extra: t }) }
  // (uma placa escura continua escura: o que se desenha nela conta com isso)
  let fundo = a
  if (brilho(c.fundo) < 0.1) for (let k = 0.1; k < 1 && brilho(fundo) > 0.1; k += 0.1) fundo = mistura(a, PRETO_FUNDO, k)
  const sobre = sobreCor(fundo)
  const tinta = brilho(c.tinta) > 0.4 === (sobre === BRANCO) ? c.tinta : sobre
  const fica = (x: string) => croma(x) < 0.15 && contraste(x, fundo) >= 2.5
  const apoio = t ? legivel(t, fundo, 2.2) : fica(c.destaque2) ? c.destaque2 : mistura(a, tinta, 0.75)
  return { fundo, tinta, destaque: b, destaque2: apoio, extra: fica(c.extra) ? c.extra : t ? mistura(apoio, tinta, 0.5) : mistura(b, tinta, 0.5) }
}
/** As cores de um degradê de a até b: quando a mistura das duas dá um cinza, ele passa pela terceira. */
export const caminho = (a: string, b: string, meio: string): string[] => (viva(mistura(a, b, 0.5)) < Math.min(viva(a), viva(b)) * 0.6 ? [a, mistura(meio, BRANCO, 0.25), b] : [a, b])
/** A cor, puxada para o claro ou para o escuro só o tanto que falta para se ler sobre o fundo. */
export function legivel(cor: string, fundo: string, min: number): string {
  if (contraste(cor, fundo) >= min) return cor
  const alvo = sobreCor(fundo)
  for (let k = 0.1; k < 1; k += 0.1) {
    const m = mistura(cor, alvo, k)
    if (contraste(m, fundo) >= min) return m
  }
  return alvo
}

/** Todas as cores que o desenho usa, tiradas das cinco da ficha. */
export interface CoresMo extends CoresKit {
  /** O texto secundário e os fios. */
  suave: string
  fio: string
  /** O texto por cima de cada destaque. */
  sobre: string
  sobre2: string
  /** Os destaques quando são eles a cor do texto. */
  realce: string
  realce2: string
  /** O degradê de um destaque ao outro, nas formas e nas letras. */
  grad: string[]
  gradTexto: string[]
  escuro: boolean
}
const SE_LE = 3.2
export function coresMo(c: CoresKit): CoresMo {
  const escuro = brilho(c.fundo) < 0.32
  // um destaque claro demais para letras dá lugar ao outro; só se nenhum se lê a cor muda
  const le = (a: string, b: string) => (contraste(a, c.fundo) < SE_LE && contraste(b, c.fundo) >= SE_LE ? b : legivel(a, c.fundo, SE_LE))
  const [realce, realce2] = [le(c.destaque, c.destaque2), le(c.destaque2, c.destaque)]
  return {
    ...c,
    suave: legivel(mistura(c.tinta, c.fundo, escuro ? 0.2 : 0.34), c.fundo, 5.2),
    fio: alfa(c.tinta, 0.18),
    sobre: sobreCor(c.destaque),
    sobre2: sobreCor(c.destaque2),
    realce,
    realce2,
    grad: caminho(c.destaque, c.destaque2, c.extra),
    gradTexto: caminho(realce, realce2, c.extra).map((k) => legivel(k, c.fundo, SE_LE)),
    escuro,
  }
}

// ---------- templates criados pela IA e ajustes da pessoa ----------
/** O que a pessoa mudou num template: as cores e as fontes. */
export interface AjusteKit {
  cores?: Partial<CoresKit>
  fontes?: Partial<FontesKit>
}
/** (o motion que a pessoa desenhou nele acompanha as cores e as letras novas) */
const comDesenho = (antes: FichaKit, k: FichaKit): FichaKit => (k.livre ? { ...k, livre: vestirDesenho(k.livre, antes, k) } : k)
export function ajustarKit(k: FichaKit, a: AjusteKit | undefined): FichaKit {
  if (!a || (!a.cores && !a.fontes)) return k
  return comDesenho(k, { ...k, cores: { ...k.cores, ...a.cores }, fontes: { ...k.fontes, ...a.fontes } })
}
/** O tamanho (px do quadro) das letras de um título: o espaço entre elas, que no motion é em px, no template é uma fração dele. */
const PX_TITULO = 90
/**
 * O template com o que a pessoa mudou num motion dele (a letra, o peso, as cores, o fundo), para virar outro template. Sem nada mudado, é o próprio.
 */
export function kitComTexto(k: FichaKit, tx: TextoMo | undefined): FichaKit {
  if (!tx || !Object.keys(tx).length) return k
  const { fonte: f, peso = 0, esp, caixa, cor, ac, ac2, ac3, bg, marca } = tx
  const cores = { ...(marca ? coresNoPar(k.cores, marca) : k.cores), ...(bg && bg !== 'none' && { fundo: bg }), ...(cor && { tinta: cor }), ...(ac && { destaque: ac }), ...(ac2 && { destaque2: ac2 }), ...(ac3 && { extra: ac3 }) }
  const pesa = (p: number) => Math.max(100, Math.min(900, p + peso))
  return comDesenho(k, {
    ...k,
    cores,
    ...(f && { fontes: { titulo: f, texto: f, detalhe: f } }),
    pesos: { titulo: pesa(k.pesos.titulo), texto: pesa(k.pesos.texto), detalhe: pesa(k.pesos.detalhe) },
    caixa: caixa ?? k.caixa,
    esp: esp == null ? k.esp : Math.min(0.2, Math.round((esp / PX_TITULO) * 1000) / 1000),
    // (sem fundo: as letras vão direto sobre o vídeo)
    ...(bg === 'none' && { placa: 'nada' as const, tiras: false, soltos: false }),
  })
}
const CHAVES_COR = ['fundo', 'tinta', 'destaque', 'destaque2', 'extra'] as const
const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '')
const num = (v: unknown, a: number, b: number, padrao: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : padrao)

/**
 * O template que a IA montou, conferido campo a campo: o que vier fora das listas dá lugar ao do mais parecido (o da mesma placa), e
 * o texto sempre se lê sobre o fundo. null = não veio um template.
 */
export function kitDaIA(j: unknown, id: string, fontes: ReadonlySet<string>): FichaKit | null {
  if (!j || typeof j !== 'object') return null
  const o = j as Record<string, unknown>
  const em = <C extends keyof Op>(c: C): Op[C][number] | undefined => ((OPCOES_KIT[c] as readonly string[]).includes(o[c] as string) ? (o[c] as Op[C][number]) : undefined)
  const placa = em('placa')
  const cs = (o.cores ?? {}) as Record<string, unknown>
  if (!placa || !CHAVES_COR.slice(0, 3).every((k) => HEX.test(String(cs[k])))) return null
  const base = KITS.find((k) => k.placa === placa)!
  const cores = { ...base.cores }
  for (const k of CHAVES_COR) if (HEX.test(String(cs[k]))) cores[k] = String(cs[k]).toLowerCase()
  if (!HEX.test(String(cs.destaque2))) cores.destaque2 = cores.destaque
  if (!HEX.test(String(cs.extra))) cores.extra = cores.destaque2
  cores.tinta = legivel(cores.tinta, cores.fundo, 4.5)
  const fs = (o.fontes ?? {}) as Record<string, unknown>
  // (os números da Pixelify Sans se confundem: a Jersey tem o mesmo jeito e se lê)
  const fonte = (k: keyof FontesKit) => {
    const f = fs[k] === 'pixelify' && fontes.has('jersey') ? 'jersey' : String(fs[k])
    return fontes.has(f) ? f : base.fontes[k]
  }
  const ps = (o.pesos ?? {}) as Record<string, unknown>
  const peso = (k: keyof FontesKit) => Math.round(num(ps[k], 100, 900, base.pesos[k]) / 100) * 100
  const { grupo: _, ...deBase } = base
  const formas = formasDe(o.formas)
  return {
    ...deBase,
    id,
    n: texto(o.nome, 28) || 'Meu template',
    desc: texto(o.descricao, 70) || 'Criado a partir do seu arquivo',
    cores,
    fontes: { titulo: fonte('titulo'), texto: fonte('texto'), detalhe: fonte('detalhe') },
    pesos: { titulo: peso('titulo'), texto: peso('texto'), detalhe: peso('detalhe') },
    caixa: typeof o.caixa === 'boolean' ? o.caixa : base.caixa,
    esp: num(o.esp, -0.05, 0.2, base.esp),
    raio: Math.round(num(o.raio, 0, 60, base.raio)),
    traco: Math.round(num(o.traco, 0, 10, base.traco)),
    opaco: num(o.opaco, 0.5, 1, base.opaco),
    entrada: em('entrada') ?? base.entrada,
    acabamento: em('acabamento') ?? base.acabamento,
    enfase: em('enfase') ?? base.enfase,
    selo: em('selo') ?? base.selo,
    marca: em('marca') ?? base.marca,
    grafico: em('grafico') ?? base.grafico,
    letra: em('letra') ?? base.letra,
    textura: em('textura') ?? base.textura,
    saida: em('saida') ?? base.saida,
    som: em('som') ?? base.som,
    // (sem placa, a penumbra de uma tira cobriria as letras da outra)
    tiras: arranjoDe(placa) !== 'nada' && (typeof o.tiras === 'boolean' ? o.tiras : base.tiras),
    soltos: arranjoDe(placa) !== 'nada' && (typeof o.soltos === 'boolean' ? o.soltos : base.soltos),
    quadros: [0, 12, 15].includes(o.quadros as number) ? (o.quadros as number) : base.quadros,
    ...(formas.length && { formas }),
  }
}
/** Um template lido do que ficou guardado no navegador (null = estragado). */
export function kitGuardado(j: unknown, fontes: ReadonlySet<string>): FichaKit | null {
  const o = (j ?? {}) as Partial<FichaKit>
  if (typeof o.id !== 'string' || !o.id) return null
  const k = kitDaIA({ ...o, nome: o.n, descricao: o.desc }, o.id, fontes)
  // (a cor do texto e a transparência que a pessoa escolheu valem como estão)
  const { tinta } = o.cores ?? {}
  if (k && HEX.test(String(tinta))) k.cores.tinta = String(tinta).toLowerCase()
  if (k) k.opaco = num(o.opaco, 0, 1, k.opaco)
  const livre = desenhoGuardado(o.livre, fontes)
  return k && { ...k, ...(typeof o.de === 'string' && { de: o.de.slice(0, 120) }), ...(typeof o.capa === 'string' && o.capa.startsWith('data:image/') && { capa: o.capa }), ...(livre && { livre }) }
}
