// Modelo de dados do editor. Todos os tempos estão na linha de tempo virtual T (segundos): com o vídeo em partes,
// cada arquivo ocupa [off, off+dur] e eles ficam em sequência, separados por GAP_PARTES.

/** Palavra como vem da transcrição (formato ElevenLabs Scribe). */
export interface PalavraTranscrita {
  text: string
  start?: number | null
  end?: number | null
  type?: string // 'word' | 'spacing' | 'audio_event'
  speaker_id?: string | null
}

export interface PalavraTrecho {
  t: string
  s: number
  e: number
}

/** Trecho = uma fala da transcrição, segmentada por frase (ver segmentar). */
export interface Trecho {
  id: number
  start: number
  end: number
  text: string
  n: number
  spk: string | null
  last: string
  words: PalavraTrecho[]
  parte?: number | null
}

/** Arquivo de vídeo (parte). `off` = onde ele começa na linha de tempo T. */
export interface Fonte {
  off: number
  dur?: number
}

export interface PalavraFala {
  t: string
  s: number
  e: number
  cut: boolean
}

/** Linha do roteiro: uma fala (ou silêncio) que pode ser cortada inteira ou palavra a palavra. */
export interface Fala {
  type: 'row'
  start?: number | null
  end: number
  cut: boolean
  words?: PalavraFala[]
  /** Quadros extras de respiro antes/depois (somam ao respiro padrão). */
  padIniF?: number
  padFimF?: number
  parte?: number | null
  /** Quebra manual: começa um trecho novo na exportação mesmo sem tempo removido. */
  quebra?: boolean
}

/** Faixa de título de bloco no roteiro. */
export interface Banda {
  type: 'band'
}

export type ItemRoteiro = Fala | Banda

/** Pedaço mantido de uma fala. hs/he = começa/termina encostado numa palavra cortada (margem menor). */
export interface Grupo {
  s: number
  e: number
  hs: boolean
  he: boolean
}

/** Trecho que toca no vídeo editado: [s, e] no tempo T; `acc` = onde ele começa no tempo editado. */
export interface Intervalo {
  s: number
  e: number
  he: boolean
  acc: number
}
