// Pool de mídias (Inserção de Mídias): Minhas mídias como um explorador de arquivos, em grade ou lista, e a dica de como
// inserir. Na grade, clicar numa pasta entra nela (o caminho no topo volta). Na lista, as pastas abrem ali mesmo, em árvore
// com recuo (como os bins do Premiere); a pasta clicada fica selecionada e recebe o que for enviado ou criado. As mídias ficam só neste computador (ver pool.ts).
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { fmtDur } from './formato'
import {
  apagarMidia, apagarPasta, ARRASTE_POOL, caminhoPasta, carregarPool, criarPasta, enviarParaPool, moverParaPasta, renomearPasta,
  usePool, type MidiaPool, type PastaPool,
} from './pool'
import { useEditor } from './store'
import { CAMADAS_MAX, insDe } from '../core/inserts'
import { inserirNaAgulha } from './insercaoPool'
// a mão aberta do cursor "grab" do Chromium (ui/resources/cursors/hand_grab.cur, licença BSD), convertida para PNG
import maoArrastar from './img/mao-arrastar.png'

export function PoolMidias() {
  const { carregado, midias, pastas, aberta, busca, enviando, erro } = usePool()
  const items = useEditor((s) => s.items)
  const arqRef = useRef<HTMLInputElement>(null)
  const [novaPasta, setNovaPasta] = useState(false)
  const [soltandoArq, setSoltandoArq] = useState(false)
  const [modo, setModo] = useState<ModoPool>(lerModo)
  // tamanho dos ícones na grade (− e +, como no Windows)
  const [tam, setTam] = useState(lerTam)
  const mudarTam = (d: number) => {
    const i = Math.max(0, Math.min(TAMANHOS.length - 1, TAMANHOS.indexOf(tam) + d))
    setTam(TAMANHOS[i])
    try {
      localStorage.setItem(CHAVE_TAM, String(TAMANHOS[i]))
    } catch {
      /* sem localStorage: só não lembra */
    }
  }
  const [abertas, setAbertas] = useState<Set<string>>(lerAbertas)
  const guardarAbertas = (s: Set<string>) => {
    setAbertas(s)
    try {
      localStorage.setItem(CHAVE_ABERTAS, JSON.stringify([...s]))
    } catch {
      /* sem localStorage: só não lembra */
    }
  }
  const trocarModo = (m: ModoPool) => {
    setModo(m)
    try {
      localStorage.setItem(CHAVE_MODO, m)
    } catch {
      /* sem localStorage: só não lembra a escolha */
    }
  }
  useEffect(() => {
    carregarPool()
  }, [])

  // quantas vezes cada mídia do pool está em uso no projeto
  const usos = useMemo(() => {
    const n = new Map<string, number>()
    for (const it of items) {
      if (it.type !== 'row' || it.cut) continue
      for (let c = 0; c < CAMADAS_MAX; c++) {
        const v = insDe(it, c)
        const id = v && v.kind === 'up' ? (v.pool as string | undefined) : undefined
        if (id) n.set(id, (n.get(id) || 0) + 1)
      }
    }
    return n
  }, [items])

  // a pasta aberta pode ter sido apagada (ou não existir mais): volta para a raiz
  const atual = aberta != null && pastas.some((p) => p.id === aberta) ? aberta : null
  const naPasta = (p: string | null | undefined) => (p ?? null) === atual
  const q = busca.trim().toLowerCase()
  // com busca: procura em todas as pastas; sem busca: o conteúdo da pasta aberta (pastas primeiro)
  const subpastas = q ? pastas.filter((p) => p.nome.toLowerCase().includes(q)) : pastas.filter((p) => naPasta(p.pai))
  const lista = q ? midias.filter((m) => m.nome.toLowerCase().includes(q)) : midias.filter((m) => naPasta(m.pasta))
  const conteudo = (id: string) => ({ pastas: pastas.filter((p) => p.pai === id).length, midias: midias.filter((m) => m.pasta === id).length })
  const caminho = caminhoPasta(atual)
  const abrir = (id: string | null) => usePool.setState({ aberta: id, busca: '' })
  // lista sem busca: árvore. Clicar na pasta abre/fecha ali mesmo; ao abrir, ela fica selecionada (recebe envios e
  // pastas novas); ao fechar a pasta selecionada (ou uma de cima dela), a seleção sobe para a pasta de cima.
  const emArvore = modo === 'lista' && !q
  const alternar = (p: PastaPool) => {
    const s = new Set(abertas)
    if (s.has(p.id)) {
      s.delete(p.id)
      if (caminho.some((c) => c.id === p.id)) abrir(p.pai ?? null)
    } else {
      s.add(p.id)
      abrir(p.id)
    }
    guardarAbertas(s)
  }
  const comecarPasta = () => {
    // a pasta nova aparece dentro da selecionada: abre o caminho até ela
    if (emArvore && caminho.some((c) => !abertas.has(c.id))) guardarAbertas(new Set([...abertas, ...caminho.map((c) => c.id)]))
    setNovaPasta(true)
  }
  const cartaoNova = (
    <div key="nova" className={'pmid ppasta nova' + (modo === 'lista' ? ' linha' : '')}>
      <div className="th">
        <IconePastaCheia />
      </div>
      <CampoPasta
        inicial="Nova pasta"
        comBotoes
        aoConfirmar={async (n) => {
          setNovaPasta(false)
          await criarPasta(n, atual)
        }}
        aoCancelar={() => setNovaPasta(false)}
      />
    </div>
  )
  const ramo = (pai: string | null): ReactNode[] => [
    ...(novaPasta && atual === pai ? [cartaoNova] : []),
    ...pastas
      .filter((p) => (p.pai ?? null) === pai)
      .flatMap((p) => {
        const aberto = abertas.has(p.id)
        const dentro = aberto ? ramo(p.id) : []
        return [
          <ItemPasta key={p.id} p={p} n={conteudo(p.id)} lista arvore aberta={aberto} sel={atual === p.id} aoAbrir={() => alternar(p)} />,
          aberto && (
            <div key={p.id + '/'} className="arvfilhos" role="group" aria-label={'Dentro de ' + p.nome}>
              {dentro.length ? dentro : <div className="arvvazia">Pasta vazia · arraste mídias para cá</div>}
            </div>
          ),
        ]
      }),
    ...midias.filter((m) => (m.pasta ?? null) === pai).map((m) => <CartaoMidia key={m.id} m={m} usos={usos.get(m.id) || 0} lista />),
  ]
  // grade dentro de uma pasta: voltar para a pasta de cima (botão no topo e o cartão "Voltar" no começo da grade)
  const dentro = !emArvore && !q && atual != null
  const pai = caminho.length > 1 ? caminho[caminho.length - 2] : null
  const nomePai = pai ? pai.nome : 'Minhas mídias'
  const voltar = () => abrir(pai ? pai.id : null)
  const vazio = emArvore ? !pastas.length && !midias.length : !lista.length && !subpastas.length
  const temArquivos = (e: React.DragEvent) => [...e.dataTransfer.types].includes('Files')

  return (
    <section
      className={'pool' + (soltandoArq ? ' soltando' : '')}
      aria-label="Minhas mídias"
      onDragOver={(e) => {
        if (!temArquivos(e)) return
        e.preventDefault()
        setSoltandoArq(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setSoltandoArq(false)
      }}
      onDrop={(e) => {
        if (!temArquivos(e)) return
        e.preventDefault()
        setSoltandoArq(false)
        if (!soltosNaPasta.has(e.nativeEvent)) enviarParaPool([...e.dataTransfer.files], atual)
      }}
    >
      <div className="pooltopo">
        <nav className="pooltrilha" aria-label="Minhas mídias: pasta aberta">
          {dentro && <BotaoVoltar pasta={pai ? pai.id : null} nome={nomePai} aoVoltar={voltar} />}
          <Degrau nome="Minhas mídias" pasta={null} atual={atual == null && !q} aoAbrir={() => abrir(null)} />
          {caminho.map((p, i) => (
            <Degrau key={p.id} nome={p.nome} pasta={p.id} atual={i === caminho.length - 1 && !q} aoAbrir={() => abrir(p.id)} />
          ))}
          {q && <span className="degrau atual">Busca</span>}
        </nav>
        <div className="poolmodo" role="group" aria-label="Exibição">
          <button type="button" className={modo === 'grade' ? 'on' : ''} aria-pressed={modo === 'grade'} title="Grade" aria-label="Exibir em grade" onClick={() => trocarModo('grade')}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
            </svg>
          </button>
          <button type="button" className={modo === 'lista' ? 'on' : ''} aria-pressed={modo === 'lista'} title="Lista" aria-label="Exibir em lista" onClick={() => trocarModo('lista')}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 6h11M9 12h11M9 18h11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <rect x="3.5" y="4.5" width="3" height="3" rx=".8" fill="currentColor" />
              <rect x="3.5" y="10.5" width="3" height="3" rx=".8" fill="currentColor" />
              <rect x="3.5" y="16.5" width="3" height="3" rx=".8" fill="currentColor" />
            </svg>
          </button>
        </div>
        <button type="button" className="poolenviar" onClick={() => arqRef.current?.click()} title="Escolher imagens e vídeos do computador (ou arraste os arquivos para cá)">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 16V4M7 9l5-5 5 5M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Enviar mídias
        </button>
        <input
          ref={arqRef}
          type="file"
          accept="image/*,video/*"
          multiple
          hidden
          onChange={(e) => {
            const fs = [...(e.target.files || [])]
            e.target.value = ''
            enviarParaPool(fs)
          }}
        />
      </div>
      <div className="poolhead">
        <div className="poolacoes">
          <button
            type="button"
            className="poolnova"
            onClick={comecarPasta}
            disabled={novaPasta || !!q}
            title={q ? 'Limpe a busca para criar uma pasta' : 'Criar uma pasta em ' + (caminho.length ? caminho[caminho.length - 1].nome : 'Minhas mídias')}
          >
            <IconeNovaPasta />
            Nova pasta
          </button>
          <input
            className="poolbusca"
            type="search"
            placeholder="Buscar…"
            aria-label="Buscar em Minhas mídias"
            value={busca}
            onChange={(e) => usePool.setState({ busca: e.target.value })}
          />
          {modo === 'grade' && (
            <div className="pooltam" role="group" aria-label="Tamanho dos ícones">
              <button type="button" aria-label="Ícones menores" title="Ícones menores" disabled={tam === TAMANHOS[0]} onClick={() => mudarTam(-1)}>
                −
              </button>
              <button type="button" aria-label="Ícones maiores" title="Ícones maiores" disabled={tam === TAMANHOS[TAMANHOS.length - 1]} onClick={() => mudarTam(1)}>
                +
              </button>
            </div>
          )}
        </div>
      </div>
      {erro && <div className="poolerro">{erro}</div>}
      <div
        className={'poolgrade' + (modo === 'lista' ? ' lista' : '') + (dentro ? ' dentro' : '') + (tam <= 76 ? ' pequenos' : '')}
        style={{ ['--pmtam' as string]: tam + 'px' }}
      >
        {emArvore ? (
          ramo(null)
        ) : (
          <>
            {dentro && <CartaoVoltar pasta={pai ? pai.id : null} nome={nomePai} aoVoltar={voltar} />}
            {novaPasta && cartaoNova}
            {subpastas.map((p) => (
              <ItemPasta key={p.id} p={p} n={conteudo(p.id)} lista={modo === 'lista'} aoAbrir={() => abrir(p.id)} />
            ))}
            {lista.map((m) => (
              <CartaoMidia key={m.id} m={m} usos={usos.get(m.id) || 0} lista={modo === 'lista'} />
            ))}
          </>
        )}
        {enviando > 0 && (
          <div className={'pmid carregando' + (modo === 'lista' ? ' linha' : '')} aria-live="polite">
            <div className="th">Lendo…</div>
            <div className="nm">{enviando} arquivo(s)</div>
          </div>
        )}
        {carregado && vazio && !novaPasta && !enviando && (
          <button type="button" className="poolvazio" onClick={() => arqRef.current?.click()}>
            {q ? (
              'Nada com "' + busca.trim() + '".'
            ) : atual != null && !emArvore ? (
              <>
                <b>Pasta vazia</b>
                <span>Arraste mídias para cá, ou clique para enviar direto para esta pasta.</span>
              </>
            ) : (
              <>
                <b>Envie suas imagens e vídeos</b>
                <span>Arraste arquivos para cá ou clique para escolher no computador. Eles ficam guardados neste computador para os próximos vídeos.</span>
              </>
            )}
          </button>
        )}
      </div>
      {/* sem nenhuma mídia em Minhas mídias, a dica fica apagadinha; com mídia, na cor toda */}
      <div className={'pooldica' + (midias.length ? '' : ' apagada')} aria-hidden="true">
        <span className="txt">
          Clique no botão <b className="tag">+ Inserir</b> na mídia ou{' '}
          <span className="mao">
            <img src={maoArrastar} alt="" width={18} height={18} draggable={false} />
            arraste
          </span>{' '}
          para a Linha do Tempo ou para o Roteiro
        </span>
      </div>
    </section>
  )
}

type ModoPool = 'grade' | 'lista'
const CHAVE_MODO = 'pool-modo'
/** Larguras dos ícones da grade (px); o padrão é o pequeno. */
const TAMANHOS = [64, 76, 92, 112, 136, 164]
const CHAVE_TAM = 'pool-tam'
function lerTam(): number {
  try {
    const n = Number(localStorage.getItem(CHAVE_TAM))
    return TAMANHOS.includes(n) ? n : 76
  } catch {
    return 76
  }
}
const CHAVE_ABERTAS = 'pool-abertas'
function lerAbertas(): Set<string> {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE_ABERTAS) || '[]')
    return new Set(Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [])
  } catch {
    return new Set()
  }
}
function lerModo(): ModoPool {
  try {
    return localStorage.getItem(CHAVE_MODO) === 'lista' ? 'lista' : 'grade'
  } catch {
    return 'grade'
  }
}

/** Uma mídia do pool: cartão na grade, ou linha na lista (miniatura pequena, nome, tipo/duração e o + Inserir sempre à mão). */
function CartaoMidia({ m, usos, lista }: { m: MidiaPool; usos: number; lista: boolean }) {
  const tirar = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (confirm('Tirar "' + m.nome + '" de Minhas mídias? Os inserts que já usam a mídia continuam no vídeo.')) apagarMidia(m.id)
  }
  const inserir = (e: React.MouseEvent) => {
    e.stopPropagation()
    inserirNaAgulha(m.id)
  }
  const arraste = {
    draggable: true,
    title: m.nome + (m.video ? ' · ' + fmtDur(m.dur || 0) : '') + ' · arraste para a linha do tempo ou para uma fala',
    onDragStart: (e: React.DragEvent) => {
      e.dataTransfer.setData(ARRASTE_POOL, m.id)
      e.dataTransfer.setData('text/plain', m.nome)
      e.dataTransfer.effectAllowed = 'copyMove'
      usePool.setState({ arrastando: m })
    },
    onDragEnd: () => usePool.setState({ arrastando: null }),
  }
  const miniatura = m.thumb ? <img alt="" src={m.thumb} draggable={false} /> : <span className="semth">{m.video ? 'vídeo' : 'imagem'}</span>
  if (lista)
    return (
      <div className={'pmid linha' + (usos ? ' usada' : '')} {...arraste}>
        <div className="th">{miniatura}</div>
        <div className="pminfo">
          <div className="nm">{m.nome}</div>
          <div className="pmmeta">
            {m.video ? 'Vídeo · ' + fmtDur(m.dur || 0) : 'Imagem'}
            {usos > 0 && <b> · usada {usos}×</b>}
          </div>
        </div>
        <button type="button" className="pmins" aria-label={'Inserir ' + m.nome + ' onde a agulha está'} title="Inserir onde a agulha está" onClick={inserir}>
          + Inserir
        </button>
        <button type="button" className="pmrem" aria-label={'Tirar ' + m.nome + ' de Minhas mídias'} title="Tirar de Minhas mídias" onClick={tirar}>
          ×
        </button>
      </div>
    )
  return (
    <div className={'pmid' + (usos ? ' usada' : '')} {...arraste}>
      <div className="th">
        {miniatura}
        {usos > 0 && <u>usada {usos}×</u>}
        <em>{m.video ? fmtDur(m.dur || 0) : 'IMG'}</em>
        <button
          type="button"
          className="pmrem"
          aria-label={'Tirar ' + m.nome + ' de Minhas mídias'}
          title="Tirar de Minhas mídias"
          onClick={tirar}
        >
          ×
        </button>
        <button
          type="button"
          className="pmins"
          aria-label={'Inserir ' + m.nome + ' onde a agulha está'}
          title="Inserir onde a agulha está"
          onClick={inserir}
        >
          + Inserir
        </button>
      </div>
      <div className="nm">{m.nome}</div>
    </div>
  )
}

/** Soltar que uma pasta já tratou (arquivos do computador): a seção do pool não envia de novo. */
const soltosNaPasta = new WeakSet<Event>()

type Alvo = '' | 'mover' | 'enviar'
/**
 * Uma pasta (ou um nome do caminho) como alvo do arraste: a mídia do pool é movida para ela e os arquivos do computador
 * são enviados direto para ela. Enquanto passa por cima, diz qual dos dois vai acontecer.
 */
function useAlvoPasta(pasta: string | null) {
  const [alvo, setAlvo] = useState<Alvo>('')
  const tipo = (e: React.DragEvent): Alvo => {
    const t = [...e.dataTransfer.types]
    return t.includes(ARRASTE_POOL) ? 'mover' : t.includes('Files') ? 'enviar' : ''
  }
  return {
    alvo,
    onDragOver: (e: React.DragEvent) => {
      const k = tipo(e)
      if (!k) return
      e.preventDefault()
      e.dataTransfer.dropEffect = k === 'mover' ? 'move' : 'copy'
      if (alvo !== k) setAlvo(k)
    },
    onDragLeave: (e: React.DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node)) setAlvo('')
    },
    onDrop: (e: React.DragEvent) => {
      const k = tipo(e)
      setAlvo('')
      if (!k) return
      e.preventDefault()
      if (k === 'mover') {
        e.stopPropagation()
        const id = e.dataTransfer.getData(ARRASTE_POOL)
        if (id) moverParaPasta(id, pasta)
      } else {
        soltosNaPasta.add(e.nativeEvent)
        enviarParaPool([...e.dataTransfer.files], pasta)
      }
    },
  }
}

const IconeVoltar = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M19 12H5M11 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/** ← antes do caminho (dentro de uma pasta, na grade): volta para a pasta de cima; recebe mídia/arquivos para ela. */
function BotaoVoltar({ pasta, nome, aoVoltar }: { pasta: string | null; nome: string; aoVoltar: () => void }) {
  const { alvo, ...arraste } = useAlvoPasta(pasta)
  return (
    <button type="button" className={'poolvoltar' + (alvo ? ' alvo' : '')} title={'Voltar para ' + nome} aria-label={'Voltar para ' + nome} onClick={aoVoltar} {...arraste}>
      <IconeVoltar />
    </button>
  )
}

/** O cartão "Voltar" no começo da grade (como o ".." dos exploradores): pasta com seta para cima e o nome de onde volta. */
function CartaoVoltar({ pasta, nome, aoVoltar }: { pasta: string | null; nome: string; aoVoltar: () => void }) {
  const { alvo, ...arraste } = useAlvoPasta(pasta)
  return (
    <div
      className={'pmid ppasta pvoltar' + (alvo ? ' alvo' : '')}
      role="button"
      tabIndex={0}
      title={'Voltar para ' + nome}
      onClick={aoVoltar}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), aoVoltar())}
      {...arraste}
    >
      {alvo && (
        <span className="ppsoltar" aria-hidden="true">
          {alvo === 'mover' ? 'Mover para ' : 'Enviar para '}
          <b>{nome}</b>
        </span>
      )}
      <div className="th">
        {/* seta de retorno (sobe um nível) num círculo */}
        <span className="pvcirc">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 14L4 9l5-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </div>
      <div className="nm">
        Voltar <span>para {nome}</span>
      </div>
    </div>
  )
}

/** Um nome do caminho no topo: abre a pasta; solte uma mídia ou arquivos nele para mandar para essa pasta. */
function Degrau(p: { nome: string; pasta: string | null; atual: boolean; aoAbrir: () => void }) {
  const { alvo, ...arraste } = useAlvoPasta(p.pasta)
  return (
    <button
      type="button"
      className={'degrau' + (p.atual ? ' atual' : '') + (alvo ? ' alvo' : '')}
      aria-current={p.atual ? 'page' : undefined}
      title={alvo ? (alvo === 'mover' ? 'Mover para ' : 'Enviar para ') + p.nome : undefined}
      onClick={p.aoAbrir}
      {...arraste}
    >
      {p.nome}
    </button>
  )
}

/** Pasta com + (botão Nova pasta). */
const IconeNovaPasta = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.6c.6 0 1.2.25 1.6.7l1.2 1.3h6.6A2.5 2.5 0 0 1 21 9.5v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
    <path d="M12 10.5v6M9 13.5h6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
)

/** Pasta amarela no estilo do Windows 11 (aba de trás mais escura, frente clara em degradê). */
const IconePastaCheia = () => (
  <svg className="pastaam" viewBox="0 0 48 40" aria-hidden="true">
    <defs>
      <linearGradient id="pastaTras" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#F2B230" />
        <stop offset="1" stopColor="#DB9614" />
      </linearGradient>
      <linearGradient id="pastaFrente" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#FFE38F" />
        <stop offset="1" stopColor="#FFC43A" />
      </linearGradient>
    </defs>
    <path d="M4 7a3 3 0 0 1 3-3h11.2c.9 0 1.7.4 2.3 1.1L23.2 8H41a3 3 0 0 1 3 3v23a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z" fill="url(#pastaTras)" />
    <rect x="4" y="12.5" width="40" height="24.5" rx="3" fill="url(#pastaFrente)" />
    <path d="M7 13.2h34" stroke="#FFF4CC" strokeWidth="1" strokeLinecap="round" opacity=".8" />
  </svg>
)

/** Pasta no meio das mídias: clique abre; solte uma mídia em cima para mover para ela; renomear e apagar no passar do mouse. */
function ItemPasta({
  p,
  n,
  lista,
  arvore,
  aberta,
  sel,
  aoAbrir,
}: {
  p: PastaPool
  n: { pastas: number; midias: number }
  lista: boolean
  /** Na árvore (lista): seta de abrir/fechar; "aberta" = mostra o conteúdo embaixo, com recuo. */
  arvore?: boolean
  aberta?: boolean
  /** A pasta selecionada (recebe o que for enviado ou criado). */
  sel?: boolean
  aoAbrir: () => void
}) {
  const [editando, setEditando] = useState(false)
  const { alvo, ...arraste } = useAlvoPasta(p.id)
  const s = (k: number, um: string, varios: string) => k + ' ' + (k === 1 ? um : varios)
  const resumo = [n.pastas ? s(n.pastas, 'pasta', 'pastas') : '', s(n.midias, 'mídia', 'mídias')].filter(Boolean).join(' · ')
  const apagar = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (confirm('Apagar a pasta "' + p.nome + '"? O que está dentro dela vai para a pasta de cima.')) apagarPasta(p.id)
  }
  const renomear = (e: React.MouseEvent) => {
    e.stopPropagation()
    setEditando(true)
  }
  const nome = editando ? (
    <CampoPasta inicial={p.nome} aoConfirmar={(nn) => (setEditando(false), renomearPasta(p.id, nn))} aoCancelar={() => setEditando(false)} />
  ) : (
    <div className="nm">{p.nome}</div>
  )
  const acoes = (
    <>
      <button type="button" className="ppren" aria-label={'Renomear a pasta ' + p.nome} title="Renomear" onClick={renomear}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <button type="button" className="pmrem" aria-label={'Apagar a pasta ' + p.nome} title="Apagar a pasta" onClick={apagar}>
        ×
      </button>
    </>
  )
  return (
    <div
      className={'pmid ppasta' + (lista ? ' linha' : '') + (arvore ? ' arv' : '') + (sel ? ' sel' : '') + (alvo ? ' alvo' : '')}
      role="button"
      tabIndex={0}
      aria-expanded={arvore ? !!aberta : undefined}
      title={p.nome + ' · ' + resumo + (arvore ? (aberta ? ' · clique para fechar' : ' · clique para abrir aqui') : ' · clique para abrir')}
      onClick={() => !editando && aoAbrir()}
      onKeyDown={(e) => !editando && (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), aoAbrir())}
      {...arraste}
    >
      {alvo && (
        <span className="ppsoltar" aria-hidden="true">
          {alvo === 'mover' ? 'Mover para ' : 'Enviar para '}
          <b>{p.nome}</b>
        </span>
      )}
      <div className="th">
        {arvore && (
          <svg className={'seta' + (aberta ? ' aberta' : '')} viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
        <IconePastaCheia />
        {!lista && <em>{n.midias + n.pastas}</em>}
        {!lista && <span className="ppacoes">{acoes}</span>}
      </div>
      {lista ? (
        <>
          <div className="pminfo">
            {nome}
            <div className="pmmeta">{resumo}</div>
          </div>
          <span className="ppacoes">{acoes}</span>
        </>
      ) : (
        nome
      )}
    </div>
  )
}

/**
 * Nome da pasta (criar ou renomear), como no Windows: o nome vem selecionado para digitar por cima; Enter ou clicar
 * fora confirma, Esc cancela. Com botões (pasta nova): ✓ Criar e ✕, e a dica embaixo.
 */
function CampoPasta({
  inicial = '',
  comBotoes,
  aoConfirmar,
  aoCancelar,
}: {
  inicial?: string
  comBotoes?: boolean
  aoConfirmar: (n: string) => void
  aoCancelar: () => void
}) {
  const ref = useRef<HTMLInputElement>(null)
  const feito = useRef(false)
  useEffect(() => {
    ref.current?.focus()
    ref.current?.select()
  }, [])
  const ok = () => {
    if (feito.current) return
    feito.current = true
    const n = ref.current?.value.trim() || ''
    if (n) aoConfirmar(n)
    else aoCancelar()
  }
  const cancelar = () => {
    if (feito.current) return
    feito.current = true
    aoCancelar()
  }
  const campo = (
    <input
      ref={ref}
      className="campopasta"
      defaultValue={inicial}
      placeholder="Nome da pasta"
      aria-label="Nome da pasta"
      maxLength={40}
      onBlur={ok}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Enter') ok()
        if (e.key === 'Escape') cancelar()
      }}
    />
  )
  if (!comBotoes) return campo
  // os botões não tiram o foco do campo (senão o "clicar fora" confirmaria antes do clique)
  const semFoco = (e: React.PointerEvent) => e.preventDefault()
  return (
    <div className="campopasta-box" onClick={(e) => e.stopPropagation()}>
      <div className="campopasta-linha">
        {campo}
        <button type="button" className="cpok" title="Criar a pasta (Enter)" aria-label="Criar a pasta" onPointerDown={semFoco} onClick={ok}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <button type="button" className="cpnao" title="Cancelar (Esc)" aria-label="Cancelar" onPointerDown={semFoco} onClick={cancelar}>
          ×
        </button>
      </div>
      <div className="campopasta-dica">Enter cria · Esc cancela</div>
    </div>
  )
}

/**
 * Caixa da fala no roteiro (visão Pool): recebe a mídia arrastada do pool. Com insert, mostra a miniatura e estica na
 * vertical pelas falas que ele cobre no tempo; as falas embaixo dela ficam sem caixa própria.
 */
/** Lixeira de remover (prévia, barra flutuante e menu da mídia). */
export const IconeLixeira = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 6.5h16M9.5 6.5V4.8c0-.7.6-1.3 1.3-1.3h2.4c.7 0 1.3.6 1.3 1.3v1.7M6.2 6.5l.8 12.2c.1 1 .9 1.8 1.9 1.8h6.2c1 0 1.8-.8 1.9-1.8l.8-12.2M10.2 10.5v6M13.8 10.5v6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/** O mesmo ícone do botão de enquadramento da prévia. */
export const IconeEnq = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 3v14h14M3 7h14v14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
