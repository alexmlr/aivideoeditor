import { createClient } from '@supabase/supabase-js'

const env = import.meta.env
const url = env.VITE_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL
const key =
  env.VITE_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY

if (!url || !key) {
  throw new Error('Faltam VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY no .env.local (veja .env.example).')
}

export const supabase = createClient(url, key)
/** Para chamadas diretas às Edge Functions (streaming), fora do supabase.functions.invoke. */
export const SUPABASE_URL: string = url
export const SUPABASE_CHAVE_PUBLICA: string = key

export type Papel = 'admin' | 'user'

export interface Perfil {
  id: string
  email: string
  nome: string | null
  role: Papel
  ativo: boolean
  /** Conta com senha provisória: precisa trocar antes de usar o app. */
  trocar_senha?: boolean
  /** Caminho do avatar no bucket público "avatar" (<uid>/<arquivo>), ou null. */
  avatar?: string | null
  /** Ordem dos itens do menu Configurações escolhida pelo admin; null = alfabética. */
  ordem_menu?: string[] | null
  created_at: string
}

export interface Organizacao {
  id: string
  /** Vazio na organização individual: mostra o nome da pessoa. */
  nome: string | null
  tipo: 'individual' | 'corporativo'
  /** Total de usuários que a organização pode ter, contando o gestor. */
  vagas: number
  created_at: string
  membros: { usuario_id: string; papel: 'gestor' | 'editor' }[]
}
