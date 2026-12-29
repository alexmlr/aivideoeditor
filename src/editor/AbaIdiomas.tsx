// "Prepare a publicação" → Outros idiomas: só a legenda traduzida, ou também a voz da pessoa falando o outro idioma. À direita, o próprio vídeo: antes,
// com um "olá" em cada idioma; depois, tocando no idioma escolhido, com os arquivos prontos embaixo.
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { create } from 'zustand'
import type { AlvoDub } from '../core/dublagem'
import { useAbaPublicar, fecharPublicar } from './abaPublicar'
import { useTrechos } from './agora'
import { Bandeira } from './Bandeira'
import { BotaoIA } from './BotaoIA'
import { Traco } from './ControleVoz'
import { CustoEstimado } from './CustoEstimado'
import { alvosAgora, dublagem, faltaDublar, tirarDublagem, useDublagens } from './dubEstado'
import { dublar, pararDublagem, useDublar } from './dublagem'
import { estimarDublagem, estimarTraducao, somar } from './estimativaIA'
import { exportando, exportarTudo, useExporta } from './exportaEstado'
import { IconeLixeira } from './IconeLixeira'
import { mudarLegendas, useLegendas } from './legendas'
import { baixarLegendas, baixarTraducoes } from './legendasArquivo'
import { faltaTraduzir, traduzir, useLegIA } from './legendasIA'
import { baseDaTraducao, IDIOMAS, IDIOMAS_FRENTE, idiomaDe, quantasVelhas, tirarTraducao, useTraducoes, type BaseTrad } from './legendasIdiomas'
import { modoLegendaAgora } from './modoLegenda'
import { destinoAgora } from './ondeSalvar'
import { autorizar, useAutorizo } from './palavraIA'
import { Escolhas, Grupo } from './PecasPublicar'
import { PlayerFinal } from './PlayerFinal'
import { useQuadroGrande } from './quadroGrande'
import { ehVertical } from './store'
import { pausarVideo, tocarVideo, useVideoTocando } from './videoTocando'

const TOCAR = 'M8.5 5.8v12.4L18.5 12z'
const PAUSAR = 'M8.5 6.5v11M15.5 6.5v11'
const OLHO = 'M2.5 12S6 5.5 12 5.5s9.5 6.5 9.5 6.5S18 18.5 12 18.5 2.5 12 2.5 12zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'
const EXPORTAR = 'M12 15V4.5M7.7 8.7L12 4.4l4.3 4.3M4.5 14v3.5A2.5 2.5 0 0 0 7 20h10a2.5 2.5 0 0 0 2.5-2.5V14'
const MAIS = 'M12 5.5v13M5.5 12h13'
const MENOS = 'M5.5 12h13'

type Modo = 'legenda' | 'voz'
/** (guardado fora da aba: ir a outra e voltar não perde a escolha) */
const useModo = create<{ modo: Modo; mais: boolean }>(() => ({ modo: 'legenda', mais: false }))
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

/** O que está pronto, o que mudou desde então e o que está sendo feito, dos dois jeitos. */
interface Feito {
  id: string
  voz: boolean
  /** As falas (ou legendas) que mudaram depois. */
  velhas: number
  indo?: number
  erro?: string
}
function useFeitos(base: BaseTrad[], alvos: AlvoDub[]): Feito[] {
  const dubs = useDublagens((s) => s.lista)
  const trads = useTraducoes((s) => s.lista)
  const dub = useDublar()
  const traduzindo = useLegIA((s) => s.indo?.fn === 'traduzir')
  const idiomas = useLegIA((s) => s.idiomas)
  return useMemo(() => {
    const ordem = (x: Feito) => IDIOMAS.findIndex((y) => y.id === x.id)
    const juntar = (voz: boolean, prontos: { id: string; velhas: number }[], andando: Record<string, { pct: number; erro?: string }>, rodando: boolean): Feito[] => [
      ...prontos.map((x) => ({ ...x, voz, indo: rodando && andando[x.id]?.pct < 1 ? andando[x.id].pct : undefined, erro: andando[x.id]?.erro })),
      ...Object.entries(andando).flatMap(([id, x]) => (prontos.some((p) => p.id === id) || !(rodando || x.erro) ? [] : [{ id, voz, velhas: 0, indo: x.erro ? undefined : x.pct, erro: x.erro }])),
    ].sort((a, b) => ordem(a) - ordem(b))
    return [
      ...juntar(true, dubs.map((d) => ({ id: d.id, velhas: faltaDublar(d.id, alvos).length })), dub.idiomas, !!dub.indo),
      ...juntar(false, trads.map((t) => ({ id: t.id, velhas: quantasVelhas(base, t) })), idiomas, traduzindo),
    ]
  }, [dubs, trads, dub, idiomas, traduzindo, base, alvos])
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

function Lado({ base, alvos, feitos }: { base: BaseTrad[]; alvos: AlvoDub[]; feitos: Feito[] }) {
  const { modo, mais } = useModo()
  const { sel, indo: leg, erro: erroLeg } = useLegIA()
  const dub = useDublar()
  const autorizo = useAutorizo((s) => s.ok)
  const voz = modo === 'voz'
  const pct = voz ? (dub.indo?.pct ?? null) : leg?.fn === 'traduzir' ? leg.pct : null
  const ocupada = !!dub.indo || !!leg
  const erro = voz ? dub.erro : erroLeg?.fn === 'traduzir' ? erroLeg.txt : ''

  // para escolher: os que ainda não foram feitos deste jeito. Os mais pedidos na frente, com os que a pessoa marcou
  const daqui = feitos.filter((x) => x.voz === voz && (!x.erro || x.velhas))
  const resta = IDIOMAS.filter((x) => !daqui.some((y) => y.id === x.id))
  const vistos = mais ? resta : resta.filter((x) => IDIOMAS.indexOf(x) < IDIOMAS_FRENTE || sel.includes(x.id))
  const marcar = (id: string) => useLegIA.setState((s) => ({ sel: s.sel.includes(id) ? s.sel.filter((x) => x !== id) : [...s.sel, id] }))
  // (um já pronto só conta quando algo mudou nele)
  const quais = sel.filter((id) => resta.some((x) => x.id === id) || daqui.some((x) => x.id === id && x.velhas))
  const n = quais.length

  const est = useMemo(() => {
    if (!base.length) return null
    const um = (id: string | null) => {
      const em = id ? ' em ' + idiomaDe(id).n.toLowerCase() : ''
      if (!voz) {
        const l = id ? faltaTraduzir(base, id) : base
        return [{ nome: 'Legenda' + em + ' (Claude)', usd: estimarTraducao(emLetras(l), l.length) }]
      }
      const l = id ? faltaDublar(id, alvos) : alvos
      const c = estimarDublagem(emLetras(l), l.length)
      return [{ nome: 'Falas' + em + ' (Claude)', usd: c.texto }, { nome: 'Voz' + em + ' (ElevenLabs)', usd: c.voz }]
    }
    return somar(...(n ? quais : [null]).flatMap(um))
    // (o que já foi feito muda o que falta)
  }, [base, alvos, voz, quais.join(), feitos]) // eslint-disable-line react-hooks/exhaustive-deps

  const fazer = async () => {
    if (!voz) return void traduzir(quais)
    await dublar(quais)
    useLegIA.setState((s) => ({ sel: s.sel.filter((id) => !quais.includes(id) || faltaDublar(id).length > 0) }))
    // a primeira que ficou pronta já fica escolhida no tocador, se a pessoa ainda está aqui
    const nova = quais.find((id) => dublagem(id))
    if (nova && useAbaPublicar.getState().aba === 'idiomas') useDublagens.setState({ ouvir: nova })
  }
  const soMudou = n > 0 && quais.every((id) => daqui.some((x) => x.id === id))
  const nome = pct != null ? (voz ? 'Dublando… ' : 'Traduzindo… ') + Math.round(pct * 100) + '%' : !n ? 'Escolha os idiomas' : (soMudou ? 'Atualizar ' : voz ? 'Dublar em ' : 'Traduzir ') + plural(n, 'idioma', 'idiomas') + ' com Zivo IA'
  return (
    <Escolhas
      className="jpidiomas"
      pe={
        <>
          {voz && pct == null && (
            <label className="vzautorizo">
              <input type="checkbox" checked={autorizo} onChange={(e) => autorizar(e.target.checked)} />
              <span>A voz é minha ou tenho autorização. A IA recebe até 1 minuto dela e apaga no fim.</span>
            </label>
          )}
          <BotaoIA pct={pct} off={!n || ocupada || (voz && !autorizo)} aoClicar={() => void fazer()}>
            {nome}
          </BotaoIA>
          {erro && pct == null && (
            <p className="vzerro" role="alert">
              {erro}
            </p>
          )}
          {voz && dub.indo ? (
            <p className="jpnota">
              {dub.indo.txt}{' '}
              <button type="button" className="vzlink" onClick={pararDublagem}>
                Parar
              </button>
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
      <Grupo nome="Idiomas" nota={n ? plural(n, 'escolhido', 'escolhidos') : 'Um ou vários'}>
        <div className={'lgidiomas' + (mais ? ' todos' : '')} role="group" aria-label="Idiomas">
          {vistos.map((x) => (
            <button key={x.id} type="button" aria-pressed={sel.includes(x.id)} title={x.tipo === 'direita' ? x.n + ' (a legenda sai só em arquivo)' : x.n} onClick={() => marcar(x.id)}>
              <Bandeira id={x.id} />
              <span>{x.n}</span>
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
/** Um quadro do vídeo com o "olá" de cada idioma, na legenda (e na voz). */
function Ola({ ids, voz, indo, emPe }: { ids: string[]; voz: boolean; indo: boolean; emPe: boolean }) {
  const quadro = useQuadroGrande()
  const id = ids[useGiro(ids.length)] ?? 'en'
  return (
    <figure className={'jpola' + (emPe ? ' em-pe' : '') + (indo ? ' indo' : '') + (voz ? ' voz' : '')} aria-hidden="true">
      {quadro && <img src={quadro} alt="" />}
      <span key={id}>
        <Bandeira id={id} />
        {idiomaDe(id).n}
      </span>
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

/** Um idioma pronto: ver ou ouvir no vídeo, baixar a legenda, exportar o vídeo e tirar. */
function Linha({ x }: { x: Feito }) {
  const { id, voz, velhas, indo, erro } = x
  const { n, tipo } = idiomaDe(id)
  const ouvindo = useDublagens((s) => s.ouvir)
  const vendo = useTraducoes((s) => s.noVideo)
  const leg = useLegendas((s) => s.on)
  const marcado = useLegIA((s) => s.sel.includes(id))
  const saindo = useExporta(exportando)
  const toca = useVideoTocando((s) => s.toca)
  const nele = voz ? ouvindo === id : !ouvindo && vendo === id && leg
  const tem = voz ? !!dublagem(id) : useTraducoes.getState().lista.some((t) => t.id === id)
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
    mudarLegendas({ on: true })
    if (!toca) tocarVideo()
  }
  const em = n.toLowerCase()
  const rolando = voz && nele && toca
  return (
    <li className={(indo != null ? 'indo pr-api' : erro ? 'falhou' : nele ? 'nele' : '') || undefined} title={erro}>
      {indo != null && <i className="vzenche" style={{ width: indo * 100 + '%' }} aria-hidden="true" />}
      <Bandeira id={id} />
      <span>
        <b>{n}</b>
        {velhas > 0 && indo == null && tem ? (
          <button
            type="button"
            className="lgmudou"
            aria-pressed={marcado}
            title={'O roteiro mudou depois. Marque para refazer só o que mudou'}
            onClick={() => {
              useModo.setState({ modo: voz ? 'voz' : 'legenda' })
              useLegIA.setState((s) => ({ sel: marcado ? s.sel.filter((y) => y !== id) : [...s.sel, id] }))
            }}
          >
            {marcado ? 'vai atualizar' : voz ? plural(velhas, 'fala mudou', 'falas mudaram') : plural(velhas, 'legenda mudou', 'legendas mudaram')}
          </button>
        ) : (
          <small>{voz ? 'Voz e legenda' : 'Legenda'}</small>
        )}
      </span>
      {indo != null || !tem ? (
        <em>{erro ? 'Não deu certo' : Math.round((indo ?? 0) * 100) + '%'}</em>
      ) : (
        <>
          {(voz || tipo !== 'direita') && (
            <button type="button" className="mebt jpver1" aria-pressed={nele} title={rolando ? 'Pausar' : voz ? 'Ouvir o vídeo em ' + em : nele ? 'Voltar à legenda do idioma falado' : 'Mostrar no vídeo a legenda em ' + em} onClick={mostrar}>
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
          <button type="button" className="lgx" aria-label={'Tirar ' + (voz ? 'a voz' : 'a legenda') + ' em ' + em} title="Tirar" onClick={() => (voz ? tirarDublagem : tirarTraducao)(id)}>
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
  const feitos = useFeitos(base, alvos)
  const { modo } = useModo()
  const sel = useLegIA((s) => s.sel)
  const trads = useTraducoes((s) => s.lista.length)
  const indo = feitos.some((x) => x.indo != null)
  const pronto = feitos.some((x) => (x.voz ? !!dublagem(x.id) : true) && x.indo == null && !x.erro)
  const emPe = ehVertical(fontes)
  return (
    <>
      <Lado base={base} alvos={alvos} feitos={feitos} />
      <div className={'jpidi pr-local' + (emPe ? ' em-pe' : '') + (feitos.length ? '' : ' so')}>
        <div className="jpcine">{pronto ? <PlayerFinal legendas /> : <Ola ids={sel.length ? sel : IDIOMAS.slice(0, IDIOMAS_FRENTE).map((x) => x.id)} voz={modo === 'voz'} indo={indo} emPe={emPe} />}</div>
        {feitos.length > 0 && (
          <ul className="lgprontos jplinguas" aria-label="Idiomas prontos">
            {feitos.map((x) => (
              <Linha key={x.id + x.voz} x={x} />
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
