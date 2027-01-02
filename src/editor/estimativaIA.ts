// Estimativa do custo de IA de cada ação, antes de clicar: aparece dentro do botão, em créditos (Creditos.tsx).
// É uma conta aproximada no navegador: tokens ≈ caracteres ÷ 3,5 e a saída proporcional à entrada.
// Preços conferidos em 12/12/2026; quando mudarem, troque aqui (no futuro, uma tabela editável pelo admin).
import { guiaRoteiro } from '../core/roteiroTopicos'

/** Preços em dólar e câmbio usado na conversão. */
export const PRECOS = {
  /** Claude Opus 5.6 (o 5.5, de reserva, custa o mesmo): US$ por milhão de tokens. */
  claude: { entrada: 4, saida: 20 },
  /** ElevenLabs Scribe (transcrição em lote): US$ por hora de áudio. */
  scribeHora: 0.2,
  /** ElevenLabs, fala gerada ("Corrigir palavra" e a dublagem): US$ por mil letras (copiar a voz não é cobrado). */
  falaMil: 0.08,
  /** ElevenLabs, "Trilha e efeitos": US$ por minuto de música e de efeito. */
  somMin: { trilha: 0.15, efeito: 0.12 },
  /** US$ 1 em reais: PTAX de venda do Banco Central em 11/12/2026 (R$ 5,7407). */
  dolar: 5.74,
}

/** Faixa provável em torno da estimativa (a saída da IA varia de um vídeo para outro). */
const FAIXA = { min: 0.7, max: 1.5 }
/** Caracteres por token (português). */
const CPT = 3.5
/** O mesmo, medido numa chamada de verdade (estimarIdeias, 26/12/2026). */
const CPT_MEDIDO = 2.5
/** Tokens que a API acrescenta com o formato JSON (structured outputs). */
const EXTRA_FORMATO = 300
/** Instruções fixas de cada função (caracteres, medidos em supabase/functions). */
const FIXO = { decupar: 5950, inserts: 1300, motion: 5500, kit: 24300, inserirIA: 1900, cenas: 2700, ajustarAudio: 3900 }
/** O que a lista dos modelos de abertura (modelosServe.ts) acrescenta ao pedido das ideias, além dos 8 que havia na chamada medida. */
export const LISTA_ABERTURAS = 5400
/** Tokens de uma imagem enviada à IA (lado maior de 768 px: no máximo ~790). */
const TOK_IMAGEM = 800
/** A do arquivo que serve de modelo para um template (lado maior de 1.024 px). */
const TOK_IMAGEM_KIT = 1400
/** Texto do pedido da decupagem por minuto de fala (~150 palavras + tempo e falante de cada trecho). */
const CHARS_POR_MINUTO = 1050

export interface Parte {
  nome: string
  usd: number
}
export interface Estimativa {
  usd: number
  partes: Parte[]
}

const tok = (chars: number) => Math.max(0, chars) / CPT
const claude = (entrada: number, saida: number) => (entrada * PRECOS.claude.entrada + saida * PRECOS.claude.saida) / 1e6

export function estimarTranscricao(segundos: number): number {
  return segundos > 0 ? (segundos / 3600) * PRECOS.scribeHora : 0
}

/**
 * Decupagem, e a comparação com o roteiro, que é a mesma chamada, pelo tamanho do pedido (caracteres do texto enviado à IA). Esforço médio, até
 * 32 mil tokens de saída: ela cresce com o que foi falado e com os assuntos do roteiro. Medido em seis chamadas de verdade, de vídeos de 49 s a
 * 7 min e meio (até 02/01/2027): a conta dá entre 0,97 e 1,22 vez o que foi cobrado.
 */
export function estimarDecupagem(charsPedido: number): number {
  if (charsPedido <= 0) return 0
  return claude((FIXO.decupar + charsPedido) / CPT_MEDIDO + EXTRA_FORMATO, Math.min(32000, 250 + 0.22 * charsPedido))
}

/** O que explica à IA como ler o roteiro, seja ele um texto ou só tópicos (guiaRoteiro, em core/roteiroTopicos.ts). */
const GUIA_ROTEIRO = guiaRoteiro('-').length
/** Tamanho provável do pedido da decupagem quando ainda não há transcrição (só a duração). */
export function charsPedidoPorDuracao(segundos: number, charsRoteiro = 0): number {
  return (segundos / 60) * CHARS_POR_MINUTO + (charsRoteiro > 0 ? GUIA_ROTEIRO + Math.min(charsRoteiro, 60000) : 0) + 300
}

/**
 * "Planejar com Zivo IA" (Gerar com IA): a transcrição inteira, o que o criador escreveu e as falas sem mídia (caracteres).
 * Esforço médio; a saída é o tema e uma cena (inglês + português) por mídia, mais o raciocínio.
 */
export function estimarPlanoCenas(charsTexto: number, nCenas: number): number {
  if (charsTexto <= 0) return 0
  return claude(tok(FIXO.cenas + Math.min(charsTexto, 26000)) + EXTRA_FORMATO, Math.min(8000, 500 + 150 * nCenas))
}

/**
 * As ideias de abertura (aba Abertura): a transcrição e o que o criador escreveu (caracteres). Medido numa chamada de verdade
 * (26/12/2026, vídeo de 4 min com 3.389 letras de fala): 3.517 tokens de entrada e 644 de saída, com folga na saída. A abertura leva
 * também a lista dos modelos; o encerramento tem poucos.
 */
export const estimarIdeias = (charsTexto: number, abertura = true): number =>
  charsTexto > 0 ? claude(2150 + (Math.min(charsTexto, 17500) + (abertura ? LISTA_ABERTURAS : 0)) / CPT_MEDIDO, 900) : 0

/** "Pedir por texto" (Tratamento da Voz): o pedido, as medidas da gravação e os ajustes. Esforço baixo, resposta curta. */
export function estimarAjusteAudio(charsPedido: number): number {
  return claude(tok(FIXO.ajustarAudio + Math.min(charsPedido, 600) + 900) + EXTRA_FORMATO, 750)
}

/** "Corrigir palavra": a frase inteira é falada, uma vez por versão. */
export function estimarPalavra(letras: number, versoes: number): number {
  return (Math.max(0, letras) * versoes * PRECOS.falaMil) / 1000
}

/** "Trilha e efeitos": a IA cobra pela duração do som. */
export const estimarSom = (tipo: 'trilha' | 'efeito', segundos: number) => (Math.max(0, segundos) / 60) * PRECOS.somMin[tipo]

/**
 * Motions com a IA: o texto enviado (o roteiro ou as falas marcadas, mais a lista dos tipos) e quantos motions voltam. Medido em chamadas de
 * verdade (29/12/2026): seis motions e três cenas de impacto, 7.480 tokens de entrada e 2.663 de saída.
 */
export function estimarMotion(charsTexto: number, motions: number): number {
  if (charsTexto <= 0) return 0
  return claude((FIXO.motion + charsTexto) / CPT_MEDIDO + EXTRA_FORMATO, Math.min(16000, 1000 + 190 * motions))
}
/**
 * Templates novos com a IA: as instruções, as opções (também no formato da resposta) e a lista de fontes; as imagens da referência; e as letras
 * do que a pessoa escolheu e contou. Medido em chamadas de verdade (29/12/2026): três templates de duas imagens, 12.396 tokens de entrada e
 * 2.849 de saída; duas variações, 11.081 e 1.879. A conta fica um pouco acima.
 */
export const estimarKits = (imagens: number, quantos: number, letras = 0): number =>
  claude((FIXO.kit + letras) / CPT_MEDIDO + TOK_IMAGEM_KIT * imagens + EXTRA_FORMATO, 300 + 1000 * quantos)
/** Um template a partir das imagens de um arquivo (em "Editar o vídeo todo com Zivo IA"). */
export const estimarKit = (imagens: number): number => (imagens > 0 ? estimarKits(imagens, 1) : 0)

/**
 * "Inserir mídias com IA": o roteiro cortado (caracteres) e as imagens escolhidas. Esforço médio; a saída cresce com
 * o número de mídias (o raciocínio e um momento + motivo por mídia).
 */
export function estimarInserirIA(charsRoteiro: number, nMidias: number): number {
  if (nMidias <= 0 || charsRoteiro <= 0) return 0
  const ent = tok(FIXO.inserirIA + charsRoteiro + 120 * nMidias) + TOK_IMAGEM * nMidias + EXTRA_FORMATO
  const sai = Math.min(16000, 1500 + 350 * nMidias)
  return claude(ent, sai)
}

/** Mídias por pedido (a função recusa mais que isso): escolhendo mais, vão em vários pedidos seguidos, e todos levam o roteiro inteiro. */
export const LOTE_IA = 20
export function estimarMomentos(charsRoteiro: number, nMidias: number): number {
  let usd = 0
  for (let i = 0; i < nMidias; i += LOTE_IA) usd += estimarInserirIA(charsRoteiro, Math.min(LOTE_IA, nMidias - i))
  return usd
}

/**
 * "Editar o vídeo todo com Zivo IA", em tokens: as instruções com o catálogo e o formato da resposta, a imagem com os quadros do vídeo de modelo
 * e a resposta. Medido numa conversa de verdade (27/12/2026): 10.220 de instruções e 1.746 de resposta.
 */
const CONVERSA = { fixo: 10400, imagem: 1900, saida: 1750 }
/** Ler as instruções que a IA já tem na memória dela custa bem menos; guardá-las, na primeira vez, um pouco mais. */
const CACHE = { le: 0.05, guarda: 1.25 }
/** Cada resposta do chat: as letras que mudam (a conversa, o vídeo e a fala). `quente` = perguntou há pouco (a memória dela dura 5 min). */
export function estimarConversa(chars: number, imagens = 0, quente = false): number {
  const fixo = CONVERSA.fixo * (quente ? CACHE.le : CACHE.guarda)
  return claude(fixo + Math.max(0, chars) / CPT_MEDIDO + CONVERSA.imagem * imagens + EXTRA_FORMATO, CONVERSA.saida)
}

/**
 * As funções de texto (textos-ia), em letras: as instruções de cada uma. O pedido vai em lotes, e as instruções vão junto em cada um.
 * `falas` = quantas falas ou legendas vão nele.
 */
const TEXTOS = { revisar: 1914, quebrar: 1874, destacar: 1647, traduzir: 1500, dublar: 1460, publicar: 3056, cortes: 2025 }
const textos = (fn: keyof typeof TEXTOS, lotes: number, chars: number, falas: number, saida: number) =>
  chars > 0 ? claude((TEXTOS[fn] * lotes + chars + 7 * falas) / CPT_MEDIDO + EXTRA_FORMATO * lotes, saida) : 0
const lotesDe = (chars: number, max: number) => Math.max(1, Math.ceil(chars / max))
// (as respostas foram medidas em 28/12/2026 num vídeo de 47 s: 740 letras em 10 falas e 15 legendas)
/** Letras por pedido: na revisão, a IA lê bastante do vídeo de uma vez; nas outras, a resposta é longa e os lotes vão ao mesmo tempo. */
export const LOTE_REVISAR = 14000
export const LOTE_TEXTO = 4000
/** "Revisar com Zivo IA": a resposta é só o que muda. */
export const estimarRevisao = (chars: number, falas: number) => textos('revisar', lotesDe(chars, LOTE_REVISAR), chars, falas, 250 * lotesDe(chars, LOTE_REVISAR) + 0.1 * chars)
/** "Quebra de linha com Zivo IA": a fala volta inteira, com as marcas entre as palavras. */
export const estimarQuebra = (chars: number, falas: number) => textos('quebrar', lotesDe(chars, LOTE_TEXTO), chars, falas, 90 * lotesDe(chars, LOTE_TEXTO) + chars / 2.4 + 9 * falas)
/** "Destaques com Zivo IA": as palavras fortes e o emoji de cada fala que tem. */
export const estimarDestaques = (chars: number, falas: number) => textos('destacar', lotesDe(chars, LOTE_TEXTO * 2), chars, falas, 60 * lotesDe(chars, LOTE_TEXTO * 2) + 21 * falas)
/** A legenda em outro idioma: a resposta tem o tamanho dela. */
export const estimarTraducao = (chars: number, legendas: number) => textos('traduzir', lotesDe(chars, LOTE_TEXTO), chars, legendas, 40 * lotesDe(chars, LOTE_TEXTO) + chars / 3 + 11 * legendas)
/** As regras dos textos da tela, que vão escritas no pedido, e o que acompanha cada motion (o tipo dele e o que é dito naquela hora). */
const PEDIDO_TELA = { fixo: 1500, motion: 170 }
/**
 * O que está escrito na tela em outro idioma: n textos com estas letras, em tantos motions. A resposta é como a da legenda; a folga é do que a IA
 * pensa para caber no espaço.
 */
export function estimarTela(chars: number, n: number, motions: number): number {
  if (!(chars > 0)) return 0
  const junto = PEDIDO_TELA.motion * motions
  const lotes = Math.max(1, Math.ceil(chars / 3000), Math.ceil(junto / 2600))
  return claude(((TEXTOS.traduzir + PEDIDO_TELA.fixo) * lotes + junto + chars + 7 * n) / CPT_MEDIDO + EXTRA_FORMATO * lotes, 300 * lotes + chars / 3 + 11 * n)
}
/** "Títulos e capítulos": a fala inteira com os tempos; voltam os títulos, a descrição, os capítulos, as tags e um texto por rede. */
export const estimarPublicar = (chars: number, falas: number) => textos('publicar', 1, chars + 12 * falas, falas, 2200 + chars / 50)
/** Cortes por pedido (a função não devolve mais que isto): pedindo mais, vão em pedidos seguidos, e todos levam a fala inteira. */
export const LOTE_CORTES = 20
/** "Cortes para Reels e Shorts": a fala inteira com os tempos; voltam os trechos, cada um com título, gancho e motivo. */
export function estimarCortes(chars: number, falas: number, cortes: number): number {
  let usd = 0
  for (let i = 0; i < cortes; i += LOTE_CORTES) usd += textos('cortes', 1, chars + 12 * falas, falas, 150 + 130 * Math.min(LOTE_CORTES, cortes - i) + chars / 40)
  return usd
}
/** A dublagem para um idioma: o texto que cabe no tempo (Claude) e a voz (ElevenLabs), que cobra pelas letras faladas. */
export const estimarDublagem = (chars: number, falas: number): { texto: number; voz: number } => ({
  texto: textos('dublar', lotesDe(chars, LOTE_TEXTO), chars + 6 * falas, falas, 60 * lotesDe(chars, LOTE_TEXTO) + chars / 3.2 + 9 * falas),
  voz: (chars * PRECOS.falaMil) / 1000,
})

/** Junta as partes (ignora as que não custam nada). */
export function somar(...partes: Parte[]): Estimativa {
  const ps = partes.filter((p) => p.usd > 0)
  return { usd: ps.reduce((a, p) => a + p.usd, 0), partes: ps }
}

/** Reais com 2 casas; abaixo de 1 centavo mostra "< R$ 0,01". */
export function formatarBRL(usd: number): string {
  const v = usd * PRECOS.dolar
  if (v > 0 && v < 0.005) return '< R$ 0,01'
  return 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** Texto do detalhe (tooltip): cada parte, a faixa provável e o câmbio. */
export function detalhe(e: Estimativa): string {
  const linhas = e.partes.map((p) => p.nome + ': ' + formatarBRL(p.usd))
  linhas.push('Faixa provável: ' + formatarBRL(e.usd * FAIXA.min) + ' a ' + formatarBRL(e.usd * FAIXA.max))
  linhas.push('Câmbio: US$ 1 = ' + formatarBRL(1))
  linhas.push('Estimativa; o valor real depende da resposta da IA.')
  return linhas.join('\n')
}
