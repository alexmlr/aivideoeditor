// Upload: o roteiro (opcional) fica num botão; ele abre uma janela flutuante para colar o texto ou enviar o arquivo.
import { useLayoutEffect, useRef, useState } from 'react'
import { lerRoteiro } from '../lib/roteiro'
import { BotaoFechar } from './BotaoFechar'
import { Traco } from './ControleVoz'
import { useEditor } from './store'
import './audio.css'

const IC_ROTEIRO = 'M13.5 3.5h-6A2.5 2.5 0 0 0 5 6v12a2.5 2.5 0 0 0 2.5 2.5h9A2.5 2.5 0 0 0 19 18V9zM13.5 3.5V9H19M9 13h6M9 16.5h4'

export function BotaoRoteiro() {
  const roteiro = useEditor((s) => s.roteiro)
  const info = useEditor((s) => s.roteiroInfo)
  const set = useEditor((s) => s.set)
  const [aberto, setAberto] = useState(false)
  const [sobre, setSobre] = useState(0)
  const [sobreBt, setSobreBt] = useState(0)
  const ref = useRef<HTMLDialogElement>(null)
  const arquivo = useRef<HTMLInputElement>(null)
  const texto = useRef<HTMLTextAreaElement>(null)
  const tem = roteiro.trim().length > 0

  useLayoutEffect(() => {
    const d = ref.current
    if (!aberto || !d) return
    if (!d.open) d.showModal()
    texto.current?.focus()
  }, [aberto])

  const fechar = () => {
    ref.current?.close()
    setAberto(false)
  }
  const carregar = async (f: File) => {
    try {
      const t = await lerRoteiro(f)
      set({ roteiro: t, roteiroInfo: `${f.name} · ${t.length} caracteres` })
    } catch (e) {
      set({ roteiroInfo: 'Não deu para ler: ' + ((e as Error)?.message || e) })
    }
  }
  // arrastar o arquivo sobre o botão (ou sobre a janela) já carrega o roteiro
  const soltar = (zera: () => void) => ({
    onDragOver: (ev: React.DragEvent) => {
      ev.preventDefault()
      ev.stopPropagation()
    },
    onDrop: (ev: React.DragEvent) => {
      ev.preventDefault()
      ev.stopPropagation()
      zera()
      const f = ev.dataTransfer?.files[0]
      if (f) carregar(f)
    },
  })

  return (
    <>
      <button
        type="button"
        className={'rotbt pr-local' + (tem ? ' tem' : '') + (sobreBt > 0 ? ' over' : '')}
        title="Cole ou envie o roteiro para a IA comparar com o que foi falado"
        onClick={() => setAberto(true)}
        onDragEnter={(ev) => {
          ev.preventDefault()
          setSobreBt((n) => n + 1)
        }}
        onDragLeave={() => setSobreBt((n) => Math.max(0, n - 1))}
        {...soltar(() => setSobreBt(0))}
      >
        <Traco d={IC_ROTEIRO} />
        <span>
          <b>Roteiro</b>
          <small>{tem ? info || roteiro.trim().length + ' caracteres' : 'Opcional: cole ou envie'}</small>
        </span>
        <Traco d={tem ? 'M4.5 19.5l.9-4L15.9 5a1.9 1.9 0 0 1 2.7 0l.4.4a1.9 1.9 0 0 1 0 2.7L8.5 18.6zM14.2 6.7l3.1 3.1' : 'M12 5.5v13M5.5 12h13'} />
      </button>
      {aberto && (
        <dialog
          ref={ref}
          className="trfoco rotfoco"
          aria-label="Roteiro"
          onCancel={(e) => {
            e.preventDefault()
            fechar()
          }}
          onClick={(e) => e.target === e.currentTarget && fechar()}
        >
          <div className="trjan rotjan">
            <header className="trtopo">
              <span className="blic" aria-hidden="true">
                <Traco d={IC_ROTEIRO} />
              </span>
              <div>
                <b>Roteiro (opcional)</b>
                <span>A IA compara com o que foi gravado: falas puladas e trechos diferentes aparecem na Decupagem.</span>
              </div>
              <BotaoFechar aoClicar={fechar} />
            </header>
            <div
              className={'rotin' + (sobre > 0 ? ' over' : '')}
              onDragEnter={(ev) => {
                ev.preventDefault()
                setSobre((n) => n + 1)
              }}
              onDragLeave={() => setSobre((n) => Math.max(0, n - 1))}
              {...soltar(() => setSobre(0))}
            >
              <textarea
                ref={texto}
                id="roteiro"
                rows={12}
                spellCheck={false}
                aria-label="Texto do roteiro"
                placeholder="Cole aqui o texto do roteiro ou arraste o arquivo para cá"
                value={roteiro}
                onChange={(ev) => {
                  const n = ev.target.value.trim().length
                  set({ roteiro: ev.target.value, roteiroInfo: n ? n + ' caracteres' : '' })
                }}
              />
              <div className="rotact">
                <button type="button" className="mebt" onClick={() => arquivo.current?.click()}>
                  <Traco d="M12 15.5V5M7.5 9.5L12 5l4.5 4.5M5 19.5h14" />
                  Enviar arquivo
                </button>
                <small>{info || '.txt, .md ou .docx'}</small>
              </div>
              <input
                ref={arquivo}
                type="file"
                accept=".txt,.md,.docx,.srt,.vtt,text/plain"
                hidden
                onChange={(ev) => {
                  const f = ev.target.files?.[0]
                  ev.target.value = ''
                  if (f) carregar(f)
                }}
              />
            </div>
            <footer className="trpe">
              <button type="button" className="trremover" disabled={!tem} onClick={() => set({ roteiro: '', roteiroInfo: '' })}>
                <Traco d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
                Remover roteiro
              </button>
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
