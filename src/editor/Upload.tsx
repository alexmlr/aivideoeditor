// Etapa 1: Upload do vídeo (um ou vários arquivos), enquadramento, opções da transcrição e roteiro opcional.
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { BarraPrevia } from './BarraPrevia'
import { BotaoIA } from './BotaoIA'
import { ligarGrade, useGrade } from './BotaoGrade'
import { BotaoProxima } from './BotaoProxima'
import { BotaoRoteiro } from './BotaoRoteiro'
import { ControlesEnq } from './ControlesEnq'
import { Traco } from './ControleVoz'
import { CustoEstimado } from './CustoEstimado'
import { montarPedido } from './decupagem'
import { BarraProcesso, EditorShell } from './EditorShell'
import { EnquadramentoEditor } from './EnquadramentoEditor'
import { charsPedidoPorDuracao, estimarDecupagem, estimarTranscricao, somar, type Estimativa } from './estimativaIA'
import { Ilustra } from './Ilustra'
import { JanelaEnquadramento } from './JanelaEnquadramento'
import { LinhaPartes } from './LinhaPartes'
import { MotorTranscricao } from './MotorTranscricao'
import { PartesVideo } from './PartesVideo'
import { Chave, Escolha } from './PecasMeio'
import { andamentoCopia, BLOCOS_AUTO_LIGADO, continuarSemIA, enviar, escolherVideos, resumoProcesso } from './processar'
import { ehVertical, useEditor } from './store'
import { pararEnq } from './tocaEnq'
import { IDIOMAS, MOTORES, type Idioma } from './transcricao'
import { VideosTeste } from './VideosTeste'
import './upload.css'

const IC_ENVIAR = 'M12 15.5V4.4M7.7 8.6L12 4.3l4.3 4.3M4.5 14.6v3a2.4 2.4 0 0 0 2.4 2.4h10.2a2.4 2.4 0 0 0 2.4-2.4v-3'
const IC_QUADRO = 'M7 3v11.5A2.5 2.5 0 0 0 9.5 17H21M3 7h11.5A2.5 2.5 0 0 1 17 9.5V21'
/** Um balão de fala com linhas: a voz que vira texto. */
const IC_FALA = 'M6.5 4.5h11A2.5 2.5 0 0 1 20 7v7a2.5 2.5 0 0 1-2.5 2.5H12L7.5 20v-3.5h-1A2.5 2.5 0 0 1 4 14V7a2.5 2.5 0 0 1 2.5-2.5zM8 8.8h8M8 12.2h5'
const IC_GLOBO = 'M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0zM3.5 12h17M12 3.5c2.5 2.4 3.7 5.2 3.7 8.5s-1.2 6.1-3.7 8.5c-2.5-2.4-3.7-5.2-3.7-8.5S9.5 5.9 12 3.5z'
const IC_UMA = 'M12 11.8a3.6 3.6 0 1 0 0-7.2 3.6 3.6 0 0 0 0 7.2zM5.5 19.5c.6-3.2 3.1-4.9 6.5-4.9s5.9 1.7 6.5 4.9'
const IC_DUAS = 'M9 11.6a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM3.2 18.8c.5-2.9 2.8-4.4 5.8-4.4s5.3 1.5 5.8 4.4M15.4 5.5a3.1 3.1 0 0 1 0 6M17 14.7c2.1.5 3.5 1.9 3.9 4.1'
const IC_TRES = 'M12 11.2a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6.8 18.8c.5-2.7 2.5-4.1 5.2-4.1s4.7 1.4 5.2 4.1M5.6 6.4a2.6 2.6 0 0 0 .6 4.9M3 16.6c.3-1.8 1.2-2.9 2.7-3.5M18.4 6.4a2.6 2.6 0 0 1-.6 4.9M21 16.6c-.3-1.8-1.2-2.9-2.7-3.5'

/** Custo de "Decupar vídeo com IA" (e "Tentar de novo"): a transcrição das partes ainda sem texto e a decupagem.
 *  `tudo` = o vídeo inteiro, transcrição incluída (o custo médio de decupar este vídeo, mostrado também depois de feito). */
function estimativaEnvio(ed: ReturnType<typeof useEditor.getState>, tudo = false): Estimativa | null {
  if (!ed.fontes.length || ed.fontes.some((f) => !(f.dur && f.dur > 0))) return null
  const semTexto = ed.fontes.filter((f) => tudo || !f.tr).reduce((a, f) => a + (f.dur || 0), 0)
  const total = ed.fontes.reduce((a, f) => a + (f.dur || 0), 0)
  const chars =
    !semTexto && ed.segs?.length
      ? montarPedido(ed.segs, { fontes: ed.fontes, idioma: ed.idioma, falantes: ed.falantes, roteiro: ed.roteiro }).length
      : charsPedidoPorDuracao(total, ed.roteiro.trim().length)
  return somar({ nome: 'Transcrição (ElevenLabs)', usd: estimarTranscricao(semTexto) }, { nome: 'Decupagem (Claude)', usd: estimarDecupagem(chars) })
}

export function Upload() {
  const ed = useEditor()
  const { perfil } = useAuth()
  const admin = perfil?.role === 'admin'
  const nav = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)
  // barra embaixo do quadro (como a da prévia em Cortes): enquadramento (modo de foco), grade e tela cheia
  const grade = useGrade()
  const [enqAberto, setEnqAberto] = useState(false)
  // vídeos novos: começa fechado
  useEffect(() => setEnqAberto(false), [ed.token])
  const areaRef = useRef<HTMLDivElement>(null)
  // ao escolher os vídeos, a grade aparece no quadro (dá para desligar no botão)
  const escolher = (files: FileList | null) => {
    if (files?.length) ligarGrade()
    escolherVideos(files)
  }
  const procurar = () => inputRef.current?.click()
  // o último botão da barra põe o quadro em tela cheia; Esc sai
  const [telaCheia, setTelaCheia] = useState(false)
  useEffect(() => {
    const muda = () => setTelaCheia(!!document.fullscreenElement && document.fullscreenElement === areaRef.current)
    document.addEventListener('fullscreenchange', muda)
    return () => document.removeEventListener('fullscreenchange', muda)
  }, [])
  const alternarTelaCheia = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    else areaRef.current?.requestFullscreen().catch(() => {})
  }
  const abrirEnq = () => {
    pararEnq()
    setEnqAberto(true)
  }
  const [pisca, setPisca] = useState<{ ids: number[]; n: number }>({ ids: [], n: 0 })

  const N = ed.fontes.length
  const vertical = ehVertical(ed.fontes)
  const sel = ed.fontes.find((f) => f.id === ed.fonteSel) || ed.fontes[0]
  // lendo o vídeo, o quadro espera a miniatura
  const quadroPronto = !!sel && !!(sel.thumb || sel.ok)
  const lidos = ed.proc?.estados[0] === 'ok'
  const rodando = !!ed.proc?.estados.includes('run')
  const decupando = ed.enviado && rodando
  // parou com erro numa das etapas
  const parou = !rodando && !!ed.proc?.estados.includes('err')
  const r = resumoProcesso(ed.proc, N, andamentoCopia(ed.fontes))
  const transcritoAntes = ed.motorInfo.startsWith('A transcrição atual')
  // embaixo do Decupar vídeo com IA, sempre: quanto custa em média decupar este vídeo (ou o que falta, se parou no meio)
  const custo = admin ? estimativaEnvio(ed, ed.enviado && !parou) : null

  const barraQuadro = (parada: boolean) => (
    <BarraPrevia
      rotulo="Ferramentas do quadro"
      parada={parada}
      dicaEnq="Ajustar o enquadramento (ou dois cliques no vídeo)"
      aoEnquadrar={abrirEnq}
      tela={{ nome: 'Tela cheia', dica: 'Tela cheia (Esc para sair)', aberta: telaCheia, aoClicar: alternarTelaCheia }}
    />
  )

  const opcoes = (
    <aside className="bloco uopts" aria-label="Opções da transcrição">
      <header className="blcab">
        <span className="blic" aria-hidden="true">
          <Traco d={IC_FALA} />
        </span>
        <b>Opções da transcrição</b>
      </header>
      <label className="ulingua" title="O idioma falado no vídeo">
        <Traco d={IC_GLOBO} />
        <small>Idioma da fala</small>
        <select value={ed.idioma} onChange={(ev) => ed.set({ idioma: ev.target.value as Idioma })}>
          {Object.entries(IDIOMAS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <Traco d="M6 9.5l6 6 6-6" />
      </label>
      <div className="upessoas" title="Ajuda a separar as vozes na transcrição">
        <span>Pessoas falando</span>
        <Escolha
          rotulo="Pessoas falando"
          atual={String(ed.falantes)}
          escolher={(v) => ed.set({ falantes: +v })}
          opcoes={[
            { id: '1', n: '1', d: IC_UMA },
            { id: '2', n: '2', d: IC_DUAS },
            { id: '3', n: '3 ou mais', d: IC_TRES },
          ]}
        />
      </div>
      <BotaoRoteiro />
      {BLOCOS_AUTO_LIGADO && (
        <Chave on={ed.blocosAuto} mudar={ed.setBlocosAuto} rotulo="Sugestão automática de separação em blocos. Desligada, tudo começa num bloco só">
          Sugerir a separação em blocos
        </Chave>
      )}
      {ed.podeExemplo && (import.meta.env.DEV || admin) && (
        <div className="uexemplo">
          <p>
            Enquanto a chave da ElevenLabs não estiver configurada, dá para seguir com uma <b>transcrição de exemplo</b> (o texto não corresponde ao
            áudio). Serve só para testar as próximas etapas; não gasta créditos.
          </p>
          <button type="button" className="mebt" onClick={() => enviar({ exemplo: true })}>
            Continuar com a transcrição de exemplo
          </button>
        </div>
      )}
      {ed.podeDecExemplo && (import.meta.env.DEV || admin) && (
        <div className="uexemplo">
          <p>
            Enquanto a chave da Anthropic não estiver configurada, dá para seguir com uma <b>decupagem de exemplo</b> (cortes e blocos simples, feitos
            sem IA). Serve só para testar as próximas etapas; não gasta créditos.
          </p>
          <button type="button" className="mebt" onClick={() => enviar({ decExemplo: true })}>
            Continuar com a decupagem de exemplo
          </button>
        </div>
      )}
      {N > 0 && (
        <div className="upact">
          {/* o andamento logo acima do Decupar vídeo com IA: quem clica vê ali mesmo */}
          <BarraProcesso {...r} mini />
          {lidos && <MotorTranscricao desabilitado={rodando} />}
          {lidos && (
            <BotaoIA pct={decupando ? r.pct / 100 : null} off={ed.enviado && !parou} aoClicar={() => enviar()}>
              {decupando ? 'Decupando vídeo com IA…' : parou ? 'Tentar de novo' : !ed.enviado && transcritoAntes ? `Transcrever de novo com o ${MOTORES[ed.motor]}` : 'Decupar vídeo com IA'}
            </BotaoIA>
          )}
          {lidos && <CustoEstimado est={custo} rotulo={parou ? 'Custo estimado do que falta' : 'Custo médio da IA'} />}
          {ed.podeSemIA && !rodando && (
            <button type="button" className="mebt" onClick={continuarSemIA}>
              Continuar sem a IA
            </button>
          )}
          <BotaoProxima id="irCortes" off={!ed.pronto} aoClicar={() => nav('/cortes')}>
            Ir para a sessão Decupagem
          </BotaoProxima>
        </div>
      )}
    </aside>
  )

  /** O alto do bloco do enquadramento: o que fazer agora. */
  const cabecalhoEnq = (tit: string, txt: string) => (
    <header className="blcab">
      <span className="blic" aria-hidden="true">
        <Traco d={IC_QUADRO} />
      </span>
      <div>
        <b>{tit}</b>
        <small>{txt}</small>
      </div>
    </header>
  )

  return (
    <EditorShell etapa="up">
      <div className={'upv ulay' + (vertical ? ' vertical' : '')}>
        <div className="upprinc">
          <div className="mhead">
            <h1>Envie o vídeo bruto</h1>
            <p>O vídeo fica no seu computador. Só o áudio vai para a transcrição.</p>
          </div>
          <input
            ref={inputRef}
            type="file"
            accept="video/*,.mxf,.mts,.m2ts,.mkv"
            multiple
            hidden
            onChange={(ev) => {
              escolher(ev.target.files)
              ev.target.value = ''
            }}
          />
          {/* o mesmo lugar para tudo, com ou sem vídeo: quadro | enquadramento e partes | opções, e a linha do tempo embaixo.
              Só o quadro e os controles mudam com a parte escolhida (o play da linha do tempo passa de uma para a outra) */}
          <div className="ugrid">
            {quadroPronto ? (
              <EnquadramentoEditor
                key={sel.id}
                fonte={sel}
                fontes={ed.fontes}
                vertical={vertical}
                aoPiscar={(ids) => setPisca((p) => ({ ids, n: p.n + 1 }))}
                grade={grade}
                aoExpandir={abrirEnq}
                pecas={({ quadro, controles }) => (
                  <>
                    <section className="bloco uquadro" aria-label="Quadro do vídeo">
                      <div className="uqarea" ref={areaRef}>
                        {quadro}
                      </div>
                      {barraQuadro(false)}
                    </section>
                    <section className="bloco uenq" aria-label="Enquadramento">
                      {cabecalhoEnq(ed.enviado ? 'Ajuste o enquadramento' : 'Ajuste o enquadramento e clique no botão Decupar vídeo com IA', 'Dois cliques no vídeo para reenquadrar, em qualquer momento.')}
                      {controles}
                    </section>
                  </>
                )}
              />
            ) : (
              <>
                <section className="bloco uquadro" aria-label="Enviar o vídeo">
                  {N ? (
                    <div className="uqlendo anelvivo pr-local" role="status">
                      <Ilustra k="video" />
                      <b>{N > 1 ? 'Lendo os vídeos…' : 'Lendo o vídeo…'}</b>
                      <small>A prévia aparece assim que a leitura terminar.</small>
                    </div>
                  ) : (
                    <>
                      <header className="blcab">
                        <span className="blic" aria-hidden="true">
                          <Traco d={IC_ENVIAR} />
                        </span>
                        <b>Vamos começar, criador! Faça o upload do vídeo (ou as partes) aqui:</b>
                      </header>
                      <AreaEnvio procurar={procurar} soltar={escolher} />
                    </>
                  )}
                  {barraQuadro(true)}
                </section>
                <section className="bloco uenq" aria-label="Enquadramento">
                  {cabecalhoEnq('Enquadramento', N ? 'Em seguida, ajuste aqui a posição e o zoom do quadro.' : 'Depois de escolher o vídeo, ajuste aqui a posição e o zoom do quadro.')}
                  <ControlesEnq parado nome={sel?.name ?? 'Nenhum vídeo ainda'} />
                </section>
              </>
            )}
            <PartesVideo pisca={pisca} trocar={procurar} />
            {opcoes}
            <LinhaPartes />
            {enqAberto && sel && (
              <JanelaEnquadramento
                alvo={() => areaRef.current?.querySelector('.enqstage') ?? areaRef.current}
                video={() => areaRef.current?.querySelector('video')}
                parte={() => useEditor.getState().fonteSel ?? undefined}
                irParaParte={(id) => {
                  pararEnq()
                  ed.set({ fonteSel: id })
                }}
                aoFechar={() => setEnqAberto(false)}
              />
            )}
          </div>
        </div>
        {/* embaixo de tudo, só para administradores (a página rola até ele) */}
        {admin && <VideosTeste />}
      </div>
    </EditorShell>
  )
}

/** Sem vídeo: soltar ou escolher os arquivos, no lugar do quadro. */
function AreaEnvio({ procurar, soltar }: { procurar: () => void; soltar: (files: FileList | null) => void }) {
  const [sobre, setSobre] = useState(false)
  return (
    <div
      className={'usolta pr-local' + (sobre ? ' over' : '')}
      onClick={procurar}
      onDragEnter={(ev) => {
        ev.preventDefault()
        setSobre(true)
      }}
      onDragOver={(ev) => {
        ev.preventDefault()
        setSobre(true)
      }}
      onDragLeave={() => setSobre(false)}
      onDrop={(ev) => {
        ev.preventDefault()
        setSobre(false)
        soltar(ev.dataTransfer?.files ?? null)
      }}
    >
      <Ilustra k="video" />
      <h2>Arraste o vídeo (ou as partes) para cá</h2>
      <button
        type="button"
        className="vzgrad local"
        onClick={(ev) => {
          ev.stopPropagation()
          procurar()
        }}
      >
        <Traco d={IC_ENVIAR} />
        <span>Selecionar vídeos</span>
      </button>
      <p>Qualquer formato e tamanho · o arquivo não sai do seu computador</p>
    </div>
  )
}
