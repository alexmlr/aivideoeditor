import { useEffect, useState } from 'react'
import type { Factor } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthProvider'
import { NovaSenhaForm } from '../auth/NovaSenhaForm'
import { MfaCadastro } from '../auth/MfaCadastro'
import { traduzErroAuth } from '../auth/senha'

export function Conta() {
  const { session, perfil } = useAuth()
  const [senhaOk, setSenhaOk] = useState(false)
  const [fator, setFator] = useState<Factor | null>(null)
  const [cadastrando, setCadastrando] = useState(false)
  const [erro, setErro] = useState('')

  async function carregarFatores() {
    const { data } = await supabase.auth.mfa.listFactors()
    setFator(data?.totp.find((f) => f.status === 'verified') ?? null)
  }

  useEffect(() => {
    carregarFatores()
  }, [])

  async function desativar() {
    if (!fator) return
    setErro('')
    const { error } = await supabase.auth.mfa.unenroll({ factorId: fator.id })
    if (error) return setErro(traduzErroAuth(error.message))
    await supabase.auth.refreshSession()
    carregarFatores()
  }

  const admin = perfil?.role === 'admin'

  return (
    <main className="page">
      <div className="card conta">
        <h1>Minha conta</h1>
        <p className="sub">{session?.user.email}</p>

        <section>
          <h2>Senha</h2>
          {senhaOk ? (
            <div className="msg ok" role="status">Senha alterada.</div>
          ) : (
            <NovaSenhaForm email={session?.user.email} rotulo="Trocar senha" aoConcluir={() => setSenhaOk(true)} />
          )}
        </section>

        <section>
          <h2>Verificação em 2 etapas</h2>
          {fator ? (
            <>
              <p className="sub">
                <span className="tag ok">Ativa</span> desde {new Date(fator.created_at).toLocaleDateString('pt-BR')}.
                O login pede o código do Authenticator depois da senha.
              </p>
              {admin ? (
                <p className="dica">Obrigatória para administradores.</p>
              ) : (
                <button onClick={desativar}>Desativar</button>
              )}
            </>
          ) : cadastrando ? (
            <MfaCadastro aoConcluir={() => { setCadastrando(false); carregarFatores() }} />
          ) : (
            <>
              <p className="sub">Além da senha, o login pede um código de 6 dígitos do Google Authenticator no celular.</p>
              <button className="primary" onClick={() => setCadastrando(true)}>Ativar</button>
            </>
          )}
          {erro && <div className="msg err" role="alert">{erro}</div>}
        </section>
      </div>
    </main>
  )
}
