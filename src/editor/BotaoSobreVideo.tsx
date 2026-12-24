// Gerar com IA: o que o criador conta sobre o vídeo (opcional) fica num botão; ele abre uma janela flutuante para
// escrever e confirmar. O texto vai para o Claude junto com a transcrição no "Planejar com IA".
import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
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
      <button type="button" className={'rotbt iasobrebt' + (tem ? ' tem' : '')} onClick={abrir}>
        <IconeIA />
        <span>
          <b>Contar mais sobre o vídeo para IA</b>
          <small>{tem ? valor : 'Opcional: público, objetivo, o que mostrar ou evitar'}</small>
        </span>
        <em>{tem ? 'Editar' : 'Escrever'}</em>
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
            <div className="trjan rotjan iasobrejan">
              <header className="trtopo">
                <span className="iajanico" aria-hidden="true">
                  <IconeIA />
                </span>
                <div>
                  <b>Contar mais sobre o vídeo para IA</b>
                  <span>A IA lê isto junto com a transcrição para decidir onde entram as mídias e o que elas mostram.</span>
                </div>
                <button type="button" className="trx" aria-label="Fechar" onClick={fechar}>
                  ×
                </button>
              </header>
              <div className="rotin">
                <textarea
                  ref={texto}
                  rows={7}
                  maxLength={1500}
                  aria-label="Sobre o vídeo"
                  placeholder="Ex.: vídeo para donos de pequenas empresas sobre posicionamento de marca nas redes sociais. Prefiro fotos de pessoas reais e ambientes de trabalho; nada de ilustração ou de logos."
                  value={rascunho}
                  onChange={(e) => setRascunho(e.target.value)}
                />
                <div className="rotact">
                  <span className="tsub">{rascunho.length} / 1500 · Ctrl + Enter confirma</span>
                </div>
              </div>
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
