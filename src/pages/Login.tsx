import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthProvider'
import { traduzErroAuth } from '../auth/senha'
import { Logo } from '../components/Logo'
import { RodapeLegal } from '../components/RodapeLegal'

export function Login() {
  const { session, carregando } = useAuth()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  if (!carregando && session) return <Navigate to="/" replace />

  async function entrar(e: FormEvent) {
    e.preventDefault()
    setErro('')
    setEnviando(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha })
    setEnviando(false)
    if (error) setErro(traduzErroAuth(error.message))
  }

  return (
    <div className="center">
      <form className="card login" onSubmit={entrar}>
        <Logo />
        <div>
          <h1>Entrar</h1>
          <p className="sub">Acesso restrito a usuários cadastrados.</p>
        </div>
        <label className="field">
          <span className="lab">E-mail</span>
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field">
          <span className="lab">Senha</span>
          <input type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
        </label>
        {erro && <div className="msg err" role="alert">{erro}</div>}
        <button className="primary" type="submit" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
        <Link to="/recuperar" className="link-sec">Esqueci minha senha</Link>
      </form>
      <RodapeLegal />
    </div>
  )
}
