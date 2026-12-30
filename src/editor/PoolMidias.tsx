// Pool de mídias (Inserção de Mídias): Minhas mídias como um explorador de arquivos, em grade ou lista. Em cima, os dois jeitos
// de trazer mídias (do computador ou geradas pela IA); embaixo, a bandeja que leva as selecionadas para a linha do tempo. Na
// grade, clicar numa pasta entra nela (o caminho no topo volta). Na lista, as pastas abrem ali mesmo, em árvore com recuo (como
// os bins do Premiere); a pasta clicada fica selecionada e recebe o que for enviado ou criado. As mídias ficam só neste
// computador (ver pool.ts).
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import { IconeBaixar } from './baixar'
import { baixarArquivo } from './downloads'
import { Traco } from './ControleVoz'
import { fmtDur } from './formato'
import {
  apagarMidia, apagarPasta, ARRASTE_POOL, ARRASTE_VARIAS, caminhoPasta, carregarPool, criarPasta, enviarParaPool, idsArrastados, midiasDaPasta,
  moverParaPasta, pastasDentro, renomearPasta, usePool, useSelPool, type MidiaPool, type PastaPool,
} from './pool'
import { inserirNaAgulha, inserirVariasNaAgulha, limparPool, selecionarMidia, useSelMidia } from './insercaoPool'
import { abrirRegenerar, PASTA_IA } from './geracaoIA'
import { topoAcima } from './Transicoes'
import { previaAtual } from './previa'
import { CAMADAS_MAX, insDe } from '../core/inserts'
import type { LadoVinheta } from '../core/vinheta'
import { abrirIntro } from './abrirIntro'
import { soltarDasVinhetas, usarNaVinheta, vinhetasCom } from './vinhetas'
import { removerInsert } from './buscaInserts'
import { useEditor } from './store'
import { IconeIA } from './IconeIA'
import { IconeLixeira } from './IconeLixeira'
import { Ilustra } from './Ilustra'
import { abrirGerar } from './geracaoIA'
// a mão aberta do cursor "grab" do Chromium (ui/resources/cursors/hand_grab.cur, licença BSD), convertida para PNG
import maoArrastar from './img/mao-arrastar.png'
import { ACCEPT_MIDIAS } from '../media/converter'
import { soltarNoPool } from './pastasPool'
import { CantoTipo, MiniaturaMidia } from './MiniaturaMidia'
import { Pasta } from './Pasta'
import { Lupa } from './PecasMeio'
import { BarraPool } from './BarraPool'
import { BotaoRegenerarIA, RegenerandoNaMidia } from './RegenerarIA'
import './pool.css'

const ENVIAR = 'M12 15.5V4.5M7.5 8.8L12 4.3l4.5 4.5M4 15.5v2.3A2.2 2.2 0 0 0 6.2 20h11.6a2.2 2.2 0 0 0 2.2-2.2v-2.3'

/** abas = as abas da coluna do meio (Minhas mídias, Motion Graphics, Legendas e Abertura), em cima de tudo. */
export function PoolMidias({ abas }: { abas?: ReactNode } = {}) {
  const { carregado, midias, pastas, aberta, busca, enviando, convertendo, erro } = usePool()
  const arqRef = useRef<HTMLInputElement>(null)
  // para onde vai o que for escolhido no computador: a pasta aberta ou, pelo menu de uma pasta, direto para ela
  const destino = useRef<string | undefined>(undefined)
  const escolher = (pasta?: string) => {
    destino.current = pasta
    arqRef.current?.click()
  }
  const [novaPasta, setNovaPasta] = useState(false)
  // a busca fica recolhida numa lupa; abre ao clicar (e fica aberta enquanto tiver texto)
  // caixa de seleção (arrastando no fundo da grade), em coordenadas da grade com a rolagem
  const gradeRef = useRef<HTMLDivElement>(null)
  const [marq, setMarq] = useState<Caixa | null>(null)
  const [soltandoArq, setSoltandoArq] = useState(false)
  const [modo, setModo] = useState<ModoPool>(lerModo)
  // tamanho dos cartões na grade (− e +, como no Windows). Eles dividem a largura toda, então cada clique vai até o próximo
  // tamanho que muda o número de colunas; sem outro, o botão apaga. colunas = quantas cada tamanho dá na largura de agora.
  const [tam, setTam] = useState(lerTam)
  const [colunas, setColunas] = useState<number[]>([])
  useEffect(() => {
    const g = gradeRef.current!
    const ro = new ResizeObserver(() => {
      const largura = g.clientWidth - 10
      // do tamanho de partida para baixo, nunca menos que duas por linha
      const c = TAMANHOS.map((t) => Math.max(t <= TAM_PARTIDA ? 2 : 1, Math.floor((largura + VAO) / (t + VAO))))
      setColunas((antes) => (antes.join() === c.join() ? antes : c))
    })
    ro.observe(g)
    return () => ro.disconnect()
  }, [])
  const outroTam = (d: number) => {
    const i = TAMANHOS.indexOf(tam)
    const difere = (_: number, j: number) => (j - i) * d > 0 && colunas[j] !== colunas[i]
    return TAMANHOS[d > 0 ? TAMANHOS.findIndex(difere) : TAMANHOS.findLastIndex(difere)]
  }
  const mudarTam = (d: number) => {
    const t = outroTam(d)
    if (!t) return
    setTam(t)
    try {
      localStorage.setItem(CHAVE_TAM, String(t))
    } catch {
      /* sem localStorage: só não lembra */
    }
  }
  const [abertas, setAbertas] = useState<Set<string>>(lerAbertas)
  // os dois botões do tipo dizem o que é cada cor e, apertados, deixam só aquele tipo à vista
  const [soTipo, setSoTipo] = useState<'video' | 'imagem' | null>(null)
  const doisTipos = midias.some((m) => m.video) && midias.some((m) => !m.video)
  const tipo = doisTipos ? soTipo : null
  const doTipo = (m: MidiaPool) => !tipo || m.video === (tipo === 'video')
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

  // a pasta aberta pode ter sido apagada (ou não existir mais): volta para a raiz
  const atual = aberta != null && pastas.some((p) => p.id === aberta) ? aberta : null
  const naPasta = (p: string | null | undefined) => (p ?? null) === atual
  const q = busca.trim().toLowerCase()
  // com busca: procura em todas as pastas; sem busca: o conteúdo da pasta aberta (pastas primeiro)
  const subpastas = q ? pastas.filter((p) => p.nome.toLowerCase().includes(q)) : pastas.filter((p) => naPasta(p.pai))
  const lista = midias.filter((m) => (q ? m.nome.toLowerCase().includes(q) : naPasta(m.pasta)) && doTipo(m))
  const conteudo = (id: string): Conteudo => {
    const ms = midias.filter((m) => m.pasta === id)
    // as miniaturas que saem da pasta: as três mais novas, a última por cima
    return { pastas: pastas.filter((p) => p.pai === id).length, midias: ms.length, fotos: ms.flatMap((m) => m.thumb || []).slice(0, 3).reverse() }
  }
  const caminho = caminhoPasta(atual)
  const abrir = (id: string | null) => usePool.setState({ aberta: id, busca: '' })
  // lista sem busca: árvore. Clicar na pasta abre/fecha ali mesmo; ao abrir, ela fica selecionada (recebe envios e
  // pastas novas); ao fechar a pasta selecionada (ou uma de cima dela), a seleção sobe para a pasta de cima.
  const emLista = modo === 'lista'
  const emArvore = emLista && !q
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
    <div key="nova" className={'pmid ppasta nova' + (emLista ? ' linha' : '')}>
      <div className="pmth">
        <Pasta />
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
              {dentro.length ? dentro : <div className="arvvazia">{tipo && conteudo(p.id).midias ? NENHUM[tipo] : 'Pasta vazia · arraste mídias para cá'}</div>}
            </div>
          ),
        ]
      }),
    ...midias.filter((m) => (m.pasta ?? null) === pai && doTipo(m)).map((m) => <CartaoMidia key={m.id} m={m} lista />),
  ]
  // grade dentro de uma pasta: voltar para a pasta de cima (botão no caminho e o cartão "Voltar" no começo da grade)
  const dentro = !emArvore && !q && atual != null
  const pai = caminho.length > 1 ? caminho[caminho.length - 2] : null
  const nomePai = pai ? pai.nome : 'Minhas mídias'
  const voltar = () => abrir(pai ? pai.id : null)
  const nomeAtual = caminho.length ? caminho[caminho.length - 1].nome : 'Minhas mídias'
  const vazio = emArvore ? !pastas.length && !midias.length : !lista.length && !subpastas.length
  const semNada = carregado && vazio && !novaPasta && !enviando
  const achados = lista.length + subpastas.length
  // na raiz com pouca coisa solta, as mais novas de dentro das pastas já aparecem (duas fileiras)
  const nCol = colunas[TAMANHOS.indexOf(tam)] || 1
  const recentes = !emLista && !q && atual == null && lista.length + subpastas.length <= nCol * 2 ? midias.filter((m) => m.pasta && doTipo(m) && pastas.some((p) => p.id === m.pasta)).slice(0, Math.max(4, nCol * 2)) : []
  const temArquivos = (e: React.DragEvent) => [...e.dataTransfer.types].includes('Files')
  // na lista, soltar uma mídia fora das pastas tira ela da pasta em que está
  const { alvo: praRaiz, ...raiz } = useAlvoPasta(
    null,
    (e) => emArvore && !temArquivos(e) && !!usePool.getState().arrastando?.pasta && !(e.target as HTMLElement).closest('.ppasta, .arvfilhos'),
  )

  return (
    <section
      className={'pool' + (soltandoArq ? ' soltando' : '')}
      onContextMenu={(e) => {
        // botão direito numa mídia ou numa pasta: o menu dela (com várias mídias selecionadas, vale para todas)
        const el = (e.target as HTMLElement).closest<HTMLElement>('.pmid[data-midia],.pmid[data-pasta]')
        if (!el) return
        e.preventDefault()
        if (el.dataset.midia) abrirMenuPool(el.dataset.midia, e.clientX, e.clientY)
        else useMenuPool.setState({ pasta: el.dataset.pasta!, x: e.clientX, y: e.clientY }, true)
      }}
      aria-label="Minhas mídias"
      tabIndex={-1}
      onKeyDown={teclaPool}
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
        if (!soltosNaPasta.has(e.nativeEvent)) void soltarNoPool(e.dataTransfer, atual)
      }}
    >
      {abas}
      {/* os dois jeitos de trazer mídias: do computador (azul) ou geradas pela IA (roxo) */}
      <div className="vzmelhorar pooldois pr-local">
        <button type="button" className="vzum" onClick={() => escolher()} title="Escolher imagens e vídeos do computador (ou arraste os arquivos e pastas para cá)">
          <Traco d={ENVIAR} />
          <span>
            <b>
              Enviar<i> mídias</i>
            </b>
            <small>Imagens, vídeos ou pastas</small>
          </span>
        </button>
        <button
          type="button"
          className="vzcomia"
          title="Gerar imagens com a Zivo IA para as falas do vídeo (elas entram na pasta Geradas com IA)"
          onClick={abrirGerar}
        >
          <IconeIA />
          <span>
            <b>
              Gerar <i>mídias </i>com Zivo IA
            </b>
            <small>Imagens para as falas</small>
          </span>
          <Traco d="M9.5 6l6 6-6 6" />
        </button>
        <input
          ref={arqRef}
          type="file"
          accept={ACCEPT_MIDIAS}
          multiple
          hidden
          onChange={(e) => {
            const fs = [...(e.target.files || [])]
            e.target.value = ''
            enviarParaPool(fs, destino.current)
          }}
        />
      </div>
      {/* a biblioteca: as ferramentas, o caminho e as mídias numa moldura só delas */}
      <div
        className="poolbib pr-local"
        // (o primeiro clique abre a pasta; o segundo, de quem clica duas vezes, não marca o texto que está em volta)
        onMouseDown={(e) => e.detail > 1 && !(e.target as HTMLElement).closest('input') && e.preventDefault()}
      >
      <div className="poolfer">
        <button
          type="button"
          className="poolnova"
          onClick={comecarPasta}
          disabled={novaPasta || !!q}
          title={q ? 'Limpe a busca para criar uma pasta' : 'Criar uma pasta em ' + nomeAtual}
        >
          <Traco d="M3.5 8A2.5 2.5 0 0 1 6 5.5h3.2a2 2 0 0 1 1.5.7L12.2 8H18a2.5 2.5 0 0 1 2.5 2.5v6A2.5 2.5 0 0 1 18 19H6a2.5 2.5 0 0 1-2.5-2.5zM12 11v5M9.5 13.5h5" />
          Nova pasta
        </button>
        {!emLista && (
          <div className="pooltam" role="group" aria-label="Tamanho das miniaturas">
            <button type="button" aria-label="Miniaturas menores" title="Miniaturas menores" disabled={!outroTam(-1)} onClick={() => mudarTam(-1)}>
              <Traco d="M6 12h12" />
            </button>
            <Traco d="M7 5.5h10A2.5 2.5 0 0 1 19.5 8v8a2.5 2.5 0 0 1-2.5 2.5H7A2.5 2.5 0 0 1 4.5 16V8A2.5 2.5 0 0 1 7 5.5zM5 16l4.2-4.2L13 15.6l2.6-2.6 3.5 3.5" />
            <button type="button" aria-label="Miniaturas maiores" title="Miniaturas maiores" disabled={!outroTam(1)} onClick={() => mudarTam(1)}>
              <Traco d="M6 12h12M12 6v12" />
            </button>
          </div>
        )}
        <Lupa rotulo="Buscar em Minhas mídias" valor={busca} mudar={(v) => usePool.setState({ busca: v })} />
        {doisTipos && (
          <div className="pooltipos" role="group" aria-label="Mostrar só um tipo">
            {(['video', 'imagem'] as const).map((t) => (
              <button key={t} type="button" aria-pressed={tipo === t} title={tipo === t ? 'Mostrar tudo de novo' : t === 'video' ? 'Canto rosa: vídeo. Clique para ver só os vídeos' : 'Canto azul: imagem. Clique para ver só as imagens'} onClick={() => setSoTipo(tipo === t ? null : t)}>
                <i className={'cantotipo' + (t === 'video' ? ' vid' : '')} aria-hidden="true" />
                <span>{t === 'video' ? 'Vídeos' : 'Imagens'}</span>
              </button>
            ))}
          </div>
        )}
        <div className={'poolmodo' + (emLista ? ' lista' : '')} role="group" aria-label="Exibição">
          <button type="button" aria-pressed={!emLista} title="Ver em grade" aria-label="Ver em grade" onClick={() => trocarModo('grade')}>
            <Traco d="M4.5 4.5H10V10H4.5zM14 4.5h5.5V10H14zM4.5 14H10v5.5H4.5zM14 14h5.5v5.5H14z" />
          </button>
          <button type="button" aria-pressed={emLista} title="Ver em lista" aria-label="Ver em lista" onClick={() => trocarModo('lista')}>
            <Traco d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />
          </button>
        </div>
      </div>
      {/* o caminho só aparece quando diz algo que a aba ainda não disse */}
      {(q ? achados > 0 : atual != null) && (
        <nav className={'pooltrilha' + (emArvore ? ' arvore' : '')} aria-label="Pasta aberta">
          {dentro && <BotaoVoltar pasta={pai ? pai.id : null} nome={nomePai} aoVoltar={voltar} />}
          <Degrau nome="Minhas mídias" pasta={null} atual={atual == null && !q} aoAbrir={() => abrir(null)} />
          {!q && caminho.map((p, i) => <Degrau key={p.id} nome={p.nome} pasta={p.id} ia={ehPastaIA(p)} atual={i === caminho.length - 1} aoAbrir={() => abrir(p.id)} />)}
          {q && (
            <>
              <Traco d="M9.5 6l6 6-6 6" />
              <span className="degrau atual">
                <span>{achados === 1 ? '1 resultado' : achados + ' resultados'}</span>
              </span>
            </>
          )}
        </nav>
      )}
      {erro && <div className="poolerro">{erro}</div>}
      <div className="poolcorpo">
        <div
          ref={gradeRef}
          className={'poolgrade' + (emLista ? ' lista' : '') + (semNada ? ' vazia' : '')}
          style={{ ['--pmtam' as string]: tam <= TAM_PARTIDA ? 'min(' + tam + 'px,calc(50% - ' + VAO / 2 + 'px))' : tam + 'px' }}
          onPointerDown={(e) => caixaDeSelecao(e, gradeRef.current!, setMarq)}
          {...raiz}
        >
          {marq && <div className="poolmarq" style={{ left: marq.x, top: marq.y, width: marq.w, height: marq.h }} />}
          <div className="poolitens">
            {emArvore ? (
              ramo(null)
            ) : (
              <>
                {/* (numa coluna só ele ocuparia a tela: fica a seta do caminho) */}
                {dentro && !semNada && nCol !== 1 && <CartaoVoltar pasta={pai ? pai.id : null} nome={nomePai} aoVoltar={voltar} />}
                {novaPasta && cartaoNova}
                {subpastas.map((p) => (
                  <ItemPasta key={p.id} p={p} n={conteudo(p.id)} lista={emLista} aoAbrir={() => abrir(p.id)} />
                ))}
                {lista.map((m) => (
                  <CartaoMidia key={m.id} m={m} lista={emLista} />
                ))}
              </>
            )}
            {enviando > 0 && (
              <div className={'pmid carregando pr-local' + (emLista ? ' linha' : '')} aria-live="polite">
                <div className="pmth anelvivo">
                  {convertendo?.p == null ? (
                    'Lendo…'
                  ) : (
                    <>
                      <i style={{ width: convertendo.p * 100 + '%' }} />
                      Convertendo
                      <b>{Math.round(convertendo.p * 100)}%</b>
                    </>
                  )}
                </div>
                <div className="pmn" title={convertendo?.nome}>
                  {convertendo ? convertendo.nome : enviando === 1 ? '1 arquivo' : enviando + ' arquivos'}
                </div>
              </div>
            )}
            {recentes.length > 0 && (
              <>
                <h3 className="metit poolrec">Mais recentes nas pastas</h3>
                {recentes.map((m) => (
                  <CartaoMidia key={m.id} m={m} lista={false} />
                ))}
              </>
            )}
            {semNada &&
              (q ? (
                <div className="poolvazio busca pr-local">
                  <Ilustra k="busca" />
                  <b>Nada com “{busca.trim()}”</b>
                </div>
              ) : tipo && midias.some((m) => naPasta(m.pasta)) ? (
                <div className="poolvazio busca pr-local">
                  <Ilustra k="busca" />
                  <b>{NENHUM[tipo]}</b>
                </div>
              ) : (
                <button type="button" className="poolvazio pr-local" title={dentro ? 'Arraste mídias para cá ou clique para enviar direto para esta pasta' : 'Arraste arquivos ou pastas para cá, ou clique para escolher.\nEles ficam guardados neste computador para os próximos vídeos.'} onClick={() => escolher()}>
                  <Ilustra k={dentro ? 'pasta' : 'midias'} />
                  <b>{dentro ? 'Pasta vazia' : 'Envie suas imagens e vídeos'}</b>
                  <small>{dentro ? 'Arraste mídias para cá, ou clique para escolher' : 'Arraste arquivos ou pastas para cá, ou clique para escolher'}</small>
                </button>
              ))}
          </div>
          {/* a instrução, de marca d'água no fundo do bloco: ocupa o que sobra embaixo das mídias (some se não couber) */}
          {!vazio && (
            <div className="poolmarca" aria-hidden="true">
              <p>
                Clique no botão <b>+ Inserir</b> na mídia ou{' '}
                <span className="mao">
                  <img src={maoArrastar} alt="" width={18} height={18} draggable={false} />
                  arraste
                </span>{' '}
                para a Linha do Tempo
              </p>
            </div>
          )}
        </div>
        {(soltandoArq || praRaiz) && (
          <div className="poolsolta">
            <Traco d={ENVIAR} />
            <span>
              {praRaiz ? 'Solte para mover para ' : 'Solte para enviar para '}
              <b>{praRaiz ? 'Minhas mídias' : nomeAtual}</b>
            </span>
          </div>
        )}
      </div>
      </div>
      {/* as selecionadas vão para a linha do tempo: onde a agulha está, ou com a IA escolhendo o momento */}
      <BarraPool />
      <MenuPool aoEnviar={escolher} aoAbrir={(p) => (emArvore ? alternar(p) : abrir(p.id))} aberta={(p) => emArvore && abertas.has(p.id)} />
    </section>
  )
}

type Conteudo = { pastas: number; midias: number; fotos: string[] }
/** A pasta que recebe o que a IA gera (na raiz de Minhas mídias): roxa, com o símbolo da IA. */
const ehPastaIA = (p: PastaPool) => !p.pai && p.nome === PASTA_IA

type ModoPool = 'grade' | 'lista'
const CHAVE_MODO = 'pool-modo'
/** O que aparece quando só um tipo está à vista e a pasta não tem nenhum. */
const NENHUM = { video: 'Nenhum vídeo aqui', imagem: 'Nenhuma imagem aqui' }
/** Largura de partida de um cartão da grade (px): a primeira é o tamanho normal e também o menor. E o vão entre eles (o de pool.css). */
const TAMANHOS = [104, 130, 164, 210, 270]
const TAM_PARTIDA = 104
const VAO = 8
const CHAVE_TAM = 'pool-tam'
function lerTam(): number {
  try {
    const n = Number(localStorage.getItem(CHAVE_TAM))
    return TAMANHOS.includes(n) ? n : TAM_PARTIDA
  } catch {
    return TAM_PARTIDA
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

/** Uma mídia do pool: cartão na grade, ou linha na lista (miniatura pequena, nome, tipo/duração e o Inserir sempre à mão). */
function CartaoMidia({ m, lista }: { m: MidiaPool; lista: boolean }) {
  const sel = useSelPool((s) => s.ids.includes(m.id))
  const arraste = {
    draggable: true,
    title: m.nome + (m.video ? ' · vídeo de ' + fmtDur(m.dur || 0) : ' · imagem') + (m.de ? ' convertida de ' + m.de : '') + ' · arraste para a linha do tempo ou para uma fala',
    onDragStart: (e: React.DragEvent) => {
      e.dataTransfer.setData(ARRASTE_POOL, m.id)
      e.dataTransfer.setData('text/plain', m.nome)
      e.dataTransfer.effectAllowed = 'copyMove'
      // arrastando uma das selecionadas: vão todas (na ordem da tela, a pegada primeiro); senão, só ela fica selecionada
      const ids = useSelPool.getState().ids
      if (ids.includes(m.id) && ids.length > 1) {
        const ordem = ordemNaTela().filter((id) => ids.includes(id))
        const levando = [m.id, ...ordem.filter((id) => id !== m.id)]
        e.dataTransfer.setData(ARRASTE_VARIAS, JSON.stringify(levando))
        useSelPool.setState({ levando })
      } else useSelPool.setState({ ids: [m.id], ancora: m.id, levando: [] })
      usePool.setState({ arrastando: m })
    },
    onDragEnd: () => {
      usePool.setState({ arrastando: null })
      useSelPool.setState({ levando: [] })
      limparPool()
    },
  }
  const miniatura = m.thumb ? <MiniaturaMidia src={m.thumb} w={m.w} h={m.h} /> : <span>{m.video ? 'vídeo' : 'imagem'}</span>
  const inserir = (
    <button
      type="button"
      className="pmins"
      aria-label={'Inserir ' + m.nome + ' onde a agulha está'}
      title="Inserir onde a agulha está"
      onClick={(e) => {
        e.stopPropagation()
        inserirNaAgulha(m.id)
      }}
    >
      <Traco d="M12 5.5v13M5.5 12h13" />
      Inserir
    </button>
  )
  if (lista)
    return (
      <div className={'pmid linha' + (sel ? ' sel' : '')} data-midia={m.id} onClick={(e) => clicarMidia(m.id, e)} {...arraste}>
        <div className="pmth">
          {miniatura}
          <RegenerandoNaMidia id={m.id} />
          <CantoTipo video={m.video} />
          <BotaoRegenerarIA m={m} />
        </div>
        <div className="pminfo">
          <div className="pmn">{m.nome}</div>
          <div className="pmmeta">{(m.video ? 'Vídeo · ' + fmtDur(m.dur || 0) : 'Imagem') + (m.de ? ' · convertida de ' + m.de : '')}</div>
        </div>
        {inserir}
        <BotaoMaisPool id={m.id} nome={m.nome} />
      </div>
    )
  return (
    <div className={'pmid' + (sel ? ' sel' : '')} data-midia={m.id} onClick={(e) => clicarMidia(m.id, e)} {...arraste}>
      <div className="pmth">
        {miniatura}
        <RegenerandoNaMidia id={m.id} />
        <CantoTipo video={m.video} />
        <BotaoRegenerarIA m={m} />
        <BotaoMaisPool id={m.id} nome={m.nome} />
        {inserir}
      </div>
      <div className="pmn">
        <span>{m.nome}</span>
        {m.video && <small>{fmtDur(m.dur || 0)}</small>}
      </div>
    </div>
  )
}

// ---------- seleção de várias mídias (como no Windows) ----------
// A seleção de Minhas mídias (useSelPool) serve para tudo: arrastar, mover, apagar e, na barra de baixo, inserir (com ou
// sem IA).

type Caixa = { x: number; y: number; w: number; h: number }
const selAgora = () => useSelPool.getState().ids
function definirSel(ids: string[], ancora?: string | null) {
  useSelPool.setState({ ids: [...new Set(ids)] })
  if (ancora !== undefined) useSelPool.setState({ ancora })
}
/** As mídias na ordem em que aparecem na tela (para o Shift + clique e o Ctrl+A). */
const ordemNaTela = () => [...document.querySelectorAll<HTMLElement>('.pool .poolgrade [data-midia]')].map((el) => el.dataset.midia!)

/** Clique numa mídia: só ela; Ctrl alterna; Shift vai da última clicada até ela. */
function clicarMidia(id: string, e: React.MouseEvent) {
  const atual = selAgora()
  const ancora = useSelPool.getState().ancora
  const ctrl = e.ctrlKey || e.metaKey
  if (e.shiftKey && ancora) {
    const o = ordemNaTela()
    const a = o.indexOf(ancora)
    const b = o.indexOf(id)
    if (a >= 0 && b >= 0) {
      const faixa = o.slice(Math.min(a, b), Math.max(a, b) + 1)
      return definirSel(ctrl ? [...atual, ...faixa] : faixa)
    }
  }
  if (ctrl) return definirSel(atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id], id)
  definirSel([id], id)
}

/** Teclas com o foco em Minhas mídias: Ctrl+A seleciona tudo à vista, Delete tira as selecionadas, Esc limpa (com o menu
 *  aberto, só fecha o menu). */
function teclaPool(e: React.KeyboardEvent) {
  const t = e.target as HTMLElement
  if (t.closest('input, textarea, [contenteditable="true"]')) return
  if (e.key === 'Escape' && useMenuPool.getState()) return
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
    e.preventDefault()
    definirSel(ordemNaTela())
  } else if (e.key === 'Escape' && useSelPool.getState().ids.length) {
    e.preventDefault()
    e.stopPropagation()
    useSelPool.setState({ ids: [] })
  } else if ((e.key === 'Delete' || e.key === 'Backspace') && useSelPool.getState().ids.length) {
    e.preventDefault()
    e.stopPropagation()
    apagarVarias(useSelPool.getState().ids)
  }
}

/** Onde as mídias do pool estão no vídeo: a fala dona e a camada de cada insert que usa uma delas. */
function usosNoVideo(ids: string[]): { uid: number; camada: number }[] {
  const alvo = new Set(ids)
  const out: { uid: number; camada: number }[] = []
  for (const it of useEditor.getState().items) {
    if (it.type !== 'row' || it.uid == null) continue
    for (let c = 0; c < CAMADAS_MAX; c++) {
      const v = insDe(it, c)
      if (v && v.kind === 'up' && alvo.has(v.pool as string)) out.push({ uid: it.uid, camada: c })
    }
  }
  return out
}

/** Apaga a pasta com tudo o que está dentro (subpastas e mídias); as mídias usadas no vídeo saem da linha do tempo. */
async function apagarPastaToda(p: PastaPool) {
  const pastas = pastasDentro(p.id)
  const ids = midiasDaPasta(p.id)
  const subs = pastas.length - 1
  const usos = [...usosNoVideo(ids), ...vinhetasCom(ids)]
  let msg = 'Apagar a pasta "' + p.nome + '"'
  if (ids.length || subs)
    msg +=
      ' e tudo o que está dentro (' +
      [ids.length ? (ids.length === 1 ? '1 mídia' : ids.length + ' mídias') : '', subs ? (subs === 1 ? '1 subpasta' : subs + ' subpastas') : '']
        .filter(Boolean)
        .join(' e ') +
      ')'
  msg += '?'
  if (usos.length) msg += '\n\n' + (ids.length === 1 ? 'A mídia também sai' : 'As mídias também saem') + ' da linha do tempo (' + (usos.length === 1 ? '1 lugar' : usos.length + ' lugares') + ' do vídeo).'
  if (!confirm(msg)) return
  await tirarDoPool(ids, usos)
  for (const id of pastas.reverse()) await apagarPasta(id)
}

/** Usa a mídia como a abertura ou o encerramento do vídeo e abre a aba Abertura nela. */
function usarComoVinheta(lado: LadoVinheta, id: string) {
  abrirIntro(lado, 'visual')
  usarNaVinheta(lado, id)
}

/** Tira mídias de Minhas mídias (com confirmação); as que estão no vídeo saem da linha do tempo junto (Ctrl+Z volta). */
async function apagarVarias(ids: string[], nome?: string) {
  if (!ids.length) return
  const usos = [...usosNoVideo(ids), ...vinhetasCom(ids)]
  const um = ids.length === 1
  let msg = um ? 'Tirar ' + (nome ? '"' + nome + '"' : 'a mídia selecionada') + ' de Minhas mídias?' : 'Tirar as ' + ids.length + ' mídias selecionadas de Minhas mídias?'
  if (usos.length)
    msg +=
      '\n\n' +
      (um ? 'Ela também sai da linha do tempo' : 'Elas também saem da linha do tempo') +
      ' (' + (um ? 'está' : 'estão') + ' em ' + (usos.length === 1 ? '1 lugar' : usos.length + ' lugares') + ' do vídeo).'
  if (!confirm(msg)) return
  await tirarDoPool(ids, usos)
}

/** Tira as mídias do vídeo (onde são usadas) e de Minhas mídias, sem perguntar. */
async function tirarDoPool(ids: string[], usos: unknown[]) {
  const selPrevia = useSelMidia.getState().sel
  const naLinha = usosNoVideo(ids)
  if (selPrevia && naLinha.some((u) => u.uid === selPrevia.uid && u.camada === selPrevia.camada)) selecionarMidia(null)
  for (const u of naLinha) removerInsert(u.uid, u.camada)
  soltarDasVinhetas(ids)
  // a prévia parada redesenha o quadro sem a mídia
  const pv = previaAtual.p
  if (usos.length && pv && pv.paused) pv.irPara(pv.currentTime, true)
  useSelPool.setState({ ids: [], ancora: null })
  for (const id of ids) await apagarMidia(id)
}

/**
 * Caixa de seleção: arrastando no fundo da grade (fora de mídias e pastas), seleciona as mídias que a caixa toca. Com
 * Ctrl ou Shift, soma ao que já estava selecionado. Um clique no fundo, sem arrastar, limpa a seleção.
 */
function caixaDeSelecao(e: React.PointerEvent, grade: HTMLDivElement, setMarq: (c: Caixa | null) => void) {
  if (e.button !== 0) return
  if ((e.target as HTMLElement).closest('.pmid, .poolvazio, button, input, a')) return
  // a barra de rolagem da grade não começa a caixa
  const r0 = grade.getBoundingClientRect()
  if (e.clientX > r0.left + grade.clientWidth) return
  e.preventDefault()
  ;(e.currentTarget.closest('.pool') as HTMLElement | null)?.focus({ preventScroll: true })
  const ponto = (cx: number, cy: number) => {
    const r = grade.getBoundingClientRect()
    return { x: cx - r.left + grade.scrollLeft, y: cy - r.top + grade.scrollTop }
  }
  const p0 = ponto(e.clientX, e.clientY)
  const base = e.ctrlKey || e.metaKey || e.shiftKey ? selAgora() : []
  let ultimo = { x: e.clientX, y: e.clientY }
  let moveu = false
  let raf = 0
  const aplica = () => {
    const p1 = ponto(ultimo.x, ultimo.y)
    const c: Caixa = { x: Math.min(p0.x, p1.x), y: Math.min(p0.y, p1.y), w: Math.abs(p1.x - p0.x), h: Math.abs(p1.y - p0.y) }
    setMarq(c)
    const r = grade.getBoundingClientRect()
    const dentro = [...grade.querySelectorAll<HTMLElement>('[data-midia]')]
      .filter((el) => {
        const b = el.getBoundingClientRect()
        const x = b.left - r.left + grade.scrollLeft
        const y = b.top - r.top + grade.scrollTop
        return x < c.x + c.w && x + b.width > c.x && y < c.y + c.h && y + b.height > c.y
      })
      .map((el) => el.dataset.midia!)
    definirSel([...base, ...dentro])
  }
  // perto da borda de cima ou de baixo, a grade rola sozinha
  let rolar = 0
  const rola = () => {
    const r = grade.getBoundingClientRect()
    const d = ultimo.y < r.top + 24 ? -12 : ultimo.y > r.bottom - 24 ? 12 : 0
    if (d) {
      grade.scrollTop += d
      aplica()
    }
    rolar = requestAnimationFrame(rola)
  }
  const mv = (ev: PointerEvent) => {
    ultimo = { x: ev.clientX, y: ev.clientY }
    if (!moveu && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 4) return
    if (!moveu) {
      moveu = true
      rolar = requestAnimationFrame(rola)
    }
    if (!raf)
      raf = requestAnimationFrame(() => {
        raf = 0
        aplica()
      })
  }
  const up = () => {
    removeEventListener('pointermove', mv)
    removeEventListener('pointerup', up)
    removeEventListener('pointercancel', up)
    cancelAnimationFrame(raf)
    cancelAnimationFrame(rolar)
    setMarq(null)
    if (!moveu) definirSel(base)
  }
  addEventListener('pointermove', mv)
  addEventListener('pointerup', up)
  addEventListener('pointercancel', up)
}

/** Soltar que uma pasta já tratou (arquivos do computador): a seção do pool não envia de novo. */
const soltosNaPasta = new WeakSet<Event>()

type Alvo = '' | 'mover' | 'enviar'
/**
 * Uma pasta (ou um nome do caminho) como alvo do arraste: a mídia do pool é movida para ela e os arquivos do computador
 * são enviados direto para ela. Enquanto passa por cima, diz qual dos dois vai acontecer. aceita: só vale se devolver true.
 */
function useAlvoPasta(pasta: string | null, aceita?: (e: React.DragEvent) => boolean) {
  const [alvo, setAlvo] = useState<Alvo>('')
  const tipo = (e: React.DragEvent): Alvo => {
    if (aceita && !aceita(e)) return ''
    const t = [...e.dataTransfer.types]
    return t.includes(ARRASTE_POOL) ? 'mover' : t.includes('Files') ? 'enviar' : ''
  }
  return {
    alvo,
    onDragOver: (e: React.DragEvent) => {
      const k = tipo(e)
      if (!k) return alvo ? setAlvo('') : undefined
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
        for (const id of idsArrastados(e.dataTransfer)) moverParaPasta(id, pasta)
      } else {
        soltosNaPasta.add(e.nativeEvent)
        void soltarNoPool(e.dataTransfer, pasta)
      }
    },
  }
}

/** ← no começo do caminho (dentro de uma pasta, na grade): volta para a pasta de cima; recebe mídia/arquivos para ela. */
function BotaoVoltar({ pasta, nome, aoVoltar }: { pasta: string | null; nome: string; aoVoltar: () => void }) {
  const { alvo, ...arraste } = useAlvoPasta(pasta)
  return (
    <button type="button" className={'poolvoltar' + (alvo ? ' alvo' : '')} title={'Voltar para ' + nome} aria-label={'Voltar para ' + nome} onClick={aoVoltar} {...arraste}>
      <Traco d="M19 12H5.5M11 6l-6 6 6 6" />
    </button>
  )
}

/** O que vai acontecer se soltar em cima da pasta. */
const AvisoSoltar = ({ alvo, nome }: { alvo: Alvo; nome: string }) =>
  alvo && (
    <span className="ppsoltar" aria-hidden="true">
      {alvo === 'mover' ? 'Mover para ' : 'Enviar para '}
      <b>{nome}</b>
    </span>
  )

/** O cartão "Voltar" no começo da grade (como o ".." dos exploradores): a seta de retorno e o nome de onde volta. */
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
      <div className="pmth">
        <i>
          <Traco d="M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
        </i>
        <AvisoSoltar alvo={alvo} nome={nome} />
      </div>
      <div className="pmn">Voltar</div>
    </div>
  )
}

/** Um nome do caminho no topo: abre a pasta; solte uma mídia ou arquivos nele para mandar para essa pasta. */
function Degrau(p: { nome: string; pasta: string | null; ia?: boolean; atual: boolean; aoAbrir: () => void }) {
  const { alvo, ...arraste } = useAlvoPasta(p.pasta)
  return (
    <>
      {p.pasta != null && <Traco d="M9.5 6l6 6-6 6" />}
      <button
        type="button"
        className={'degrau' + (p.atual ? ' atual' : '') + (alvo ? ' alvo' : '')}
        aria-current={p.atual ? 'page' : undefined}
        title={alvo ? (alvo === 'mover' ? 'Mover para ' : 'Enviar para ') + p.nome : undefined}
        onClick={p.aoAbrir}
        {...arraste}
      >
        {p.pasta != null && p.atual && <Pasta ia={p.ia} />}
        <span>{p.nome}</span>
      </button>
    </>
  )
}

/** A pasta que está mudando de nome (pelo menu dela). */
const useRenomeando = create<{ id: string | null }>(() => ({ id: null }))

/** Pasta no meio das mídias: clique abre; solte uma mídia em cima para mover para ela; as opções ficam nos ⋯. */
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
  n: Conteudo
  lista: boolean
  /** Na árvore (lista): seta de abrir/fechar; "aberta" = mostra o conteúdo embaixo, com recuo. */
  arvore?: boolean
  aberta?: boolean
  /** A pasta selecionada (recebe o que for enviado ou criado). */
  sel?: boolean
  aoAbrir: () => void
}) {
  const editando = useRenomeando((s) => s.id === p.id)
  const fim = () => useRenomeando.setState({ id: null })
  const { alvo, ...arraste } = useAlvoPasta(p.id)
  const ia = ehPastaIA(p)
  const s = (k: number, um: string, varios: string) => k + ' ' + (k === 1 ? um : varios)
  const resumo = [n.pastas ? s(n.pastas, 'pasta', 'pastas') : '', s(n.midias, 'mídia', 'mídias')].filter(Boolean).join(' · ')
  const nome = editando ? (
    <CampoPasta inicial={p.nome} aoConfirmar={(nn) => (fim(), renomearPasta(p.id, nn))} aoCancelar={fim} />
  ) : (
    <div className="pmn">{p.nome}</div>
  )
  return (
    <div
      className={'pmid ppasta' + (ia ? ' ia' : '') + (lista ? ' linha' : '') + (sel ? ' sel' : '') + (alvo ? ' alvo' : '')}
      data-pasta={p.id}
      role="button"
      tabIndex={0}
      aria-expanded={arvore ? !!aberta : undefined}
      title={p.nome + ' · ' + resumo + (arvore ? (aberta ? ' · clique para fechar' : ' · clique para abrir aqui') : ' · clique para abrir')}
      onClick={() => !editando && aoAbrir()}
      onKeyDown={(e) => !editando && e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), aoAbrir())}
      {...arraste}
    >
      <div className="pmth">
        {arvore && (
          <svg className={'seta' + (aberta ? ' aberta' : '')} viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 6l6 6-6 6" />
          </svg>
        )}
        {lista ? (
          <Pasta ia={ia} />
        ) : (
          <>
            <Pasta ia={ia} fotos={n.fotos} n={n.midias + n.pastas} />
            <BotaoMaisPool pasta id={p.id} nome={p.nome} />
            <AvisoSoltar alvo={alvo} nome={p.nome} />
          </>
        )}
      </div>
      {lista ? (
        <>
          <div className="pminfo">
            {nome}
            {!editando && <div className="pmmeta">{resumo}</div>}
          </div>
          <BotaoMaisPool pasta id={p.id} nome={p.nome} />
          <AvisoSoltar alvo={alvo} nome={p.nome} />
        </>
      ) : (
        nome
      )}
    </div>
  )
}

/**
 * Nome da pasta (criar ou renomear), como no Windows: o nome vem selecionado para digitar por cima; Enter ou clicar
 * fora confirma, Esc cancela. Com botões (pasta nova): Criar e ×.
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
      {campo}
      <button type="button" className="cpok" title="Criar a pasta (Enter)" onPointerDown={semFoco} onClick={ok}>
        <Traco d="M5 12.5l4.5 4.5L19 7.5" />
        Criar
      </button>
      <button type="button" className="cpnao" title="Cancelar (Esc)" aria-label="Cancelar" onPointerDown={semFoco} onClick={cancelar}>
        <Traco d="M7 7l10 10M17 7L7 17" />
      </button>
    </div>
  )
}

// ---------- menu da mídia e da pasta (⋯ e botão direito) ----------

type AlvoMenu = { midia?: string; pasta?: string; x: number; y: number }
const useMenuPool = create<AlvoMenu | null>(() => null)
const fecharMenuPool = () => useMenuPool.setState(null, true)

/** Abre o menu da mídia no ponto (x, y). Mídia fora da seleção: ela passa a ser a única selecionada. */
function abrirMenuPool(id: string, x: number, y: number) {
  if (!useSelPool.getState().ids.includes(id)) useSelPool.setState({ ids: [id], ancora: id })
  useMenuPool.setState({ midia: id, x, y }, true)
}

/** Os ⋯ no canto da mídia ou da pasta: abrem o menu embaixo dele; clicar de novo fecha. */
function BotaoMaisPool({ id, nome, pasta }: { id: string; nome: string; pasta?: boolean }) {
  const aberto = useMenuPool((s) => !!s && (pasta ? s.pasta : s.midia) === id)
  return (
    <button
      type="button"
      className={'pmmais' + (aberto ? ' on' : '')}
      aria-label={'Opções de ' + nome}
      aria-haspopup="menu"
      aria-expanded={aberto}
      title={pasta ? 'Opções da pasta' : 'Opções da mídia'}
      draggable={false}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        if (aberto) return fecharMenuPool()
        const r = e.currentTarget.getBoundingClientRect()
        if (pasta) useMenuPool.setState({ pasta: id, x: r.left, y: r.bottom + 4 }, true)
        else abrirMenuPool(id, r.left, r.bottom + 4)
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="6" cy="12" r="1.9" fill="currentColor" />
        <circle cx="12" cy="12" r="1.9" fill="currentColor" />
        <circle cx="18" cy="12" r="1.9" fill="currentColor" />
      </svg>
    </button>
  )
}

/** aberta: na lista, a pasta que já mostra o que tem dentro (a primeira opção passa a fechar). */
function MenuPool({ aoEnviar, aoAbrir, aberta }: { aoEnviar: (pasta: string) => void; aoAbrir: (p: PastaPool) => void; aberta: (p: PastaPool) => boolean }) {
  const m = useMenuPool()
  const midia = usePool((s) => (m?.midia ? s.midias.find((x) => x.id === m.midia) : undefined))
  const pasta = usePool((s) => (m?.pasta ? s.pastas.find((x) => x.id === m.pasta) : undefined))
  const selIds = useSelPool((s) => s.ids)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!m) return
    const fora = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest('.mmenu, .pmmais')) fecharMenuPool()
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && fecharMenuPool()
    addEventListener('pointerdown', fora, true)
    addEventListener('keydown', esc)
    addEventListener('scroll', fecharMenuPool, true)
    addEventListener('resize', fecharMenuPool)
    return () => {
      removeEventListener('pointerdown', fora, true)
      removeEventListener('keydown', esc)
      removeEventListener('scroll', fecharMenuPool, true)
      removeEventListener('resize', fecharMenuPool)
    }
  }, [m])
  // abre acima do ponteiro; só desce se não couber em cima
  useLayoutEffect(() => {
    const el = ref.current
    if (el && m) el.style.top = topoAcima(m.y, el.offsetHeight) + 'px'
  })
  if (!m || !(midia || pasta)) return null
  const W = 268
  const op = (ico: ReactNode, texto: string, f: () => void, cls?: string, tecla?: string) => (
    <button
      type="button"
      role="menuitem"
      className={cls}
      onClick={() => {
        fecharMenuPool()
        f()
      }}
    >
      <span className="mmic">{ico}</span>
      {texto}
      {tecla && <kbd className="mmkbd">{tecla}</kbd>}
    </button>
  )
  // com várias selecionadas (e esta entre elas), inserir e tirar valem para todas
  const varias = midia && selIds.length > 1 && selIds.includes(midia.id) ? selIds : null
  return createPortal(
    <div ref={ref} className="mmenu pmmenu" role="menu" style={{ left: Math.min(m.x, innerWidth - W - 8), top: m.y, width: W }} onContextMenu={(e) => e.preventDefault()}>
      {midia && (
        <>
          {op(<Traco d="M12 5v14M5 12h14" />, varias ? 'Inserir as ' + varias.length + ' na Linha do Tempo' : 'Inserir na Linha do Tempo', () => void (varias ? inserirVariasNaAgulha(varias) : inserirNaAgulha(midia.id)))}
          {!varias && op(<Traco d="M5 4.5v15l7-7.5zM14 7h6M14 12h6M14 17h6" />, 'Usar como abertura', () => usarComoVinheta('abre', midia.id))}
          {!varias && op(<Traco d="M19 4.5v15l-7-7.5zM4 7h6M4 12h6M4 17h6" />, 'Usar como encerramento', () => usarComoVinheta('fecha', midia.id))}
          {!varias && <div className="mmsep" />}
          {!varias && midia.ia && op(<IconeIA />, 'Regenerar com Zivo IA', () => abrirRegenerar(midia.id), 'mmregen')}
          {!varias && op(<IconeBaixar />, 'Baixar mídia', () => baixarArquivo(midia.arquivo, midia.nome))}
          <div className="mmsep" />
          {op(<IconeLixeira />, varias ? 'Tirar as ' + varias.length + ' de Minhas mídias' : 'Tirar de Minhas mídias', () => void apagarVarias(varias ?? [midia.id], midia.nome), 'mmdel', 'Delete')}
        </>
      )}
      {pasta && (
        <>
          {op(<Traco d="M3.5 17.5V7A2 2 0 0 1 5.5 5h3.8a2 2 0 0 1 1.5.7L12 7h5.5a2 2 0 0 1 2 2v1M3.5 17.5l2.3-6a2 2 0 0 1 1.9-1.3H20a1.5 1.5 0 0 1 1.4 2l-2 5.5a2 2 0 0 1-1.9 1.3H5A1.5 1.5 0 0 1 3.5 17.5z" />, aberta(pasta) ? 'Fechar a pasta' : 'Abrir a pasta', () => aoAbrir(pasta))}
          {op(<Traco d={ENVIAR} />, 'Enviar mídias para cá', () => aoEnviar(pasta.id))}
          {op(<Traco d="M4.5 19.5h3.8L19 8.8 15.2 5 4.5 15.7zM13 7.2l3.8 3.8" />, 'Renomear', () => useRenomeando.setState({ id: pasta.id }))}
          <div className="mmsep" />
          {op(<IconeLixeira />, 'Apagar com o que está dentro', () => void apagarPastaToda(pasta), 'mmdel')}
        </>
      )}
    </div>,
    document.body,
  )
}
