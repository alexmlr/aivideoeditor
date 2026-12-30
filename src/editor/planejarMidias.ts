// "Planejar com Zivo IA" (Gerar com IA, fase 1) pela Edge Function "planejar-midias": o Claude, direto na API da Anthropic
// (a chave fica no servidor), lê a transcrição inteira e o que o criador contou sobre o vídeo, entende o tema e escolhe
// as falas que ganham mídia, com a cena de cada uma. Nada é gerado aqui: a geração é do gerarIA.ts.
import { SUPABASE_CHAVE_PUBLICA, SUPABASE_URL, supabase } from '../lib/supabase'
import { projetoAtual, somarCustoIA } from './consumo'
import { semMarcas } from './papel'
import { SemChave } from './transcricao'

export interface PedidoPlano {
  /** as falas sem mídia: onde a IA pode pôr uma */
  falas: { uid: number; texto: string }[]
  /** até quantas mídias */
  n: number
  tipo: 'imagem' | 'video'
  estilo: string
  /** o que o criador escreveu sobre o vídeo */
  sobre?: string
  /** a transcrição inteira do vídeo editado, uma fala por linha */
  roteiro?: string
}

export interface CenaPlanejada {
  uid: number
  /** para o gerador, em inglês */
  cena: string
  /** a mesma cena em português, para o usuário */
  cena_pt: string
}

export async function planejarCenas(p: PedidoPlano): Promise<{ tema: string; cenas: CenaPlanejada[] }> {
  const { data: sessao } = await supabase.auth.getSession()
  const token = sessao.session?.access_token
  if (!token) throw new Error('Entre na sua conta de novo.')
  const r = await fetch(SUPABASE_URL + '/functions/v1/planejar-midias', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + token, apikey: SUPABASE_CHAVE_PUBLICA, 'content-type': 'application/json' },
    body: JSON.stringify({ ...p, ...projetoAtual() }),
  }).catch(() => null)
  if (!r) throw new Error('Sem conexão com o servidor.')
  const j: { tema?: string; cenas?: CenaPlanejada[]; custo?: number; erro?: string; codigo?: string } = await r.json().catch(() => ({}))
  if (!r.ok) {
    const msg = semMarcas(j.erro || 'A Zivo IA respondeu ' + r.status + '.')
    if (j.codigo === 'sem_chave') throw new SemChave(msg)
    throw new Error(msg)
  }
  somarCustoIA(j.custo)
  return { tema: j.tema ?? '', cenas: j.cenas ?? [] }
}
