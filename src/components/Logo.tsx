// Marca do site: a logomarca enviada em Configurações → Geral (até 203 px de largura, altura proporcional). A versão
// escura, se houver, aparece no tema escuro. Enquanto a configuração não chega (primeira visita), ou sem logo enviada,
// vale a logomarca do Zivo que vem com o app (public/logo.svg), para nada antigo piscar na tela.
import { urlMarca, useSite } from '../lib/site'

export function Logo() {
  const { titulo, logo, logo_escuro } = useSite()
  const claro = urlMarca(logo) ?? '/logo.svg'
  const escuro = urlMarca(logo_escuro)
  return (
    <div className="logo">
      <img className={'logo-img' + (escuro ? ' so-claro' : '')} src={claro} alt={titulo} />
      {escuro && <img className="logo-img so-escuro" src={escuro} alt={titulo} />}
    </div>
  )
}
