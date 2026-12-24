// Geração de imagem e vídeo com o Higgsfield pela Edge Function "higgsfield" (a chave fica no servidor): miniatura da
// Finalização e "Gerar com IA" de Mídias e Motion Graphics. O planejamento das cenas é do Claude (planejarMidias.ts). O pedido vai em duas partes: 'enviar' devolve uma ficha assinada e 'ver' é chamado
// até o arquivo ficar pronto (vídeo leva minutos). Os motores e preços espelham os da função (conferidos em 24/12/2026).
import { SUPABASE_CHAVE_PUBLICA, SUPABASE_URL, supabase } from '../lib/supabase'
import { projetoAtual, somarCustoIA } from './consumo'
import { SemChave } from './transcricao'

export type TipoMotor = 'imagem' | 'video'
export type TarefaHF = 'miniatura' | 'imagem' | 'video'

export interface MotorHF {
  id: string
  nome: string
  tipo: TipoMotor
  /** Uma linha: para que ele é bom. */
  d: string
  /** Aceita o quadro do vídeo como referência (só imagem). */
  edita?: boolean
  /** US$ por imagem ou por segundo de vídeo (preço de tabela; o servidor registra o valor exato do Higgsfield). */
  usd: number
  durs?: number[]
  durMin?: number
  durMax?: number
  selo?: string
}

export const MOTORES_HF: MotorHF[] = [
  { id: 'muse-image', nome: 'Muse Image 2.0', tipo: 'imagem', edita: true, usd: 0.01, d: 'Rápido e barato, usa o quadro como base', selo: 'Padrão' },
  { id: 'ideogram', nome: 'Ideogram 4.0', tipo: 'imagem', edita: true, usd: 0.03, d: 'O melhor para texto escrito na imagem', selo: 'Texto' },
  { id: 'grok-image', nome: 'Grok Image 2.0', tipo: 'imagem', edita: true, usd: 0.04, d: 'Criativo e fiel às referências' },
  { id: 'qwen-image', nome: 'Qwen Image 3', tipo: 'imagem', edita: true, usd: 0.04, d: 'Detalhista, bom com texto' },
  { id: 'marketing-image', nome: 'Marketing Studio Image', tipo: 'imagem', edita: true, usd: 0.0126, d: 'Visual de anúncio e de capa' },
  { id: 'soul-cinema', nome: 'Soul Cinema', tipo: 'imagem', usd: 0.09, d: 'Fotos com cara de cinema' },
  { id: 'recraft-pro', nome: 'Recraft V4.1 Pro', tipo: 'imagem', usd: 0.035, d: 'Design e ilustração' },
  { id: 'z-image', nome: 'Z-Image Turbo', tipo: 'imagem', usd: 0.015, d: 'O mais rápido' },
  { id: 'kling-3-turbo', nome: 'Kling 3.0 Turbo', tipo: 'video', usd: 0.0714, durMin: 3, durMax: 15, d: 'Rápido e com boa qualidade', selo: 'Padrão' },
  { id: 'muse-video', nome: 'Muse Video 2.0', tipo: 'video', usd: 0.08, durMin: 4, durMax: 30, d: 'Equilibrado, de 4 a 30 s' },
  { id: 'seedance-2-5', nome: 'Seedance 2.5', tipo: 'video', usd: 0.1177, durMin: 4, durMax: 30, d: 'A melhor qualidade de imagem' },
  { id: 'happy-wan', nome: 'Happy Wan', tipo: 'video', usd: 0.1, durMin: 2, durMax: 45, d: 'Alta qualidade, cenas longas' },
  { id: 'kling-2-6', nome: 'Kling 2.6 Pro', tipo: 'video', usd: 0.0523, durs: [5, 10], d: 'Movimentos naturais, 5 ou 10 s' },
  { id: 'ltx-2-5', nome: 'LTX-2.5 Fast', tipo: 'video', usd: 0.09, durs: [6, 8, 10], d: 'Câmera cinematográfica, 6 a 10 s' },
  { id: 'wan-3', nome: 'Wan 3.0', tipo: 'video', usd: 0.0375, durMin: 2, durMax: 30, d: 'Barato, de 2 a 30 s', selo: 'Econômico' },
  { id: 'pixverse-v6', nome: 'PixVerse V6', tipo: 'video', usd: 0.025, durMin: 1, durMax: 15, d: 'O mais barato, até 15 s', selo: 'Econômico' },
]
export const motorHF = (id: string) => MOTORES_HF.find((m) => m.id === id) ?? null

const PADRAO: Record<TarefaHF, string> = { miniatura: 'muse-image', imagem: 'muse-image', video: 'kling-3-turbo' }

/** O motor guardado para a tarefa (fica entre sessões). */
export function motorGuardado(t: TarefaHF): string {
  try {
    const v = localStorage.getItem('edv-motor-' + t)
    const m = v ? motorHF(v) : null
    if (m && m.tipo === (t === 'video' ? 'video' : 'imagem')) return m.id
  } catch {
    /* sem localStorage */
  }
  return PADRAO[t]
}
export function guardarMotor(t: TarefaHF, id: string) {
  try {
    localStorage.setItem('edv-motor-' + t, id)
  } catch {
    /* sem localStorage */
  }
}

/** A duração que o motor aceita mais perto da pedida (como na função). */
export function duracaoDoMotor(m: MotorHF, d: number): number {
  if (m.durs) return m.durs.reduce((a, b) => (Math.abs(b - d) < Math.abs(a - d) ? b : a))
  return Math.max(m.durMin ?? 1, Math.min(m.durMax ?? 30, Math.round(d)))
}
/** US$ de uma geração (vídeo: pela duração que o motor aceita). */
export const usdMotor = (m: MotorHF, dur = 0) => m.usd * (m.tipo === 'video' ? duracaoDoMotor(m, dur) : 1)

/** Erro do Higgsfield com o código da função ('falhou': o motor não conseguiu gerar, vale tentar de novo). */
/**
 * Erro do Higgsfield. Recusou (filtro de conteúdo) ou falhou na geração: o pedido não é cobrado, e a mensagem diz isso
 * (motivo é o texto sem esse aviso).
 */
export class ErroHF extends Error {
  readonly semCobranca: boolean
  constructor(
    public motivo: string,
    public codigo?: string,
  ) {
    const sem = codigo === 'recusou' || codigo === 'falhou'
    super(sem ? motivo + ' Não houve cobrança por esta mídia.' : motivo)
    this.semCobranca = sem
  }
}

async function chamar(corpo: Record<string, unknown>): Promise<Response> {
  const { data: sessao } = await supabase.auth.getSession()
  const token = sessao.session?.access_token
  if (!token) throw new Error('Entre na sua conta de novo.')
  const r = await fetch(SUPABASE_URL + '/functions/v1/higgsfield', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + token, apikey: SUPABASE_CHAVE_PUBLICA, 'content-type': 'application/json' },
    body: JSON.stringify({ ...corpo, ...projetoAtual() }),
  }).catch(() => null)
  if (!r) throw new Error('Sem conexão com o servidor.')
  if (!r.ok) {
    const j: { erro?: string; codigo?: string } = await r.json().catch(() => ({}))
    const msg = j.erro || 'A IA respondeu ' + r.status + '.'
    if (j.codigo === 'sem_chave') throw new SemChave(msg)
    throw new ErroHF(msg, j.codigo)
  }
  return r
}

export const paraDataUrl = (b: Blob) =>
  new Promise<string>((ok, erro) => {
    const r = new FileReader()
    r.onload = () => ok(String(r.result))
    r.onerror = () => erro(r.error)
    r.readAsDataURL(b)
  })

export interface PedidoHF {
  tarefa: TarefaHF
  motor: string
  formato: '16:9' | '9:16'
  /** miniatura */
  titulo?: string
  estilo?: string
  extra?: string
  quadro?: Blob | null
  /** imagem e vídeo */
  cena?: string
  duracao?: number
}

const dormir = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

/**
 * Gera (gasta crédito do Higgsfield) e espera ficar pronto. `andamento` recebe 'fila' e 'gerando'.
 * Devolve o arquivo; o custo já entra no total do editor (administradores).
 */
export async function gerarHF(p: PedidoHF, andamento?: (s: 'fila' | 'gerando') => void, cancelado?: () => boolean): Promise<Blob> {
  const { quadro, ...resto } = p
  const r = await chamar({ acao: 'enviar', ...resto, imagem: quadro ? await paraDataUrl(quadro) : undefined })
  const { ficha }: { ficha: string } = await r.json()
  andamento?.('fila')
  const t0 = Date.now()
  let espera = p.tarefa === 'video' ? 6000 : 2500
  // vídeo: até 15 min; imagem: até 4 min
  const limite = p.tarefa === 'video' ? 15 * 60_000 : 4 * 60_000
  while (Date.now() - t0 < limite) {
    await dormir(espera)
    if (cancelado?.()) throw new Error('Cancelado.')
    espera = Math.min(p.tarefa === 'video' ? 12_000 : 6000, espera * 1.3)
    const v = await chamar({ acao: 'ver', ficha })
    if ((v.headers.get('content-type') || '').includes('application/json')) {
      const s: { status?: string } = await v.json()
      andamento?.(s.status === 'in_progress' ? 'gerando' : 'fila')
      continue
    }
    somarCustoIA(Number(v.headers.get('x-custo')))
    return await v.blob()
  }
  throw new Error('A geração demorou demais. Tente de novo daqui a pouco.')
}
