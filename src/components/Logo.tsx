// Marca do site. Com uma logomarca enviada em Configurações → Geral, a imagem substitui o ícone e o texto
// (até 203 px de largura, altura proporcional). A versão escura, se houver, aparece no tema escuro.
import { urlMarca, useSite } from '../lib/site'

export function Logo() {
  const { titulo, logo, logo_escuro } = useSite()
  const claro = urlMarca(logo)
  const escuro = urlMarca(logo_escuro)
  if (claro) {
    return (
      <div className="logo">
        <img className={'logo-img' + (escuro ? ' so-claro' : '')} src={claro} alt={titulo} />
        {escuro && <img className="logo-img so-escuro" src={escuro} alt={titulo} />}
      </div>
    )
  }
  return (
    <div className="logo">
      <span className="mk">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 3.5v17" stroke="#fff" strokeWidth="2" strokeDasharray="2.2 2.2" />
          <path d="M9.5 6v12l9.5-6z" fill="#fff" />
        </svg>
      </span>
      <span>
        <b>Assistente Edição</b>
        <small>Studio</small>
      </span>
    </div>
  )
}
