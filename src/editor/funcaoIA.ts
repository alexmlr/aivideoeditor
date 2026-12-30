// As chamadas do Tratamento da Voz às funções de IA do servidor (Supabase Edge Functions). A conta aberta vai junto, e o erro
// que a função explica vira uma exceção com o texto dela.
import { SUPABASE_CHAVE_PUBLICA, SUPABASE_URL, supabase } from '../lib/supabase'
import { projetoAtual } from './consumo'
import { semMarcas } from './papel'
import { souAdmin } from './quemVe'

/** Por que o pedido nem saiu. Se a função ainda não está no servidor, o navegador o barra antes de enviar, e isso parece falta de internet. */
async function semResposta(url: string, funcao: string) {
  const falta = await fetch(url).then((r) => r.status === 404, () => false)
  if (!falta) return 'Sem conexão com o servidor.'
  return souAdmin() ? 'A função "' + funcao + '" ainda não foi publicada no Supabase.' : 'Esta parte da Zivo IA ainda não está no ar. Nada foi cobrado.'
}

/** Manda os dados (em JSON; com arquivos, num formulário) e devolve a resposta, já conferida. */
export async function chamarIA(funcao: string, dados: object, arquivos?: Record<string, Blob>): Promise<Response> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) throw new Error('Entre na sua conta de novo.')
  const headers: Record<string, string> = { authorization: 'Bearer ' + token, apikey: SUPABASE_CHAVE_PUBLICA }
  const json = JSON.stringify({ ...dados, ...projetoAtual() })
  let body: string | FormData = json
  if (arquivos) {
    body = new FormData()
    body.append('dados', json)
    for (const [nome, a] of Object.entries(arquivos)) body.append(nome, a, nome + '.wav')
  } else headers['content-type'] = 'application/json'
  const url = SUPABASE_URL + '/functions/v1/' + funcao
  const r = await fetch(url, { method: 'POST', headers, body }).catch(() => null)
  if (!r) throw new Error(await semResposta(url, funcao))
  if (r.ok) return r
  const j: { erro?: string } = await r.json().catch(() => ({}))
  throw new Error(semMarcas(j.erro || 'A Zivo IA respondeu ' + r.status + '.'))
}

/**
 * O andamento enquanto a IA responde: ela não informa o dela, então é pelo tempo esperado (s), cada vez mais devagar, até 95%.
 * Devolve como parar.
 */
export function andamento(esperado: number, aoMudar: (pct: number) => void): () => void {
  const t0 = performance.now()
  const id = setInterval(() => aoMudar(Math.max(0.03, 0.95 * (1 - Math.exp((-2.2 * (performance.now() - t0)) / 1000 / esperado)))), 160)
  return () => clearInterval(id)
}
