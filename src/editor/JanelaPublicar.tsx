// Finalização → "Prepare a publicação": a janela com o que a Zivo IA faz com o vídeo pronto, uma aba para cada coisa. Em todas, à esquerda
// ficam as escolhas e, preso embaixo, o botão que chama a IA, com o custo; à direita, o resultado em tamanho grande.
import { useLayoutEffect, useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AbaCortes } from './AbaCortes'
import { AbaIdiomas } from './AbaIdiomas'
import { AbaMiniatura } from './AbaMiniatura'
import { abrirPublicar, fecharPublicar, type AbaPublicar } from './abaPublicar'
import { AbaTextos } from './AbaTextos'
import { aoCancelar } from './aoCancelar'
import { AvisosDownload } from './BandejaDownloads'
import { useEstadoPublicar } from './barraFinal'
import { BotaoFechar } from './BotaoFechar'
import { Traco } from './ControleVoz'
import { IconeIA } from './IconeIA'
import { IconeVidro, type IdVidro } from './IconesVidro'
import './publicacao.css'

const CERTO = 'M6 12.5l4 4 8-9'
const ABAS: { id: AbaPublicar; n: string; ico: IdVidro; Corpo: () => ReactNode }[] = [
  { id: 'miniatura', n: 'Miniatura (thumbnail)', ico: 'capa', Corpo: AbaMiniatura },
  { id: 'cortes', n: 'Cortes para Reels e Shorts', ico: 'redes', Corpo: AbaCortes },
  { id: 'textos', n: 'Títulos e capítulos', ico: 'textos', Corpo: AbaTextos },
  { id: 'idiomas', n: 'Outros idiomas', ico: 'idiomas', Corpo: AbaIdiomas },
]
function andar(e: KeyboardEvent<HTMLDivElement>, i: number) {
  const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (!d) return
  e.preventDefault()
  const { id } = ABAS[(i + d + ABAS.length) % ABAS.length]
  abrirPublicar(id)
  document.getElementById('jpaba-' + id)?.focus()
}

export function JanelaPublicar({ aba }: { aba: AbaPublicar }) {
  const ref = useRef<HTMLDialogElement>(null)
  const como = useEstadoPublicar()
  useLayoutEffect(() => {
    const d = ref.current
    if (!d || d.open) return
    d.showModal()
    // (senão o foco cai na primeira aba, com o contorno, mesmo que a aberta seja outra)
    d.focus()
  }, [])
  const i = ABAS.findIndex((a) => a.id === aba)
  const { Corpo } = ABAS[i]
  return createPortal(
    <dialog ref={ref} tabIndex={-1} className="trfoco rotfoco" aria-label="Prepare a publicação" onCancel={aoCancelar(fecharPublicar)} onClick={(e) => e.target === e.currentTarget && fecharPublicar()}>
      <div className="trjan rotjan chjan jpjan pr-api">
        <header className="trtopo">
          <div className="jptit">
            <span className="blic" aria-hidden="true">
              <IconeIA />
            </span>
            <b>Prepare a publicação</b>
          </div>
          <div className="esabas jpabas" role="tablist" aria-label="O que preparar" style={{ '--n': ABAS.length, '--i': i } as CSSProperties} onKeyDown={(e) => andar(e, i)}>
            {ABAS.map((a) => {
              const { pct, tem } = como[a.id]
              return (
                <button key={a.id} id={'jpaba-' + a.id} type="button" role="tab" aria-selected={a.id === aba} aria-controls="jpcorpo" tabIndex={a.id === aba ? 0 : -1} onClick={() => abrirPublicar(a.id)}>
                  <i aria-hidden="true">
                    <IconeVidro k={a.ico} />
                    {tem && pct == null && <Traco d={CERTO} />}
                  </i>
                  <b>{a.n}</b>
                  {pct != null && <small>{Math.round(pct * 100)}%</small>}
                </button>
              )
            })}
          </div>
          <BotaoFechar aoClicar={fecharPublicar} />
        </header>
        <div className={'jpcorpo jp' + aba} id="jpcorpo" role="tabpanel" aria-labelledby={'jpaba-' + aba} key={aba}>
          <Corpo />
        </div>
      </div>
      {/* (com a janela aberta, só responde o que está dentro dela: o aviso do canto também mora aqui) */}
      <AvisosDownload />
    </dialog>,
    document.body,
  )
}
