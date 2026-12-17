// Convites da equipe (só o gestor): criar o link, ver os pendentes, trocar o link e cancelar.
import { useState, type FormEvent } from 'react'
import { Modal } from '../components/Modal'
import { supabase } from '../lib/supabase'

export interface ConvitePendente {
  id: string
  email: string
  expira_em: string
}

export const conviteVale = (c: ConvitePendente) => new Date(c.expira_em).getTime() > Date.now()
const dia = (d: string) => new Date(d).toLocaleDateString('pt-BR')

/** Com `email`, gera de cara um link novo para esse convite. */
export function ModalConvidar({ organizacao, empresa, email: inicial = '', aoMudar, aoFechar }: {
  organizacao: string
  empresa: string
  email?: string
  aoMudar: () => void
  aoFechar: () => void
}) {
  const [email, setEmail] = useState(inicial)
  const [link, setLink] = useState('')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [copiado, setCopiado] = useState(false)

  async function criar(e: FormEvent) {
    e.preventDefault()
    setErro('')
    setOcupado(true)
    const { data, error } = await supabase.rpc('convite_criar', { p_organizacao: organizacao, p_email: email })
    setOcupado(false)
    if (error) return setErro(error.message)
    setLink(`${location.origin}/convite#${data}`)
    aoMudar()
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(link)
      setCopiado(true)
    } catch {
      setErro('Não foi possível copiar. Selecione o link e copie com Ctrl+C.')
    }
  }

  if (link) {
    return (
      <Modal key="link" titulo="Link do convite" sub={`Envie este link para ${email.trim()}. Ele só funciona para esse e-mail e vale por 7 dias.`} aoFechar={aoFechar}>
        <div className="modal-form">
          <input readOnly aria-label="Link do convite" value={link} onFocus={(e) => e.target.select()} />
          <p className="dica">O link aparece só agora. Se perder, use "Novo link" na lista de convites.</p>
          {erro && <div className="msg err" role="alert">{erro}</div>}
          <div className="modal-acoes">
            <button type="button" onClick={aoFechar}>Fechar</button>
            <button type="button" className="primary" onClick={copiar}>{copiado ? 'Copiado' : 'Copiar link'}</button>
          </div>
        </div>
      </Modal>
    )
  }

  return (
    <Modal
      key="form"
      titulo={inicial ? 'Gerar novo link' : 'Convidar pessoa'}
      sub={inicial
        ? 'O link anterior deixa de funcionar, e o prazo volta a 7 dias.'
        : `A pessoa entra em ${empresa} como editor. O convite reserva uma vaga.`}
      aoFechar={aoFechar}
    >
      <form className="modal-form" onSubmit={criar}>
        <label className="field">
          <span>E-mail</span>
          <input type="email" required maxLength={254} readOnly={!!inicial} value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        {erro && <div className="msg err" role="alert">{erro}</div>}
        <div className="modal-acoes">
          <button type="button" onClick={aoFechar}>Cancelar</button>
          <button type="submit" className="primary" disabled={ocupado}>{inicial ? 'Gerar novo link' : 'Criar convite'}</button>
        </div>
      </form>
    </Modal>
  )
}

export function ListaConvites({ convites, aoNovoLink, aoCancelar }: {
  convites: ConvitePendente[]
  aoNovoLink: (email: string) => void
  aoCancelar: (c: ConvitePendente) => void
}) {
  if (!convites.length) return null
  return (
    <>
      <h2 className="equipe-secao">Convites pendentes</h2>
      <ul className="pessoas">
        {convites.map((c) => (
          <li key={c.id}>
            <div>
              <b>{c.email}</b>
              <span>{conviteVale(c) ? `vale até ${dia(c.expira_em)}` : `venceu em ${dia(c.expira_em)}`}</span>
            </div>
            {!conviteVale(c) && <span className="tag bloq">Vencido</span>}
            <button aria-label={`Novo link para ${c.email}`} onClick={() => aoNovoLink(c.email)}>Novo link</button>
            <button aria-label={`Cancelar o convite de ${c.email}`} onClick={() => aoCancelar(c)}>Cancelar</button>
          </li>
        ))}
      </ul>
    </>
  )
}
