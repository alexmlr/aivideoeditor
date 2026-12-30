// Meus projetos: o que está salvo neste navegador (projetos.ts). Aqui ficam o cartão de um projeto, o da lateral (o que está aberto, com o
// nome e se já está salvo), a janela com todos e a que pergunta onde está o vídeo. O meio do Upload é o PainelProjetos.tsx.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { create } from 'zustand'
import { aoCancelar } from './aoCancelar'
import { BotaoFechar } from './BotaoFechar'
import { Traco } from './ControleVoz'
import { emAndamento, largarAndamento, type EmAndamento } from './emAndamento'
import { enqEstilo, fmtT, quadroFinal } from './enquadramento'
import { pedirVideos, videosSoltos } from './escolherVideo'
import { ETAPAS } from './etapas'
import { Ilustra } from './Ilustra'
import { useLateral } from './lateral'
import { fmtTamanho } from './processar'
import { abrirProjeto, apagarProjeto, avisoLido, carregarProjetos, nomeAtual, projetoNovo, renomearProjeto, useProjetos, useVoltando } from './projetos'
import { haQuanto, type ResumoProjeto } from './projetosDados'
import { useEditor } from './store'
import './projetos.css'

export const IC_PROJETOS = 'M4 8.2A2.2 2.2 0 0 1 6.2 6h3.4c.6 0 1.2.3 1.6.7l1.2 1.4h5.4A2.2 2.2 0 0 1 20 10.3v7.5a2.2 2.2 0 0 1-2.2 2.2H6.2A2.2 2.2 0 0 1 4 17.8zM10.4 11.7v4.6l4-2.3z'
export const IC_TOCAR = 'M8.5 6.2v11.6l9.3-5.8z'
const IC_LAPIS = 'M4.5 19.5l.9-4L15.9 5a1.9 1.9 0 0 1 2.7 0l.4.4a1.9 1.9 0 0 1 0 2.7L8.5 18.6zM14.2 6.7l3.1 3.1'
const IC_LIXO = 'M5 7h14M10 7V5h4v2M7 7l.8 12h8.4L17 7M10.5 10.5v5M13.5 10.5v5'
const IC_VIDEO = 'M5.5 6h8A2.5 2.5 0 0 1 16 8.5v7a2.5 2.5 0 0 1-2.5 2.5h-8A2.5 2.5 0 0 1 3 15.5v-7A2.5 2.5 0 0 1 5.5 6zM16 10.5l5-3v9l-5-3z'
const IC_MAIS = 'M12 5.5v13M5.5 12h13'
const IC_LUPA = 'M10.8 4.5a6.3 6.3 0 1 0 0 12.6 6.3 6.3 0 0 0 0-12.6zM15.5 15.5l4.5 4.5'
const IC_OK = 'M5.5 12.6l4.3 4.2L18.6 7.6'
const IC_ATENCAO = 'M12 8v5M12 16.5h.01M12 3.5a8.5 8.5 0 1 1 0 17a8.5 8.5 0 0 1 0-17z'

/** A janela com todos os projetos (abre de qualquer etapa). */
const useJanela = create<{ aberta: boolean }>(() => ({ aberta: false }))
export const verProjetos = (aberta = true) => useJanela.setState({ aberta })

/** A pessoa quis sair do vídeo com algo sendo feito nele: o que é, e o que fazer se ela confirmar. */
const useSaida = create<{ o: EmAndamento; sair: (() => void) | null }>(() => ({ o: '', sair: null }))
/** Sai do vídeo aberto (ele fica salvo). Se algo ainda está sendo feito nele, pergunta antes. */
function sairDoVideo(sair: () => void) {
  const o = emAndamento()
  if (o) useSaida.setState({ o, sair })
  else sair()
}
/** Abre um projeto e leva para a etapa em que a pessoa parou. */
export function useAbrirProjeto() {
  const nav = useNavigate()
  const abrir = async (id: string, escolhidos?: File[]) => {
    verProjetos(false)
    const rota = await abrirProjeto(id, { escolhidos })
    if (rota) nav(rota)
    // (no Upload sem vídeo, o motivo aparece no painel do meio)
    else if (useProjetos.getState().erro && useEditor.getState().fontes.length) verProjetos()
  }
  return (id: string, escolhidos?: File[]) => (id === useProjetos.getState().atual ? void abrir(id) : sairDoVideo(() => void abrir(id, escolhidos)))
}
/** Começa do zero: o Upload vazio, com o que estava aberto em Meus projetos. depois = o que fazer antes de ir para o Upload. */
export function useNovoProjeto() {
  const nav = useNavigate()
  return (depois?: () => void) =>
    sairDoVideo(() => {
      projetoNovo()
      verProjetos(false)
      avisoLido()
      depois?.()
      nav('/editor')
    })
}
/** Começar do zero, em qualquer etapa. */
function BotaoNovoProjeto({ mini }: { mini?: boolean }) {
  const novo = useNovoProjeto()
  return mini ? (
    <button type="button" aria-label="Novo projeto" data-dica="Novo projeto" data-sub="O que está aberto fica salvo" onClick={() => novo()}>
      <Traco d={IC_MAIS} />
    </button>
  ) : (
    <button type="button" className="mebt" title="Começar outro vídeo. O que está aberto fica salvo em Meus projetos." onClick={() => novo()}>
      <Traco d={IC_MAIS} />
      <span className="pjlongo">Novo projeto</span>
      <span className="pjcurto">Novo</span>
    </button>
  )
}
/** A etapa em que ele parou, e as que já estão prontas. */
export const etapaDe = (r: ResumoProjeto) => ETAPAS.find((e) => e.rota === r.etapa) ?? ETAPAS[0]
/** "7:34 → 5:12" (o gravado e o editado). */
export const duracaoDe = (r: ResumoProjeto) => fmtT(r.dur) + (r.final && Math.round(r.final) < Math.round(r.dur) ? ' → ' + fmtT(r.final) : '')

/** O quadro do vídeo na forma em que ele sai, com o enquadramento dele. Em pé, o resto do cartão é o próprio quadro, desfocado. */
export function CapaProjeto({ r, children }: { r: ResumoProjeto; children?: ReactNode }) {
  const Q = quadroFinal(r.vertical)
  const c = r.capa
  return (
    <span className={'pjcapa' + (r.vertical ? ' pe' : '')}>
      {c && r.vertical && <img className="pjlonge" src={c.img} alt="" />}
      <span>{c ? <img src={c.img} alt="" draggable={false} style={enqEstilo(c.enq, c.w, c.h, Q.w, Q.h) as CSSProperties} /> : <Traco d={IC_VIDEO} />}</span>
      {children}
    </span>
  )
}

/** O nome, que se escreve por cima. Sem nada, volta a ser o do vídeo. */
function CampoNome({ id, nome, aoFim, rotulo = 'Nome do projeto' }: { id: string; nome: string; aoFim: () => void; rotulo?: string }) {
  const [v, setV] = useState(nome)
  const ref = useRef<HTMLInputElement>(null)
  const saiu = useRef(false)
  useLayoutEffect(() => ref.current?.select(), [])
  const fim = (vale: boolean) => {
    if (saiu.current) return
    saiu.current = true
    if (vale && v.trim() !== nome) void renomearProjeto(id, v)
    aoFim()
  }
  return (
    <input
      ref={ref}
      className="pjnome"
      aria-label={rotulo}
      maxLength={80}
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => fim(true)}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Enter') fim(true)
        // (o Esc desiste do nome, e não da janela)
        if (e.key === 'Escape') {
          e.preventDefault()
          fim(false)
        }
      }}
    />
  )
}

/** Renomear e apagar um projeto: os botões que aparecem com o mouse em cima, e a pergunta antes de apagar. */
export function useMexerProjeto(r: ResumoProjeto) {
  const [modo, setModo] = useState<'' | 'nome' | 'apagar'>('')
  const aberto = useProjetos((s) => s.atual === r.id)
  const fim = () => setModo('')
  return {
    nome: modo === 'nome' ? <CampoNome id={r.id} nome={r.nome} aoFim={fim} /> : null,
    botoes: modo === '' && (
      <span className="pjmexe">
        <button type="button" aria-label={'Renomear ' + r.nome} title="Renomear" onClick={() => setModo('nome')}>
          <Traco d={IC_LAPIS} />
        </button>
        {!aberto && (
          <button type="button" className="tira" aria-label={'Apagar ' + r.nome} title="Apagar o projeto (o vídeo continua no seu computador)" onClick={() => setModo('apagar')}>
            <Traco d={IC_LIXO} />
          </button>
        )}
      </span>
    ),
    pergunta: modo === 'apagar' && (
      <div className="pjapagar" role="alertdialog" aria-label={'Apagar ' + r.nome} onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), e.preventDefault(), fim())}>
        <b>Apagar este projeto?</b>
        <small>A edição some deste navegador. O vídeo continua no seu computador.</small>
        <span>
          <button type="button" className="mebt" autoFocus onClick={fim}>
            Não
          </button>
          <button type="button" className="mebt sim" onClick={() => void apagarProjeto(r.id).then(fim)}>
            Apagar
          </button>
        </span>
      </div>
    ),
  }
}

/** Um projeto na grade. */
export function CartaoSalvo({ r }: { r: ResumoProjeto }) {
  const abrindo = useProjetos((s) => s.abrindo)
  const aberto = useProjetos((s) => s.atual === r.id)
  const abrir = useAbrirProjeto()
  const mexer = useMexerProjeto(r)
  const feito = Math.max(0.04, r.feitas.length / (ETAPAS.length - 1))
  return (
    <article className={'pjcartao' + (abrindo === r.id ? ' anelvivo' : '') + (aberto ? ' aberto' : '')}>
      <button
        type="button"
        className="pjabre"
        disabled={!!abrindo}
        aria-label={'Continuar ' + r.nome}
        title={r.nome + '\n' + duracaoDe(r) + ' · ' + r.feitas.length + ' de ' + (ETAPAS.length - 1) + ' etapas prontas\n' + r.partes.map((p) => p.name).join('\n')}
        onClick={() => void abrir(r.id)}
      >
        <CapaProjeto r={r}>
          {aberto && <em>Aberto</em>}
          <small>{fmtT(r.final ?? r.dur)}</small>
          <i className="pjtoca">
            <Traco d={IC_TOCAR} />
          </i>
          <i className="pjbarra" style={{ '--p': feito } as CSSProperties} />
        </CapaProjeto>
      </button>
      {mexer.nome ?? <b>{r.nome}</b>}
      <small>{abrindo === r.id ? 'Abrindo…' : haQuanto(r.mudou) + ' · ' + etapaDe(r).nome}</small>
      {mexer.botoes}
      {mexer.pergunta}
    </article>
  )
}

/** Uma janela no meio da tela. */
function Janela({ nome, cls, fechar, children }: { nome: string; cls: string; fechar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const d = ref.current
    if (!d || d.open) return
    d.showModal()
    // (sem acender o primeiro botão)
    d.focus()
  }, [])
  return createPortal(
    <dialog ref={ref} tabIndex={-1} className="trfoco rotfoco" aria-label={nome} onCancel={aoCancelar(fechar)} onKeyDown={(e) => e.stopPropagation()} onClick={(e) => e.target === e.currentTarget && fechar()}>
      <div className={'trjan rotjan pr-local ' + cls}>{children}</div>
    </dialog>,
    document.body,
  )
}

/** O que não deu certo com um projeto. */
export function ErroProjeto() {
  const { erro, fase } = useProjetos()
  if (!erro) return null
  return (
    <p className="pjerro" role="alert">
      <span>{erro}</span>
      {fase !== 'erro' && <BotaoFechar aoClicar={avisoLido} />}
    </p>
  )
}

/** Todos os projetos. */
function JanelaProjetos() {
  const lista = useProjetos((s) => s.lista)
  const temVideo = useEditor((s) => s.fontes.length > 0)
  const [busca, setBusca] = useState('')
  // (procurando, a janela fica do tamanho que estava: ela não pula a cada letra)
  const grade = useRef<HTMLDivElement>(null)
  const [alto, setAlto] = useState(0)
  const procurar = (t: string) => {
    if (!busca && grade.current) setAlto(grade.current.offsetHeight)
    setBusca(t)
  }
  const fechar = () => {
    verProjetos(false)
    avisoLido()
  }
  const q = semAcento(busca)
  const vistos = q ? lista.filter((r) => semAcento(r.nome + ' ' + r.partes.map((p) => p.name).join(' ')).includes(q)) : lista
  const total = lista.reduce((a, r) => a + r.tamanho, 0)
  return (
    <Janela nome="Meus projetos" cls="pjtodos" fechar={fechar}>
      <header className="trtopo">
        <span className="blic" aria-hidden="true">
          <Traco d={IC_PROJETOS} />
        </span>
        <div>
          <b>Meus projetos</b>
          <span title="Só a edição é guardada. Os vídeos gravados continuam onde estão no seu computador.">
            {lista.length ? 'Salvos sozinhos neste computador · ' + fmtTamanho(total) : 'Salvos sozinhos neste computador'}
          </span>
        </div>
        {lista.length > 6 && (
          <label className="pjbusca">
            <Traco d={IC_LUPA} />
            <input type="search" placeholder="Procurar" aria-label="Procurar um projeto" value={busca} onChange={(e) => procurar(e.target.value)} />
          </label>
        )}
        {temVideo && <BotaoNovoProjeto />}
        <BotaoFechar aoClicar={fechar} />
      </header>
      <ErroProjeto />
      {vistos.length ? (
        <div ref={grade} className="pjgrade" style={busca ? { minHeight: alto } : undefined}>
          {vistos.map((r) => (
            <CartaoSalvo key={r.id} r={r} />
          ))}
        </div>
      ) : (
        <SemProjetos busca={busca} alto={busca ? alto : 0} />
      )}
    </Janela>
  )
}
const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

/** Nenhum projeto ainda: como eles vão aparecer. */
export function SemProjetos({ busca, alto }: { busca?: string; alto?: number }) {
  return (
    <div className="pjvazio" style={alto ? { minHeight: alto } : undefined}>
      {busca ? (
        <Ilustra k="busca" />
      ) : (
        <span className="pjfantasmas" aria-hidden="true">
          <i />
          <i>
            <Traco d={IC_TOCAR} />
          </i>
          <i />
        </span>
      )}
      <b>{busca ? 'Nenhum projeto com “' + busca.trim() + '”' : 'Seus projetos vão aparecer aqui'}</b>
      {!busca && <p>Tudo o que você editar fica salvo sozinho neste computador, para continuar de onde parou.</p>}
    </div>
  )
}

/** O navegador não acha mais o vídeo gravado (ou não guarda o acesso a ele): a pessoa mostra onde está. */
function JanelaReligar() {
  const falta = useProjetos((s) => s.falta)
  const nome = useProjetos((s) => s.lista.find((r) => r.id === s.falta?.id)?.nome)
  const indo = useProjetos((s) => !!s.abrindo)
  const abrir = useAbrirProjeto()
  const [sobre, setSobre] = useState(false)
  if (!falta) return null
  const fechar = () => useProjetos.setState({ falta: null })
  const mostrar = (fs: File[]) => void (fs.length && abrir(falta.id, fs))
  const n = falta.partes.length
  const procurar = () => !indo && void pedirVideos().then(mostrar)
  return (
    <Janela nome="Onde está o vídeo?" cls="pjreligar" fechar={fechar}>
      <header className="trtopo">
        <span className="blic" aria-hidden="true">
          <Traco d={IC_VIDEO} />
        </span>
        <div>
          <b>{n > 1 ? 'Onde estão os vídeos?' : 'Onde está o vídeo?'}</b>
          <span>
            {nome ? '“' + nome + '”' : 'O projeto'} está salvo. Falta só mostrar {n > 1 ? 'os arquivos gravados' : 'o arquivo gravado'}.
          </span>
        </div>
        <BotaoFechar aoClicar={fechar} />
      </header>
      <div
        className={'usolta' + (sobre ? ' over' : '') + (indo ? ' anelvivo' : '')}
        onClick={procurar}
        onDragOver={(ev) => {
          ev.preventDefault()
          setSobre(true)
        }}
        onDragLeave={() => setSobre(false)}
        onDrop={(ev) => {
          ev.preventDefault()
          setSobre(false)
          if (!indo) void videosSoltos(ev.dataTransfer).then(mostrar)
        }}
      >
        <ul className="pjfalta">
          {falta.partes.map((p, i) => (
            <li key={i}>
              <Traco d={IC_VIDEO} />
              <b title={p.name}>{p.name}</b>
              <small>{fmtTamanho(p.size)}</small>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="vzgrad local"
          disabled={indo}
          onClick={(ev) => {
            ev.stopPropagation()
            procurar()
          }}
        >
          <Traco d={IC_LUPA} />
          <span>{indo ? 'Abrindo o projeto…' : 'Procurar no computador'}</span>
        </button>
        <p>Ou solte {n > 1 ? 'os arquivos (ou a pasta deles)' : 'o arquivo (ou a pasta dele)'} aqui</p>
      </div>
      {falta.engano && !indo && (
        <p className="pjerro" role="alert">
          {n > 1 ? 'Ainda faltam estes: o que você mostrou não é a mesma gravação.' : 'Este não é o mesmo arquivo da gravação. Confira o nome e o tamanho.'}
        </p>
      )}
    </Janela>
  )
}

const SAINDO: Record<EmAndamento, string> = {
  '': '',
  exportar: 'A exportação ainda não terminou. Se você sair agora, ela para.',
  editar: 'A Zivo IA ainda está editando este vídeo. Se você sair agora, ela para onde está.',
  decupar: 'A Zivo IA ainda está decupando este vídeo. Se você sair agora, vai ser preciso decupar de novo.',
  ia: 'A Zivo IA ainda está trabalhando neste vídeo. Se você sair agora, o que ela está fazendo pode se perder.',
}
/** Sair com algo em andamento: a pessoa escolhe. */
function JanelaSaida() {
  const { o, sair } = useSaida()
  if (!sair) return null
  const fechar = () => useSaida.setState({ o: '', sair: null })
  return (
    <Janela nome="Sair deste vídeo agora?" cls="pjsaida" fechar={fechar}>
      <b>Sair deste vídeo agora?</b>
      <p>{SAINDO[o]}</p>
      <div>
        <button type="button" className="mebt cheio" onClick={fechar}>
          Continuar aqui
        </button>
        <button
          type="button"
          className="mebt"
          onClick={() => {
            fechar()
            largarAndamento()
            sair()
          }}
        >
          Sair assim mesmo
        </button>
      </div>
    </Janela>
  )
}

/** As janelas dos projetos (todos, onde está o vídeo, sair com algo em andamento), para as telas fora do editor. */
export function JanelasProjeto() {
  const aberta = useJanela((s) => s.aberta)
  const falta = useProjetos((s) => s.falta)
  return (
    <>
      {aberta && <JanelaProjetos />}
      {falta && <JanelaReligar />}
      <JanelaSaida />
    </>
  )
}

/** Na lateral, em todas as etapas: o projeto aberto (o nome se escreve por cima), se já está salvo, e o caminho para outro e para os outros. */
export function CartaoProjeto() {
  const nome = useProjetos((s) => s.nome)
  const exibido = useEditor((s) => nomeAtual(s, nome))
  const id = useEditor((s) => s.projeto)
  const temVideo = useEditor((s) => s.fontes.length > 0)
  const temFalas = useEditor((s) => s.fontes.some((f) => f.tr))
  const { carregado, atual, fase, erro, abrindo, falta, aviso } = useProjetos()
  const voltando = useVoltando()
  const aberta = useJanela((s) => s.aberta)
  const mini = useLateral((s) => s.recolhida)
  const [escrevendo, setEscrevendo] = useState(false)
  useEffect(() => {
    if (!useProjetos.getState().carregado) void carregarProjetos()
  }, [])
  const ruim = fase === 'erro'
  const salvo = !ruim && !!(atual || voltando)
  const estado = ruim ? erro : salvo ? 'Salvo neste computador' : fase === 'salvando' ? 'Salvando…' : temFalas ? 'Salva sozinho ao editar' : 'Salva depois da transcrição'
  const aparece = !!voltando || (carregado && temVideo && !abrindo)
  return (
    <>
      {/* (sem vídeo, eles já estão no meio do Upload) */}
      {aparece && mini && (
        <div className={'pjmini pr-local' + (ruim || aviso ? ' ruim' : '')}>
          <div>
            <p className={fase === 'salvando' ? 'indo' : ''} role="status" aria-label={exibido + ': ' + (aviso || estado)} data-dica={voltando ? voltando.nome : exibido} data-sub={aviso || estado}>
              {ruim || aviso ? <Traco d={IC_ATENCAO} /> : salvo ? <Traco d={IC_OK} /> : <i aria-hidden="true" />}
            </p>
            <BotaoNovoProjeto mini />
            <button type="button" aria-label="Meus projetos" data-dica="Meus projetos" onClick={() => verProjetos()}>
              <Traco d={IC_PROJETOS} />
            </button>
          </div>
        </div>
      )}
      {aparece && !mini && (
        <div className={'pjlado pr-local' + (ruim ? ' ruim' : '')}>
          <div>
            {voltando ? (
              <span className="pjtitulo">
                <b>{voltando.nome}</b>
              </span>
            ) : escrevendo ? (
              <CampoNome id={id} nome={exibido} aoFim={() => setEscrevendo(false)} />
            ) : (
              <button type="button" className="pjtitulo" title={exibido + '\nClique para trocar o nome'} onClick={() => setEscrevendo(true)}>
                <b>{exibido}</b>
                <Traco d={IC_LAPIS} />
              </button>
            )}
            <p role="status" title={ruim ? erro : 'A edição fica guardada neste navegador. Nada vai para o servidor.'}>
              {salvo && <Traco d={IC_OK} />}
              <span>{estado}</span>
            </p>
            {aviso && (
              <p className="pjaviso" role="status">
                <span>{aviso}</span>
                <BotaoFechar aoClicar={() => useProjetos.setState({ aviso: '' })} />
              </p>
            )}
            <BotaoNovoProjeto />
            <button type="button" className="mebt" onClick={() => verProjetos()}>
              <Traco d={IC_PROJETOS} />
              <span className="pjlongo">Meus projetos</span>
              <span className="pjcurto">Projetos</span>
            </button>
          </div>
        </div>
      )}
      {aberta && <JanelaProjetos />}
      {falta && <JanelaReligar />}
      <JanelaSaida />
    </>
  )
}
