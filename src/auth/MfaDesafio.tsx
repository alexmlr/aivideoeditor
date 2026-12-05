import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { traduzErroAuth } from './senha'

/** Pede o código do Authenticator depois da senha. */
export function MfaDesafio() {
  const [codigo, setCodigo] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function verificar(e: FormEvent) {
    e.preventDefault()
    setErro('')
    setEnviando(true)
    const { data: lista, error: erroLista } = await supabase.auth.mfa.listFactors()
    const fator = lista?.totp.find((f) => f.status === 'verified')
    if (erroLista || !fator) {
      setEnviando(false)
      return setErro(traduzErroAuth(erroLista?.message ?? 'Nenhum Authenticator cadastrado nesta conta.'))
    }
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: fator.id, code: codigo.replace(/\D/g, '') })
    setEnviando(false)
    if (error) setErro(traduzErroAuth(error.message))
  }

  return (
    <form className="form-coluna" onSubmit={verificar}>
      <label className="field">
        <span className="lab">Código do Authenticator</span>
        <input
          className="codigo"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={7}
          autoFocus
          required
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
        />
      </label>
      {erro && <div className="msg err" role="alert">{erro}</div>}
      <button className="primary" type="submit" disabled={enviando}>{enviando ? 'Verificando…' : 'Confirmar'}</button>
    </form>
  )
}
