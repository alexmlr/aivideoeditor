import { useEffect, useRef, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { traduzErroAuth } from './senha'

interface Cadastro {
  factorId: string
  qr: string
  segredo: string
}

/** Cadastra o Google Authenticator (TOTP): QR code + confirmação com o primeiro código. */
export function MfaCadastro({ aoConcluir }: { aoConcluir: () => void }) {
  const [cad, setCad] = useState<Cadastro | null>(null)
  const [codigo, setCodigo] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const iniciado = useRef(false)

  useEffect(() => {
    // StrictMode roda o efeito duas vezes em desenvolvimento: um cadastro só.
    if (iniciado.current) return
    iniciado.current = true
    ;(async () => {
      // Cadastros que ficaram pela metade (QR gerado e nunca confirmado) atrapalham um novo.
      const { data: lista } = await supabase.auth.mfa.listFactors()
      for (const f of lista?.all ?? []) {
        if (f.status === 'unverified') await supabase.auth.mfa.unenroll({ factorId: f.id })
      }
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: `Authenticator ${Date.now()}` })
      if (error) return setErro(traduzErroAuth(error.message))
      setCad({ factorId: data.id, qr: data.totp.qr_code, segredo: data.totp.secret })
    })()
  }, [])

  async function confirmar(e: FormEvent) {
    e.preventDefault()
    if (!cad) return
    setErro('')
    setEnviando(true)
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: cad.factorId, code: codigo.replace(/\D/g, '') })
    setEnviando(false)
    if (error) return setErro(traduzErroAuth(error.message))
    aoConcluir()
  }

  return (
    <div className="mfa">
      <ol className="passos">
        <li>Abra o <b>Google Authenticator</b> (ou Microsoft Authenticator, Authy) no celular.</li>
        <li>Toque em <b>+</b> e escolha <b>Ler código QR</b>.</li>
        <li>Digite abaixo o código de 6 dígitos que aparecer no app.</li>
      </ol>
      <div className="mfa-qr">
        {cad ? <img src={cad.qr} alt="Código QR para o Authenticator" width={180} height={180} /> : <span className="lab">Gerando…</span>}
      </div>
      {cad && (
        <details className="dica">
          <summary>Não consegue ler o QR? Digite a chave</summary>
          <code className="segredo">{cad.segredo}</code>
        </details>
      )}
      <form className="form-coluna" onSubmit={confirmar}>
        <label className="field">
          <span className="lab">Código de 6 dígitos</span>
          <input
            className="codigo"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={7}
            required
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
          />
        </label>
        {erro && <div className="msg err" role="alert">{erro}</div>}
        <button className="primary" type="submit" disabled={!cad || enviando}>{enviando ? 'Confirmando…' : 'Ativar'}</button>
      </form>
    </div>
  )
}
