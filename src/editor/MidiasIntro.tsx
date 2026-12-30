// As mídias da pessoa como abertura (ou encerramento): a caixa que recebe um arquivo do computador e a grade de Minhas mídias, com as da pasta
// Aberturas primeiro. Na aba Aberturas, o mouse em cima mostra cada uma no destaque, e "+ Usar" a põe no vídeo; no Controle de Efeitos, o clique já troca.
import { memo, useEffect, useMemo, useRef, useState } from 'react'
import type { LadoVinheta } from '../core/vinheta'
import { arrastavel } from './arrasteAbertura'
import { Traco } from './ControleVoz'
import { CantoTipo, MiniaturaMidia } from './MiniaturaMidia'
import { carregarPool, usePool, type MidiaPool } from './pool'
import { guardarNasIntros, pastaIntros, usarNaVinheta } from './vinhetas'

const IC_ENVIAR = 'M12 16V4M7 9l5-5 5 5M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15'
const IC_USAR = 'M12 5.5v13M5.5 12h13'

/** Envia uma abertura do computador: clicando ou soltando o arquivo aqui. Ela já entra no vídeo e fica guardada para os próximos. fina = um botão só. */
export function EnviarArquivo({ lado, fina = false }: { lado: LadoVinheta; fina?: boolean }) {
  const { enviando, convertendo, erro } = usePool()
  const [solta, setSolta] = useState(false)
  const arq = useRef<HTMLInputElement>(null)
  const enviar = async (files: File[]) => {
    const [m] = await guardarNasIntros(files.slice(0, 1))
    if (m) usarNaVinheta(lado, m.id)
  }
  const nome = lado === 'abre' ? 'a minha abertura' : 'o meu encerramento'
  return (
    <>
      <button
        type="button"
        className={'intsolta' + (solta ? ' on' : '') + (fina ? ' fina' : '')}
        disabled={enviando > 0}
        title={fina ? 'Um vídeo ou uma imagem do computador' : undefined}
        onClick={() => arq.current!.click()}
        onDragOver={(e) => {
          if (![...e.dataTransfer.types].includes('Files')) return
          e.preventDefault()
          setSolta(true)
        }}
        onDragLeave={() => setSolta(false)}
        onDrop={(e) => {
          e.preventDefault()
          setSolta(false)
          void enviar([...e.dataTransfer.files])
        }}
      >
        <Traco d={IC_ENVIAR} />
        <b>{enviando > 0 ? 'Lendo o arquivo…' + (convertendo?.p != null ? ' ' + Math.round(convertendo.p * 100) + '%' : '') : 'Enviar ' + nome}</b>
        {!fina && (
          <small>
            Solte aqui ou clique para escolher.<span> Vídeo ou imagem: fica guardado para os próximos vídeos.</span>
          </small>
        )}
        <input
          ref={arq}
          type="file"
          accept="video/*,image/*"
          hidden
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => {
            const fs = [...(e.target.files ?? [])]
            e.target.value = ''
            if (fs.length) void enviar(fs)
          }}
        />
      </button>
      {erro && (
        <p className="vzerro" role="alert">
          {erro}
        </p>
      )}
    </>
  )
}

/** Minhas mídias, com as da pasta Aberturas primeiro. */
export function useMinhasMidias(): MidiaPool[] {
  const { midias, pastas } = usePool()
  useEffect(() => void carregarPool(), [])
  return useMemo(() => {
    const minhas = pastaIntros()
    return [...midias].sort((a, b) => +(b.pasta === minhas) - +(a.pasta === minhas) || b.criado - a.criado)
  }, [midias, pastas]) // eslint-disable-line react-hooks/exhaustive-deps
}

interface PropsGrade {
  lista: MidiaPool[]
  /** A que aparece escolhida e a que está no vídeo. */
  marcada?: string
  usada?: string
  escolher: (id: string) => void
  /** Com o "+ Usar" no meio de cada uma. */
  usar?: (id: string) => void
  /** Conta por onde o mouse passa ('' = saiu). */
  passar?: (id: string) => void
}
export const GradeMidias = ({ lista, marcada, usada, ...p }: PropsGrade) => (
  <div className="megrade intmidias" role="radiogroup" aria-label="Minhas mídias">
    {lista.map((m) => (
      <Cartao key={m.id} m={m} on={marcada === m.id} usada={usada === m.id} {...p} />
    ))}
  </div>
)
type PropsCartao = Pick<PropsGrade, 'escolher' | 'usar' | 'passar'> & { m: MidiaPool; on: boolean; usada: boolean }
const Cartao = memo(function Cartao({ m, on, usada, escolher, usar, passar }: PropsCartao) {
  return (
    <div
      className="abc"
      data-m={m.id}
      title={m.nome}
      {...arrastavel({ o: 'imagem', soltar: (lado) => usarNaVinheta(lado, m.id) })}
      onPointerEnter={() => passar?.(m.id)}
      onPointerLeave={() => passar?.('')}
    >
      <button type="button" role="radio" aria-checked={on} onClick={() => escolher(m.id)}>
        <span className="intth">
          {m.thumb && <MiniaturaMidia src={m.thumb} w={m.w} h={m.h} />}
          <CantoTipo video={m.video} />
        </span>
        <b>{m.nome.replace(/\.[^.]+$/, '')}</b>
      </button>
      {usar && usada && <em>No vídeo</em>}
      {usar && !usada && (
        <button type="button" className="pmins" title="Pôr no vídeo" onClick={() => usar(m.id)}>
          <Traco d={IC_USAR} />
          Usar
        </button>
      )}
    </div>
  )
})
