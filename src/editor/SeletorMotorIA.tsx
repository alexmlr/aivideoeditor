// "Motor" de uma geração com IA (miniatura, imagem ou vídeo): o botão mostra o motor escolhido e o preço. Só administradores veem;
// para as outras pessoas vale o motor padrão (motoresIA.ts), sem dizer qual é.
// O menu lista os motores do tipo, com o que cada um faz. Sem o quadro de referência, os que não usam o quadro ficam
// cinza (com a dica). O menu abre para baixo (ou para cima, se não couber) e, dentro de uma janela modal, fica nela.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Traco } from './ControleVoz'
import { useEhAdmin } from './CustoEstimado'
import { formatarBRL } from './estimativaIA'
import { MOTORES_IA, motorIA, type TipoMotor } from './motoresIA'

/** O desenho de "motor" (também no da transcrição). */
export const IC_MOTOR = 'M8.5 7h7A1.5 1.5 0 0 1 17 8.5v7a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 15.5v-7A1.5 1.5 0 0 1 8.5 7zM10 3.5V7M14 3.5V7M10 17v3.5M14 17v3.5M3.5 10H7M3.5 14H7M17 10h3.5M17 14h3.5'

export function SeletorMotorIA({
  tipo,
  valor,
  escolher,
  comQuadro = false,
}: {
  tipo: TipoMotor
  valor: string
  escolher: (id: string) => void
  /** O quadro do vídeo vai junto: só os motores que editam a partir dele. */
  comQuadro?: boolean
}) {
  const admin = useEhAdmin()
  const [lugar, setLugar] = useState<{ left: number; top?: number; bottom?: number; width: number } | null>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const atual = motorIA(valor)
  const lista = MOTORES_IA.filter((m) => m.tipo === tipo)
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
    const alto = lista.length * 54 + 14
    // largo o bastante para a descrição caber numa linha
    const width = Math.max(r.width, Math.min(380, innerWidth - 16))
    const left = Math.max(8, Math.min(r.left, innerWidth - width - 8))
    if (innerHeight - r.bottom > alto + 12 || r.top < alto + 12) setLugar({ left, top: r.bottom + 6, width })
    else setLugar({ left, bottom: innerHeight - r.top + 6, width })
  }

  if (!admin) return null
  return (
    <>
      <button ref={botao} type="button" className={'motorbt' + (lugar ? ' aberto' : '')} aria-haspopup="menu" aria-expanded={!!lugar} onClick={() => (lugar ? setLugar(null) : abrir())}>
        <Traco d={IC_MOTOR} />
        <span>
          <small>{'Motor' + (atual ? ' · ' + preco(atual.usd) : '')}</small>
          <b>{atual?.nome ?? 'Escolha o motor'}</b>
        </span>
        <Traco d="M6 9.5l6 6 6-6" />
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
                  <i>{preco(m.usd)}</i>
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
    </>
  )
}
