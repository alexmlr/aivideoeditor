// Ajustes do Tratamento de áudio: o que a pessoa escolhe na tela (0 a 100), os estilos prontos e os filtros do equalizador.

/** Ponto do equalizador: frequência (Hz) e ganho (dB). */
export interface PontoEq {
  f: number
  g: number
}
/** Volume final (LUFS): −14 (redes sociais), −16 (podcast), −23 (TV) ou null (o volume da gravação). */
export type AlvoVolume = -14 | -16 | -23 | null

export type ControleAudio = 'ruido' | 'eco' | 'ronco' | 'zumbido' | 'respiros' | 'estouro' | 'falas' | 'nivel' | 'sibilo' | 'pop' | 'abafa'
/** Todos os controles de 0 a 100, na ordem da tela. */
export const CONTROLES_AUDIO: readonly ControleAudio[] = ['ruido', 'eco', 'ronco', 'zumbido', 'respiros', 'estouro', 'falas', 'nivel', 'sibilo', 'pop', 'abafa']
/** Os que consertam um defeito da gravação: valem o que ela pede, seja qual for o estilo. */
export type ConsertoAudio = 'zumbido' | 'estouro' | 'pop' | 'abafa'

export type EstiloAudio = 'auto' | 'natural' | 'clara' | 'podcast' | 'radio' | 'externa' | 'meu'

/** Trecho da Linha do Tempo com tratamento próprio (escolhido arrastando na onda). */
export interface TrechoAudio {
  id: number
  /** Onde vale: pedaços do tempo T (o tempo das gravações), na ordem do vídeo editado. */
  t: [number, number][]
  /** Volume do trecho (dB; MUDO = sem som). */
  vol: number
  /** O que muda só aqui (sem a chave: igual ao resto do vídeo). */
  ruido?: number
  eco?: number
  ronco?: number
  sibilo?: number
  respiros?: number
  /** Ganhos de graves, corpo, presença e brilho (as frequências são as do equalizador do vídeo). */
  eq?: [number, number, number, number]
  /** A voz separada pela IA neste trecho. */
  ia?: boolean
}

export interface AjustesAudio extends Record<ControleAudio, number> {
  /** Tratamento ligado: vale na prévia de todas as etapas, no MP4 e no XML. */
  ligado: boolean
  /** Estilo escolhido ('auto' = 1 clique, 'meu' = mexido à mão). */
  estilo: EstiloAudio
  /** Graves, corpo, presença e brilho. */
  eq: [PontoEq, PontoEq, PontoEq, PontoEq]
  alvo: AlvoVolume
  /** Mesma voz nos dois lados (microfone que gravou só de um lado). */
  centro: boolean
  /** Trechos com tratamento próprio. */
  trechos: TrechoAudio[]
  /** A voz separada pela IA no vídeo todo (o áudio da IA fica guardado à parte, em src/editor/vozIA.ts). */
  ia: boolean
  /** Quanto da voz da IA entra (%); o resto é o som original. Sem valor, 100. */
  iaForca?: number
  /** Limitador de pico: nenhum som passa deste volume (dBFS). Sem valor, vale TETO_PADRAO. */
  teto?: number
}

/** Teto do limitador de pico (dBFS): a sobra é para a compressão do MP4 não estourar. */
export const TETO_PADRAO = -1.5
/** Até onde o limitador de pico desce (dBFS). */
export const TETO_MIN = -20

/** As quatro faixas do equalizador: nome, tipo do filtro e até onde cada ponto anda (Hz). */
export const FAIXAS_EQ = [
  { n: 'Graves', tipo: 'graves', f: 120, min: 60, max: 250 },
  { n: 'Corpo', tipo: 'sino', f: 350, min: 260, max: 1200 },
  { n: 'Presença', tipo: 'sino', f: 3200, min: 1300, max: 5800 },
  { n: 'Brilho', tipo: 'agudos', f: 9000, min: 6000, max: 14000 },
] as const
/** Maior ganho de cada ponto (dB, para cima e para baixo). */
export const EQ_MAX = 12

export const eqDe = (g: [number, number, number, number]): AjustesAudio['eq'] => FAIXAS_EQ.map((x, i) => ({ f: x.f, g: g[i] })) as AjustesAudio['eq']

type Receita = Pick<AjustesAudio, Exclude<ControleAudio, ConsertoAudio> | 'eq' | 'alvo'>

export const ajustesPadrao = (): AjustesAudio => ({
  ruido: 0, eco: 0, ronco: 0, zumbido: 0, respiros: 0, estouro: 0, falas: 0, nivel: 0, sibilo: 0, pop: 0, abafa: 0,
  eq: eqDe([0, 0, 0, 0]), alvo: null, ligado: false, estilo: 'meu', centro: false, trechos: [], ia: false,
})

export type EstiloPronto = Exclude<EstiloAudio, 'auto' | 'meu'>
export const ESTILOS_AUDIO: Record<EstiloPronto, { n: string; d: string; r: Receita }> = {
  natural: {
    n: 'Natural',
    d: 'Limpa sem mudar o timbre',
    r: { ruido: 35, eco: 0, ronco: 40, respiros: 20, sibilo: 15, falas: 50, nivel: 20, eq: eqDe([0, 0, 0, 0]), alvo: -14 },
  },
  clara: {
    n: 'Voz clara',
    d: 'Cada palavra bem entendida',
    r: { ruido: 50, eco: 20, ronco: 60, respiros: 35, sibilo: 35, falas: 70, nivel: 45, eq: eqDe([-1, -2.5, 3.5, 2.5]), alvo: -14 },
  },
  podcast: {
    n: 'Podcast',
    d: 'Encorpada e próxima',
    r: { ruido: 50, eco: 15, ronco: 45, respiros: 40, sibilo: 40, falas: 80, nivel: 60, eq: eqDe([2.5, -2, 2, 1.5]), alvo: -16 },
  },
  radio: {
    n: 'Locução',
    d: 'Firme, cheia e na frente',
    r: { ruido: 55, eco: 20, ronco: 50, respiros: 55, sibilo: 50, falas: 90, nivel: 85, eq: eqDe([4, -3, 3.5, 3]), alvo: -14 },
  },
  externa: {
    n: 'Gravei na rua',
    d: 'Segura vento e trânsito',
    r: { ruido: 80, eco: 10, ronco: 90, respiros: 60, sibilo: 25, falas: 80, nivel: 55, eq: eqDe([-3, -1, 3, 1]), alvo: -14 },
  },
}

/** Aplica um estilo sem mexer no que é da gravação (voz nos dois lados). `consertos`: o que esta gravação pede. */
export const comEstilo = (a: AjustesAudio, e: EstiloPronto, consertos: Partial<Record<ConsertoAudio, number>> = {}): AjustesAudio => ({
  ...a, ...ESTILOS_AUDIO[e].r, zumbido: 0, estouro: 0, pop: 0, abafa: 0, ...consertos, estilo: e, ligado: true,
})

// ---------- filtros ----------
export interface Coefs {
  b0: number
  b1: number
  b2: number
  a1: number
  a2: number
}
const norma = (b0: number, b1: number, b2: number, a0: number, a1: number, a2: number): Coefs => ({ b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 })

/** Filtros de segunda ordem (fórmulas do RBJ). */
export function filtro(tipo: 'graves' | 'agudos' | 'sino' | 'passa-altas' | 'passa-baixas', f: number, g: number, sr: number, q: number = Math.SQRT1_2): Coefs {
  const w = (2 * Math.PI * Math.min(f, sr * 0.45)) / sr
  const c = Math.cos(w)
  const al = Math.sin(w) / (2 * q)
  if (tipo === 'passa-altas') return norma((1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al)
  if (tipo === 'passa-baixas') return norma((1 - c) / 2, 1 - c, (1 - c) / 2, 1 + al, -2 * c, 1 - al)
  const A = Math.pow(10, g / 40)
  if (tipo === 'sino') return norma(1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A)
  const r = 2 * Math.sqrt(A) * al
  const k = tipo === 'graves' ? 1 : -1
  return norma(
    A * (A + 1 - k * (A - 1) * c + r),
    k * 2 * A * (A - 1 - k * (A + 1) * c),
    A * (A + 1 - k * (A - 1) * c - r),
    A + 1 + k * (A - 1) * c + r,
    -k * 2 * (A - 1 + k * (A + 1) * c),
    A + 1 + k * (A - 1) * c - r,
  )
}

const Q_SINO = 0.9
export const filtroEq = (i: number, p: PontoEq, sr: number): Coefs => filtro(FAIXAS_EQ[i].tipo, p.f, p.g, sr, FAIXAS_EQ[i].tipo === 'sino' ? Q_SINO : undefined)

/** Frequência (Hz) em que o controle do ronco começa a cortar os graves (0 a 1). */
export const corteRonco = (v: number) => 35 + 85 * v

/** Zumbido da rede elétrica: um corte de 6 Hz em cada harmônico (`db` = o quanto ele passa do som em volta). */
export function filtroZumbido(f: number, db: number, v: number, sr: number): Coefs {
  const g = -v * Math.min(36, db + 6)
  return filtro('sino', f, g, sr, f / (6 * Math.pow(10, g / 40)))
}

/** Ganho (dB) de um filtro numa frequência. */
export function respostaDb(c: Coefs, f: number, sr: number): number {
  const w = (2 * Math.PI * f) / sr
  const c1 = Math.cos(w)
  const s1 = Math.sin(w)
  const c2 = Math.cos(2 * w)
  const s2 = Math.sin(2 * w)
  const nr = c.b0 + c.b1 * c1 + c.b2 * c2
  const ni = c.b1 * s1 + c.b2 * s2
  const dr = 1 + c.a1 * c1 + c.a2 * c2
  const di = c.a1 * s1 + c.a2 * s2
  return 10 * Math.log10((nr * nr + ni * ni) / (dr * dr + di * di) + 1e-12)
}
