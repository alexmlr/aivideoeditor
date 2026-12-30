// O que a pessoa conta para a IA (opcional) fica num botão; ele abre uma janela flutuante para escrever e confirmar. BotaoSobreVideo é o do
// vídeo: o texto vai para o Claude junto com a transcrição. BotaoContar serve para qualquer outro assunto (a ideia de um template).
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { aoCancelar } from './aoCancelar'
import { BotaoFechar } from './BotaoFechar'
import { Traco } from './ControleVoz'
import { IconeIA } from './IconeIA'

interface Valor {
  valor: string
  mudar: (v: string) => void
}
interface Textos {
  /** O nome do botão e da janela, e o que aparece embaixo dele enquanto nada foi escrito. */
  nome: string
  /** O fim do nome: onde ele fica numa linha só, some inteiro se não couber, em vez de o nome sair cortado. */
  fim?: string
  nota: string
  /** Na janela: para que serve, o nome do campo e um exemplo. */
  ajuda: string
  campo: string
  exemplo: string
  /** O botão com outra cara: a classe dele e o que vai dentro. */
  classe?: string
  children?: ReactNode
}
export const BotaoSobreVideo = (p: Valor) => (
  <BotaoContar
    {...p}
    nome="Contar mais sobre o vídeo"
    fim="para a Zivo IA"
    nota="Opcional: público, objetivo, o que evitar"
    ajuda="A Zivo IA lê isto junto com a transcrição, para acertar nas mídias, nos motions, na abertura e no encerramento."
    campo="Sobre o vídeo"
    exemplo="Ex.: vídeo para donos de pequenas empresas sobre posicionamento de marca nas redes sociais. Prefiro fotos de pessoas reais e ambientes de trabalho; nada de ilustração ou de logos."
  />
)

export function BotaoContar({ valor, mudar, nome, fim, nota, ajuda, campo, exemplo, classe, children }: Valor & Textos) {
  const [aberto, setAberto] = useState(false)
  const [rascunho, setRascunho] = useState(valor)
  const ref = useRef<HTMLDialogElement>(null)
  const texto = useRef<HTMLTextAreaElement>(null)
  const tem = valor.trim().length > 0
  const inteiro = nome + (fim ? ' ' + fim : '')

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
      <button type="button" className={(classe ?? 'rotbt') + (tem ? ' tem' : '')} title={tem ? valor : children ? ajuda : undefined} onClick={abrir}>
        {children ?? (
          <>
            <Traco d="M7 5h10a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-5l-4.5 3.5V17H7a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3zM8.5 9.5h7M8.5 12.5h4" />
            <span>
              <b>
                <span>{nome}</span> {fim && <span>{fim}</span>}
              </b>
              <small>{tem ? valor : nota}</small>
            </span>
            <Traco d={tem ? 'M4.5 19.5l.9-4L15.9 5a1.9 1.9 0 0 1 2.7 0l.4.4a1.9 1.9 0 0 1 0 2.7L8.5 18.6zM14.2 6.7l3.1 3.1' : 'M12 5.5v13M5.5 12h13'} />
          </>
        )}
      </button>
      {aberto &&
        createPortal(
          <dialog
            ref={ref}
            className="trfoco rotfoco"
            aria-label={inteiro}
            onCancel={aoCancelar(fechar)}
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
                  <b>{inteiro}</b>
                  <span>{ajuda}</span>
                </div>
                <BotaoFechar aoClicar={fechar} />
              </header>
              <label className="mecampo">
                <span>{campo}</span>
                <textarea
                  ref={texto}
                  rows={7}
                  maxLength={1500}
                  placeholder={exemplo}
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
