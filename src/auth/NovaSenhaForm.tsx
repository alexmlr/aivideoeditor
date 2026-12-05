import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { problemaSenha, traduzErroAuth, SENHA_MIN } from './senha'

/** Define a nova senha do usuário logado. */
export function NovaSenhaForm({ email, aoConcluir, rotulo = 'Salvar nova senha' }: {
  email?: string
  aoConcluir: () => void
  rotulo?: string
}) {
  const [senha, setSenha] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function salvar(e: FormEvent) {
    e.preventDefault()
    const problema = problemaSenha(senha, confirmar, email)
    if (problema) return setErro(problema)
    setErro('')
    setSalvando(true)
    const { error } = await supabase.auth.updateUser({ password: senha })
    if (!error) await supabase.rpc('senha_trocada')
    setSalvando(false)
    if (error) return setErro(traduzErroAuth(error.message))
    setSenha('')
    setConfirmar('')
    aoConcluir()
  }

  return (
    <form className="form-coluna" onSubmit={salvar}>
      <label className="field">
        <span className="lab">Nova senha</span>
        <input type="password" autoComplete="new-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
      </label>
      <label className="field">
        <span className="lab">Repita a nova senha</span>
        <input type="password" autoComplete="new-password" required value={confirmar} onChange={(e) => setConfirmar(e.target.value)} />
      </label>
      <p className="dica">Pelo menos {SENHA_MIN} caracteres, com letras e números.</p>
      {erro && <div className="msg err" role="alert">{erro}</div>}
      <button className="primary" type="submit" disabled={salvando}>{salvando ? 'Salvando…' : rotulo}</button>
    </form>
  )
}
