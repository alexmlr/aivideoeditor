// A caixa do roteiro, a mesma no Upload e na Decupagem: dá para colar, digitar, enviar o arquivo ou soltá-lo em cima. O editor reconhece o que veio
// (só os tópicos, um texto ou uma tabela) e diz ali mesmo o que a Zivo IA vai fazer com aquilo.
import { useMemo, useRef, useState } from 'react'
import { create } from 'zustand'
import { infoRoteiro, jeitoDoRoteiro, type JeitoRoteiro } from '../core/roteiroTopicos'
import { ACEITA, FORMATOS } from './arquivoRoteiro'
import { Traco } from './ControleVoz'
import { lerArquivoRoteiro } from './roteiroIA'
import { useEditor } from './store'
import './caixaRoteiro.css'

export const FOLHA = 'M13.5 3.5H7.2a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9.6a2 2 0 0 0 2-2V8.8zM13.5 3.5v5.3h5.3M8.8 13h6.4M8.8 16.6h4'
const ENVIAR = 'M12 15.5V4.5M7.5 9L12 4.5 16.5 9M4.5 15v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3'
const TIRAR = 'M6.5 6.5l11 11M17.5 6.5l-11 11'

export const ROTEIRO_FRASE = 'Mande do jeito que estiver: a Zivo IA entende e diz o que foi falado e o que faltou.'
const COLE = 'Cole aqui, do jeito que estiver. Podem ser só os tópicos:\n• O que é\n• Preço\n• Garantia'
const FAZ: Record<JeitoRoteiro['tipo'], string> = {
  topicos: 'A Zivo IA diz quais foram falados',
  texto: 'A Zivo IA confere o que foi dito',
  tabela: 'A Zivo IA confere a coluna da fala',
}

/** O arquivo que está sendo lido e o aviso de quando não deu. */
export const useLeitura = create<{ lendo: string; erro: string }>(() => ({ lendo: '', erro: '' }))

/** Põe o texto do arquivo no lugar do roteiro (devolve se deu certo). */
export async function carregarRoteiro(f: File): Promise<boolean> {
  if (useLeitura.getState().lendo) return false
  useLeitura.setState({ lendo: f.name, erro: '' })
  try {
    const t = await lerArquivoRoteiro(f)
    useEditor.getState().set({ roteiro: t, roteiroInfo: infoRoteiro(t, f.name) })
    return true
  } catch (e) {
    useLeitura.setState({ erro: (e as Error).message })
    return false
  } finally {
    useLeitura.setState({ lendo: '' })
  }
}

/** Soltar o arquivo em cima da área (`sobre` enquanto ele está por cima). */
export function useSoltarRoteiro(aoSoltar: (f: File) => void = (f) => void carregarRoteiro(f)) {
  const [n, setN] = useState(0)
  return {
    sobre: n > 0,
    eventos: {
      // (a caixa fica dentro de uma área que também recebe o arquivo: só a de dentro se acende)
      onDragEnter: (e: React.DragEvent) => {
        e.preventDefault()
        e.stopPropagation()
        setN((x) => x + 1)
      },
      onDragOver: (e: React.DragEvent) => {
        e.preventDefault()
        e.stopPropagation()
        e.dataTransfer.dropEffect = 'copy'
      },
      onDragLeave: (e: React.DragEvent) => {
        e.stopPropagation()
        setN((x) => Math.max(0, x - 1))
      },
      onDrop: (e: React.DragEvent) => {
        e.preventDefault()
        e.stopPropagation()
        setN(0)
        const f = e.dataTransfer.files[0]
        if (f) aoSoltar(f)
      },
    },
  }
}

/** ocupado = a comparação está em andamento: nada muda até ela acabar. aoTirar = o que mais sai junto com o roteiro. */
export function CaixaRoteiro({ ocupado = false, foco = false, aoTirar }: { ocupado?: boolean; foco?: boolean; aoTirar?: () => void }) {
  const roteiro = useEditor((s) => s.roteiro)
  const info = useEditor((s) => s.roteiroInfo)
  const set = useEditor((s) => s.set)
  const { lendo, erro } = useLeitura()
  const arquivo = useRef<HTMLInputElement>(null)
  const texto = useRef<HTMLTextAreaElement>(null)
  const { sobre, eventos } = useSoltarRoteiro((f) => !ocupado && void carregarRoteiro(f))
  const jeito = useMemo(() => jeitoDoRoteiro(roteiro), [roteiro])
  const sep = info.lastIndexOf(' · ')
  return (
    <div className={'rotin' + (sobre ? ' over' : '')} {...eventos}>
      <textarea
        ref={texto}
        id="roteiro"
        spellCheck={false}
        aria-label="Texto do roteiro"
        placeholder={COLE}
        value={roteiro}
        disabled={ocupado || !!lendo}
        autoFocus={foco}
        onChange={(ev) => {
          set({ roteiro: ev.target.value, roteiroInfo: infoRoteiro(ev.target.value) })
          if (erro) useLeitura.setState({ erro: '' })
        }}
      />
      {sobre && <b className="rotsolta">Solte o arquivo aqui</b>}
      <div className="rotact">
        <button type="button" className="mebt" onClick={() => arquivo.current?.click()} disabled={ocupado || !!lendo}>
          <Traco d={ENVIAR} />
          <span>{sep > 0 ? 'Trocar arquivo' : 'Enviar arquivo'}</span>
        </button>
        <small role="status" title={jeito ? info : undefined}>
          {lendo ? (
            <i>Lendo {lendo}…</i>
          ) : jeito ? (
            <>
              {sep > 0 && <i>{info.slice(0, sep)}</i>}
              <b>{infoRoteiro(roteiro)}</b>
              <span>{FAZ[jeito.tipo]}</span>
            </>
          ) : (
            <u>{FORMATOS}</u>
          )}
        </small>
        {jeito && (
          <button
            type="button"
            className="rotx"
            disabled={ocupado || !!lendo}
            aria-label="Tirar o roteiro"
            title="Tirar o roteiro"
            onClick={() => {
              useLeitura.setState({ erro: '' })
              set({ roteiro: '', roteiroInfo: '' })
              aoTirar?.()
              texto.current?.focus()
            }}
          >
            <Traco d={TIRAR} />
          </button>
        )}
      </div>
      {erro && (
        <div className="cperro" role="alert">
          {erro}
        </div>
      )}
      <input
        ref={arquivo}
        type="file"
        accept={ACEITA}
        hidden
        onChange={(ev) => {
          const f = ev.target.files?.[0]
          ev.target.value = ''
          if (f) void carregarRoteiro(f)
        }}
      />
    </div>
  )
}
