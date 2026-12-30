// Pede uma imagem à IA (a miniatura da Finalização, "Gerar mídias com Zivo IA" e a cena da abertura) pela Edge Function "gerar-imagem", direto
// no Google. A chave fica no servidor, a imagem vem na mesma resposta, e o vídeo do usuário nunca sobe (só o quadro da miniatura, se ele quiser).
import { SUPABASE_CHAVE_PUBLICA, SUPABASE_URL, supabase } from '../lib/supabase'
import { projetoAtual, somarCustoIA } from './consumo'
import type { TarefaIA } from './motoresIA'
import { semMarcas } from './papel'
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
    cobrado = false,
  ) {
    const sem = !cobrado && (codigo === 'recusou' || codigo === 'falhou')
    super(sem ? motivo + ' Não houve cobrança por esta mídia.' : motivo)
    this.semCobranca = sem
  }
}

export interface PedidoIA {
  tarefa: TarefaIA
  formato: '16:9' | '9:16'
  /** miniatura */
  titulo?: string
  estilo?: string
  extra?: string
  quadro?: Blob | null
  /** imagem */
  cena?: string
}

const paraDataUrl = (b: Blob) =>
  new Promise<string>((ok, erro) => {
    const r = new FileReader()
    r.onload = () => ok(String(r.result))
    r.onerror = () => erro(r.error)
    r.readAsDataURL(b)
  })

/** Gera (gasta crédito do Google) e devolve a imagem; o custo já entra no total do editor (administradores). */
export async function gerarMidia({ quadro, ...pedido }: PedidoIA): Promise<Blob> {
  const { data: sessao } = await supabase.auth.getSession()
  const token = sessao.session?.access_token
  if (!token) throw new Error('Entre na sua conta de novo.')
  const imagem = quadro ? await paraDataUrl(quadro) : undefined
  const r = await fetch(SUPABASE_URL + '/functions/v1/gerar-imagem', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + token, apikey: SUPABASE_CHAVE_PUBLICA, 'content-type': 'application/json' },
    body: JSON.stringify({ ...pedido, imagem, ...projetoAtual() }),
  }).catch(() => null)
  if (!r) throw new Error('Sem conexão com o servidor.')
  if (!r.ok) {
    const j: { erro?: string; codigo?: string; cobrado?: boolean } = await r.json().catch(() => ({}))
    const msg = semMarcas(j.erro || 'A Zivo IA respondeu ' + r.status + '.')
    if (j.codigo === 'sem_chave') throw new SemChave(msg)
    throw new ErroGeracao(msg, j.codigo, j.cobrado)
  }
  somarCustoIA(Number(r.headers.get('x-custo')))
  return leve(await r.blob())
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
