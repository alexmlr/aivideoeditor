// "Escolha o motor de transcrição", logo acima do Decupar vídeo com IA (Upload). O menu abre para cima, na largura do botão.
// Com o vídeo já transcrito, trocar o motor descarta a transcrição atual: o menu pede a confirmação antes.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Traco } from './ControleVoz'
import { useEditor } from './store'
import { MOTORES, type Motor } from './transcricao'

const IC_MOTOR = 'M8.5 7h7A1.5 1.5 0 0 1 17 8.5v7a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 15.5v-7A1.5 1.5 0 0 1 8.5 7zM10 3.5V7M14 3.5V7M10 17v3.5M14 17v3.5M3.5 10H7M3.5 14H7M17 10h3.5M17 14h3.5'
const OPCOES: { m: Motor; selo: string; d: string }[] = [
  { m: 'scribe_v3', selo: 'Novo', d: 'A versão mais recente da ElevenLabs' },
  { m: 'scribe_v2', selo: 'Padrão', d: 'A versão usada normalmente' },
  { m: 'scribe_v1', selo: 'Anterior', d: 'A primeira versão, se as outras não acertarem' },
]

export function MotorTranscricao({ desabilitado }: { desabilitado: boolean }) {
  const motor = useEditor((s) => s.motor)
  const setMotor = useEditor((s) => s.setMotor)
  const transcrito = useEditor((s) => s.fontes.some((f) => f.tr))
  const aviso = useEditor((s) => (s.motorInfo.startsWith('A transcrição atual') && !s.enviado ? s.motorInfo : ''))
  const [lugar, setLugar] = useState<{ left: number; bottom: number; width: number } | null>(null)
  const [confirma, setConfirma] = useState<Motor | null>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const aberto = !!lugar && !desabilitado
  const fechar = () => {
    setLugar(null)
    setConfirma(null)
  }

  useEffect(() => {
    if (!aberto) return
    menu.current?.querySelector<HTMLElement>('.on')?.focus()
    const fora = (e: Event) => {
      const t = e.target as Node
      if (!menu.current?.contains(t) && !botao.current?.contains(t)) fechar()
    }
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        fechar()
        botao.current?.focus()
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const bs = [...(menu.current?.querySelectorAll('button') ?? [])]
        if (!bs.length) return
        e.preventDefault()
        const k = bs.indexOf(document.activeElement as HTMLButtonElement)
        bs[(k + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length].focus()
      }
    }
    addEventListener('pointerdown', fora, true)
    addEventListener('scroll', fora, true)
    addEventListener('resize', fechar)
    addEventListener('keydown', tecla)
    return () => {
      removeEventListener('pointerdown', fora, true)
      removeEventListener('scroll', fora, true)
      removeEventListener('resize', fechar)
      removeEventListener('keydown', tecla)
    }
  }, [aberto])

  const usar = (m: Motor) => {
    setMotor(m)
    // a transcrição foi descartada: a barra volta a "Vídeo lido", esperando a nova decupagem
    if (transcrito) useEditor.setState({ proc: { estados: ['ok', '', '', ''], pct: [100, 0, 0, 0], msgs: [] } })
    fechar()
    botao.current?.focus()
  }

  return (
    <div className="motorsel">
      <button
        ref={botao}
        type="button"
        className={'motorbt' + (aberto ? ' aberto' : '')}
        aria-haspopup="menu"
        aria-expanded={aberto}
        disabled={desabilitado}
        onClick={(e) => {
          if (aberto) return fechar()
          const r = e.currentTarget.getBoundingClientRect()
          setLugar({ left: r.left, bottom: innerHeight - r.top + 8, width: r.width })
        }}
      >
        <Traco d={IC_MOTOR} />
        <span>
          <small>Motor de transcrição</small>
          <b>{MOTORES[motor]}</b>
        </span>
        <em>{OPCOES.find((o) => o.m === motor)?.selo}</em>
        <Traco d="M6 9.5l6 6 6-6" />
      </button>
      {aviso && <div className="tsub">{aviso}</div>}
      {aberto &&
        createPortal(
          <div ref={menu} className="mmenu motormenu" style={lugar!} role={confirma ? 'alertdialog' : 'menu'} aria-label={confirma ? 'Trocar o motor' : 'Motor de transcrição'}>
            {confirma ? (
              <div className="motorconf">
                <b>Trocar para o {MOTORES[confirma]}?</b>
                <p>Este vídeo já foi transcrito. A transcrição atual é descartada, e decupar de novo refaz os cortes e gasta créditos.</p>
                <div>
                  <button type="button" onClick={fechar}>
                    Manter o atual
                  </button>
                  <button type="button" className="sim" onClick={() => usar(confirma)}>
                    Trocar o motor
                  </button>
                </div>
              </div>
            ) : (
              OPCOES.map((o) => (
                <button
                  key={o.m}
                  type="button"
                  role="menuitemradio"
                  aria-checked={o.m === motor}
                  className={o.m === motor ? 'on' : ''}
                  onClick={() => (o.m === motor ? fechar() : transcrito ? setConfirma(o.m) : usar(o.m))}
                >
                  <span>
                    <b>
                      {MOTORES[o.m]} <em>{o.selo}</em>
                    </b>
                    <small>{o.d}</small>
                  </span>
                  {o.m === motor && (
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </button>
              ))
            )}
          </div>,
          document.body,
        )}
    </div>
  )
}
