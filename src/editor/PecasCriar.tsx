// As peças das telas em que a pessoa mostra o que é do projeto dela e a Zivo IA cria a partir disso: "Crie o template" (CriarTemplate.tsx) e a abertura
// feita da arte dela (ArteIA.tsx). Os arquivos enviados são os mesmos nas duas (criacaoKit.ts): o que ela mandou numa já está na outra.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type ReactNode } from 'react'
import { MAX_REFS } from '../core/pedidoKit'
import { ACCEPT_MIDIAS } from '../media/converter'
import { BotaoContar } from './BotaoSobreVideo'
import { Traco } from './ControleVoz'
import { coresDasRefs, enviarRefs, tirarRef, useCriacao, type Quantos } from './criacaoKit'
import { IconeIA } from './IconeIA'
import { IC_CERTO } from './iconesEdicao'
import { IconeVidro, type IdVidro } from './IconesVidro'
import { Escolha, Passo } from './PecasMeio'
import './criarTemplate.css'

const IC_MAIS = 'M12 5.5v13M5.5 12h13'
const IC_X = 'M7.5 7.5l9 9M16.5 7.5l-9 9'
const IC_TOCA = 'M9 6.5v11l8.5-5.5z'

/** Soltar um arquivo em qualquer lugar da área (os eventos de `area`) envia uma referência. */
export function useSoltar(parado: boolean) {
  const [solta, setSolta] = useState(false)
  const enviar = (fs: Iterable<File>) => {
    const xs = [...fs]
    if (xs.length && !parado) void enviarRefs(xs)
  }
  const arrasta = (on: boolean) => (e: DragEvent) => {
    if (![...e.dataTransfer.types].includes('Files')) return
    e.preventDefault()
    setSolta(on && !parado)
  }
  const area = {
    onDragOver: arrasta(true),
    onDragLeave: (e: DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node)) setSolta(false)
    },
    onDrop: (e: DragEvent) => {
      arrasta(false)(e)
      enviar(e.dataTransfer.files)
    },
  }
  return { solta, enviar, area }
}

export const CoresEmLinha = ({ cores }: { cores: readonly string[] }) => (
  <span className="ctcores" aria-hidden="true">
    {cores.map((c, i) => (
      <i key={i} style={{ '--c': c } as CSSProperties} />
    ))}
  </span>
)

interface PropsReferencias {
  parado: boolean
  solta: boolean
  enviar: (fs: Iterable<File>) => void
  nome: string
  /** Vazia: o que enviar e, menor, um exemplo. */
  convite: readonly [string, string]
  /** Embaixo dos arquivos, ao lado das cores deles; com `abrir`, é um botão. */
  nota?: string
  abrir?: () => void
  /** No lugar das cores. */
  pe?: ReactNode
}
/** Os arquivos com a cara do projeto dela: arrastar (em qualquer lugar da aba), colar ou escolher. */
export function Referencias({ parado, solta, enviar, nome, convite, nota, abrir, pe }: PropsReferencias) {
  const refs = useCriacao((s) => s.refs)
  const lendo = useCriacao((s) => s.lendo)
  const arquivo = useRef<HTMLInputElement>(null)
  const cores = useMemo(() => coresDasRefs(refs), [refs])
  const tem = refs.length + lendo
  const [larga, setLarga] = useState(0)
  const mais = tem < MAX_REFS
  const vagas = tem + (mais ? 1 : 0)
  const escolher = () => arquivo.current?.click()
  // Ctrl+V com uma imagem copiada (com uma janela aberta, o que se cola é dela)
  const colar = useRef(enviar)
  useEffect(() => {
    colar.current = enviar
  })
  useEffect(() => {
    const ouvir = (e: ClipboardEvent) => {
      const fs = e.clipboardData?.files
      if (!fs?.length || document.querySelector('dialog[open]')) return
      e.preventDefault()
      colar.current(fs)
    }
    document.addEventListener('paste', ouvir)
    return () => document.removeEventListener('paste', ouvir)
  }, [])
  return (
    <section className={'ctref' + (solta ? ' solta' : '')} aria-label={nome}>
      <Passo n={1} nota={tem > 0 && tem + ' de ' + MAX_REFS}>
        {nome}
      </Passo>
      {tem ? (
        <div className="ctcheia">
          <div className={'ctfotos' + (vagas > 2 ? ' duas' : tem === 1 && refs[0]?.id === larga ? ' larga' : '')} style={{ '--n': vagas > 4 ? 3 : 2, '--l': vagas > 2 ? 2 : 1 } as CSSProperties}>
            {refs.map((r) => (
              <figure key={r.id} title={r.nome}>
                {/* (larga, ela ocupa a linha inteira: a miniatura não basta. O que sobra em cima e embaixo leva as cores dela) */}
                {r.id === larga && <img className="ctborra" src={r.capa} alt="" aria-hidden="true" draggable={false} />}
                <img src={r.id === larga && r.imagens[0] ? 'data:image/jpeg;base64,' + r.imagens[0] : r.capa} alt={r.nome} draggable={false} onLoad={({ currentTarget: im }) => im.naturalWidth > im.naturalHeight * 1.9 && setLarga(r.id)} />
                {r.video && <Traco d={IC_TOCA} />}
                <button type="button" aria-label={'Tirar ' + r.nome} title="Tirar" disabled={parado} onClick={() => tirarRef(r.id)}>
                  <Traco d={IC_X} />
                </button>
              </figure>
            ))}
            {Array.from({ length: lendo }, (_, i) => (
              <figure key={'l' + i} className="lendo" aria-label="Lendo o arquivo" />
            ))}
            {mais && (
              <button type="button" className="ctmais" disabled={parado} title="Enviar mais" onClick={escolher}>
                <Traco d={IC_MAIS} />
                <span>Enviar mais</span>
              </button>
            )}
          </div>
          {pe ?? (abrir ? (
            <button type="button" className="ctcopia" disabled={parado} title="O que a Zivo IA tira da referência e quão parecido fica" onClick={abrir}>
              <CoresEmLinha cores={cores} />
              <span>{nota}</span>
              <Traco d="M9.5 6l6 6-6 6" />
            </button>
          ) : (
            cores.length > 0 && (
              <p className="ctcopia">
                <CoresEmLinha cores={cores} />
                <span>{nota}</span>
              </p>
            )
          ))}
        </div>
      ) : (
        <button type="button" className="ctenvia" disabled={parado} onClick={escolher}>
          <IconeVidro k="referencia" />
          <span>
            <b>{convite[0]}</b>
            <small>
              {convite[1]}
              <span>. Arraste, cole ou clique</span>
            </small>
          </span>
        </button>
      )}
      <input
        ref={arquivo}
        type="file"
        accept={ACCEPT_MIDIAS}
        multiple
        hidden
        onChange={(e) => {
          enviar(e.target.files ?? [])
          e.target.value = ''
        }}
      />
    </section>
  )
}

/** Uma parte da direção: o ícone, o nome e o que a pessoa escolheu (sem escolha, a IA decide). */
export const PecaDir = ({ k, n, v, parado, abrir }: { k: IdVidro; n: string; v: string; parado: boolean; abrir: () => void }) => (
  <button type="button" className={v ? 'tem' : ''} disabled={parado} title={n + ': ' + (v || 'a Zivo IA decide')} onClick={abrir}>
    <i aria-hidden="true">
      <IconeVidro k={k} />
      {v && <Traco d={IC_CERTO} />}
    </i>
    <span>
      <b>{n}</b>
      {v ? (
        <small>{v}</small>
      ) : (
        <small className="ctlivre">
          <IconeIA />
          <span>A </span>Zivo IA<span> decide</span>
        </small>
      )}
    </span>
  </button>
)
/** A parte em que ela conta com as palavras dela. */
export const PecaIdeia = ({ valor, mudar, ajuda, exemplo }: { valor: string; mudar: (v: string) => void; ajuda: string; exemplo: string }) => (
  <BotaoContar classe="ctideia" valor={valor} mudar={mudar} nome="A sua ideia" nota="" ajuda={ajuda} campo="Como você imagina" exemplo={exemplo}>
    <i aria-hidden="true">
      <IconeVidro k="textos" />
      {valor.trim() && <Traco d={IC_CERTO} />}
    </i>
    <span>
      <b>Sua ideia</b>
      <small>{valor.trim() || 'Escreva aqui'}</small>
    </span>
  </BotaoContar>
)

const OPCOES_Q = ['1', '2', '3'].map((n) => ({ id: n, n }))
/** Quantos criar de uma vez. */
export const Quantidade = ({ nome, rotulo, n, mudar, parado }: { nome: string; rotulo: string; n: Quantos; mudar: (n: Quantos) => void; parado: boolean }) => (
  <div className="ctqtd">
    <span>{nome}</span>
    <Escolha rotulo={rotulo} atual={String(n)} escolher={(x) => !parado && mudar(+x as Quantos)} opcoes={OPCOES_Q} />
  </div>
)

/** O que a IA já criou, à mão. */
export const JaCriados = ({ n, abrir, children }: { n: number; abrir: () => void; children: ReactNode }) => (
  <section className="ctfeitos" aria-label="Suas criações">
    <Passo
      nota={
        <button type="button" className="vzlink" onClick={abrir}>
          {n > 1 ? 'Ver as ' + n : 'Ver'}
        </button>
      }
    >
      Suas criações
    </Passo>
    <div>{children}</div>
  </section>
)
