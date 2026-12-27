// "Editar o vídeo todo com IA": escolher o vídeo que vai ser editado e, se a pessoa quiser, um já editado que serve de modelo. Quem vem pelo
// botão "Com base num vídeo já editado" escolhe os dois no passo do modelo (ModeloEdicao.tsx).
import { useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { MODELO } from '../core/edicaoIA'
import { coresDaCara } from '../core/paleta'
import { BotaoFechar } from './BotaoFechar'
import { Traco } from './ControleVoz'
import { escolher, escolherGravacao, useConversa } from './conversaIA'
import { fmtTempo } from './formato'
import { Ilustra, type NomeIlustra } from './Ilustra'
import { ACEITA_VIDEO } from './processar'
import { cortesPorMinuto } from './seguirModelo'
import { lerVideoModelo, tirarVideoModelo, useVideoModelo } from './videoModelo'

const IC_ENVIAR = 'M12 15.5V4.4M7.7 8.6L12 4.3l4.3 4.3M4.5 14.6v3a2.4 2.4 0 0 0 2.4 2.4h10.2a2.4 2.4 0 0 0 2.4-2.4v-3'
export const IC_VIDEO = 'M5.5 6h8A2.5 2.5 0 0 1 16 8.5v7a2.5 2.5 0 0 1-2.5 2.5h-8A2.5 2.5 0 0 1 3 15.5v-7A2.5 2.5 0 0 1 5.5 6zM16 10.5l5-3v9l-5-3z'
const IC_MAIS = 'M12 5.5v13M5.5 12h13'

/** O que uma área de soltar vídeo faz: clicar escolhe o arquivo; soltar em cima, também. (alvo = só soltar) */
export function useSolta(aoEscolher: (fs: FileList) => void, varios?: boolean) {
  const arquivo = useRef<HTMLInputElement>(null)
  const [sobre, setSobre] = useState(0)
  const procurar = () => arquivo.current?.click()
  const alvo = {
    onDragEnter: (e: DragEvent) => (e.preventDefault(), setSobre((n) => n + 1)),
    onDragLeave: () => setSobre((n) => Math.max(0, n - 1)),
    onDrop: (e: DragEvent) => {
      e.preventDefault()
      setSobre(0)
      if (e.dataTransfer.files.length) aoEscolher(e.dataTransfer.files)
    },
  }
  return {
    over: sobre > 0,
    procurar,
    alvo,
    area: { onClick: procurar, ...alvo },
    campo: (
      <input
        ref={arquivo}
        type="file"
        accept={ACEITA_VIDEO}
        multiple={varios}
        hidden
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          if (e.target.files?.length) aoEscolher(e.target.files)
          e.target.value = ''
        }}
      />
    ),
  }
}

interface PropsSolta {
  k: NomeIlustra
  titulo: string
  txt: string
  botao: string
  /** O que faz a área, de useSolta. */
  solta: Pick<ReturnType<typeof useSolta>, 'over' | 'area'>
  /** Outros caminhos, embaixo (clicar neles não abre os arquivos). */
  children?: ReactNode
}
/** Sem vídeo ainda: soltar ou escolher o arquivo. */
export function Solta({ k, titulo, txt, botao, solta, children }: PropsSolta) {
  return (
    <div className={'usolta chsolta' + (solta.over ? ' over' : '')} {...solta.area}>
      <Ilustra k={k} />
      <h2>{titulo}</h2>
      <p>{txt}</p>
      <button type="button" className="vzgrad local">
        <Traco d={IC_ENVIAR} />
        <span>{botao}</span>
      </button>
      {children && (
        <div className="chsaidas" onClick={(e) => e.stopPropagation()}>
          {children}
        </div>
      )}
    </div>
  )
}

/** Falta o vídeo que a IA vai editar. */
export function FaltaVideo() {
  const temModelo = useVideoModelo((s) => !!s.nome)
  const solta = useSolta(escolherGravacao, true)
  return (
    <div className="chfalta pr-local">
      {temModelo && <VideoDeModelo />}
      <Solta
        k="video"
        titulo={temModelo ? 'Agora, o vídeo que a IA vai editar' : 'Qual vídeo a IA vai editar?'}
        txt="Pode ser em partes. Ele não sai do seu computador: só o áudio vai para a transcrição."
        botao="Escolher o vídeo"
        solta={solta}
      />
      {solta.campo}
    </div>
  )
}

/** As cores do vídeo de modelo que valem para textos e gráficos. */
export function useCoresModelo(): string[] {
  const arq = useVideoModelo((s) => s.arq)
  return useMemo(() => (arq ? coresDaCara(arq.cores) : []), [arq])
}
const NENHUMA: string[] = []
/** As mesmas, se é para copiá-las. */
export function useCoresSeguidas(): string[] {
  const cores = useCoresModelo()
  return useConversa((s) => s.segue.includes('cores')) ? cores : NENHUMA
}
export const BolinhasCores = ({ cores }: { cores: string[] }) => (
  <span className="chcores" aria-hidden="true">
    {cores.map((c) => (
      <i key={c} style={{ background: c }} />
    ))}
  </span>
)
export function tirarModelo() {
  tirarVideoModelo()
  if (useConversa.getState().escolhas.template === MODELO) escolher({ template: '' })
}

/** O vídeo de modelo, ou o lugar de soltar um. */
export function VideoDeModelo() {
  const { arq, nome, erro, lendo, pct } = useVideoModelo()
  const cores = useCoresModelo()
  if (!nome) return <VagaModelo />
  const info = erro || (arq ? [arq.trocas != null && cortesPorMinuto(arq.trocas), arq.musica && 'com música'].filter(Boolean).join(' · ') || fmtTempo(arq.dur) : 'Vendo o ritmo e as cores…')
  return (
    <div className={'chvid pr-local' + (erro ? ' erro' : '') + (lendo ? ' anelvivo' : '')}>
      {lendo && <i className="chenche" style={{ width: pct * 100 + '%' }} aria-hidden="true" />}
      <span className={'upthumb' + (arq?.vertical ? ' em-pe' : '')}>{arq ? <img alt="" src={arq.capa} draggable={false} /> : <Traco d={IC_VIDEO} />}</span>
      <span>
        <b title={nome}>
          <em>Modelo</em>
          {nome}
        </b>
        <small title={info}>
          <span>{info}</span>
          {!!cores.length && <BolinhasCores cores={cores} />}
        </small>
      </span>
      <BotaoFechar dica="Tirar o modelo" aoClicar={tirarModelo} />
    </div>
  )
}
function VagaModelo() {
  const { over, area, campo } = useSolta((fs) => void lerVideoModelo(fs[0]))
  return (
    <div className={'chvid vaga' + (over ? ' over' : '')} role="button" tabIndex={0} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), area.onClick())} {...area}>
      <span className="upthumb">
        <Traco d={IC_MAIS} />
      </span>
      <span>
        <b>Seguir um vídeo já editado</b>
        <small>Opcional: a IA copia o ritmo e as cores dele</small>
      </span>
      {campo}
    </div>
  )
}
