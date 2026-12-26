// Estimativa do custo de IA de cada ação, antes de clicar (mostrada só para administradores, em reais).
// É uma conta aproximada no navegador: tokens ≈ caracteres ÷ 3,5 e a saída proporcional à entrada.
// Preços conferidos em 12/12/2026; quando mudarem, troque aqui (no futuro, uma tabela editável pelo admin).

/** Preços em dólar e câmbio usado na conversão. */
export const PRECOS = {
  /** Claude Opus 5.5: US$ por milhão de tokens. */
  claude: { entrada: 4, saida: 20 },
  /** ElevenLabs Scribe (transcrição em lote): US$ por hora de áudio. */
  scribeHora: 0.2,
  /** ElevenLabs, fala gerada ("Corrigir palavra"): US$ por mil letras (copiar a voz não é cobrado). */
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
/** Tokens que a API acrescenta com o formato JSON (structured outputs). */
const EXTRA_FORMATO = 300
/** Instruções fixas de cada função (caracteres, medidos em supabase/functions). */
const FIXO = { decupar: 5950, inserts: 1300, motionPedidos: 2700, motionAuto: 3300, inserirIA: 1900, cenas: 2700, ajustarAudio: 3900 }
/** Tokens de uma imagem enviada à IA (lado maior de 768 px: no máximo ~790). */
const TOK_IMAGEM = 800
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

/** Decupagem a partir do tamanho do pedido (caracteres do texto enviado à IA). Esforço médio, até 32 mil tokens de saída. */
export function estimarDecupagem(charsPedido: number): number {
  if (charsPedido <= 0) return 0
  const ent = tok(FIXO.decupar + charsPedido) + EXTRA_FORMATO
  const sai = Math.min(32000, 1500 + 0.35 * tok(charsPedido))
  return claude(ent, sai)
}

/** Tamanho provável do pedido da decupagem quando ainda não há transcrição (só a duração). */
export function charsPedidoPorDuracao(segundos: number, charsRoteiro = 0): number {
  return (segundos / 60) * CHARS_POR_MINUTO + Math.min(charsRoteiro, 60000) + 300
}

/** "Buscar vídeo": a IA transforma a seleção num termo em inglês. Esforço baixo, resposta curta. */
export function estimarTermoInsert(charsFala: number): number {
  return claude(tok(FIXO.inserts + Math.min(charsFala, 4000) + 400) + EXTRA_FORMATO, 400)
}

/**
 * "Planejar com IA" (Gerar com IA): a transcrição inteira, o que o criador escreveu e as falas sem mídia (caracteres).
 * Esforço médio; a saída é o tema e uma cena (inglês + português) por mídia, mais o raciocínio.
 */
export function estimarPlanoCenas(charsTexto: number, nCenas: number): number {
  if (charsTexto <= 0) return 0
  return claude(tok(FIXO.cenas + Math.min(charsTexto, 26000)) + EXTRA_FORMATO, Math.min(8000, 500 + 150 * nCenas))
}

/**
 * As ideias de abertura (aba Abertura): a transcrição e o que o criador escreveu (caracteres). Medido numa chamada de verdade
 * (26/12/2026, vídeo de 4 min com 3.389 letras de fala): 3.517 tokens de entrada e 644 de saída, com folga na saída.
 */
export const estimarIdeias = (charsTexto: number): number => (charsTexto > 0 ? claude(2150 + Math.min(charsTexto, 17500) / 2.5, 900) : 0)

/** "Pedir por texto" (Tratamento de áudio): o pedido, as medidas da gravação e os ajustes. Esforço baixo, resposta curta. */
export function estimarAjusteAudio(charsPedido: number): number {
  return claude(tok(FIXO.ajustarAudio + Math.min(charsPedido, 600) + 900) + EXTRA_FORMATO, 750)
}

/** "Corrigir palavra": a frase inteira é falada, uma vez por versão. */
export function estimarPalavra(letras: number, versoes: number): number {
  return (Math.max(0, letras) * versoes * PRECOS.falaMil) / 1000
}

/** "Trilha e efeitos": a IA cobra pela duração do som. */
export const estimarSom = (tipo: 'trilha' | 'efeito', segundos: number) => (Math.max(0, segundos) / 60) * PRECOS.somMin[tipo]

/** "Gerar motions com a IA": com falas marcadas (pedidos) ou lendo o roteiro inteiro (auto). */
export function estimarMotion(charsTexto: number, acao: 'pedidos' | 'auto', nPedidos = 0): number {
  if (charsTexto <= 0) return 0
  const fixo = acao === 'pedidos' ? FIXO.motionPedidos : FIXO.motionAuto
  const ent = tok(fixo + charsTexto) + EXTRA_FORMATO
  const sai = acao === 'pedidos' ? Math.min(6000, 600 + 250 * nPedidos) : Math.min(8000, 1200 + 0.4 * tok(charsTexto))
  return claude(ent, sai)
}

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
