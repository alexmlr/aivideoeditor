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
  /** "Corrigir palavra": o som desta palavra é o regravado (qual deles: src/editor/palavraIA.ts). */
  r?: string
  /** É a palavra que mudou (as vizinhas que foram regravadas junto continuam com o mesmo texto). */
  nova?: boolean
  /** Legenda, "Quebra de linha com Zivo IA": depois desta palavra, 0 = continua, 1 = outra linha, 2 = outra legenda. */
  q?: 0 | 1 | 2
  /** Legenda, "Destaques com Zivo IA": palavra-chave (na cor de destaque) e o emoji que entra depois dela. */
  f?: boolean
  em?: string
}

/**
 * Insert da fala. 'ap' = só o apresentador (sem insert); 'up' = uma mídia da pessoa ou criada com IA.
 * ini/fim = trecho onde ele entra (tempo T); sem eles, 3 a 4 s do início da fala.
 */
export interface InsertFala {
  kind: 'ap' | 'up'
  ini?: number | null
  fim?: number | null
  [campo: string]: unknown
}

/** Linha do roteiro: uma fala (ou silêncio) que pode ser cortada inteira ou palavra a palavra. */
export interface Fala {
  type: 'row'
  /** Identificador estável na tela (não vem do protótipo nem vai para o XML). */
  uid?: number
  /** Texto da fala (ou "[ pausa 2,3 s ]"). */
  t?: string
  /** Duração em segundos. */
  d?: number
  v?: InsertFala
  /** Mídias das camadas de cima (2 a 15), na frente da camada 1 (v). Só mídias enviadas. */
  v1?: InsertFala
  v2?: InsertFala
  v3?: InsertFala
  v4?: InsertFala
  v5?: InsertFala
  v6?: InsertFala
  v7?: InsertFala
  v8?: InsertFala
  v9?: InsertFala
  v10?: InsertFala
  v11?: InsertFala
  v12?: InsertFala
  v13?: InsertFala
  v14?: InsertFala
  /** Nº do trecho da transcrição (liga a fala à decupagem e à comparação com o roteiro). */
  sid?: number
  spk?: string | null
  silencio?: boolean
  /** [texto, 'danger' | 'warning']: motivo do corte da IA ou aviso. */
  tag?: [string, string]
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
  /** Volume desta fala no Tratamento da Voz (dB; MUDO = sem som). Sem o campo: 0. */
  vol?: number
  /**
   * A montagem (core/montagem.ts), que só vale da etapa de Mídias em diante: o lugar da fala na ordem do vídeo, na mesma escala do `start`
   * (sem o campo, é o próprio `start`); quantos segundos de espaço em branco há antes dela; a velocidade (1 = a da gravação) e os efeitos
   * da imagem.
   */
  ordem?: number
  vao?: number
  vel?: number
  fx?: EfeitoFala[]
  /** Inserts: índices das palavras selecionadas para a busca. */
  sel?: number[]
}

/** Um efeito da imagem do vídeo base (core/efeitosVideo.ts). f = a força, de 0 a 1 (sem o campo, a de sempre). c = o ponto do quadro de que a
 *  câmera se aproxima (0 a 1 da largura e da altura): o rosto de quem fala, quando o editor o achou. */
export interface EfeitoFala {
  id: string
  f?: number
  c?: [number, number]
}

/** Faixa de título de bloco no roteiro. */
export interface Banda {
  type: 'band'
  uid?: number
  name?: string
  alvo?: number | null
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
  /** Não é da gravação, e tem um T só dele: a abertura, o encerramento (core/vinheta.ts) ou um espaço em branco (core/montagem.ts). */
  vazio?: 'abre' | 'fecha' | 'vao'
  /** Vinheta: quanto dela (s) passa junto com o trecho de antes e com o de depois. */
  pre?: number
  pos?: number
  /** Montagem: a fala deste trecho (a primeira dele; num espaço em branco, a que vem depois), a velocidade e os efeitos da imagem. */
  uid?: number
  vel?: number
  fx?: EfeitoFala[]
  /** De onde até onde este trecho vai no tempo dos efeitos (0 a 1): uma fala com um corte no meio tem um efeito só, do começo ao fim. */
  fxEm?: [number, number]
}
