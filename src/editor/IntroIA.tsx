// Aba Aberturas › Criar com Zivo IA: os jeitos de a IA fazer a abertura (ou o encerramento). Minha arte: ela nasce de uma arte da pessoa (ArteIA.tsx).
// Ideias: a IA lê a fala e monta três prontas, com os nossos modelos; clicar numa já a põe no vídeo. Imagem: ela cria a cena, e o título entra por
// cima. Vídeo: ainda não tem motor, e a tela diz isso. O que cada uma gasta aparece embaixo do botão. A lógica é a de iaIntro.ts.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { LadoVinheta, ModeloVinheta, Vinheta } from '../core/vinheta'
import { AmostraEstilo, ESTILOS_MIDIA } from './AmostraEstilo'
import { arrastavel } from './arrasteAbertura'
import { ArteIA } from './ArteIA'
import { BotaoIA } from './BotaoIA'
import { BotaoSobreVideo } from './BotaoSobreVideo'
import { ArteCena, CENAS_PRONTAS } from './cenasIntro'
import { Traco } from './ControleVoz'
import { CustoEstimado } from './CustoEstimado'
import { estimarIdeias, somar } from './estimativaIA'
import { abrirRegenerar, roteiroMantido, useGerar } from './geracaoIA'
import { IconeIA } from './IconeIA'
import { IC_USAR } from './GaleriaAberturas'
import { DoArquivo, Textos } from './IntroCampos'
import { criarCena, irParaIA, olhar, pedirIdeias, usarIdeia, useIdeias, useIntroIA, type Ideia, type ModoIA } from './iaIntro'
import { MiniVinheta } from './MiniVinheta'
import { MOTOR_IMAGEM, VIDEO_EM_BREVE } from './motoresIA'
import { Escolha } from './PecasMeio'
import { ehVertical, useEditor } from './store'
import { VideoEmBreve } from './VideoEmBreve'
import { modeloDe } from './vinhetaDesenho'
import './introIA.css'

const IC_IDEIA = 'M9.5 18.5h5M10.5 21.5h3M12 2.8a6.4 6.4 0 0 0-3.9 11.5c.8.7 1.3 1.4 1.3 2.4h5.2c0-1 .5-1.7 1.3-2.4A6.4 6.4 0 0 0 12 2.8z'
const IC_VIDEO = 'M5.5 6h8A2.5 2.5 0 0 1 16 8.5v7a2.5 2.5 0 0 1-2.5 2.5h-8A2.5 2.5 0 0 1 3 15.5v-7A2.5 2.5 0 0 1 5.5 6zM16 10.5l5-3v9l-5-3z'
const IC_IMAGEM = 'M5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9A2.5 2.5 0 0 1 5.5 5zM10 10a1.6 1.6 0 1 1-3.2 0A1.6 1.6 0 0 1 10 10zM21 15l-5-5-7.5 7.5'
const IC_ARTE = 'M8.2 4.5h7.6A2.2 2.2 0 0 1 18 6.7v10.6a2.2 2.2 0 0 1-2.2 2.2H8.2A2.2 2.2 0 0 1 6 17.3V6.7a2.2 2.2 0 0 1 2.2-2.2zM12 7.8l1.2 2.6 2.6 1.2-2.6 1.2L12 15.4l-1.2-2.6-2.6-1.2 2.6-1.2z'
const MODOS = [
  { id: 'arte' as ModoIA, n: 'Minha arte', ia: true, d: IC_ARTE, peso: 1.35, dica: 'Envie uma arte sua: ela vira uma abertura com as suas cores, letras e elementos' },
  { id: 'ideias' as ModoIA, n: 'Ideias', ia: true, d: IC_IDEIA, dica: 'A Zivo IA lê a sua fala e monta três opções prontas' },
  { id: 'imagem' as ModoIA, n: 'Imagem', ia: true, d: IC_IMAGEM, dica: 'Uma imagem criada com Zivo IA, que se aproxima devagar' },
  { id: 'video' as ModoIA, n: 'Vídeo', ia: true, d: IC_VIDEO, dica: VIDEO_EM_BREVE },
]

/** O que pedir: uma feita da arte dela, ideias prontas ou uma imagem (vídeo, em breve). */
export function ModosIA() {
  const modo = useIntroIA((s) => s.modo)
  return (
    <div className="intmodo pr-api">
      <Escolha rotulo="Como a Zivo IA ajuda" atual={modo} escolher={(m) => useIntroIA.setState({ modo: m, erro: '' })} opcoes={MODOS} />
    </div>
  )
}

export function IntroIA({ lado, v, dentro }: { lado: LadoVinheta; v: Vinheta; dentro: boolean }) {
  const modo = useIntroIA((s) => s.modo)
  // (a pessoa está aqui: a cena que ficar pronta já toca)
  useEffect(() => {
    olhar(lado)
    return () => olhar(null)
  }, [lado])
  if (modo === 'arte') return <ArteIA lado={lado} v={v} />
  if (modo === 'video')
    return (
      <VideoEmBreve aoImagem={() => useIntroIA.setState({ modo: 'imagem' })}>
        Por enquanto, a Zivo IA cria uma imagem que se aproxima devagar, ou três {lado === 'abre' ? 'aberturas prontas' : 'encerramentos prontos'} para este vídeo.
      </VideoEmBreve>
    )
  return modo === 'ideias' ? <Ideias lado={lado} v={v} dentro={dentro} /> : <FormCena lado={lado} />
}

/** A cena que a IA fez, já no vídeo (no Controle de Efeitos): o que ajustar nela, e o caminho para criar outra. */
export function Criada({ lado, v }: { lado: LadoVinheta; v: Vinheta }) {
  const indo = useIntroIA((s) => (s.indo && s.indo.lado === lado && !s.indo.fundo ? s.indo.pct : null))
  const m = v.midia!
  return (
    <div className="merol introl">
      <div className="intcorpo">
        <DoArquivo lado={lado} v={v} m={m} dentro />
        <div className="somde mais">
          <button type="button" className="pr-api" title="A mesma cena de novo, ou com o texto mudado" onClick={() => abrirRegenerar(m.pool!)}>
            <Traco d="M19.5 12a7.5 7.5 0 1 1-2.3-5.4M19.5 4v4.2h-4.2" />
            <b>Regenerar esta</b>
          </button>
          <button type="button" className="pr-api" onClick={() => irParaIA('imagem')}>
            <IconeIA />
            <b>{indo == null ? 'Criar outra' : 'Criando… ' + Math.round(indo * 100) + '%'}</b>
          </button>
        </div>
      </div>
    </div>
  )
}

// ---------- as ideias ----------
/** Os três modelos do convite: mostram, com o título do vídeo, o que vai sair. */
const CONVITE: Record<LadoVinheta, [string, string, string]> = { abre: ['neon', 'aurora', 'vidro'], fecha: ['obrigado', 'inscreva', 'proximo'] }

function Ideias({ lado, v, dentro }: { lado: LadoVinheta; v: Vinheta; dentro: boolean }) {
  const vert = useEditor((s) => ehVertical(s.fontes))
  const lista = useIdeias(lado)
  const { pensando, erroIdeias } = useIntroIA()
  const escolhida = useIntroIA((s) => s.escolhida[lado])
  const sobre = useGerar((s) => s.sobre)
  const items = useEditor((s) => s.items)
  const chars = useMemo(() => roteiroMantido().length, [items]) // eslint-disable-line react-hooks/exhaustive-deps
  const [foco, setFoco] = useState(-1)
  const abre = lado === 'abre'
  const lendo = pensando?.lado === lado
  // em tela baixa, o que a IA está fazendo (e depois o que ela trouxe) vem para a vista
  const corpo = useRef<HTMLDivElement>(null)
  const fase = lendo ? 'lendo' : lista
  const antes = useRef(fase)
  useEffect(() => {
    if (antes.current !== fase) corpo.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    antes.current = fase
  }, [fase])
  const usada = dentro && !v.midia && escolhida?.modelo.id === v.modelo.id ? lista.indexOf(escolhida) : -1
  // convida: a promessa das três; escolhe: as três, cada uma dizendo por que serve; usa: uma já está no vídeo, com o que dá para mudar nela
  const estado = lendo || !lista.length ? 'convida' : usada < 0 ? 'escolhe' : 'usa'
  return (
    <>
      <div className={'merol introl idia ' + estado + (vert ? ' pe' : '') + (abre ? '' : ' fecha')}>
        <div className="idcorpo" ref={corpo}>
          {estado === 'convida' ? (
            <div className={'intconvite' + (lendo ? ' lendo' : '')}>
              <div aria-hidden="true">
                {CONVITE[lado].map((id, k) => (
                  <span key={id}>
                    <CartaoIdeia i={amostra(id, v.modelo)} base={v.modelo} dur={4} anda={k === 1 && !lendo} />
                  </span>
                ))}
              </div>
              <p>
                <b>{lendo ? 'Lendo o seu vídeo…' : (abre ? 'Três aberturas prontas' : 'Três encerramentos prontos') + ' para este vídeo'}</b>
                <small>
                  {lendo ? 'A Zivo IA escreve os textos e escolhe o visual, as cores e o som.' : 'A Zivo IA lê a sua fala e escreve os textos.'}
                  {!lendo && <i> O visual, as cores e o som já vêm combinando.</i>}
                </small>
              </p>
            </div>
          ) : (
            <div className="intideias" role="radiogroup" aria-label={abre ? 'Ideias de abertura' : 'Ideias de encerramento'}>
              {lista.map((x, k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={k === usada}
                  title={x.modelo.titulo + (x.porque ? '\n' + x.porque : '')}
                  onPointerEnter={() => setFoco(k)}
                  onPointerLeave={() => setFoco(-1)}
                  {...arrastavel({ o: 'imagem', lado, soltar: () => usarIdeia(lado, x) })}
                  onClick={() => usarIdeia(lado, x)}
                >
                  <i>
                    <CartaoIdeia i={x} base={v.modelo} dur={v.midia ? 4 : v.dur} anda={foco === k || (foco < 0 && k === usada)} />
                    {k !== usada && (
                      <span className="pmins" aria-hidden="true">
                        <Traco d={IC_USAR} />
                        Usar
                      </span>
                    )}
                  </i>
                  <span>
                    <b>{x.jeito}</b>
                    {usada < 0 && <small>{x.porque || x.modelo.titulo}</small>}
                  </span>
                </button>
              ))}
            </div>
          )}
          {estado === 'usa' && (
            <div className="inttextos">
              <Textos lado={lado} v={v} />
            </div>
          )}
          {estado === 'usa' && lista[usada].cena && (
            <button type="button" className="intcenade pr-api" title={lista[usada].cena_pt} onClick={() => useIntroIA.setState({ modo: 'imagem', cena: lista[usada].cena_pt })}>
              <Traco d={IC_IMAGEM} />
              <span>
                <b>Criar uma imagem</b>
                <small>{lista[usada].cena_pt}</small>
              </span>
              <Traco d="M9.5 6l6 6-6 6" />
            </button>
          )}
          <BotaoSobreVideo valor={sobre} mudar={(x) => useGerar.setState({ sobre: x })} />
        </div>
      </div>
      <div className="vzacao intpe pr-api">
        <BotaoIA pct={lendo ? pensando.pct : null} off={!!pensando} aoClicar={() => void pedirIdeias(lado)}>
          {lendo ? 'Criando as ideias… ' + Math.round(pensando.pct * 100) + '%' : lista.length ? 'Criar outras 3 ideias' : 'Criar 3 ideias'}
        </BotaoIA>
        {erroIdeias && !lendo ? <Erro txt={erroIdeias} /> : <CustoEstimado est={!lendo ? somar({ nome: 'Três ideias (Claude)', usd: estimarIdeias(chars + sobre.length, lado === 'abre') }) : null} />}
      </div>
    </>
  )
}
const amostra = (id: string, m: ModeloVinheta): Pick<Ideia, 'modelo'> => {
  const [c1, c2] = modeloDe(id).cores
  return { modelo: { id, titulo: m.titulo, sub: '', c1, c2 } }
}
function CartaoIdeia({ i, base, dur, anda }: { i: Pick<Ideia, 'modelo'>; base: ModeloVinheta; dur: number; anda: boolean }) {
  const { id, titulo, sub, c1, c2 } = i.modelo
  const { logo, foto } = base
  const modelo = useMemo(() => ({ id, titulo, sub, c1, c2, logo, foto }), [id, titulo, sub, c1, c2, logo, foto])
  return <MiniVinheta modelo={modelo} dur={dur} anda={anda} />
}

const Erro = ({ txt }: { txt: string }) => (
  <p className="vzerro" role="alert" title={txt}>
    {txt}
  </p>
)

// ---------- criar a cena ----------
/** O pedido de uma imagem: a cena (escrita ou de um cartão) e o estilo. `fundo` = vai para trás do modelo. */
export function FormCena({ lado, fundo = false, pronto }: { lado: LadoVinheta; fundo?: boolean; pronto?: () => void }) {
  const { cena, estilo, indo, erro } = useIntroIA()
  const texto = useRef<HTMLTextAreaElement>(null)
  const vert = useEditor((s) => ehVertical(s.fontes))
  const escolhida = CENAS_PRONTAS.find((c) => c.pt === cena.trim())?.id
  const meu = indo?.lado === lado && indo.fundo === fundo
  const criar = () => void criarCena(lado, fundo).then((ok) => ok && pronto?.())
  const corpo = (
    <div className="intcena" inert={!!indo}>
      <label className="mecampo">
        <span>O que aparece</span>
        <textarea
          ref={texto}
          rows={2}
          maxLength={900}
          value={cena}
          placeholder="Escreva a cena ou escolha uma aqui embaixo"
          onChange={(e) => useIntroIA.setState({ cena: e.target.value })}
          onKeyDown={(e) => {
            e.stopPropagation()
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) criar()
          }}
        />
      </label>
      <div className="megrade intcenas" role="radiogroup" aria-label="Cenas prontas">
        {CENAS_PRONTAS.map((c) => (
          <button key={c.id} type="button" role="radio" aria-checked={c.id === escolhida} title={c.pt} onClick={() => useIntroIA.setState({ cena: c.pt })}>
            <ArteCena c={c} />
            <b>{c.n}</b>
          </button>
        ))}
      </div>
      <div className="intestilos" role="radiogroup" aria-label="Estilo">
        {ESTILOS_MIDIA.map((e) => (
          <button key={e.id} type="button" role="radio" aria-checked={e.id === estilo} title={'Estilo: ' + e.nome} onClick={() => useIntroIA.setState({ estilo: e.id })}>
            <AmostraEstilo id={e.id} />
            <b>{e.n}</b>
          </button>
        ))}
      </div>
    </div>
  )
  const acao = (
    <div className={'vzacao pr-api' + (fundo ? '' : ' intpe')}>
      <BotaoIA pct={meu ? indo.pct : null} off={!!indo || !cena.trim()} aoClicar={criar}>
        {meu ? 'Criando a imagem… ' + Math.round(indo.pct * 100) + '%' : fundo ? 'Criar o fundo' : 'Criar imagem'}
      </BotaoIA>
      {meu ? (
        <small className="intsegue">Pode continuar editando: {fundo ? 'ele' : lado === 'abre' ? 'a abertura' : 'o encerramento'} entra sozinh{fundo || lado === 'fecha' ? 'o' : 'a'} quando ficar pront{fundo || lado === 'fecha' ? 'o' : 'a'}.</small>
      ) : erro ? (
        <Erro txt={erro} />
      ) : (
        <CustoEstimado est={somar({ nome: 'Imagem (' + MOTOR_IMAGEM.nome + ')', usd: MOTOR_IMAGEM.usd })} />
      )}
    </div>
  )
  if (fundo)
    return (
      <>
        {corpo}
        {acao}
      </>
    )
  return (
    <>
      <div className={'merol introl idia cena' + (vert ? ' pe' : '')}>{corpo}</div>
      {acao}
    </>
  )
}


