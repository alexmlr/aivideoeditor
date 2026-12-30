// Apagar uma conta: mostra o que acontece e pede o código do Authenticator na hora (o servidor confere que ele acabou de ser digitado).
import { useState, type FormEvent } from 'react'
import { traduzErroAuth } from '../../auth/senha'
import { Modal } from '../../components/Modal'
import { supabase, type Perfil } from '../../lib/supabase'

export function ApagarConta({ conta, chamar, aoFechar, aoApagar }: {
  conta: Perfil
  chamar: (corpo: Record<string, unknown>) => Promise<unknown>
  aoFechar: () => void
  aoApagar: (historico: boolean) => void
}) {
  const [codigo, setCodigo] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function apagar(e: FormEvent) {
    e.preventDefault()
    setErro('')
    setEnviando(true)
    try {
      const { data: lista, error: erroLista } = await supabase.auth.mfa.listFactors()
      const fator = lista?.totp.find((f) => f.status === 'verified')
      if (erroLista || !fator) throw new Error(traduzErroAuth(erroLista?.message ?? 'Nenhum Authenticator cadastrado nesta conta.'))
      const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: fator.id, code: codigo.replace(/\D/g, '') })
      if (error) throw new Error(traduzErroAuth(error.message))
      const r = (await chamar({ acao: 'apagar', id: conta.id })) as { historico: boolean }
      aoApagar(r.historico)
    } catch (x) {
      setErro((x as Error).message)
      setCodigo('')
      setEnviando(false)
    }
  }

  return (
    <Modal titulo="Apagar conta" aoFechar={aoFechar}>
      <form className="modal-form" onSubmit={apagar}>
        <p>
          <b>{conta.email}</b> não poderá mais entrar. <b>Não dá para desfazer.</b>
        </p>
        <p className="nota">
          Se a conta já teve pagamentos ou uso de IA, esses registros ficam guardados como "Conta excluída", para o financeiro continuar certo.
        </p>
        <label className="field">
          <span>Código do Authenticator</span>
          <input className="codigo" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required value={codigo} onChange={(e) => setCodigo(e.target.value)} />
        </label>
        {erro && <div className="msg err" role="alert">{erro}</div>}
        <button className="btn-perigo" type="submit" disabled={enviando || codigo.replace(/\D/g, '').length !== 6}>
          {enviando ? 'Apagando…' : 'Apagar conta'}
        </button>
      </form>
    </Modal>
  )
}
