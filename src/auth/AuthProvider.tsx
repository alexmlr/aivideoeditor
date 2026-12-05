import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, type Perfil } from '../lib/supabase'

type Nivel = 'aal1' | 'aal2'

interface AuthState {
  carregando: boolean
  session: Session | null
  perfil: Perfil | null
  erroPerfil: string
  /** Nível de verificação da sessão atual e o que a conta exige (aal2 = tem 2 fatores cadastrado). */
  nivel: { atual: Nivel; exigido: Nivel } | null
  recarregarPerfil: () => void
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
  const [versaoPerfil, setVersaoPerfil] = useState(0)
  const [nivel, setNivel] = useState<{ userId: string; atual: Nivel; exigido: Nivel } | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setSessaoPronta(true)
    })
    // Não chamar o supabase dentro deste callback: o cliente segura um lock e a chamada trava.
    const { data } = supabase.auth.onAuthStateChange((_evento, nova) => {
      setSession(nova)
      // Ao sair, nada da sessão anterior (perfil, nível já verificado) pode valer para o próximo login.
      if (!nova) {
        setCarregado(null)
        setNivel(null)
      }
    })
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
  }, [userId, versaoPerfil])

  // Recalcula a cada token novo (login, código confirmado, renovação), mantendo o anterior enquanto isso.
  const token = session?.access_token
  useEffect(() => {
    if (!token || !userId) return
    let vivo = true
    supabase.auth.mfa.getAuthenticatorAssuranceLevel().then(({ data }) => {
      if (!vivo) return
      setNivel({
        userId,
        atual: data?.currentLevel === 'aal2' ? 'aal2' : 'aal1',
        exigido: data?.nextLevel === 'aal2' ? 'aal2' : 'aal1',
      })
    })
    return () => {
      vivo = false
    }
  }, [token, userId])

  // Perfil e nível só valem se foram lidos para o usuário da sessão atual.
  const atual = userId && carregado?.userId === userId ? carregado : null
  const nivelAtual = userId && nivel?.userId === userId ? nivel : null
  const carregando = !sessaoPronta || (!!userId && (!atual || !nivelAtual))

  const recarregarPerfil = useCallback(() => setVersaoPerfil((v) => v + 1), [])
  const sair = useCallback(async () => {
    await supabase.auth.signOut()
  }, [])

  return (
    <AuthContext.Provider
      value={{
        carregando,
        session,
        perfil: atual?.perfil ?? null,
        erroPerfil: atual?.erro ?? '',
        nivel: nivelAtual ? { atual: nivelAtual.atual, exigido: nivelAtual.exigido } : null,
        recarregarPerfil,
        sair,
      }}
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
