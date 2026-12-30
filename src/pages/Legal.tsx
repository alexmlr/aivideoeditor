// /termos e /privacidade: páginas abertas, sem login.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Logo } from '../components/Logo'
import { RodapeLegal } from '../components/RodapeLegal'
import { TextoLegal } from '../components/TextoLegal'
import { DOCUMENTOS, lerDocumento, type DocumentoLegal, type TipoLegal } from '../lib/legal'
import '../styles/legal.css'

export function Legal({ tipo }: { tipo: TipoLegal }) {
  const nome = DOCUMENTOS.find((d) => d.tipo === tipo)!.nome
  const [doc, setDoc] = useState<{ tipo: TipoLegal; d: DocumentoLegal | null; erro?: boolean } | null>(null)

  useEffect(() => {
    let vale = true
    window.scrollTo(0, 0)
    lerDocumento(tipo).then((d) => vale && setDoc({ tipo, d }), () => vale && setDoc({ tipo, d: null, erro: true }))
    return () => void (vale = false)
  }, [tipo])

  const atual = doc?.tipo === tipo ? doc : null
  return (
    <div className="legal-pagina">
      <header>
        <Link to="/" aria-label="Voltar para o início"><Logo /></Link>
      </header>
      <main className="card">
        {!atual ? (
          <p className="nota">Carregando…</p>
        ) : atual.d ? (
          <>
            <p className="nota">Versão {atual.d.versao}, publicada em {new Date(atual.d.publicado_em).toLocaleDateString('pt-BR')}</p>
            <TextoLegal texto={atual.d.texto} />
          </>
        ) : (
          <p className="nota">{atual.erro ? `Não foi possível abrir: ${nome}. Tente de novo em instantes.` : `${nome}: ainda não publicado.`}</p>
        )}
      </main>
      <RodapeLegal />
    </div>
  )
}
