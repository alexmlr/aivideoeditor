// "Editar no estilo de outro vídeo", o primeiro passo: de um lado, o vídeo que serve de modelo; do outro, o que a IA vai editar; no meio, o que ela
// copia de um para o outro. A pessoa pode deixar uma parte de fora ou já definir como ela vai ser (PainelEscolha.tsx). Com os dois vídeos,
// "Montar o plano" leva ao plano (PlanoEdicao.tsx).
import { useMemo, useRef, type CSSProperties, type ReactNode } from 'react'
import { SEM_ESCOLHAS } from '../core/edicaoIA'
import { BotaoFechar } from './BotaoFechar'
import { Traco } from './ControleVoz'
import { escolher, escolherGravacao, MAX_CONTE, seguirSemModelo, useConversa, useModeloNoUpload, usarComoModelo } from './conversaIA'
import { marcasDe, visualDasEscolhas, type Visual } from './escolhasIA'
import { Montar } from './EstiloEdicao'
import { fmtTempo } from './formato'
import { IC_CERTO } from './iconesEdicao'
import { IconeIA } from './IconeIA'
import { IconeVidro } from './IconesVidro'
import { MiniEscolha } from './MiniEscolha'
import { useVertical } from './MiniMotion'
import { abrirParte, botaoDaParte } from './PainelEscolha'
import { alternar, definida, desfazer, detalheDe, medidaDe, origemDe, PARTES_MODELO, type Origem } from './seguirModelo'
import { ehVertical, useEditor } from './store'
import { BolinhasCores, IC_VIDEO, Solta, tirarModelo, useCoresModelo, useCoresSeguidas, useSolta } from './VideosEdicao'
import { lerVideoModelo, useVideoModelo } from './videoModelo'
import { semMovimento } from './preferencias'
import './modeloEdicao.css'

const IC_ESQUERDA = 'M19 12H5.5M11.2 6.2L5.4 12l5.8 5.8'
const IC_LAPIS = 'M4.5 19.5l.9-4.1L16.3 4.5a1.9 1.9 0 0 1 2.7 0l.5.5a1.9 1.9 0 0 1 0 2.7L8.6 18.6zM14.3 6.5l3.2 3.2'

/** O que falta para montar o plano: o modelo (escolhido e que abriu), o vídeo da pessoa ou os dois. */
function useFalta() {
  const temModelo = useVideoModelo((s) => !!s.nome && !s.erro)
  const naoAbriu = useVideoModelo((s) => !!s.erro)
  const mesmo = useModeloNoUpload()
  const temVideo = useEditor((s) => s.fontes.length > 0) && !mesmo
  return { temModelo, naoAbriu, temVideo, mesmo }
}

export function ModeloEdicao() {
  const { temModelo, naoAbriu, temVideo } = useFalta()
  const fluxo = useRef<HTMLDivElement>(null)
  /** Clicou em "Montar o plano" antes da hora: o cartão do que falta se mexe. */
  const apontar = () => {
    const el = fluxo.current?.querySelector<HTMLElement>('[data-falta]')
    if (!semMovimento()) el?.animate({ transform: [0, -7, 6, -4, 0].map((x) => 'translateX(' + x + 'px)') }, { duration: 400, easing: 'ease-out' })
    el?.querySelector<HTMLElement>('.vzgrad, .mebt')?.focus({ focusVisible: true } as FocusOptions)
  }
  const falta = temModelo ? (temVideo ? '' : 'Falta o vídeo que a Zivo IA vai editar') : naoAbriu ? 'O modelo não abriu: escolha outro' : temVideo ? 'Falta escolher o modelo' : 'Faltam o modelo e o seu vídeo'
  return (
    <>
      <div className="mdfluxo" ref={fluxo}>
        <OModelo falta={!temModelo} />
        <OQueCopia temVideo={temVideo} />
        <SeuVideo falta={temModelo && !temVideo} />
      </div>
      <div className="mdbase">
        <Conte />
        <Montar falta={falta} apontar={apontar} />
      </div>
    </>
  )
}

// ---------- os dois vídeos ----------

interface PropsQuadro {
  capa: string | null | undefined
  nome: string
  info: string
  erro?: boolean
  /** Enquanto o vídeo é lido (0 a 1). */
  pct: number | null
  solta: ReturnType<typeof useSolta>
}
/** O vídeo escolhido, inteiro, com ele mesmo desfocado em volta. Soltar outro em cima troca. */
const Quadro = ({ capa, nome, info, erro, pct, solta }: PropsQuadro) => (
  <div className={'mdtela' + (pct != null ? ' anelvivo' : '')} {...solta.alvo}>
    {capa ? (
      <>
        <img className="mdfundo" alt="" src={capa} draggable={false} />
        <img alt="" src={capa} draggable={false} />
      </>
    ) : (
      <Traco d={IC_VIDEO} />
    )}
    {pct != null && <i className="mdlendo" style={{ width: pct * 100 + '%' }} aria-hidden="true" />}
    <div className={'mdnome' + (erro ? ' erro' : '')}>
      <b title={nome}>{nome}</b>
      <small role={erro ? 'alert' : undefined}>{info}</small>
    </div>
    {solta.over && <p className="mdsolte">Solte para trocar</p>}
  </div>
)
const Cartao = ({ nome, papel, falta, acoes, classe = '', style, children }: { nome: string; papel: string; falta: boolean; acoes?: ReactNode; classe?: string; style?: CSSProperties; children: ReactNode }) => (
  <section className={'mdcard pr-local' + classe} aria-label={nome + ': ' + papel} data-falta={falta || undefined} style={style}>
    <header>
      <b>{nome}</b>
      <small>{papel}</small>
      {acoes}
    </header>
    {children}
  </section>
)
const emPct = (x: number) => Math.round(x * 100) + '%'
const Trocar = ({ aoClicar }: { aoClicar: () => void }) => (
  <button type="button" className="mebt" onClick={aoClicar}>
    Trocar
  </button>
)

function OModelo({ falta }: { falta: boolean }) {
  const { arq, nome, capa, erro, lendo, pct } = useVideoModelo()
  const temMsgs = useConversa((s) => s.msgs.length > 0)
  const solta = useSolta((fs) => void lerVideoModelo(fs[0]))
  return (
    <Cartao
      nome="Modelo"
      papel="já editado"
      falta={falta}
      classe={nome ? ' veio' : ''}
      acoes={
        nome && (
          <>
            <Trocar aoClicar={solta.procurar} />
            <BotaoFechar dica="Tirar o modelo" aoClicar={tirarModelo} />
          </>
        )
      }
    >
      {nome ? (
        <Quadro capa={capa} nome={nome} info={erro || (arq ? fmtTempo(arq.dur) + (arq.vertical ? ' · em pé' : ' · deitado') : 'Vendo o ritmo, as cores e a música… ' + emPct(pct))} erro={!!erro} pct={lendo ? pct : null} solta={solta} />
      ) : (
        <Solta k="modelo" titulo="Escolha um vídeo já editado" txt="Um vídeo pronto, do jeito que você quer que o seu fique." botao="Escolher o modelo" solta={solta}>
          <button type="button" className="vzlink" onClick={seguirSemModelo}>
            {temMsgs ? 'Voltar ao plano' : 'Continuar sem modelo'}
          </button>
        </Solta>
      )}
    </Cartao>
  )
}

function SeuVideo({ falta }: { falta: boolean }) {
  const fontes = useEditor((s) => s.fontes)
  const lido = useEditor((s) => s.proc?.estados[0] === 'ok')
  const pct = useEditor((s) => s.proc?.pct[0] ?? 0)
  // (transcrito ou cortado: trocar aqui jogaria isso fora; no Upload dá)
  const mexido = useEditor((s) => s.enviado || s.pronto)
  const semModelo = useVideoModelo((s) => !s.nome)
  const { mesmo } = useFalta()
  const seguidas = useCoresSeguidas()
  const cores = useConversa((s) => s.escolhas.cores) ?? seguidas
  const solta = useSolta(escolherGravacao, true)
  const f = fontes[0]
  const tem = !!f && !mesmo
  const luz = tem && cores.length > 0
  return (
    <Cartao
      nome="Seu vídeo"
      papel="a Zivo IA edita este"
      falta={falta}
      classe={luz ? ' veste' : ''}
      style={luz ? ({ '--m1': cores[0], '--m2': cores[1] ?? cores[0] } as CSSProperties) : undefined}
      acoes={tem && !mexido && <Trocar aoClicar={solta.procurar} />}
    >
      {tem ? (
        <Quadro
          capa={f.thumb}
          nome={fontes.length > 1 ? fontes.length + ' partes' : f.name}
          info={lido ? fmtTempo(fontes.reduce((a, x) => a + (x.dur || 0), 0)) + (ehVertical(fontes) ? ' · em pé' : ' · deitado') : 'Lendo o vídeo… ' + Math.round(pct) + '%'}
          pct={lido ? null : pct / 100}
          solta={mexido ? { ...solta, over: false, alvo: PARADO } : solta}
        />
      ) : (
        <Solta
          k="video"
          titulo={mesmo ? 'Agora, o vídeo para editar' : 'Escolha o vídeo para editar'}
          txt={mesmo && mexido ? 'Ele entra no lugar de “' + f.name + '” no Upload, e a transcrição dele sai.' : 'A sua gravação. Pode ser em partes.'}
          botao="Escolher o vídeo"
          solta={solta}
        />
      )}
      {tem && semModelo && lido && fontes.length === 1 && (
        <button type="button" className="mdpassa" onClick={usarComoModelo}>
          <Traco d={IC_ESQUERDA} />
          <span>
            Este já está editado? <b>Usar como modelo</b>
          </span>
        </button>
      )}
    </Cartao>
  )
}
const nada = () => undefined
const PARADO = { onDragEnter: nada, onDragLeave: nada, onDrop: nada }

// ---------- o que passa de um para o outro ----------

/** Os fios entre um cartão e as partes: a luz corre por eles quando há o que copiar ou, já perto do vídeo da pessoa, o que ela definiu. */
const Fios = ({ chega, de }: { chega: boolean; de: Origem[] }) => (
  <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    {de.map((o, i) => {
      const y = ((i + 0.5) * 100) / de.length
      const d = chega ? `M0 ${y}C62 ${y} 38 50 100 50` : `M0 50C62 50 38 ${y} 100 ${y}`
      return (
        <g key={i} className={o === 'modelo' ? 'on' : o === 'pessoa' && chega ? 'on dela' : ''}>
          <path d={d} />
          <path className="luz" d={d} style={{ animationDelay: -0.37 * i + 's' }} />
        </g>
      )
    })}
  </svg>
)
function OQueCopia({ temVideo }: { temVideo: boolean }) {
  const segue = useConversa((s) => s.segue)
  const e = useConversa((s) => s.escolhas)
  const { arq, lendo } = useVideoModelo()
  const pe = useVertical()
  const seguidas = useCoresSeguidas()
  const visual = useMemo(() => visualDasEscolhas(e, pe, 0, seguidas), [e, pe, seguidas])
  const de = PARTES_MODELO.map((p) => origemDe(p.id, segue, e))
  return (
    <div className={'mdmeio' + (lendo ? ' lendo' : arq ? ' pronto' : '') + (arq && temVideo ? ' passa' : '')} role="group" aria-label="O que a Zivo IA copia do modelo">
      <b>O que a Zivo IA copia</b>
      <Fios chega={false} de={de} />
      <div className="mdpartes">
        {PARTES_MODELO.map((p, i) => (de[i] === 'pessoa' ? <Definida key={p.id} p={p} visual={visual} copiava={segue.includes(p.id)} /> : <Copiada key={p.id} p={p} on={de[i] === 'modelo'} />))}
      </div>
      <Fios chega de={de} />
      <span className="mdia" aria-hidden="true">
        <IconeIA />
      </span>
    </div>
  )
}
type Parte = (typeof PARTES_MODELO)[number]

/** Vem do modelo ou, desligada, fica com a IA. "Escolher" abre a galeria dela. */
function Copiada({ p, on }: { p: Parte; on: boolean }) {
  const { arq } = useVideoModelo()
  const cores = useCoresModelo()
  const detalhe = useConversa((s) => detalheDe(p.id, s.escolhas))
  const so = useConversa((s) => on && alternar(s.segue, p.id, s.escolhas) === s.segue)
  const mede = on ? medidaDe(p.id, arq) : ''
  return (
    <div className={'mdparte pr-api' + (on ? ' on' : '')}>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        data-parte={p.aba ? undefined : p.id}
        title={so ? 'Pelo menos uma parte vem do modelo' : on ? 'Não copiar: a Zivo IA escolhe' : 'Copiar do modelo'}
        onClick={() => useConversa.setState((s) => ({ segue: alternar(s.segue, p.id, s.escolhas) }))}
      >
        <span>
          <i>
            <IconeVidro k={p.k} />
          </i>
          <span>
            <b>{p.n}</b>
            {on && p.id === 'cores' && cores.length ? <BolinhasCores cores={cores} /> : <small className={mede ? 'medido' : ''}>{[on ? mede || p.d : 'A Zivo IA escolhe', detalhe].filter(Boolean).join(' · ')}</small>}
          </span>
        </span>
        <em>
          <Traco d={IC_CERTO} />
        </em>
      </button>
      {p.aba && (
        <button type="button" className="mdescolher" data-parte={p.id} title={p.dica} onClick={() => abrirParte(p.id)}>
          Escolher
        </button>
      )}
    </div>
  )
}
/** A pessoa já disse como vai ser. O × devolve a parte ao modelo (ou à IA). */
function Definida({ p, visual, copiava }: { p: Parte; visual: Visual; copiava: boolean }) {
  const nome = useConversa((s) => definida(p.id, s.escolhas))
  const devolver = () => {
    escolher(desfazer(p.id))
    // (o cartão passa a ser outro: o foco vai para ele)
    setTimeout(() => botaoDaParte(p.id)?.focus({ preventScroll: true }))
  }
  const dentro = (
    <span>
      {p.aba ? (
        <MiniEscolha k={p.aba} visual={visual} />
      ) : (
        <i>
          <IconeVidro k={p.k} />
        </i>
      )}
      <span>
        <small>{p.n}</small>
        <b title={nome}>{nome}</b>
      </span>
    </span>
  )
  return (
    <div className="mdparte pr-local dela">
      {p.aba ? (
        <button type="button" data-parte={p.id} title={p.dica} onClick={() => abrirParte(p.id)}>
          {dentro}
          <span className="mdescolher">Trocar</span>
        </button>
      ) : (
        <div>{dentro}</div>
      )}
      <BotaoFechar dica={copiava ? 'Voltar a copiar do modelo' : 'Deixar a Zivo IA escolher'} aoClicar={devolver} />
    </div>
  )
}

// ---------- embaixo ----------

/** O que a pessoa quer diferente do modelo (opcional) e o que ela já tinha escolhido nos cartões do estilo e não aparece nas partes. */
function Conte() {
  const texto = useConversa((s) => s.rascunho)
  const escolhas = useConversa((s) => s.escolhas)
  const temMsgs = useConversa((s) => s.msgs.length > 0)
  const { tipo, origem, midias, minhas, cobrir } = escolhas
  const marcas = temMsgs ? [] : marcasDe({ ...SEM_ESCOLHAS, tipo, origem, midias, minhas, cobrir })
  return (
    <div className="mdconte">
      <label>
        <Traco d={IC_LAPIS} />
        <textarea
          id="chtexto"
          rows={1}
          maxLength={MAX_CONTE}
          aria-label="O que você quer diferente do modelo (opcional)"
          placeholder="Quer algo diferente do modelo? Escreva aqui (opcional)"
          value={texto}
          onChange={(e) => useConversa.setState({ rascunho: e.target.value })}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey)) return
            e.preventDefault()
            document.getElementById('chmontar')?.click()
          }}
        />
      </label>
      {marcas.length ? (
        <div>
          <small>Você também escolheu:</small>
          <ul className="esmarcas">
            {marcas.map((m) => (
              <li key={m.txt}>
                <IconeVidro k={m.k} />
                <span>{m.txt}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <small>Os vídeos ficam no seu computador. Do modelo, a Zivo IA só vê 12 quadros pequenos.</small>
      )}
    </div>
  )
}
