import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { traduzErroAuth } from '../auth/senha'
import { Logo } from '../components/Logo'
import { RodapeLegal } from '../components/RodapeLegal'

export function Recuperar() {
  const [email, setEmail] = useState('')
  const [enviado, setEnviado] = useState(false)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setErro('')
    setEnviando(true)
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${location.origin}/nova-senha`,
    })
    setEnviando(false)
    // A mensagem é a mesma exista ou não a conta, para não revelar quem está cadastrado.
    if (error && /rate limit|too many|security purposes|fetch|network/i.test(error.message)) return setErro(traduzErroAuth(error.message))
    setEnviado(true)
  }

  return (
    <div className="center">
      <form className="card login" onSubmit={enviar}>
        <Logo />
        <div>
          <h1>Esqueci minha senha</h1>
          <p className="sub">Enviamos um link para você criar uma senha nova.</p>
        </div>
        {enviado ? (
          <div className="msg ok" role="status">
            Se o e-mail estiver cadastrado, o link chega em alguns minutos. Confira também a caixa de spam.
          </div>
        ) : (
          <>
            <label className="field">
              <span className="lab">E-mail</span>
              <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            {erro && <div className="msg err" role="alert">{erro}</div>}
            <button className="primary" type="submit" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar link'}</button>
          </>
        )}
        <Link to="/login" className="link-sec">Voltar para o login</Link>
      </form>
      <RodapeLegal />
    </div>
  )
}
