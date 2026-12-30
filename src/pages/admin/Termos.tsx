// Configurações → Termos e privacidade (admin): colar o texto e publicar uma versão nova.
import { useEffect, useState } from 'react'
import { TextoLegal } from '../../components/TextoLegal'
import { DOCUMENTOS, lerDocumento, publicarDocumento, TEXTO_MIN, type DocumentoLegal, type TipoLegal } from '../../lib/legal'
import '../../styles/legal.css'

export function Termos() {
  const [tipo, setTipo] = useState<TipoLegal>('termos')
  return (
    <div className="card pagina">
      <h1>Termos e privacidade</h1>
      <p className="sub">
        Cole o texto e publique. Cada publicação vira uma versão nova, e todas as pessoas precisam aceitá-la no próximo acesso.
      </p>
      <div className="legal-abas" role="tablist">
        {DOCUMENTOS.map((d) => (
          <button key={d.tipo} type="button" role="tab" aria-selected={tipo === d.tipo} onClick={() => setTipo(d.tipo)}>{d.nome}</button>
        ))}
      </div>
      <Editor key={tipo} tipo={tipo} />
    </div>
  )
}

function Editor({ tipo }: { tipo: TipoLegal }) {
  const { nome, rota } = DOCUMENTOS.find((d) => d.tipo === tipo)!
  const [atual, setAtual] = useState<DocumentoLegal | null>(null)
  const [texto, setTexto] = useState('')
  const [previa, setPrevia] = useState(false)
  const [confirmar, setConfirmar] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null)
  const [ocupado, setOcupado] = useState(true)

  const carregar = async () => {
    try {
      const d = await lerDocumento(tipo)
      setAtual(d)
      setTexto(d?.texto ?? '')
    } catch (e) {
      setMsg({ ok: false, texto: (e as Error).message })
    }
    setOcupado(false)
  }
  useEffect(() => {
    void carregar()
  }, [])

  async function publicar() {
    setOcupado(true)
    setMsg(null)
    try {
      const v = await publicarDocumento(tipo, texto)
      await carregar()
      setMsg({ ok: true, texto: `Versão ${v} publicada.` })
    } catch (e) {
      setMsg({ ok: false, texto: (e as Error).message })
      setOcupado(false)
    }
    setConfirmar(false)
  }

  const mudou = texto.trim() !== (atual?.texto ?? '').trim()
  return (
    <div className="legal-editor">
      <p className="dica">
        {atual ? <>Em vigor: versão {atual.versao}, de {new Date(atual.publicado_em).toLocaleDateString('pt-BR')}. <a href={rota} target="_blank" rel="noreferrer">Ver a página</a></> : 'Ainda não publicado.'}
        {' '}Formato: <code># Título</code>, <code>## Seção</code>, <code>- item de lista</code> e <code>**negrito**</code>.
      </p>
      {previa ? (
        <div className="legal-previa"><TextoLegal texto={texto} /></div>
      ) : (
        <textarea aria-label={nome} value={texto} disabled={ocupado} placeholder="Cole aqui o texto" onChange={(e) => { setTexto(e.target.value); setConfirmar(false); setMsg(null) }} />
      )}
      {msg && <div className={'msg ' + (msg.ok ? 'ok' : 'err')} role="status">{msg.texto}</div>}
      <div className="linha-botoes">
        <button type="button" onClick={() => setPrevia(!previa)}>{previa ? 'Voltar a editar' : 'Ver como fica'}</button>
        {confirmar ? (
          <>
            <span className="dica">Publicar? Todos terão de aceitar de novo.</span>
            <button type="button" className="primary" disabled={ocupado} onClick={publicar}>{ocupado ? 'Publicando…' : 'Sim, publicar'}</button>
            <button type="button" onClick={() => setConfirmar(false)}>Não</button>
          </>
        ) : (
          <button type="button" className="primary" disabled={ocupado || !mudou || texto.trim().length < TEXTO_MIN} onClick={() => setConfirmar(true)}>Publicar</button>
        )}
      </div>
    </div>
  )
}
