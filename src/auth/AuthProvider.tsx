import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, type Perfil } from '../lib/supabase'

interface AuthState {
  carregando: boolean
  session: Session | null
  perfil: Perfil | null
  sair: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const [sessaoPronta, setSessaoPronta] = useState(false)
  const [perfilPronto, setPerfilPronto] = useState(false)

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
    if (!userId) {
      setPerfil(null)
      setPerfilPronto(true)
      return
    }
    let vivo = true
    setPerfilPronto(false)
    supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data }) => {
        if (!vivo) return
        setPerfil((data as Perfil | null) ?? null)
        setPerfilPronto(true)
      })
    return () => {
      vivo = false
    }
  }, [userId])

  const sair = async () => {
    await supabase.auth.signOut()
  }

  return (
    <AuthContext.Provider value={{ carregando: !sessaoPronta || !perfilPronto, session, perfil, sair }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>')
  return ctx
}
