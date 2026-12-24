// Miniatura de uma mídia de Minhas mídias na orientação dela: a horizontal preenche a caixa; a vertical aparece em pé,
// no meio, sobre uma cópia desfocada (dá para ver de longe qual é vertical e qual é horizontal).
import { useState } from 'react'

export function MiniaturaMidia({ src, w, h }: { src: string; w?: number; h?: number }) {
  const [vert, setVert] = useState(!!w && !!h && h > w * 1.02)
  // sem o tamanho guardado: decide pela própria miniatura, quando ela carrega
  const medir = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const i = e.currentTarget
    if (i.naturalWidth && i.naturalHeight) setVert(i.naturalHeight > i.naturalWidth * 1.02)
  }
  if (!vert) return <img alt="" src={src} draggable={false} onLoad={w && h ? undefined : medir} />
  return (
    <>
      <img className="thfundo" alt="" src={src} draggable={false} aria-hidden="true" />
      <img className="thvert" alt="" src={src} draggable={false} />
    </>
  )
}

/** Selo do tipo da mídia, no canto da miniatura: vídeo (câmera, rosa, com a duração) ou imagem (foto, azul). */
export function SeloTipo({ video, dur, curto = false, de }: { video: boolean; dur?: number; curto?: boolean; de?: string }) {
  const nome = video ? 'Vídeo' : 'Imagem'
  return (
    <span className={'selotipo ' + (video ? 'vid' : 'img') + (curto ? ' curto' : '')} title={nome + (de ? ' · convertida de ' + de : '')}>
      {video ? (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="6.5" width="12.5" height="11" rx="2.6" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M15.5 10.6l4.6-2.7c.4-.2.9.1.9.5v7.2c0 .4-.5.7-.9.5l-4.6-2.7z" fill="currentColor" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3.5" y="4.5" width="17" height="15" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />
          <circle cx="9" cy="9.6" r="1.7" fill="currentColor" />
          <path d="M4.5 17.5l5-5 3.4 3.4 2.6-2.6 4 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
      )}
      {video ? <b>{fmtSelo(dur || 0)}</b> : !curto && <b>{nome}</b>}
    </span>
  )
}

const fmtSelo = (s: number) => {
  const t = Math.max(0, Math.round(s))
  return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0')
}
