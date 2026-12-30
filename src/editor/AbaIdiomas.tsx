// "Prepare a publicação" → Outros idiomas: só a legenda traduzida, ou também a voz da pessoa falando o outro idioma. Com as duas vem o que está escrito
// na tela: motions, letterings, a abertura e o encerramento (telaIA.ts). À direita, o próprio vídeo: antes, com um "olá" em cada idioma; depois,
// tocando no idioma escolhido, com os arquivos prontos embaixo.
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { create } from 'zustand'
import type { AlvoDub } from '../core/dublagem'
import { fixaNo } from '../core/palavrasFixas'
import type { TextoTela } from '../core/telaIdiomas'
import { useAbaMeio } from './abaMeio'
import { useAbaPublicar, fecharPublicar } from './abaPublicar'
import { useTrechos } from './agora'
import { Bandeira } from './Bandeira'
import { BotaoIA } from './BotaoIA'
import { Traco } from './ControleVoz'
import { CustoEstimado } from './CustoEstimado'
import { alvosAgora, dublagem, faltaDublar, tirarDublagem, useDublagens } from './dubEstado'
import { pararDublagem, useDublar } from './dublagem'
import { estimarDublagem, estimarTela, estimarTraducao, somar } from './estimativaIA'
import { exportando, exportarTudo, useExporta } from './exportaEstado'
import { IconeLixeira } from './IconeLixeira'
import { mudarLegendas, useLegendas } from './legendas'
import { baixarLegendas, baixarTraducoes } from './legendasArquivo'
import { faltaTraduzir, useLegIA } from './legendasIA'
import { baseDaTraducao, IDIOMAS, IDIOMAS_FRENTE, idiomaDe, quantasVelhas, soEmArquivo, tirarTraducao, useTraducoes, type BaseTrad } from './legendasIdiomas'
import { modoLegendaAgora } from './modoLegenda'
import { destinoAgora } from './ondeSalvar'
import { autorizar, useAutorizo } from './palavraIA'
import { Escolhas, Grupo } from './PecasPublicar'
import { PlayerFinal } from './PlayerFinal'
import { useQuadroGrande } from './quadroGrande'
import { ehVertical, useEditor } from './store'
import { faltaIdioma, fazerIdiomas, textosNoVideo, useIdiomasIndo, useTelaIA } from './telaIA'
import { faltaTela, temTela, textosDaTela, tirarTela, useTela } from './telaTraduzida'
import { TextosDaTela } from './TextosDaTela'
import { temDesenho } from './vinhetaDesenho'
import { pausarVideo, tocarVideo, useVideoTocando } from './videoTocando'

const TOCAR = 'M8.5 5.8v12.4L18.5 12z'
const PAUSAR = 'M8.5 6.5v11M15.5 6.5v11'
const OLHO = 'M2.5 12S6 5.5 12 5.5s9.5 6.5 9.5 6.5S18 18.5 12 18.5 2.5 12 2.5 12zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'
const EXPORTAR = 'M12 15V4.5M7.7 8.7L12 4.4l4.3 4.3M4.5 14v3.5A2.5 2.5 0 0 0 7 20h10a2.5 2.5 0 0 0 2.5-2.5V14'
const MAIS = 'M12 5.5v13M5.5 12h13'
const MENOS = 'M5.5 12h13'
const ESCREVER = 'M5 6.5V5h11v1.5M10.5 5v12M8.5 17h4M15.4 19.8l.5-2.3 3.9-3.9 1.8 1.8-3.9 3.9z'

type Modo = 'legenda' | 'voz'
/** (guardado fora da aba: ir a outra e voltar não perde a escolha; null = a pessoa ainda não escolheu) */
const useModo = create<{ modo: Modo | null; mais: boolean }>(() => ({ modo: null, mais: false }))
/** Antes de ela escolher, a aba se abre no que já foi feito. */
function useModoAgora(): Modo {
  const dubs = useDublagens((s) => s.lista.length)
  return useModo((s) => s.modo) ?? (dubs ? 'voz' : 'legenda')
}
const MODOS: { id: Modo; n: string; d: string }[] = [
  { id: 'legenda', n: 'Legenda', d: 'O texto traduzido, no tempo da fala' },
  { id: 'voz', n: 'Voz e legenda', d: 'A sua voz falando o outro idioma' },
]

/** O cumprimento em cada idioma. */
const OLA: Record<string, string> = {
  en: 'Hello! How are you?', es: '¡Hola! ¿Qué tal?', fr: 'Bonjour ! Ça va ?', de: 'Hallo! Wie geht’s?', it: 'Ciao! Come stai?', ja: 'こんにちは！', zh: '大家好！', ko: '안녕하세요!',
  'pt-BR': 'Olá! Tudo bem?', 'pt-PT': 'Olá! Está tudo bem?', nl: 'Hallo! Hoe gaat het?', ru: 'Привет! Как дела?', uk: 'Привіт! Як справи?', pl: 'Cześć! Co słychać?', tr: 'Merhaba! Nasılsın?',
  ar: 'مرحبًا! كيف حالك؟', he: 'שלום! מה שלומך?', hi: 'नमस्ते! आप कैसे हैं?', id: 'Halo! Apa kabar?', vi: 'Xin chào! Bạn khỏe không?', th: 'สวัสดี! สบายดีไหม', sv: 'Hej! Hur mår du?', no: 'Hei! Hvordan går det?',
  da: 'Hej! Hvordan går det?', fi: 'Hei! Mitä kuuluu?', ro: 'Bună! Ce mai faci?', cs: 'Ahoj! Jak se máš?', hu: 'Szia! Hogy vagy?', el: 'Γεια! Τι κάνεις;',
}
const ONDA = [28, 46, 70, 40, 88, 62, 34, 76, 100, 58, 82, 44, 66, 92, 50, 30, 72, 54, 86, 38, 60, 26]

const emLetras = (l: { o: string }[]) => l.reduce((a, b) => a + b.o.length, 0)
const plural = (n: number, um: string, varios: string) => n + ' ' + (n === 1 ? um : varios)

/** O que está pronto, o que falta nele e o que está sendo feito, dos dois jeitos. */
interface Feito {
  id: string
  voz: boolean
  /** Já dá para ver ou ouvir. */
  tem: boolean
  /** As falas (ou legendas) que mudaram depois. */
  velhas: number
  /** Os textos da tela que ainda estão no idioma original. */
  tela: number
  /** Quanto já andou (0 a 1). */
  indo?: number
  erro?: string
}
function useFeitos(base: BaseTrad[], alvos: AlvoDub[], textos: TextoTela[]): Feito[] {
  const dubs = useDublagens((s) => s.lista)
  const trads = useTraducoes((s) => s.lista)
  const dub = useDublar()
  const traduzindo = useLegIA((s) => s.indo?.fn === 'traduzir')
  const idiomas = useLegIA((s) => s.idiomas)
  const tela = useTela()
  const pedido = useTelaIA((s) => s.indo)
  return useMemo(() => {
    const ordem = (x: Feito) => IDIOMAS.findIndex((y) => y.id === x.id)
    const juntar = (voz: boolean, prontos: { id: string; velhas: number }[], falas: Record<string, { pct: number; erro?: string }>, rodando: boolean): Feito[] => {
      const pcts = pedido?.voz === voz ? pedido.pcts : {}
      return [...new Set([...prontos.map((x) => x.id), ...Object.keys(falas), ...Object.keys(pcts)])]
        .flatMap((id) => {
          const x = prontos.find((y) => y.id === id)
          const erro = falas[id]?.erro
          // (a aba Legendas Animadas pede só a legenda, por fora daqui)
          const pct = erro ? 1 : (pcts[id] ?? (rodando ? falas[id]?.pct : undefined) ?? 1)
          if (!x && !erro && pct === 1) return []
          return [{ id, voz, tem: !!x, velhas: x?.velhas ?? 0, tela: x && tela.on ? faltaTela(id, textos, tela).length : 0, indo: pct < 1 ? pct : undefined, erro }]
        })
        .sort((a, b) => ordem(a) - ordem(b))
    }
    return [
      ...juntar(true, dubs.map((d) => ({ id: d.id, velhas: faltaDublar(d.id, alvos).length })), dub.idiomas, !!dub.indo),
      ...juntar(false, trads.map((t) => ({ id: t.id, velhas: quantasVelhas(base, t) })), idiomas, traduzindo),
    ]
  }, [dubs, trads, dub, idiomas, traduzindo, tela, pedido, base, alvos, textos])
}

// ---------- as escolhas ----------
function Desenho({ modo }: { modo: Modo }) {
  return (
    <svg viewBox="0 0 84 40" aria-hidden="true">
      {modo === 'legenda' ? (
        <>
          <rect x="17" y="2" width="50" height="36" rx="8" className="tela" />
          <circle cx="42" cy="15" r="6" className="claro" />
          <rect x="25" y="25.5" width="34" height="3.6" rx="1.8" />
          <rect x="31" y="31.2" width="22" height="3.6" rx="1.8" />
        </>
      ) : (
        [8, 15, 24, 13, 30, 20, 36, 24, 32, 16, 26, 12, 19, 8].map((h, i) => <rect key={i} x={2 + i * 5.9} y={20 - h / 2} width="3.4" height={h} rx="1.7" />)
      )}
    </svg>
  )
}

/** De onde vêm os textos da tela: "9 textos na tela: motions e abertura". */
function Resumo({ textos }: { textos: TextoTela[] }) {
  const { motions, vinhetas } = useEditor()
  const tem = (lado: string) => vinhetas.some((v) => v.lado === lado && temDesenho(v))
  const de = [motions.length > 0 && 'motions', tem('abre') && 'abertura', tem('fecha') && 'encerramento'].filter(Boolean)
  return <small>{plural(textos.length, 'texto', 'textos') + ' na tela: ' + de.join(', ').replace(/, ([^,]*)$/, ' e $1')}</small>
}

/** O que está escrito no vídeo (letterings, motions, abertura e encerramento) também muda de idioma. Fica sempre à vista: sem nada escrito ainda, diz
 *  isso e leva até onde se cria. */
function ChaveTela({ textos, parada }: { textos: TextoTela[]; parada: boolean }) {
  const on = useTela((s) => s.on)
  const nav = useNavigate()
  const n = textos.length
  return (
    <div className="jptela">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        disabled={parada}
        title="Traduz também o que está escrito no vídeo: letterings, motions, abertura e encerramento"
        onClick={() => useTela.setState({ on: !on })}
      >
        {/* o mesmo lettering, de um idioma para o outro */}
        <svg viewBox="0 0 60 40" aria-hidden="true">
          <rect x="1" y="2" width="58" height="36" rx="8" className="tela" />
          <path d="M13.5 12.5h35.2a2.4 2.4 0 0 1 2.3 3l-2.6 9.6a2.4 2.4 0 0 1-2.3 1.8H10.9a2.4 2.4 0 0 1-2.3-3l2.6-9.6a2.4 2.4 0 0 1 2.3-1.8z" className="faixa" />
          <text x="30" y="24">
            Olá
          </text>
          <text x="30" y="24">
            Hello
          </text>
          <text x="30" y="24">
            你好
          </text>
          <rect x="17" y="30.6" width="26" height="2.6" rx="1.3" />
        </svg>
        <span>
          <b>Traduzir letterings e motions</b>
          {n ? <Resumo textos={textos} /> : <small>Nenhum neste vídeo ainda</small>}
        </span>
        <i className="vzchave" aria-hidden="true" />
      </button>
      {!n && (
        <button
          type="button"
          className="vzlink"
          title="Abrir os templates de Motion Graphics"
          onClick={() => {
            fecharPublicar()
            useAbaMeio.setState({ aba: 'motion', sub: 'kits' })
            nav('/inserts')
          }}
        >
          Criar um motion
        </button>
      )}
    </div>
  )
}

function Lado({ base, alvos, textos, feitos }: { base: BaseTrad[]; alvos: AlvoDub[]; textos: TextoTela[]; feitos: Feito[] }) {
  const mais = useModo((s) => s.mais)
  const modo = useModoAgora()
  const { sel, indo: leg, erro: erroLeg } = useLegIA()
  const dub = useDublar()
  const comTela = useTela((s) => s.on)
  const { indo: pedido, erro: erroTela } = useTelaIA()
  const andamento = useIdiomasIndo()
  const autorizo = useAutorizo((s) => s.ok)
  const voz = modo === 'voz'
  const pct = andamento && (pedido?.voz ?? !!dub.indo) === voz ? andamento.pct : null
  const ocupada = !!andamento || !!leg
  const erro = erroTela || (voz ? dub.erro : erroLeg?.fn === 'traduzir' ? erroLeg.txt : '')

  // para escolher: os que ainda não foram feitos deste jeito e os que têm algo por fazer. Os mais pedidos na frente, com os que a pessoa marcou
  const daqui = feitos.filter((x) => x.voz === voz && x.tem)
  const falta = (id: string) => daqui.find((x) => x.id === id && (x.velhas || x.tela))
  const resta = IDIOMAS.filter((x) => falta(x.id) || !daqui.some((y) => y.id === x.id))
  const vistos = mais ? resta : resta.filter((x) => IDIOMAS.indexOf(x) < IDIOMAS_FRENTE || sel.includes(x.id) || falta(x.id))
  const marcar = (id: string) => useLegIA.setState((s) => ({ sel: s.sel.includes(id) ? s.sel.filter((x) => x !== id) : [...s.sel, id] }))
  const quais = sel.filter((id) => resta.some((x) => x.id === id))
  const n = quais.length
  const pedeVoz = voz && (!n || quais.some((id) => faltaDublar(id, alvos).length))

  const est = useMemo(() => {
    if (!base.length) return null
    const um = (id: string | null) => {
      const em = id ? ' em ' + idiomaDe(id).n.toLowerCase() : ''
      const ts = !comTela ? [] : id ? faltaTela(id, textos) : textos
      const tela = { nome: 'Textos da tela' + em + ' (Claude)', usd: estimarTela(emLetras(ts), ts.length, textosNoVideo(ts).length) }
      if (!voz) {
        const l = id ? faltaTraduzir(base, id) : base
        return [{ nome: 'Legenda' + em + ' (Claude)', usd: estimarTraducao(emLetras(l), l.length) }, tela]
      }
      const l = id ? faltaDublar(id, alvos) : alvos
      const c = estimarDublagem(emLetras(l), l.length)
      return [{ nome: 'Falas' + em + ' (Claude)', usd: c.texto }, { nome: 'Voz' + em + ' (ElevenLabs)', usd: c.voz }, tela]
    }
    return somar(...(n ? quais : [null]).flatMap(um))
    // (o que já foi feito muda o que falta)
  }, [base, alvos, textos, voz, comTela, quais.join(), feitos]) // eslint-disable-line react-hooks/exhaustive-deps

  const fazer = async () => {
    await fazerIdiomas(quais, voz)
    useLegIA.setState((s) => ({ sel: s.sel.filter((id) => !quais.includes(id) || faltaIdioma(id, voz)) }))
    // a primeira voz que ficou pronta já fica escolhida no tocador, se a pessoa ainda está aqui
    const nova = voz && quais.find((id) => dublagem(id))
    if (nova && useAbaPublicar.getState().aba === 'idiomas') useDublagens.setState({ ouvir: nova })
  }
  const quanto = plural(n, 'idioma', 'idiomas')
  const nome =
    pct != null
      ? (voz && dub.indo ? 'Dublando… ' : 'Traduzindo… ') + Math.round(pct * 100) + '%'
      : !n
        ? 'Escolha os idiomas'
        : (quais.every((id) => falta(id) && !falta(id)!.velhas) ? 'Traduzir os textos' : quais.every(falta) ? 'Atualizar ' + quanto : (voz ? 'Dublar em ' : 'Traduzir para ') + quanto) + ' com Zivo IA'
  return (
    <Escolhas
      className="jpidiomas"
      pe={
        <>
          {pedeVoz && pct == null && (
            <label className="vzautorizo">
              <input type="checkbox" checked={autorizo} onChange={(e) => autorizar(e.target.checked)} />
              <span>A voz é minha ou tenho autorização. A Zivo IA recebe até 1 minuto dela e apaga no fim.</span>
            </label>
          )}
          <BotaoIA pct={pct} off={!n || ocupada || (pedeVoz && !autorizo)} aoClicar={() => void fazer()}>
            {nome}
          </BotaoIA>
          {erro && pct == null && (
            <p className="vzerro" role="alert">
              {erro}
            </p>
          )}
          {andamento && pct != null ? (
            <p className="jpnota">
              {andamento.txt}{' '}
              {dub.indo && (
                <button type="button" className="vzlink" onClick={pararDublagem}>
                  Parar
                </button>
              )}
            </p>
          ) : (
            <CustoEstimado est={est} rotulo={n ? 'Custo estimado' : 'Cada idioma'} />
          )}
        </>
      }
    >
      <div className="jptons jpmodos" role="radiogroup" aria-label="O que fazer">
        {MODOS.map((m) => (
          <button key={m.id} type="button" role="radio" aria-checked={m.id === modo} onClick={() => useModo.setState({ modo: m.id })}>
            <Desenho modo={m.id} />
            <b>{m.n}</b>
            <small>{m.d}</small>
          </button>
        ))}
      </div>
      <ChaveTela textos={textos} parada={!!pedido} />
      <Grupo nome="Idiomas" nota={n ? plural(n, 'escolhido', 'escolhidos') : 'Um ou vários'}>
        <div className={'lgidiomas' + (mais ? ' todos' : '')} role="group" aria-label="Idiomas">
          {vistos.map((x) => (
            <button key={x.id} type="button" aria-pressed={sel.includes(x.id)} title={falta(x.id) ? x.n + ': falta traduzir uma parte' : x.tipo === 'direita' ? x.n + ' (a legenda sai só em arquivo)' : x.n} onClick={() => marcar(x.id)}>
              <Bandeira id={x.id} />
              <span>{x.n}</span>
              {falta(x.id) && <i className="lgfalta" aria-hidden="true" />}
            </button>
          ))}
          {(mais || vistos.length < resta.length) && (
            <button type="button" className="lgmais" onClick={() => useModo.setState({ mais: !mais })}>
              <Traco d={mais ? MENOS : MAIS} />
              <span>{mais ? 'Menos idiomas' : 'Mais ' + (resta.length - vistos.length)}</span>
            </button>
          )}
        </div>
      </Grupo>
    </Escolhas>
  )
}

// ---------- o vídeo ----------
/** Passa de um em um, sem parar. */
function useGiro(n: number): number {
  const [k, setK] = useState(0)
  useEffect(() => {
    if (n < 2) return
    const id = setInterval(() => setK((x) => x + 1), 1900)
    return () => clearInterval(id)
  }, [n])
  return n ? k % n : 0
}
/** Um quadro do vídeo com o "olá" de cada idioma, na legenda (e na voz), e um lettering, que muda junto se a chave está ligada. */
function Ola({ ids, voz, indo, emPe }: { ids: string[]; voz: boolean; indo: boolean; emPe: boolean }) {
  const quadro = useQuadroGrande()
  const id = ids[useGiro(ids.length)] ?? 'en'
  const escrito = useTela((s) => s.on) ? id : 'pt-BR'
  return (
    <figure className={'jpola' + (emPe ? ' em-pe' : '') + (indo ? ' indo' : '') + (voz ? ' voz' : '')} aria-hidden="true">
      {quadro && <img src={quadro} alt="" />}
      <span key={id}>
        <Bandeira id={id} />
        {idiomaDe(id).n}
      </span>
      <strong key={'l' + escrito} lang={escrito} dir={idiomaDe(escrito).tipo === 'direita' ? 'rtl' : undefined}>
        <em>{fixaNo('Inscreva-se', escrito)}</em>
      </strong>
      <div>
        <p>
          {ONDA.map((h, i) => (
            <i key={i} style={{ '--h': h / 100, '--d': i } as CSSProperties} />
          ))}
        </p>
        <b key={id} lang={id} dir={idiomaDe(id).tipo === 'direita' ? 'rtl' : undefined}>
          {OLA[id]}
        </b>
      </div>
    </figure>
  )
}

/** Tira um idioma. Os textos da tela dele saem quando não sobra nem a voz nem a legenda. */
function tirar(id: string, voz: boolean) {
  ;(voz ? tirarDublagem : tirarTraducao)(id)
  if (!dublagem(id) && !useTraducoes.getState().lista.some((t) => t.id === id)) tirarTela(id)
}
/** Os motivos de um idioma pronto ainda ter o que fazer, em poucas palavras. */
const oQueFalta = ({ voz, velhas, tela }: Feito) =>
  velhas ? (voz ? plural(velhas, 'fala mudou', 'falas mudaram') : plural(velhas, 'legenda mudou', 'legendas mudaram')) : tela === 1 ? 'Falta 1 texto' : 'Faltam ' + tela + ' textos'

/** Um idioma pronto: ver ou ouvir no vídeo, corrigir os textos da tela, baixar a legenda, exportar o vídeo e tirar. */
function Linha({ x, corrigindo, corrigir }: { x: Feito; corrigindo: boolean; corrigir: () => void }) {
  const { id, voz, tem, velhas, tela, indo, erro } = x
  const { n } = idiomaDe(id)
  const traduzida = useTela((s) => s.on && temTela(id, textosDaTela(), s))
  const ouvindo = useDublagens((s) => s.ouvir)
  const vendo = useTraducoes((s) => s.noVideo)
  const leg = useLegendas((s) => s.on)
  const marcado = useLegIA((s) => s.sel.includes(id))
  const em = n.toLowerCase()
  const saindo = useExporta(exportando)
  const toca = useVideoTocando((s) => s.toca)
  // (sem legenda no vídeo, o que muda nele são os textos da tela)
  const desenha = !soEmArquivo(id)
  const nele = voz ? ouvindo === id : !ouvindo && vendo === id && ((leg && desenha) || traduzida)
  // a voz: toca e pausa. A legenda: aparece no vídeo (que começa a tocar) e, de novo, volta à do idioma falado
  const mostrar = () => {
    if (voz) {
      if (nele && toca) return pausarVideo()
      useDublagens.setState({ ouvir: id })
      return tocarVideo()
    }
    useDublagens.setState({ ouvir: null })
    useTraducoes.setState({ noVideo: nele ? null : id })
    if (nele) return
    if (desenha) mudarLegendas({ on: true })
    if (!toca) tocarVideo()
  }
  const rolando = voz && nele && toca
  return (
    <li className={(indo != null ? 'indo pr-api' : erro ? 'falhou' : nele ? 'nele' : '') || undefined} title={erro}>
      {indo != null && <i className="vzenche" style={{ width: indo * 100 + '%' }} aria-hidden="true" />}
      <Bandeira id={id} />
      <span>
        <b>{n}</b>
        {(velhas > 0 || tela > 0) && indo == null && tem ? (
          <button
            type="button"
            className="lgmudou"
            aria-pressed={marcado}
            title={velhas ? 'O roteiro mudou depois. Marque para refazer só o que mudou' : 'O que está escrito nos motions e na abertura ainda não está em ' + em + '. Marque para traduzir só isso'}
            onClick={() => {
              useModo.setState({ modo: voz ? 'voz' : 'legenda' })
              useLegIA.setState((s) => ({ sel: marcado ? s.sel.filter((y) => y !== id) : [...s.sel, id] }))
            }}
          >
            {marcado ? 'vai atualizar' : oQueFalta(x)}
          </button>
        ) : (
          <small>{voz ? (traduzida ? 'Tudo traduzido' : 'Voz e legenda') : traduzida ? 'Legenda e textos' : 'Legenda'}</small>
        )}
      </span>
      {indo != null || !tem ? (
        <em>{erro ? 'Não deu certo' : Math.round((indo ?? 0) * 100) + '%'}</em>
      ) : (
        <>
          {traduzida && (
            <button type="button" className="mebt jpescreve" aria-pressed={corrigindo} title={'Ver e corrigir o que está escrito na tela em ' + em} onClick={corrigir}>
              <Traco d={ESCREVER} />
              <span>Textos</span>
            </button>
          )}
          {(voz || desenha || traduzida) && (
            <button type="button" className="mebt jpver1" aria-pressed={nele} title={rolando ? 'Pausar' : voz ? 'Ouvir o vídeo em ' + em : nele ? 'Voltar ao idioma falado' : 'Mostrar no vídeo ' + (desenha ? 'a legenda' : 'os textos') + ' em ' + em} onClick={mostrar}>
              <Traco d={rolando ? PAUSAR : voz ? TOCAR : OLHO} />
              {rolando ? 'Pausar' : voz ? 'Ouvir' : 'Ver'}
            </button>
          )}
          {(['srt', 'vtt'] as const).slice(0, voz ? 1 : 2).map((f) => (
            <button key={f} type="button" className="lgarq" title={'Baixar a legenda em ' + em} onClick={() => baixarLegendas(f, id, voz)}>
              .{f}
            </button>
          ))}
          {voz && (
            <button
              type="button"
              className="mebt cheio"
              disabled={saindo}
              title={'Exportar o vídeo em ' + em}
              onClick={() => {
                fecharPublicar()
                void exportarTudo({ pasta: destinoAgora(), caminho: '', xml: false, mp4: true, legendas: modoLegendaAgora(), vozes: [id] })
              }}
            >
              <Traco d={EXPORTAR} />
              Exportar
            </button>
          )}
          <button type="button" className="lgx" aria-label={'Tirar ' + (voz ? 'a voz' : 'a legenda') + ' em ' + em} title="Tirar" onClick={() => tirar(id, voz)}>
            <IconeLixeira />
          </button>
        </>
      )}
    </li>
  )
}

export function AbaIdiomas() {
  const { items, fontes, ranges } = useTrechos()
  const base = useMemo(() => baseDaTraducao(items, fontes), [items, fontes])
  // (os alvos seguem os cortes)
  const alvos = useMemo(() => alvosAgora(), [items, fontes, ranges]) // eslint-disable-line react-hooks/exhaustive-deps
  const textos = useEditor(textosDaTela)
  const feitos = useFeitos(base, alvos, textos)
  const modo = useModoAgora()
  const sel = useLegIA((s) => s.sel)
  const trads = useTraducoes((s) => s.lista.length)
  const novos = useTelaIA((s) => s.indo?.novos)
  const indo = feitos.some((x) => x.indo != null)
  // (um que já estava pronto continua no tocador enquanto o que faltava nele é feito)
  const pronto = feitos.some((x) => x.tem && (x.indo == null || novos?.includes(x.id) === false))
  const emPe = ehVertical(fontes)
  /** O idioma com os textos da tela abertos para corrigir, no lugar das escolhas. */
  const [corrige, setCorrige] = useState<{ id: string; voz: boolean } | null>(null)
  const eEle = (x: Feito) => x.id === corrige?.id && x.voz === corrige.voz
  const aberto = corrige && feitos.some((x) => eEle(x) && x.tem) ? corrige : null
  const corrigir = ({ id, voz }: Feito) => {
    if (aberto?.id === id && aberto.voz === voz) return setCorrige(null)
    setCorrige({ id, voz })
    // (o vídeo do lado fica nesse idioma)
    useDublagens.setState({ ouvir: voz ? id : null })
    if (!voz) useTraducoes.setState({ noVideo: id })
  }
  return (
    <>
      {aberto ? <TextosDaTela key={aberto.id + aberto.voz} {...aberto} fechar={() => setCorrige(null)} /> : <Lado base={base} alvos={alvos} textos={textos} feitos={feitos} />}
      <div className={'jpidi pr-local' + (emPe ? ' em-pe' : '') + (feitos.length ? '' : ' so')}>
        <div className="jpcine">{pronto ? <PlayerFinal legendas /> : <Ola ids={sel.length ? sel : IDIOMAS.slice(0, IDIOMAS_FRENTE).map((x) => x.id)} voz={modo === 'voz'} indo={indo} emPe={emPe} />}</div>
        {feitos.length > 0 && (
          <ul className="lgprontos jplinguas" aria-label="Idiomas prontos">
            {feitos.map((x) => (
              <Linha key={x.id + x.voz} x={x} corrigindo={!!aberto && eEle(x)} corrigir={() => corrigir(x)} />
            ))}
            {trads > 1 && (
              <li className="lgtodas">
                <button type="button" className="mebt" title="Todas as legendas traduzidas, em .srt e em .vtt" onClick={baixarTraducoes}>
                  Baixar as {trads} legendas (.zip)
                </button>
              </li>
            )}
          </ul>
        )}
      </div>
    </>
  )
}
