// A tela do "Melhorar com IA" do Tratamento de áudio, no lugar das abas: o que a IA pode fazer pelo som da voz, uma opção de
// cada vez. Tudo aqui é roxo porque chama uma API; o custo fica embaixo do botão que gasta.
import { useState } from 'react'
import { MAX_PEDIDO, pedirAjuste, useAjusteIA, voltarAjuste } from './ajusteIA'
import { BotaoIA } from './BotaoIA'
import { CenaIA } from './CenaIA'
import { Traco } from './ControleVoz'
import { CorrigirPalavra } from './CorrigirPalavra'
import { CustoEstimado, useEhAdmin } from './CustoEstimado'
import { estimarAjusteAudio, somar } from './estimativaIA'
import { fmtMin, useSepararVoz } from './MelhorarIA'
import { usePalavraIA } from './palavraIA'
import { usePainelVoz, type OpcaoIA } from './painelVoz'
import { chaveRemendos } from './remendos'
import { useSonsIA } from './sonsIA'
import { useEditor } from './store'
import { TrilhaEfeitos } from './TrilhaEfeitos'
import { mudarAudio, useVoz } from './vozEstado'
import { cancelarIA, useVozIA } from './vozIA'

const IC: Record<OpcaoIA, string> = {
  separar: 'M3 12h2.5M8 8v8M11.5 5v14M15 9v6M18.5 11.9v.2M21.5 11.9v.2',
  pedir: 'M5 5h14a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 16h-7l-4.5 3.8V16H5a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 5 5zM8 9h8M8 12h5',
  trilha: 'M9 18V6l10-2v11.5M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  som: 'M4 9.5v5h3.5L12 19V5L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5',
  estudio: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7',
  palavra: 'M4 18l4.5-12h1L14 18M5.6 14h6.8M17 6v12M15 6h4M15 18h4',
}

interface Breve {
  n: string
  d: string
  ex: string
  /** Só para o administrador: o que falta para ligar. */
  falta: string
}
type NaoLigada = 'som' | 'estudio'
const EM_BREVE: Record<NaoLigada, Breve> = {
  som: {
    n: 'Tirar um som específico',
    d: 'Descreva o barulho e a IA tira só ele, sem mexer na voz.',
    ex: 'Um latido, uma buzina, o teclado, uma sirene.',
    falta: 'Para ligar: conta e chave da fal.ai (modelo SAM Audio, cerca de US$ 0,10 por minuto).',
  },
  estudio: {
    n: 'Voz de estúdio',
    d: 'Refaz a voz como se tivesse sido gravada num estúdio, com um microfone bom.',
    ex: 'Para gravação de celular, de reunião ou de longe do microfone.',
    falta: 'Para ligar: conta e chave da Audo (US$ 0,05 por minuto, sem assinatura) ou da Auphonic (2 h por mês grátis).',
  },
}
const OPCOES: { k: OpcaoIA; n: string; breve?: boolean }[] = [
  { k: 'separar', n: 'Separar a voz' },
  { k: 'pedir', n: 'Pedir por texto' },
  { k: 'palavra', n: 'Corrigir palavra' },
  { k: 'trilha', n: 'Trilha e efeitos' },
  { k: 'som', n: 'Tirar um som', breve: true },
  { k: 'estudio', n: 'Voz de estúdio', breve: true },
]

export function VozComIA({ quer }: { quer: [number, number][] }) {
  const opcao = usePainelVoz((s) => s.opcao)
  const ligada = useEditor((s) => s.audio.ia)
  // o ponto aceso no canto: a IA trabalhando nesta opção, ou o que ela fez valendo no vídeo
  const indo: Partial<Record<OpcaoIA, boolean>> = { separar: useVozIA((s) => s.fase === 'enviando'), palavra: usePalavraIA((s) => s.fase === 'gravando'), trilha: useSonsIA((s) => !!s.criando) }
  const vale: Partial<Record<OpcaoIA, boolean>> = { separar: ligada, palavra: useEditor((s) => !!chaveRemendos(s)), trilha: useEditor((s) => s.sons.length > 0) }
  return (
    <section className="vzia pr-api" aria-label="Melhorar com IA">
      <header>
        <button type="button" className="vzvolta" title="Voltar aos ajustes" onClick={() => usePainelVoz.setState({ ia: false })}>
          <Traco d="M14.5 6L8.5 12l6 6" />
          Ajustes
        </button>
        <b>O que a IA pode fazer</b>
      </header>
      <div className="vzopcoes" role="group" aria-label="Opções da IA">
        {OPCOES.map((o) => (
          <button
            key={o.k}
            type="button"
            className={(o.k === opcao ? 'on' : '') + (o.breve ? ' breve' : '')}
            aria-pressed={o.k === opcao}
            onClick={() => usePainelVoz.setState({ opcao: o.k })}
          >
            <Traco d={IC[o.k]} />
            <span>
              <b>{o.n}</b>
              {o.breve && <small>em breve</small>}
            </span>
            {(vale[o.k] || indo[o.k]) && <i className={'vzacesa' + (indo[o.k] ? ' indo' : '')} />}
          </button>
        ))}
      </div>
      <div className="vzdet" key={opcao}>
        {opcao === 'separar' ? <Separar quer={quer} /> : opcao === 'pedir' ? <Pedir /> : opcao === 'palavra' ? <CorrigirPalavra /> : opcao === 'trilha' ? <TrilhaEfeitos /> : <EmBreve k={opcao} {...EM_BREVE[opcao]} />}
      </div>
    </section>
  )
}

function Separar({ quer }: { quer: [number, number][] }) {
  const ligada = useEditor((s) => s.audio.ia)
  const forca = useEditor((s) => s.audio.iaForca ?? 100)
  const ligar = (on: boolean) => mudarAudio({ ia: on }, true)
  const { pct, erro, seg, pronta, enviando, custo, mandar } = useSepararVoz(quer, ligar)
  return (
    <>
      <div className="vzdettxt">
        <b>Separar a voz do resto</b>
        <p>A IA deixa só a sua voz: tira barulho pesado, eco e música de fundo que os ajustes não alcançam. O áudio das falas vai para a ElevenLabs; o vídeo não.</p>
        {erro && <p className="vzerro">Não deu certo: {erro}</p>}
      </div>
      <CenaIA k="separar" indo={enviando} />
      {pronta && !enviando ? (
        <div className="vzpronta">
          <button type="button" role="switch" aria-checked={ligada} className={'vzliga2' + (ligada ? ' on' : '')} onClick={() => ligar(!ligada)}>
            <i className="vzchave" aria-hidden="true" />
            <span>
              <b>{ligada ? 'Voz da IA ligada' : 'Voz da IA desligada'}</b>
              <small>Já está pronta: ligar e desligar não custa</small>
            </span>
          </button>
          <label className="vzforca" style={{ '--p': forca + '%' } as React.CSSProperties}>
            <span>Quanto entra da voz da IA</span>
            <output>{forca}%</output>
            <input type="range" min={0} max={100} step={5} value={forca} disabled={!ligada} onChange={(e) => mudarAudio({ iaForca: +e.target.value }, true)} />
          </label>
        </div>
      ) : (
        <div className="vzacao">
          <BotaoIA pct={enviando ? pct : null} off={!quer.length} aoClicar={mandar}>
            {enviando ? 'Separando a sua voz… ' + Math.round(pct * 100) + '%' : ligada ? 'Separar o que falta (' + fmtMin(seg) + ')' : 'Separar a minha voz'}
          </BotaoIA>
          <CustoEstimado est={custo} />
          {enviando && (
            <button type="button" className="vzlink" onClick={cancelarIA}>
              Cancelar
            </button>
          )}
        </div>
      )}
    </>
  )
}

const EXEMPLOS = ['Deixa com som de podcast', 'Tem um ventilador no fundo', 'Minha voz está abafada', 'Quero mais grave e próxima']

function Pedir() {
  const { fase, pct, erro, resposta, dado } = useAjusteIA()
  const [txt, setTxt] = useState('')
  const atual = useEditor((s) => s.audio)
  const temAnalise = useVoz((s) => !!s.analise)
  const admin = useEhAdmin()
  const pensando = fase === 'pensando'
  const custo = admin ? somar({ nome: 'Ajustes escolhidos pela IA (Claude)', usd: estimarAjusteAudio(txt.length || 60) }) : null
  const mandar = () => txt.trim() && void pedirAjuste(txt)
  return (
    <>
      <div className="vzpedido">
        <textarea
          rows={resposta ? 1 : 2}
          maxLength={MAX_PEDIDO}
          value={txt}
          disabled={pensando}
          aria-label="O que você quer mudar no som da voz"
          placeholder="Conte o que incomoda ou como você quer que a voz soe…"
          onChange={(e) => setTxt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.shiftKey) return
            e.preventDefault()
            mandar()
          }}
        />
        {resposta ? (
          <div className="vzresp" role="status">
            <p>
              {resposta.explicacao || (dado ? 'Pronto: os ajustes mudaram.' : !resposta.naoDeu && 'O som já está assim: nada mudou.')}
              {resposta.naoDeu && <em> {resposta.naoDeu}</em>}
            </p>
            <span>
              {resposta.separarVoz && !atual.ia && (
                <button type="button" className="vzlink" onClick={() => usePainelVoz.setState({ opcao: 'separar' })}>
                  Vale separar a voz
                </button>
              )}
              {atual === dado && (
                <button type="button" className="vzlink" onClick={voltarAjuste}>
                  Voltar como estava
                </button>
              )}
            </span>
          </div>
        ) : fase === 'erro' ? (
          <p className="vzerro">{erro}</p>
        ) : (
          <div className="vzexemplos">
            {EXEMPLOS.map((x) => (
              <button key={x} type="button" disabled={pensando} onClick={() => setTxt(x)}>
                {x}
              </button>
            ))}
          </div>
        )}
      </div>
      <CenaIA k="pedir" indo={pensando} />
      <div className="vzacao">
        <BotaoIA pct={pensando ? pct : null} off={!txt.trim() || !temAnalise} aoClicar={mandar}>
          {pensando ? 'Escolhendo os ajustes…' : 'Ajustar com IA'}
        </BotaoIA>
        <CustoEstimado est={custo} />
      </div>
    </>
  )
}

function EmBreve({ k, n, d, ex, falta }: Breve & { k: NaoLigada }) {
  const admin = useEhAdmin()
  return (
    <>
      <div className="vzdettxt">
        <b>
          {n} <small>em breve</small>
        </b>
        <p>{d}</p>
        <p className="ex">{ex}</p>
      </div>
      <CenaIA k={k} />
      {admin && <p className="vzfalta">{falta}</p>}
    </>
  )
}
