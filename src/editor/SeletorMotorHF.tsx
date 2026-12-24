// "Motor" de uma geração com o Higgsfield (miniatura, imagem ou vídeo): o botão mostra o motor escolhido e o preço;
// o menu lista os motores do tipo, com o que cada um faz. Sem o quadro de referência, os que não usam o quadro ficam
// cinza (com a dica). O menu abre para baixo (ou para cima, se não couber) e, dentro de uma janela modal, fica nela.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useEhAdmin } from './CustoEstimado'
import { formatarBRL } from './estimativaIA'
import { MOTORES_HF, motorHF, type TipoMotor } from './higgsfield'
import './higgsfield.css'

export function SeletorMotorHF({
  tipo,
  valor,
  escolher,
  comQuadro = false,
  rotulo = 'Motor',
}: {
  tipo: TipoMotor
  valor: string
  escolher: (id: string) => void
  /** O quadro do vídeo vai junto: só os motores que editam a partir dele. */
  comQuadro?: boolean
  rotulo?: string
}) {
  const admin = useEhAdmin()
  const [lugar, setLugar] = useState<{ left: number; top?: number; bottom?: number; width: number } | null>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const atual = motorHF(valor)
  const lista = MOTORES_HF.filter((m) => m.tipo === tipo)
  const preco = (usd: number) => (tipo === 'video' ? formatarBRL(usd) + '/s' : formatarBRL(usd) + ' cada')

  useEffect(() => {
    if (!lugar) return
    menu.current?.querySelector<HTMLElement>('.on')?.focus()
    const fechar = () => setLugar(null)
    const fora = (e: Event) => {
      const t = e.target as Node
      if (!menu.current?.contains(t) && !botao.current?.contains(t)) fechar()
    }
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        fechar()
        botao.current?.focus()
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const bs = [...(menu.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])]
        if (!bs.length) return
        e.preventDefault()
        const k = bs.indexOf(document.activeElement as HTMLButtonElement)
        bs[(k + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length].focus()
      }
    }
    addEventListener('pointerdown', fora, true)
    addEventListener('resize', fechar)
    addEventListener('keydown', tecla, true)
    return () => {
      removeEventListener('pointerdown', fora, true)
      removeEventListener('resize', fechar)
      removeEventListener('keydown', tecla, true)
    }
  }, [lugar])

  const abrir = () => {
    const r = botao.current!.getBoundingClientRect()
    const alto = Math.min(460, lista.length * 52 + 16)
    const width = Math.max(r.width, 300)
    const left = Math.min(r.left, innerWidth - width - 8)
    if (innerHeight - r.bottom > alto + 12 || r.top < alto + 12) setLugar({ left, top: r.bottom + 6, width })
    else setLugar({ left, bottom: innerHeight - r.top + 6, width })
  }

  return (
    <div className="hfmotor">
      <span className="minirot">{rotulo}</span>
      <button
        ref={botao}
        type="button"
        className={'motorbt hfmotorbt' + (lugar ? ' aberto' : '')}
        aria-haspopup="menu"
        aria-expanded={!!lugar}
        onClick={() => (lugar ? setLugar(null) : abrir())}
      >
        {/* o nome inteiro em cima; o selo e o preço embaixo (cabe mesmo com a coluna estreita) */}
        <span className="hfmtx">
          <span className="hfmnome">{atual?.nome ?? 'Escolha o motor'}</span>
          {(atual?.selo || (admin && atual)) && (
            <span className="hfmmeta">
              {atual?.selo && <em>{atual.selo}</em>}
              {admin && atual && <small>{preco(atual.usd)}</small>}
            </span>
          )}
        </span>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 9.5l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {lugar &&
        createPortal(
          <div ref={menu} className="mmenu motormenu hfmenu" style={lugar} role="menu" aria-label={'Motor de ' + (tipo === 'video' ? 'vídeo' : 'imagem')}>
            {lista.map((m) => {
              const nao = comQuadro && !m.edita
              return (
                <button
                  key={m.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={m.id === valor}
                  className={m.id === valor ? 'on' : ''}
                  disabled={nao}
                  title={nao ? 'Este motor não usa o quadro do vídeo. Desligue o quadro para usá-lo.' : undefined}
                  onClick={() => {
                    escolher(m.id)
                    setLugar(null)
                    botao.current?.focus()
                  }}
                >
                  <span>
                    <b>
                      {m.nome} {m.selo && <em>{m.selo}</em>}
                    </b>
                    <small>{nao ? 'Não usa o quadro do vídeo' : m.d}</small>
                  </span>
                  {admin && <i>{preco(m.usd)}</i>}
                  {m.id === valor && (
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </button>
              )
            })}
          </div>,
          botao.current?.closest('dialog') ?? document.body,
        )}
    </div>
  )
}
