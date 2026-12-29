// Pede uma imagem ou um vídeo à IA, pelo motor escolhido (motoresIA.ts): a miniatura da Finalização e "Gerar mídias com Zivo IA".
// As chaves ficam no servidor, e o vídeo do usuário nunca sobe (só o quadro da miniatura, se ele quiser).
//  - Nano Banana 3: Edge Function "gerar-imagem", direto no Google. A imagem vem na mesma resposta.
//  - Os outros: Edge Function "higgsfield", em duas partes. 'enviar' devolve uma ficha assinada, e 'ver' é chamado até o
//    arquivo ficar pronto (vídeo leva minutos).
import { SUPABASE_CHAVE_PUBLICA, SUPABASE_URL, supabase } from '../lib/supabase'
import { projetoAtual, somarCustoIA } from './consumo'
import { motorIA, motorNaoAtende, motorReserva, porqueNaoAtende, type TarefaIA } from './motoresIA'
import { pausa } from './relogio'
import { semMarcas } from './papel'
import { souAdmin } from './quemVe'
import { SemChave } from './transcricao'

/**
 * Erro da geração, com o código da função: 'recusou' (filtro de conteúdo) ou 'falhou' (vale tentar de novo). Nos dois casos
 * o pedido não é cobrado, e a mensagem diz isso (motivo é o texto sem esse aviso), a não ser que a função avise que foi.
 */
export class ErroGeracao extends Error {
  readonly semCobranca: boolean
  constructor(
    public motivo: string,
    public codigo?: string,
    readonly cobrado = false,
    /** A resposta do servidor (0 = não veio dele). */
    readonly status = 0,
  ) {
    const sem = !cobrado && (codigo === 'recusou' || codigo === 'falhou')
    super(sem ? motivo + ' Não houve cobrança por esta mídia.' : motivo)
    this.semCobranca = sem
  }
}

async function chamar(funcao: 'gerar-imagem' | 'higgsfield', corpo: Record<string, unknown>): Promise<Response> {
  const { data: sessao } = await supabase.auth.getSession()
  const token = sessao.session?.access_token
  if (!token) throw new Error('Entre na sua conta de novo.')
  const r = await fetch(SUPABASE_URL + '/functions/v1/' + funcao, {
    method: 'POST',
    headers: { authorization: 'Bearer ' + token, apikey: SUPABASE_CHAVE_PUBLICA, 'content-type': 'application/json' },
    body: JSON.stringify({ ...corpo, ...projetoAtual() }),
  }).catch(() => null)
  if (!r) throw new Error('Sem conexão com o servidor.')
  if (!r.ok) {
    const j: { erro?: string; codigo?: string; cobrado?: boolean } = await r.json().catch(() => ({}))
    const msg = semMarcas(j.erro || 'A IA respondeu ' + r.status + '.')
    if (j.codigo === 'sem_chave') throw new SemChave(msg)
    throw new ErroGeracao(msg, j.codigo, j.cobrado, r.status)
  }
  return r
}

const paraDataUrl = (b: Blob) =>
  new Promise<string>((ok, erro) => {
    const r = new FileReader()
    r.onload = () => ok(String(r.result))
    r.onerror = () => erro(r.error)
    r.readAsDataURL(b)
  })

export interface PedidoIA {
  tarefa: TarefaIA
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

/** Gera (gasta crédito do Google ou do Higgsfield) e devolve o arquivo; o custo já entra no total do editor (administradores). */
export async function gerarMidia(p: PedidoIA): Promise<Blob> {
  const { quadro, ...resto } = p
  const corpo = { ...resto, imagem: quadro ? await paraDataUrl(quadro) : undefined }
  const r = motorIA(p.motor)?.google ? await chamar('gerar-imagem', corpo) : await peloHiggsfield(p.tarefa === 'video', corpo)
  somarCustoIA(Number(r.headers.get('x-custo')))
  const blob = await r.blob()
  return p.tarefa === 'video' ? blob : await leve(blob)
}

/** O motor recusou, falhou ou não atende esta chave, e nada foi cobrado. (com o servidor sem resposta ou o motor demorando demais, não dá para saber) */
const foiOMotor = (e: unknown) => e instanceof SemChave || (e instanceof ErroGeracao && !e.cobrado && [422, 502, 503].includes(e.status))
/**
 * Faz com o motor pedido e, se ele não atender e nada tiver sido cobrado, com o reserva dele. Um que não atende esta chave (sem faturamento,
 * no limite…) sai da vez nas próximas. `aoTrocar` recebe o reserva e o motivo. Se o reserva também não atender, vale o erro do pedido.
 */
export async function comReserva<T>(motor: string, t: TarefaIA, f: (motor: string) => Promise<T>, aoTrocar: (reserva: string, motivo: string) => void): Promise<T> {
  const outro = motorReserva(motor, t)
  if (!outro) return f(motor)
  let porque = porqueNaoAtende(motor) ?? ''
  let erro: unknown = new ErroGeracao(porque)
  if (!porque) {
    try {
      return await f(motor)
    } catch (e) {
      if (!foiOMotor(e)) throw e
      erro = e
      porque = e instanceof ErroGeracao ? e.motivo : (e as Error).message
      if (!(e instanceof ErroGeracao) || !e.codigo) motorNaoAtende(motor, porque)
    }
  }
  const r = await f(outro).catch((e: unknown) => {
    throw foiOMotor(e) ? erro : e
  })
  aoTrocar(outro, porque)
  return r
}

/**
 * O pedido feito num painel. O administrador escolheu o motor, e vale ele. As outras pessoas não veem qual é: se ele não atender e nada tiver
 * sido cobrado, entra o reserva, sem dizer nada (`aoTrocar` recebe qual foi).
 */
export const noPainel = <T,>(motor: string, t: TarefaIA, f: (motor: string) => Promise<T>, aoTrocar: (reserva: string) => void = () => {}): Promise<T> =>
  souAdmin() ? f(motor) : comReserva(motor, t, f, aoTrocar)

async function peloHiggsfield(video: boolean, corpo: Record<string, unknown>): Promise<Response> {
  const { ficha }: { ficha: string } = await (await chamar('higgsfield', { acao: 'enviar', ...corpo })).json()
  const t0 = Date.now()
  let espera = video ? 6000 : 2500
  // vídeo: até 15 min; imagem: até 4 min
  while (Date.now() - t0 < (video ? 15 : 4) * 60_000) {
    await pausa(espera)
    espera = Math.min(video ? 12_000 : 6000, espera * 1.3)
    const r = await chamar('higgsfield', { acao: 'ver', ficha })
    // JSON: ainda na fila ou gerando
    if (!(r.headers.get('content-type') || '').includes('application/json')) return r
  }
  throw new Error('A geração demorou demais. Tente de novo daqui a pouco.')
}

/** Um PNG grande (2K dá uns 7 MB) vira JPEG: ocupa bem menos em Minhas mídias, e o YouTube aceita a miniatura. */
async function leve(b: Blob): Promise<Blob> {
  if (b.type !== 'image/png' || b.size < 2e6) return b
  const img = await createImageBitmap(b).catch(() => null)
  if (!img) return b
  const c = document.createElement('canvas')
  c.width = img.width
  c.height = img.height
  c.getContext('2d')!.drawImage(img, 0, 0)
  img.close()
  return (await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.92))) ?? b
}
