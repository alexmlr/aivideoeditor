// Aba Abertura › Visual › Com IA: três jeitos de a IA fazer a abertura (ou o encerramento). Ideias: ela lê a fala e monta três prontas,
// com os nossos modelos; clicar numa já a põe no vídeo. Vídeo e Imagem: um motor cria a cena, e o título entra por cima dela. O que
// cada uma gasta aparece embaixo do botão. A lógica é a de iaIntro.ts.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { LadoVinheta, ModeloVinheta, Vinheta } from '../core/vinheta'
import { AmostraEstilo, ESTILOS_MIDIA } from './AmostraEstilo'
import { arrastavel } from './arrasteAbertura'
import { BotaoIA } from './BotaoIA'
import { BotaoSobreVideo } from './BotaoSobreVideo'
import { ArteCena, CENAS_PRONTAS } from './cenasIntro'
import { Traco } from './ControleVoz'
import { CustoEstimado } from './CustoEstimado'
import { estimarIdeias, somar } from './estimativaIA'
import { abrirRegenerar, escolherMotor, roteiroMantido, useGerar } from './geracaoIA'
import { IconeIA } from './IconeIA'
import { DoArquivo, IC_DUR, segundos, Textos } from './IntroCampos'
import { criarCena, ehDaIA, olhar, pedirIdeias, temposDoMotor, usarIdeia, useIdeias, useIntroIA, type Ideia, type ModoIA } from './iaIntro'
import { MiniVinheta } from './MiniVinheta'
import { motorIA, usdMotor } from './motoresIA'
import { Escolha, Regua } from './PecasMeio'
import { SeletorMotorIA } from './SeletorMotorIA'
import { ehVertical, useEditor } from './store'
import { useEncaixe } from './useEncaixe'
import { modeloDe } from './vinhetaDesenho'
import './introIA.css'

const IC_IDEIA = 'M9.5 18.5h5M10.5 21.5h3M12 2.8a6.4 6.4 0 0 0-3.9 11.5c.8.7 1.3 1.4 1.3 2.4h5.2c0-1 .5-1.7 1.3-2.4A6.4 6.4 0 0 0 12 2.8z'
const IC_VIDEO = 'M5.5 6h8A2.5 2.5 0 0 1 16 8.5v7a2.5 2.5 0 0 1-2.5 2.5h-8A2.5 2.5 0 0 1 3 15.5v-7A2.5 2.5 0 0 1 5.5 6zM16 10.5l5-3v9l-5-3z'
const IC_IMAGEM = 'M5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9A2.5 2.5 0 0 1 5.5 5zM10 10a1.6 1.6 0 1 1-3.2 0A1.6 1.6 0 0 1 10 10zM21 15l-5-5-7.5 7.5'
const MODOS = [
  { id: 'ideias' as ModoIA, n: 'Ideias', ia: true, d: IC_IDEIA, dica: 'A IA lê a sua fala e monta três opções prontas' },
  { id: 'video' as ModoIA, n: 'Vídeo', ia: true, d: IC_VIDEO, dica: 'Um vídeo curto criado com IA' },
  { id: 'imagem' as ModoIA, n: 'Imagem', ia: true, d: IC_IMAGEM, dica: 'Uma imagem criada com IA, que se aproxima devagar' },
]

/** O que pedir: ideias prontas, um vídeo ou uma imagem. `voltar` = veio de "Criar outra": dá para voltar aos ajustes da que está no vídeo. */
export function ModosIA({ voltar }: { voltar: boolean }) {
  const modo = useIntroIA((s) => s.modo)
  return (
    <div className="intmodo pr-api">
      {voltar && (
        <button type="button" className="mebt" title="Voltar para os ajustes desta" aria-label="Voltar" onClick={() => useIntroIA.setState({ outra: false })}>
          <Traco d="M14.5 6l-6 6 6 6" />
        </button>
      )}
      <Escolha rotulo="Como a IA ajuda" atual={modo} escolher={(m) => useIntroIA.setState({ modo: m, erro: '' })} opcoes={MODOS} />
    </div>
  )
}

export function IntroIA({ lado, v, dentro }: { lado: LadoVinheta; v: Vinheta; dentro: boolean }) {
  const { modo, outra } = useIntroIA()
  // (a pessoa está aqui: a cena que ficar pronta já toca)
  useEffect(() => {
    olhar(lado)
    return () => olhar(null)
  }, [lado])
  // já é uma cena da IA: o que ajustar nela, e o caminho para criar outra
  if (dentro && ehDaIA(v) && !outra) return <Criada lado={lado} v={v} />
  return modo === 'ideias' ? <Ideias lado={lado} v={v} dentro={dentro} /> : <FormCena key={modo} lado={lado} tipo={modo} />
}

function Criada({ lado, v }: { lado: LadoVinheta; v: Vinheta }) {
  const indo = useIntroIA((s) => (s.indo && s.indo.lado === lado && !s.indo.fundo ? s.indo.pct : null))
  const modo = useIntroIA((s) => s.modo)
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
          <button type="button" className="pr-api" onClick={() => useIntroIA.setState({ outra: true, modo: indo == null && modo === 'ideias' ? (m.video ? 'video' : 'imagem') : modo })}>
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
  const i = lista[foco] ?? lista[usada]
  // antes de escolher, cada uma diz por que serve; depois, elas ficam lado a lado, e aparecem os ajustes da escolhida. Em pé, o motivo
  // cabe do lado da amostra (numa coluna estreita, ele vem embaixo, o da que está sob o mouse)
  const emLinhas = usada < 0 && !vert
  const contar = <BotaoSobreVideo valor={sobre} mudar={(x) => useGerar.setState({ sobre: x })} />
  return (
    <>
      <div className={'merol introl' + (vert ? ' pe' : '')}>
        <div className="intcorpo" ref={corpo}>
          {lista.length && !lendo ? (
            <>
              <div className={'intideias' + (emLinhas ? ' linhas' : '')} role="radiogroup" aria-label={abre ? 'Ideias de abertura' : 'Ideias de encerramento'}>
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
                    <CartaoIdeia i={x} base={v.modelo} dur={v.midia ? 4 : v.dur} anda={foco === k || (foco < 0 && k === usada)} />
                    <span>
                      <b>{x.jeito}</b>
                      {(emLinhas || vert) && <small>{x.porque || x.modelo.titulo}</small>}
                    </span>
                    {usada < 0 && <Traco d="M12 5v14M5 12h14" />}
                  </button>
                ))}
              </div>
              {!emLinhas && (
                <p className="intporque" aria-live="polite">
                  {i ? i.porque || i.modelo.titulo : abre ? 'Clique numa ideia: ela já entra no vídeo, com o som.' : 'Clique numa ideia: ela já entra no fim do vídeo.'}
                </p>
              )}
              {usada >= 0 && (
                <div className="intcampos duo">
                  <Textos lado={lado} v={v} />
                  {lista[usada].cena && (
                    <button type="button" className="intcenade pr-api" title={lista[usada].cena_pt} onClick={() => useIntroIA.setState({ modo: 'video', cena: lista[usada].cena_pt })}>
                      <Traco d={IC_VIDEO} />
                      <span>
                        <b>Criar um vídeo para ela</b>
                        <small>{lista[usada].cena_pt}</small>
                      </span>
                      <Traco d="M9.5 6l6 6-6 6" />
                    </button>
                  )}
                  {contar}
                </div>
              )}
            </>
          ) : (
            <div className={'intconvite' + (lendo ? ' lendo' : '') + (vert ? ' pe' : '')}>
              <div aria-hidden="true">
                {CONVITE[lado].map((id, k) => (
                  <span key={id}>
                    <CartaoIdeia i={amostra(id, v.modelo)} base={v.modelo} dur={4} anda={k === 1 && !lendo} />
                  </span>
                ))}
              </div>
              <b>
                {lendo ? 'Lendo o seu vídeo…' : abre ? 'Três aberturas prontas' : 'Três encerramentos prontos'}
                {!lendo && <span> para este vídeo</span>}
              </b>
              <small>{lendo ? 'A IA escreve os textos e escolhe o visual, as cores e o som.' : 'A IA lê a sua fala e escreve os textos. O visual, as cores e o som já vêm combinando.'}</small>
            </div>
          )}
          {(usada < 0 || lendo) && contar}
        </div>
      </div>
      <div className="vzacao intpe pr-api">
        <BotaoIA pct={lendo ? pensando.pct : null} off={!!pensando} aoClicar={() => void pedirIdeias(lado)}>
          {lendo ? 'Criando as ideias… ' + Math.round(pensando.pct * 100) + '%' : lista.length ? 'Criar outras 3 ideias' : 'Criar 3 ideias'}
        </BotaoIA>
        {erroIdeias && !lendo ? <Erro txt={erroIdeias} /> : <CustoEstimado est={!lendo ? somar({ nome: 'Três ideias (Claude)', usd: estimarIdeias(chars + sobre.length) }) : null} />}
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
/** O pedido de um vídeo ou de uma imagem: a cena (escrita ou de um cartão), o estilo e o motor. `fundo` = vai para trás do modelo. */
export function FormCena({ lado, tipo, fundo = false, pronto }: { lado: LadoVinheta; tipo: 'video' | 'imagem'; fundo?: boolean; pronto?: () => void }) {
  const { cena, estilo, dur, indo, erro } = useIntroIA()
  const motor = useGerar((s) => s.motores[tipo])
  const texto = useRef<HTMLTextAreaElement>(null)
  // (na janela do fundo, sem coluna em volta, vale só a largura)
  const cenas = useEncaixe<HTMLDivElement>({ n: CENAS_PRONTAS.length, razao: 16 / 9, pe: 25, vao: 8, max: 190, min: 74, maxSolto: 130, cheio: true, area: '.introl' })
  const m = motorIA(motor)
  const video = tipo === 'video'
  const tempos = video && m ? temposDoMotor(m) : []
  const t = tempos.length ? tempos.reduce((a, b) => (Math.abs(b - dur) < Math.abs(a - dur) ? b : a)) : 0
  const escolhida = CENAS_PRONTAS.find((c) => c.pt === cena.trim())?.id
  const meu = indo?.lado === lado && indo.tipo === tipo && indo.fundo === fundo
  const criar = () => void criarCena(lado, tipo, fundo).then((ok) => ok && pronto?.())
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
      <div ref={cenas.ref} style={cenas.estilo} className="megrade intcenas" role="radiogroup" aria-label="Cenas prontas">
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
      <div className={'intmotor' + (video ? '' : ' um')}>
        <SeletorMotorIA tipo={tipo} valor={motor} escolher={(id) => escolherMotor(id, tipo)} />
        {video && t > 0 && (
          <Regua d={IC_DUR} nome="Duração" txt={segundos(t)} v={tempos.indexOf(t)} min={0} max={Math.max(1, tempos.length - 1)} aria-valuetext={segundos(t)} mudar={(k) => useIntroIA.setState({ dur: tempos[Math.min(k, tempos.length - 1)] })} />
        )}
      </div>
    </div>
  )
  const acao = (
    <div className={'vzacao pr-api' + (fundo ? '' : ' intpe')}>
      <BotaoIA pct={meu ? indo.pct : null} off={!!indo || !cena.trim()} aoClicar={criar}>
        {meu ? (video ? 'Criando o vídeo… ' : 'Criando a imagem… ') + Math.round(indo.pct * 100) + '%' : video ? <>Criar vídeo <em>de {segundos(t)}</em></> : fundo ? 'Criar o fundo' : 'Criar imagem'}
      </BotaoIA>
      {meu ? (
        <small className="intsegue">Pode continuar editando: {fundo ? 'ele' : lado === 'abre' ? 'a abertura' : 'o encerramento'} entra sozinh{fundo || lado === 'fecha' ? 'o' : 'a'} quando ficar pront{fundo || lado === 'fecha' ? 'o' : 'a'}.</small>
      ) : erro ? (
        <Erro txt={erro} />
      ) : (
        <CustoEstimado est={m ? somar({ nome: (video ? 'Vídeo de ' + segundos(t) : 'Imagem') + ' (' + m.nome + ')', usd: usdMotor(m, t) }) : null} />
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
      <div className="merol introl">
        <div className="intcorpo">{corpo}</div>
      </div>
      {acao}
    </>
  )
}


