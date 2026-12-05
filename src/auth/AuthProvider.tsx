import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, type Perfil } from '../lib/supabase'

interface AuthState {
  carregando: boolean
  session: Session | null
  perfil: Perfil | null
  erroPerfil: string
  sair: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

interface PerfilCarregado {
  userId: string
  perfil: Perfil | null
  erro: string
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [sessaoPronta, setSessaoPronta] = useState(false)
  const [carregado, setCarregado] = useState<PerfilCarregado | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setSessaoPronta(true)
    })
    // Não chamar o supabase dentro deste callback: o cliente segura um lock e a chamada trava.
    const { data } = supabase.auth.onAuthStateChange((_evento, nova) => setSession(nova))
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id
  useEffect(() => {
    if (!userId) return
    let vivo = true
    supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!vivo) return
        setCarregado({ userId, perfil: (data as Perfil | null) ?? null, erro: error?.message ?? '' })
      })
    return () => {
      vivo = false
    }
  }, [userId])

  // O perfil só vale se foi carregado para o usuário da sessão atual.
  const atual = userId && carregado?.userId === userId ? carregado : null
  const carregando = !sessaoPronta || (!!userId && !atual)

  const sair = async () => {
    await supabase.auth.signOut()
  }

  return (
    <AuthContext.Provider
      value={{ carregando, session, perfil: atual?.perfil ?? null, erroPerfil: atual?.erro ?? '', sair }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>')
  return ctx
}
