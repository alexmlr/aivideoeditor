import { useState } from 'react'
import { iniciais, urlAvatar } from '../lib/avatar'

/** Foto do usuário ou, sem foto, as iniciais num círculo em degradê. */
export function Avatar({ caminho, nome, email, tam = 36, className = '' }: {
  caminho?: string | null
  nome?: string | null
  email?: string | null
  tam?: number
  className?: string
}) {
  const url = urlAvatar(caminho)
  const [falhou, setFalhou] = useState<string | null>(null)
  const estilo = { width: tam, height: tam, fontSize: Math.round(tam * 0.36) }
  if (url && falhou !== url) {
    return <img className={'avatar ' + className} style={estilo} src={url} alt="" onError={() => setFalhou(url)} />
  }
  return (
    <span className={'avatar sem-foto ' + className} style={estilo} aria-hidden="true">
      {iniciais(nome, email)}
    </span>
  )
}
