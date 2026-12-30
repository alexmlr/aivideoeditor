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

/** O tipo da mídia num traço de cor, no canto de baixo da miniatura: rosa é vídeo, azul é imagem. O que cada cor quer dizer
 *  está nos dois botões do alto de Minhas mídias. */
export const CantoTipo = ({ video }: { video: boolean }) => <span className={'cantotipo' + (video ? ' vid' : '')} role="img" aria-label={video ? 'Vídeo' : 'Imagem'} />
