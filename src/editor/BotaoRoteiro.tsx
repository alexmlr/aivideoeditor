// Upload: o roteiro (opcional) fica num botão; ele abre uma janela flutuante para colar, digitar ou enviar o arquivo, no formato que a pessoa tiver.
import { useLayoutEffect, useRef, useState } from 'react'
import { aoCancelar } from './aoCancelar'
import { BotaoFechar } from './BotaoFechar'
import { CaixaRoteiro, carregarRoteiro, FOLHA, ROTEIRO_FRASE, useSoltarRoteiro } from './CaixaRoteiro'
import { Traco } from './ControleVoz'
import { ExemploRoteiro } from './ExemploRoteiro'
import { useEditor } from './store'
import './audio.css'

export function BotaoRoteiro() {
  const tem = useEditor((s) => s.roteiro.trim().length > 0)
  const info = useEditor((s) => s.roteiroInfo)
  const [aberto, setAberto] = useState(false)
  const ref = useRef<HTMLDialogElement>(null)
  // soltar o arquivo no botão já carrega o roteiro; se não der para ler, a janela abre e diz por quê
  const { sobre, eventos } = useSoltarRoteiro(async (f) => {
    if (!(await carregarRoteiro(f))) setAberto(true)
  })

  useLayoutEffect(() => {
    const d = ref.current
    if (!aberto || !d || d.open) return
    d.showModal()
    // (ela abre pronta para colar; sem isto, o foco iria para o primeiro botão)
    d.querySelector('textarea')?.focus()
  }, [aberto])
  const fechar = () => {
    ref.current?.close()
    setAberto(false)
  }

  return (
    <>
      <button type="button" className={'rotbt pr-local' + (tem ? ' tem' : '') + (sobre ? ' over' : '')} data-zivo="roteiro" onClick={() => setAberto(true)} {...eventos}>
        <Traco d={FOLHA} />
        <span>
          <b>Roteiro</b>
          <small>{tem ? info : 'Opcional: o texto ou só os tópicos'}</small>
        </span>
        <Traco d={tem ? 'M4.5 19.5l.9-4L15.9 5a1.9 1.9 0 0 1 2.7 0l.4.4a1.9 1.9 0 0 1 0 2.7L8.5 18.6zM14.2 6.7l3.1 3.1' : 'M12 5.5v13M5.5 12h13'} />
      </button>
      {aberto && (
        <dialog ref={ref} className="trfoco rotfoco" aria-label="O seu roteiro" onCancel={aoCancelar(fechar)} onClick={(e) => e.target === e.currentTarget && fechar()}>
          <div className="trjan rotjan pr-api">
            <header className="trtopo">
              <span className="blic" aria-hidden="true">
                <Traco d={FOLHA} />
              </span>
              <div>
                <b>
                  O seu roteiro <em>opcional</em>
                </b>
                <span>{ROTEIRO_FRASE}</span>
              </div>
              <BotaoFechar aoClicar={fechar} />
            </header>
            <ExemploRoteiro />
            <CaixaRoteiro />
            <footer className="trpe">
              <small>O parecer aparece na Decupagem</small>
              <button type="button" className="trok" onClick={fechar}>
                Pronto
              </button>
            </footer>
          </div>
        </dialog>
      )}
    </>
  )
}
