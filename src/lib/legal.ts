// Termos de uso e política de privacidade (tabelas legal_documentos e legal_aceites).
import { supabase } from './supabase'

export type TipoLegal = 'termos' | 'privacidade'
export const DOCUMENTOS: { tipo: TipoLegal; nome: string; rota: string }[] = [
  { tipo: 'termos', nome: 'Termos de uso', rota: '/termos' },
  { tipo: 'privacidade', nome: 'Política de privacidade', rota: '/privacidade' },
]
export const TEXTO_MIN = 100

export interface DocumentoLegal {
  versao: number
  texto: string
  publicado_em: string
}
export interface Pendente {
  tipo: TipoLegal
  versao: number
}

/** A versão em vigor (null = ainda não publicado). */
export async function lerDocumento(tipo: TipoLegal): Promise<DocumentoLegal | null> {
  const { data, error } = await supabase.from('legal_documentos').select('versao, texto, publicado_em').eq('tipo', tipo).order('versao', { ascending: false }).limit(1).maybeSingle()
  if (error) throw new Error(error.message)
  return data
}

export async function publicarDocumento(tipo: TipoLegal, texto: string): Promise<number> {
  const { data, error } = await supabase.rpc('legal_publicar', { p_tipo: tipo, p_texto: texto })
  if (error) throw new Error(error.message)
  return data as number
}

/** O que falta aceitar. Se a consulta falhar, não trava ninguém (vai para o log). */
export async function lerPendentes(): Promise<Pendente[]> {
  const { data, error } = await supabase.rpc('legal_pendentes')
  if (error) {
    console.error('termos', error.message)
    return []
  }
  return (data ?? []) as Pendente[]
}

export async function aceitar(pendentes: Pendente[]) {
  const v = (t: TipoLegal) => pendentes.find((p) => p.tipo === t)?.versao ?? null
  const { error } = await supabase.rpc('legal_aceitar', { p_termos: v('termos'), p_privacidade: v('privacidade') })
  if (error) throw new Error(error.message)
}
