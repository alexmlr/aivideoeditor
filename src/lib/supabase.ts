import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !key) {
  throw new Error('Faltam VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY no .env.local (veja .env.example).')
}

export const supabase = createClient(url, key)

export type Papel = 'admin' | 'user'

export interface Perfil {
  id: string
  email: string
  nome: string | null
  role: Papel
  ativo: boolean
  created_at: string
}
