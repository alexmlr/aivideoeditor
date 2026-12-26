// Gerar com IA: o que o criador conta sobre o vídeo (opcional) fica num botão; ele abre uma janela flutuante para
// escrever e confirmar. O texto vai para o Claude junto com a transcrição no "Planejar com IA".
import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { BotaoFechar } from './BotaoFechar'
import { Traco } from './ControleVoz'
import { IconeIA } from './IconeIA'

export function BotaoSobreVideo({ valor, mudar }: { valor: string; mudar: (v: string) => void }) {
  const [aberto, setAberto] = useState(false)
  const [rascunho, setRascunho] = useState(valor)
  const ref = useRef<HTMLDialogElement>(null)
  const texto = useRef<HTMLTextAreaElement>(null)
  const tem = valor.trim().length > 0

  useLayoutEffect(() => {
    const d = ref.current
    if (!aberto || !d) return
    if (!d.open) d.showModal()
    const t = texto.current
    if (t) {
      t.focus()
      t.setSelectionRange(t.value.length, t.value.length)
    }
  }, [aberto])

  const abrir = () => {
    setRascunho(valor)
    setAberto(true)
  }
  const fechar = () => {
    ref.current?.close()
    setAberto(false)
  }
  const ok = () => {
    mudar(rascunho.trim())
    fechar()
  }

  return (
    <>
      <button type="button" className={'rotbt' + (tem ? ' tem' : '')} title={tem ? valor : undefined} onClick={abrir}>
        <Traco d="M7 5h10a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-5l-4.5 3.5V17H7a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3zM8.5 9.5h7M8.5 12.5h4" />
        <span>
          <b>Contar mais sobre o vídeo para IA</b>
          <small>{tem ? valor : 'Opcional: público, objetivo, o que mostrar ou evitar'}</small>
        </span>
        <Traco d={tem ? 'M4.5 19.5l.9-4L15.9 5a1.9 1.9 0 0 1 2.7 0l.4.4a1.9 1.9 0 0 1 0 2.7L8.5 18.6zM14.2 6.7l3.1 3.1' : 'M12 5.5v13M5.5 12h13'} />
      </button>
      {aberto &&
        createPortal(
          <dialog
            ref={ref}
            className="trfoco rotfoco"
            aria-label="Contar mais sobre o vídeo para IA"
            onCancel={(e) => {
              e.preventDefault()
              fechar()
            }}
            // o Esc daqui não fecha o painel de IA por baixo
            onKeyDown={(e) => {
              e.stopPropagation()
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) ok()
            }}
            onClick={(e) => e.target === e.currentTarget && fechar()}
          >
            <div className="trjan rotjan pr-api">
              <header className="trtopo">
                <span className="blic" aria-hidden="true">
                  <IconeIA />
                </span>
                <div>
                  <b>Contar mais sobre o vídeo para IA</b>
                  <span>A IA lê isto junto com a transcrição para decidir onde entram as mídias e o que elas mostram.</span>
                </div>
                <BotaoFechar aoClicar={fechar} />
              </header>
              <label className="mecampo">
                <span>Sobre o vídeo</span>
                <textarea
                  ref={texto}
                  rows={7}
                  maxLength={1500}
                  placeholder="Ex.: vídeo para donos de pequenas empresas sobre posicionamento de marca nas redes sociais. Prefiro fotos de pessoas reais e ambientes de trabalho; nada de ilustração ou de logos."
                  value={rascunho}
                  onChange={(e) => setRascunho(e.target.value)}
                />
                <small>{rascunho.length} / 1500 · Ctrl + Enter confirma</small>
              </label>
              <footer className="trpe">
                <button type="button" className="trremover" disabled={!rascunho.trim()} onClick={() => setRascunho('')}>
                  Limpar
                </button>
                <button type="button" className="trok" onClick={ok}>
                  OK
                </button>
              </footer>
            </div>
          </dialog>,
          // no body: fora do painel de IA, sem herdar o estilo compacto dele
          document.body,
        )}
    </>
  )
}
