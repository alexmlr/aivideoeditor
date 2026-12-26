// Finalização: o que foi gravado na pasta, o que faltou achar e os trechos do YouTube para baixar.
import { useEffect, useRef, useState } from 'react'
import type { ResultadoExportacao as Resultado } from '../exportar/exportar'
import { Traco } from './ControleVoz'
import { Ilustra } from './Ilustra'

const CERTO = 'M6 12.5l4 4 8-9'
const ATENCAO = 'M12 7v6M12 16.8v.2'
const BAIXAR = 'M12 4.5v11.1M7.7 11.4l4.3 4.3 4.3-4.3M5 19.5h14'
const fmtMin = (s: number) => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0')
const n = (q: number, um: string, varios: string) => q + ' ' + (q === 1 ? um : varios)

export function ResultadoExportacao({ r, pasta }: { r: Resultado; pasta: string }) {
  const ref = useRef<HTMLElement>(null)
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!r.xml) return
    const u = URL.createObjectURL(new Blob([r.xml], { type: 'application/xml' }))
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [r.xml])
  // acabou de exportar: traz o resultado para a tela (entre chaves: nos navegadores novos a rolagem devolve uma promessa, e o React
  // tentaria usá-la como a limpeza do efeito)
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [r])

  const dentro = [n(r.nCortes, 'corte', 'cortes'), r.vinhetas.includes('abre') && 'a abertura', r.vinhetas.includes('fecha') && 'o encerramento', r.nInserts && n(r.nInserts, 'mídia', 'mídias'), r.nMotions && n(r.nMotions, 'motion', 'motions'), r.nSons && n(r.nSons, 'efeito sonoro', 'efeitos sonoros'), r.trilha && 'a trilha']
  return (
    <section className="bloco expfim pr-local" aria-label="Resultado da exportação" ref={ref}>
      <header className="blcab">
        <span className="blic" aria-hidden="true">
          <Traco d={CERTO} />
        </span>
        <div>
          <b>Pronto! Gravado na pasta {pasta}</b>
          {r.nomeXml && <small>O XML também foi para os Downloads</small>}
        </div>
      </header>
      <div className="expfeitos">
        {r.nomeXml && (
          <article>
            <Ilustra k="xml" />
            <div>
              <b>{r.nomeXml}</b>
              <small>{dentro.filter(Boolean).join(' · ')}</small>
            </div>
            {url && (
              <a className="mebt" href={url} download={r.nomeXml}>
                <Traco d={BAIXAR} />
                Baixar de novo
              </a>
            )}
          </article>
        )}
        {r.nomeMp4 && (
          <article>
            <Ilustra k="mp4" />
            <div>
              <b>{r.nomeMp4}</b>
              <small>O vídeo final, pronto para publicar</small>
            </div>
          </article>
        )}
      </div>
      {r.offline.length > 0 && (
        <p className="expnota atencao">
          <Traco d={ATENCAO} />
          <span>
            Não achei na pasta: <b>{r.offline.join(', ')}</b>. Coloque o arquivo na pasta do projeto e exporte de novo, ou clique em "Localizar" quando o
            Premiere pedir.
          </span>
        </p>
      )}
      {r.avisos.map((a, i) => (
        <p key={i} className="expnota atencao">
          <Traco d={ATENCAO} />
          <span>{a[0].toUpperCase() + a.slice(1)}.</span>
        </p>
      ))}
      {r.youtube.length > 0 && (
        <div className="expyt">
          <p>
            Trechos do YouTube para baixar: salve na pasta <b>inserts</b> com estes nomes (a lista também está em creditos_youtube.txt).
          </p>
          <ul>
            {r.youtube.map((y) => (
              <li key={y.nome}>
                <a href={y.link} target="_blank" rel="noreferrer noopener">
                  {y.link.replace('https://www.', '')}
                </a>
                <span>
                  de {fmtMin(y.inicio)} a {fmtMin(y.fim)}
                </span>
                <code>{y.nome}</code>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
