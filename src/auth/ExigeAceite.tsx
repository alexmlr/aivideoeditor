// Antes de usar o app: a pessoa aceita a versão em vigor dos termos e da política (no primeiro acesso e quando o texto muda).
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { create } from 'zustand'
import { Logo } from '../components/Logo'
import { aceitar, DOCUMENTOS, lerPendentes, type Pendente } from '../lib/legal'
import { useAuth } from './AuthProvider'

/** Uma consulta por conta, lembrada entre as telas. */
const useAceite = create<{ de: string; pendentes: Pendente[] | null }>(() => ({ de: '', pendentes: null }))

export function ExigeAceite({ children }: { children: ReactNode }) {
  const { session, sair } = useAuth()
  const uid = session?.user.id ?? ''
  const { de, pendentes } = useAceite()
  const [marcado, setMarcado] = useState(false)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    if (!uid || useAceite.getState().de === uid) return
    useAceite.setState({ de: uid, pendentes: null })
    void lerPendentes().then((p) => useAceite.getState().de === uid && useAceite.setState({ pendentes: p }))
  }, [uid])

  if (de !== uid || !pendentes) return <div className="center lab">Carregando…</div>
  if (!pendentes.length) return children

  async function confirmar(e: FormEvent) {
    e.preventDefault()
    setErro('')
    setEnviando(true)
    try {
      await aceitar(pendentes!)
      useAceite.setState({ pendentes: await lerPendentes() })
      setMarcado(false)
    } catch (x) {
      setErro((x as Error).message)
    }
    setEnviando(false)
  }

  return (
    <div className="center">
      <form className="card login" onSubmit={confirmar}>
        <Logo />
        <div>
          <h1>Antes de continuar</h1>
          <p className="sub">Leia os textos abaixo. Eles abrem em outra aba.</p>
        </div>
        <label className="aceite">
          <input type="checkbox" checked={marcado} onChange={(e) => setMarcado(e.target.checked)} />
          <span>
            Li e aceito os {DOCUMENTOS.map((d, i) => (
              <span key={d.tipo}>
                {i > 0 && ' e a '}
                <a href={d.rota} target="_blank" rel="noreferrer">{d.nome}</a>
              </span>
            ))}
          </span>
        </label>
        {erro && <div className="msg err" role="alert">{erro}</div>}
        <button className="primary" type="submit" disabled={!marcado || enviando}>{enviando ? 'Salvando…' : 'Continuar'}</button>
        <button type="button" className="link-sec" onClick={sair}>Sair</button>
      </form>
    </div>
  )
}
