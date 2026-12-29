// Aba Aberturas › Visual: a imagem da abertura (ou do encerramento). Um modelo pronto com os textos, as cores e as fotos da pessoa, o
// arquivo dela (um vídeo ou uma imagem) ou o que a IA cria. Fora do vídeo, a amostra anda em cima e o botão embaixo dela põe no vídeo.
import { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import type { LadoVinheta, ModeloVinheta, Vinheta } from '../core/vinheta'
import { arrastavel } from './arrasteAbertura'
import { Traco } from './ControleVoz'
import { IconeIA } from './IconeIA'
import { DoArquivo, Duracao, IC_FOTO, IC_LOGO, Imagem, Paleta, segundos, Textos } from './IntroCampos'
import { IntroIA, ModosIA } from './IntroIA'
import { ehDaIA, useIntroIA } from './iaIntro'
import { JanelaImagem } from './JanelaImagem'
import { MiniaturaMidia, SeloTipo } from './MiniaturaMidia'
import { MiniVinheta } from './MiniVinheta'
import { carregarPool, usePool, type MidiaPool } from './pool'
import { ehVertical, useEditor } from './store'
import { useEncaixe } from './useEncaixe'
import { MODELOS } from './vinhetaDesenho'
import { usePrevisao } from './vinhetaPrevisao'
import { emOutroModelo, guardarNasIntros, inserirVinheta, pastaIntros, porOuVer, trocarModelo, useIntro, usarNaVinheta, verVinheta, type FonteIntro } from './vinhetas'

const IC_MAIS = 'M12 5v14M5 12h14'
const IC_ENVIAR = 'M12 16V4M7 9l5-5 5 5M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15'

const FONTES: [FonteIntro, string][] = [
  ['modelo', 'Modelos'],
  ['arquivo', 'Meu arquivo'],
  ['ia', 'Zivo IA'],
]
export function IntroVisual({ lado, v, dentro }: { lado: LadoVinheta; v: Vinheta; dentro: boolean }) {
  const vert = useEditor((s) => ehVertical(s.fontes))
  const escolhida = useIntro((s) => s.fonte)
  const outra = useIntroIA((s) => s.outra)
  const daIA = ehDaIA(v)
  const fonte = escolhida ?? (daIA ? 'ia' : v.midia ? 'arquivo' : 'modelo')
  const frente = !dentro && (fonte === 'modelo' ? !v.midia : !!v.midia)
  // na IA, os segundos só aparecem com a cena pronta (antes, são os do pedido); em "Criar outra", o pedido toma o lugar das fontes
  const criada = dentro && daIA && !outra
  const refaz = dentro && daIA && outra && fonte === 'ia'
  return (
    <>
      <div className="intlinha">
        {dentro && (fonte !== 'ia' || criada) && <Duracao lado={lado} v={v} />}
        {!refaz && (
          <div className="mecats intfontes" role="radiogroup" aria-label="De onde vem a imagem">
            {FONTES.map(([id, n]) => (
              <button key={id} type="button" role="radio" aria-checked={fonte === id} className={id === 'ia' ? 'pr-api' : undefined} onClick={() => useIntro.setState({ fonte: id })}>
                {id === 'ia' ? (
                  <>
                    <IconeIA />
                    <span>
                      <i>Com </i>
                      {n}
                    </span>
                  </>
                ) : (
                  n
                )}
              </button>
            ))}
          </div>
        )}
        {fonte === 'ia' && !criada && <ModosIA voltar={refaz} />}
      </div>
      {fonte === 'ia' ? (
        <IntroIA lado={lado} v={v} dentro={dentro} />
      ) : (
        <div className={'merol introl' + (vert ? ' pe' : '')} key={fonte}>
          <div className={'intcorpo' + (frente ? ' frente' : '')}>
            {frente && <Frente lado={lado} v={v} />}
            {fonte === 'modelo' && (
              <>
                <Modelos lado={lado} v={v} dentro={dentro} />
                <Campos lado={lado} v={v} dentro={dentro} />
              </>
            )}
            {fonte === 'arquivo' && <Arquivo lado={lado} v={v} dentro={dentro} />}
          </div>
        </div>
      )}
      <JanelaImagem />
    </>
  )
}

/** A amostra e, embaixo dela, o botão que põe no vídeo. */
function Frente({ lado, v }: { lado: LadoVinheta; v: Vinheta }) {
  const p = usePrevisao(v)
  const abre = lado === 'abre'
  const { midia } = v
  return (
    <div className="intfrente">
      <div className="intpalco">{midia ? midia.video ? <video src={midia.url} muted loop autoPlay playsInline /> : <img src={midia.url} alt="" /> : <MiniVinheta modelo={v.modelo} dur={v.dur} anda />}</div>
      <button type="button" className="vzum intpoe" onClick={() => inserirVinheta(lado)}>
        <Traco d={IC_MAIS} />
        <span>
          <b>{abre ? 'Inserir abertura no vídeo' : 'Inserir encerramento'}</b>
          <small>{abre ? 'A sua fala começa aos ' + segundos(p.fala) : 'Entra quando a última fala acaba'}</small>
        </span>
      </button>
    </div>
  )
}

// ---------- os modelos ----------
/** Todos à vista, do maior tamanho que cabe na altura que sobra da coluna. */
function Modelos({ lado, v, dentro }: { lado: LadoVinheta; v: Vinheta; dentro: boolean }) {
  const [foco, setFoco] = useState('')
  // (escrevendo o título, os cartões esperam a vez)
  const base = useDeferredValue(v.modelo)
  const lista = MODELOS.filter((m) => m.lado === lado)
  const vert = useEditor((s) => ehVertical(s.fontes))
  const { ref, estilo } = useEncaixe<HTMLDivElement>({ n: lista.length, razao: vert ? 9 / 16 : 16 / 9, pe: 28, vao: 8, max: vert ? 132 : 236, min: vert ? 52 : 58, cheio: true, area: '.introl' })
  return (
    <div ref={ref} style={estilo} className="megrade intmods" role="radiogroup" aria-label="Modelos">
      {lista.map((m) => (
        <button
          key={m.id}
          type="button"
          role="radio"
          aria-checked={!v.midia && v.modelo.id === m.id}
          title={m.dica}
          {...arrastavel({
            o: 'imagem',
            lado,
            soltar: () => {
              trocarModelo(lado, m.id)
              porOuVer(lado)
            },
          })}
          onPointerEnter={() => setFoco(m.id)}
          onPointerLeave={() => setFoco('')}
          onClick={() => {
            trocarModelo(lado, m.id)
            if (dentro) verVinheta(lado)
          }}
        >
          <CartaoModelo base={base} id={m.id} dur={lado === 'abre' ? 4 : 6} anda={foco === m.id} />
          <b className={m.n.includes(' ') ? 'duas' : m.n.length > 10 ? 'longa' : undefined}>{m.n}</b>
        </button>
      ))}
    </div>
  )
}
const CartaoModelo = memo(function CartaoModelo({ base, id, dur, anda }: { base: ModeloVinheta; id: string; dur: number; anda: boolean }) {
  const modelo = useMemo(() => emOutroModelo(base, id), [base, id])
  return <MiniVinheta modelo={modelo} dur={dur} anda={anda} />
})

/** Antes de pôr no vídeo, só o que importa para começar: os textos e os segundos. Já nele, também as cores e as imagens. */
function Campos({ lado, v, dentro }: { lado: LadoVinheta; v: Vinheta; dentro: boolean }) {
  return (
    <div className="intcampos">
      <Textos lado={lado} v={v} />
      {dentro ? (
        <>
          <Paleta lado={lado} m={v.modelo} />
          <div className="intimgs">
            <Imagem lado={lado} k="logo" nome="Logo" d={IC_LOGO} m={v.modelo.logo} />
            <Imagem lado={lado} k="foto" nome="Fundo" d={IC_FOTO} m={v.modelo.foto} />
          </div>
        </>
      ) : (
        <Duracao lado={lado} v={v} />
      )}
    </div>
  )
}

// ---------- o arquivo da pessoa ----------
function Arquivo({ lado, v, dentro }: { lado: LadoVinheta; v: Vinheta; dentro: boolean }) {
  const { midias, enviando, convertendo, erro } = usePool()
  const [solta, setSolta] = useState(false)
  const arq = useRef<HTMLInputElement>(null)
  useEffect(() => void carregarPool(), [])
  const abre = lado === 'abre'
  const minhas = pastaIntros()
  const lista = [...midias].sort((a, b) => +(b.pasta === minhas) - +(a.pasta === minhas) || b.criado - a.criado)
  const enviar = async (files: File[]) => {
    const [m] = await guardarNasIntros(files.slice(0, 1))
    if (m) usarNaVinheta(lado, m.id)
  }
  const { midia } = v
  return (
    <div className="intarq">
      {midia && <DoArquivo lado={lado} v={v} m={midia} dentro={dentro} />}
      <button
        type="button"
        className={'intsolta' + (solta ? ' on' : '') + (midia ? ' fina' : '')}
        disabled={enviando > 0}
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
        <b>{enviando > 0 ? 'Lendo o arquivo…' + (convertendo?.p != null ? ' ' + Math.round(convertendo.p * 100) + '%' : '') : midia ? 'Usar outro arquivo' : abre ? 'Usar a minha abertura' : 'Usar o meu encerramento'}</b>
        {!midia && <small>Solte aqui ou clique para escolher. Pode ser vídeo ou imagem, e fica guardado para os próximos vídeos.</small>}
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
      {lista.length > 0 && (
        <>
          <p className="metit">Minhas mídias</p>
          <div className="megrade intmidias" role="radiogroup" aria-label="Minhas mídias">
            {lista.map((m) => (
              <CartaoMidia key={m.id} m={m} on={midia?.pool === m.id} usar={() => usarNaVinheta(lado, m.id)} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
const CartaoMidia = memo(
  function CartaoMidia({ m, on, usar }: { m: MidiaPool; on: boolean; usar: () => void }) {
    return (
      <button type="button" role="radio" aria-checked={on} title={m.nome} {...arrastavel({ o: 'imagem', soltar: (lado) => usarNaVinheta(lado, m.id) })} onClick={usar}>
        <span className="intth">
          {m.thumb && <MiniaturaMidia src={m.thumb} w={m.w} h={m.h} />}
          <SeloTipo video={m.video} dur={m.dur} curto />
        </span>
        <b>{m.nome.replace(/\.[^.]+$/, '')}</b>
      </button>
    )
  },
  (a, b) => a.m === b.m && a.on === b.on,
)

