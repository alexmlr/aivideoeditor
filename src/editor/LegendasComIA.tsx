// Legendas Animadas → "Com Zivo IA": revisar os nomes, traduzir, refazer as quebras de linha e destacar palavras. No alto, um botão para
// cada função; no meio, as opções dela ou o que ela achou; preso embaixo, o botão que chama a IA, com o custo. Quem pede é legendasIA.ts.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { agruparPropostas, falasTexto, temDestaques, temQuebras, type TipoCorrecao } from '../core/legendasIA'
import { useTrechos } from './agora'
import { Bandeira } from './Bandeira'
import { BotaoIA, BotaoLocal } from './BotaoIA'
import { Cena } from './CenaIA'
import { CENAS_LEGENDA } from './CenasLegenda'
import { Traco } from './ControleVoz'
import { CustoEstimado } from './CustoEstimado'
import { estimarDestaques, estimarQuebra, estimarRevisao, estimarTraducao, somar, type Estimativa } from './estimativaIA'
import { IconeLixeira } from './IconeLixeira'
import { irParaFala } from './irFala'
import { mudarLegendas, useLegendas } from './legendas'
import { baixarLegendas, baixarTraducoes } from './legendasArquivo'
import { aplicarRevisao, destacar, faltaTraduzir, JEITOS, largarRevisao, olharLegIA, quebrarLinhas, revisar, traduzir, useLegIA, voltarDestaques, voltarQuebra, type FnLeg, type Jeito } from './legendasIA'
import { baseDaTraducao, IDIOMAS, IDIOMAS_FRENTE, idiomaDe, quantasVelhas, tirarTraducao, useTraducoes } from './legendasIdiomas'
import { useEditor } from './store'
import { semMovimento } from './preferencias'
import './legendasComIA.css'

const IC_CERTO = 'M5 12.5l4.5 4.5L19 7.5'
const IC_OLHO = 'M2.5 12S6 5.5 12 5.5s9.5 6.5 9.5 6.5S18 18.5 12 18.5 2.5 12 2.5 12zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'
const IC_BAIXA = 'M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19h14'
const IC_SETA = 'M5 12h13M13 7l5 5-5 5'
const IC_MAIS = 'M12 5.5v13M5.5 12h13'

const FUNCOES: { id: FnLeg; n: string; curto: string; d: string }[] = [
  { id: 'revisar', n: 'Revisar nomes', curto: 'Nomes', d: 'M5 4h10l4 4v12H5zM8.5 13l2.5 2.5 4.5-5' },
  { id: 'traduzir', n: 'Traduzir', curto: 'Idiomas', d: 'M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0zM3.5 12h17M12 3.5c2.5 2.6 3.5 5.4 3.5 8.5s-1 5.9-3.5 8.5c-2.5-2.6-3.5-5.4-3.5-8.5s1-5.9 3.5-8.5z' },
  { id: 'quebrar', n: 'Quebra de linha', curto: 'Quebra', d: 'M4 7h16M4 12h10M4 17h7M17 12v5h-3M15.5 15.5L14 17l1.5 1.5' },
  { id: 'destacar', n: 'Destaques', curto: 'Destaques', d: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4M15 20h5' },
]

/** O nome inteiro e, na coluna estreita, o curto. */
const Nome = ({ n, curto }: { n: string; curto: string }) =>
  n === curto ? (
    <span>{n}</span>
  ) : (
    <>
      <span className="lglongo">{n}</span>
      <span className="lgcurto" aria-hidden="true">
        {curto}
      </span>
    </>
  )
const Titulo = ({ children, nota }: { children: ReactNode; nota?: ReactNode }) => (
  <h3 className="lgtit">
    {children}
    {nota && <small>{nota}</small>}
  </h3>
)

export function LegendasComIA() {
  const fn = useLegIA((s) => s.fn)
  const erro = useLegIA((s) => (s.erro?.fn === s.fn ? s.erro.txt : ''))
  const { items } = useTrechos()
  const prontos = useTraducoes((s) => s.lista.length)
  useEffect(() => {
    olharLegIA(true)
    return () => olharLegIA(false)
  }, [])
  // o que já está valendo na legenda ganha um ponto aceso
  const vale: Record<FnLeg, boolean> = { revisar: false, traduzir: prontos > 0, quebrar: useMemo(() => temQuebras(items), [items]), destacar: useMemo(() => temDestaques(items), [items]) }
  const { Corpo, Pe } = PARTES[fn]
  return (
    <>
      <div className={'merol mia lgia pr-api ' + fn}>
        <div className="mebrevebts lgfns" role="group" aria-label="O que a Zivo IA faz nas legendas">
          {FUNCOES.map((f) => (
            <button key={f.id} type="button" aria-pressed={f.id === fn} title={f.n} onClick={() => useLegIA.setState({ fn: f.id })}>
              <Traco d={f.d} />
              <Nome n={f.n} curto={f.curto} />
              {vale[f.id] && <i title="Já está na legenda" />}
            </button>
          ))}
        </div>
        <div className="lgcorpo" key={fn}>
          <Corpo />
          {erro && (
            <p className="miaerro" role="alert">
              {erro}
            </p>
          )}
        </div>
      </div>
      <footer className="miape pr-api">
        <Pe />
      </footer>
    </>
  )
}

/** As falas que vão para a IA: quantas são e o tamanho delas, para o custo. */
function useFalas() {
  const { items } = useTrechos()
  return useMemo(() => {
    const l = falasTexto(items)
    return { n: l.length, letras: l.reduce((a, f) => a + f.t.length, 0) }
  }, [items])
}

/** O botão que chama a IA, com o andamento dela e, embaixo, o custo. */
function Pedir({ fn, off, dica, indo, est, custo = 'Custo estimado', aoClicar, children }: { fn: FnLeg; off?: boolean; dica?: string; indo: string; est: Estimativa | null; custo?: string; aoClicar: () => void; children: ReactNode }) {
  const rodando = useLegIA((s) => s.indo)
  const pct = rodando?.fn === fn ? rodando.pct : null
  return (
    <div className="vzacao" title={rodando && pct == null ? 'Espere a Zivo IA terminar o que está fazendo nas legendas' : dica}>
      <BotaoIA pct={pct} off={off || !!rodando} aoClicar={aoClicar}>
        {pct != null ? indo + '… ' + Math.round(pct * 100) + '%' : children}
      </BotaoIA>
      {pct == null && <CustoEstimado est={est} rotulo={custo} />}
    </div>
  )
}

/** O que a função acabou de fazer (ou o que já vale), com a volta. */
function Feito({ children, voltar, rotulo, dica }: { children: ReactNode; voltar?: () => void; rotulo?: [longo: string, curto: string]; dica?: string }) {
  const on = useLegendas((s) => s.on)
  return (
    <div className="lgfeito" role="status">
      <Traco d={IC_CERTO} />
      <span title={dica}>{children}</span>
      {!on && (
        <button type="button" onClick={() => mudarLegendas({ on: true })}>
          Ver no vídeo
        </button>
      )}
      {voltar && rotulo && (
        <button type="button" title={rotulo[0]} onClick={voltar}>
          <Nome n={rotulo[0]} curto={rotulo[1]} />
        </button>
      )}
    </div>
  )
}
const semFalas = 'O roteiro ainda não tem falas'
const SO_TEXTO = 'Vai para a Zivo IA só o texto do roteiro. O vídeo não é enviado.'

// ---------- revisar ----------
const TIPOS: { id: TipoCorrecao; n: string; curto: string }[] = [
  { id: 'nome', n: 'Nomes e marcas', curto: 'Nomes' },
  { id: 'termo', n: 'Siglas e termos', curto: 'Termos' },
  { id: 'pontuacao', n: 'Pontuação', curto: 'Pontuação' },
]

function Revisar() {
  const { tipos, certos, propostas, feito, indo } = useLegIA()
  const falas = useFalas()
  if (propostas?.length) return <Correcoes />
  const parado = indo?.fn === 'revisar'
  return (
    <>
      <Titulo nota={falas.n > 0 && falas.n + (falas.n === 1 ? ' fala' : ' falas')}>Revisar nomes e termos</Titulo>
      {feito?.fn === 'revisar' ? (
        <Feito dica="Ctrl+Z desfaz">{feito.txt}</Feito>
      ) : (
        propostas && <Feito>Nada para corrigir: os nomes e os termos estão certos</Feito>
      )}
      <div className="lgtipos" role="group" aria-label="O que corrigir">
        {TIPOS.map((t) => (
          <button key={t.id} type="button" aria-pressed={tipos[t.id]} disabled={parado} onClick={() => useLegIA.setState((s) => ({ tipos: { ...s.tipos, [t.id]: !s.tipos[t.id] } }))}>
            <Traco d={IC_CERTO} />
            <Nome n={t.n} curto={t.curto} />
          </button>
        ))}
      </div>
      <label className="mecampo" title="Opcional: a Zivo IA usa estes nomes exatamente como você escrever">
        <span>Nomes que você já sabe<i className="lgopc"> (opcional)</i></span>
        <input type="text" value={certos} maxLength={400} disabled={parado} placeholder="Ana Beatriz, WhatsApp, LGPD…" onChange={(e) => useLegIA.setState({ certos: e.target.value })} />
      </label>
      <div className="lgcena">
        <Cena k="revisar" indo={parado}>
          {CENAS_LEGENDA.revisar}
        </Cena>
      </div>
    </>
  )
}
function PeRevisar() {
  const { tipos, propostas, fora } = useLegIA()
  const falas = useFalas()
  const est = useMemo(() => (falas.n ? somar({ nome: 'Revisão das legendas (Claude)', usd: estimarRevisao(falas.letras, falas.n) }) : null), [falas])
  if (propostas?.length) {
    const n = propostas.length - fora.length
    return (
      <div className="vzacao pr-local">
        <BotaoLocal d={IC_CERTO} pct={null} off={!n} aoClicar={aplicarRevisao}>
          {n ? 'Aplicar ' + n + (n === 1 ? ' correção' : ' correções') : 'Nenhuma marcada'}
        </BotaoLocal>
        <button type="button" className="miaso" onClick={largarRevisao}>
          Descartar todas
        </button>
      </div>
    )
  }
  const nenhum = !TIPOS.some((t) => tipos[t.id])
  return (
    <Pedir fn="revisar" off={!falas.n || nenhum} dica={!falas.n ? semFalas : nenhum ? 'Escolha o que corrigir' : SO_TEXTO} indo="Revisando" est={est} aoClicar={() => void revisar()}>
      Revisar com Zivo IA
    </Pedir>
  )
}

/** O que a IA quer corrigir, por tipo: cada linha entra ou não, e clicar nela leva à fala (de novo: à próxima vez que aparece). */
function Correcoes() {
  const propostas = useLegIA((s) => s.propostas)!
  const fora = useLegIA((s) => s.fora)
  const grupos = useMemo(() => agruparPropostas(propostas), [propostas])
  const uids = useMemo(() => new Map(propostas.map((p) => [p.id, p.uid])), [propostas])
  const vista = useRef(new Map<string, number>())
  const por = (ids: string[], dentro: boolean) => useLegIA.setState((s) => ({ fora: dentro ? s.fora.filter((x) => !ids.includes(x)) : [...new Set([...s.fora, ...ids])] }))
  const ir = (g: { ids: string[] }) => {
    const k = vista.current.get(g.ids[0]) ?? 0
    vista.current.set(g.ids[0], k + 1)
    const uid = uids.get(g.ids[k % g.ids.length])
    const i = useEditor.getState().items.findIndex((x) => x.uid === uid)
    if (i >= 0) irParaFala(i)
  }
  return (
    <div className="lgcorr">
      {TIPOS.map((t) => {
        const gs = grupos.filter((g) => g.tipo === t.id)
        if (!gs.length) return null
        const ids = gs.flatMap((g) => g.ids)
        const dentro = ids.filter((id) => !fora.includes(id)).length
        return (
          <section key={t.id} aria-label={t.n}>
            <button type="button" className="lggrupo" role="checkbox" aria-checked={dentro === ids.length ? true : dentro ? 'mixed' : false} title={dentro === ids.length ? 'Desmarcar todas' : 'Marcar todas'} onClick={() => por(ids, dentro < ids.length)}>
              <i>
                <Traco d={dentro && dentro < ids.length ? 'M6 12h12' : IC_CERTO} />
              </i>
              <b>{t.n}</b>
              <small>{ids.length}</small>
            </button>
            <ul>
              {gs.map((g) => {
                const on = g.ids.some((id) => !fora.includes(id))
                return (
                  <li key={g.ids[0]} className={on ? undefined : 'fora'}>
                    <button type="button" className="lgmarca" role="checkbox" aria-checked={on} aria-label={g.de + ' vira ' + g.para} onClick={() => por(g.ids, !on)}>
                      <i>
                        <Traco d={IC_CERTO} />
                      </i>
                    </button>
                    <button type="button" className="lgir" title={g.ids.length > 1 ? 'Ir até a fala (de novo: a próxima das ' + g.ids.length + ')' : 'Ir até a fala'} onClick={() => ir(g)}>
                      <del>{g.de}</del>
                      <Traco d={IC_SETA} />
                      <b>{g.para}</b>
                      {g.ids.length > 1 && <small>{g.ids.length}×</small>}
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

// ---------- traduzir ----------
/** As legendas que vão para a tradução, as traduções prontas e quantas legendas mudaram desde cada uma. */
function useBase() {
  const { items, fontes } = useTrechos()
  const lista = useTraducoes((s) => s.lista)
  const base = useMemo(() => baseDaTraducao(items, fontes), [items, fontes])
  const velhas = useMemo(() => new Map(lista.map((t) => [t.id, quantasVelhas(base, t)])), [base, lista])
  return { base, lista, velhas }
}
function Traduzir() {
  const { sel, indo, idiomas } = useLegIA()
  const { lista, velhas } = useBase()
  const [mais, setMais] = useState(false)
  const parado = indo?.fn === 'traduzir'
  // para escolher: os que ainda não foram feitos. Os oito mais pedidos na frente, com os que a pessoa marcou
  const resta = IDIOMAS.filter((x) => !velhas.has(x.id) && !(parado && idiomas[x.id]))
  const frente = new Set(IDIOMAS.slice(0, IDIOMAS_FRENTE).map((x) => x.id))
  const vistos = mais ? resta : resta.filter((x) => frente.has(x.id) || sel.includes(x.id))
  const marcar = (id: string) => useLegIA.setState((s) => ({ sel: s.sel.includes(id) ? s.sel.filter((x) => x !== id) : [...s.sel, id] }))
  const n = sel.length
  const andando = Object.entries(idiomas).filter(([id]) => !velhas.has(id))
  return (
    <>
      <Titulo nota={parado ? null : n ? n + (n === 1 ? ' escolhido' : ' escolhidos') : lista.length ? null : 'Um ou vários'}>Traduzir para outros idiomas</Titulo>
      {(lista.length > 0 || andando.length > 0) && (
        <ul className="lgprontos" aria-label="Legendas traduzidas">
          {lista.map((t) => (
            <Pronto key={t.id} id={t.id} velhas={velhas.get(t.id) ?? 0} marcado={sel.includes(t.id)} marcar={marcar} indo={parado ? idiomas[t.id]?.pct : undefined} />
          ))}
          {andando.map(([id, x]) => (
            <li key={id} className={x.erro ? 'falhou' : 'indo'} title={x.erro}>
              {!x.erro && <i className="vzenche" style={{ width: x.pct * 100 + '%' }} aria-hidden="true" />}
              <Bandeira id={id} />
              <span>
                <b>{idiomaDe(id).n}</b>
              </span>
              <small>{x.erro ? 'não deu certo' : Math.round(x.pct * 100) + '%'}</small>
            </li>
          ))}
          {lista.length > 1 && (
            <li className="lgtodas">
              <button type="button" className="mebt" title="Todos os idiomas, em .srt e em .vtt" onClick={baixarTraducoes}>
                <Traco d={IC_BAIXA} />
                <span>Baixar os {lista.length} idiomas (.zip)</span>
              </button>
            </li>
          )}
        </ul>
      )}
      {!parado && (
        <div className={'lgidiomas' + (mais ? ' todos' : '')} role="group" aria-label="Idiomas">
          {vistos.map((x) => (
            <button key={x.id} type="button" aria-pressed={sel.includes(x.id)} title={x.tipo === 'direita' ? x.n + ' (só em arquivo)' : x.n} onClick={() => marcar(x.id)}>
              <Bandeira id={x.id} />
              <span>{x.n}</span>
            </button>
          ))}
          {vistos.length < resta.length ? (
            <button type="button" className="lgmais" aria-label={'Mais ' + (resta.length - vistos.length) + ' idiomas'} title={'Mais ' + (resta.length - vistos.length) + ' idiomas'} onClick={() => setMais(true)}>
              <Traco d={IC_MAIS} />
              <span>
                Mais<i> idiomas</i>
              </span>
            </button>
          ) : (
            mais && (
              <button type="button" className="lgmais" onClick={() => setMais(false)}>
                <Traco d="M5.5 12h13" />
                <span>
                  Menos<i> idiomas</i>
                </span>
              </button>
            )
          )}
        </div>
      )}
      {!lista.length && !mais && (
        <div className="lgcena">
          <Cena k="idiomas" indo={parado}>
            {CENAS_LEGENDA.idiomas}
          </Cena>
        </div>
      )}
    </>
  )
}
function PeTraduzir() {
  const sel = useLegIA((s) => s.sel)
  const { base, lista, velhas } = useBase()
  // o custo do que está marcado (num idioma já feito, só o que mudou) ou, sem nada marcado, o de cada idioma
  const est = useMemo(() => {
    const custo = (l: { o: string }[]) => estimarTraducao(l.reduce((a, b) => a + b.o.length, 0), l.length)
    if (!base.length) return null
    return sel.length ? somar(...sel.map((id) => ({ nome: 'Legenda em ' + idiomaDe(id).n.toLowerCase() + ' (Claude)', usd: custo(faltaTraduzir(base, id)) }))) : somar({ nome: 'Legenda num idioma (Claude)', usd: custo(base) })
    // (a lista muda o que falta traduzir)
  }, [base, sel, lista]) // eslint-disable-line react-hooks/exhaustive-deps
  const n = sel.length
  const soMudou = n > 0 && sel.every((id) => velhas.has(id))
  return (
    <Pedir fn="traduzir" off={!base.length || !n} dica={!base.length ? semFalas : n ? SO_TEXTO : 'Escolha um ou mais idiomas'} indo="Traduzindo" est={est} custo={n ? undefined : 'Cada idioma'} aoClicar={() => void traduzir()}>
      {n ? (soMudou ? 'Atualizar ' : 'Traduzir ') + n + (n === 1 ? ' idioma' : ' idiomas') + ' com Zivo IA' : 'Escolha os idiomas'}
    </Pedir>
  )
}

/** Um idioma pronto: ver no vídeo, baixar, refazer o que mudou e tirar. */
function Pronto({ id, velhas, marcado, marcar, indo }: { id: string; velhas: number; marcado: boolean; marcar: (id: string) => void; indo?: number }) {
  const x = idiomaDe(id)
  const vendo = useTraducoes((s) => s.noVideo === id)
  const on = useLegendas((s) => s.on)
  const nele = vendo && on
  return (
    <li className={(indo != null ? 'indo' : '') + (nele ? ' nele' : '')}>
      {indo != null && <i className="vzenche" style={{ width: indo * 100 + '%' }} aria-hidden="true" />}
      <Bandeira id={id} />
      <span>
        <b>{x.n}</b>
        {velhas > 0 && indo == null && (
          <button type="button" className="lgmudou" aria-pressed={marcado} title={(velhas === 1 ? '1 legenda mudou' : velhas + ' legendas mudaram') + ' desde a tradução. Marque para traduzir só ' + (velhas === 1 ? 'ela' : 'elas')} onClick={() => marcar(id)}>
            {marcado ? 'vai atualizar' : velhas + (velhas === 1 ? ' mudou' : ' mudaram')}
          </button>
        )}
      </span>
      {indo != null ? (
        <small>{Math.round(indo * 100)}%</small>
      ) : (
        <>
          {x.tipo !== 'direita' && (
            <button
              type="button"
              className="lgolho"
              aria-pressed={nele}
              aria-label={'Legenda em ' + x.n.toLowerCase() + ' no vídeo'}
              title={nele ? 'Voltar à legenda no idioma falado' : 'Mostrar esta legenda no vídeo'}
              onClick={() => {
                useTraducoes.setState({ noVideo: nele ? null : id })
                if (!nele) mudarLegendas({ on: true })
              }}
            >
              <Traco d={IC_OLHO} />
            </button>
          )}
          <button type="button" className="lgarq" title={'Baixar em .srt (YouTube, Premiere e DaVinci)'} aria-label={'Baixar ' + x.n + ' em .srt'} onClick={() => baixarLegendas('srt', id)}>
            .srt
          </button>
          <button type="button" className="lgarq" title="Baixar em .vtt (sites)" aria-label={'Baixar ' + x.n + ' em .vtt'} onClick={() => baixarLegendas('vtt', id)}>
            .vtt
          </button>
          <button type="button" className="lgx" title="Tirar este idioma" aria-label={'Tirar ' + x.n} onClick={() => tirarTraducao(id)}>
            <IconeLixeira />
          </button>
        </>
      )}
    </li>
  )
}

// ---------- quebra de linha ----------
/** A mesma frase nos quatro jeitos: os blocos (e, em cada um, onde acaba cada linha), no tempo de quem fala. */
const FRASE = 'Luz boa muda tudo: grave perto da janela.'.split(' ')
/** O instante de cada palavra (depois de "tudo:" a pessoa respira). */
const BATIDA = [0, 1, 2, 3, 6, 7, 8, 9]
const FIM = 12
const DEMOS: Record<Jeito, number[][]> = { sentido: [[2, 4], [6, 8]], curtas: [[2], [4], [6], [8]], ritmo: [[4], [8]], cinema: [[4, 8]] }
function blocoAgora(j: Jeito, t: number): string[] {
  let de = 0
  let achado: string[] = []
  for (const linhas of DEMOS[j]) {
    const fim = linhas[linhas.length - 1]
    // (no ritmo da fala, a legenda sai na pausa)
    if (t >= BATIDA[de] && (j !== 'ritmo' || t <= BATIDA[fim - 1] + 1)) {
      let a = de
      achado = linhas.map((b) => {
        const s = FRASE.slice(a, b).join(' ')
        a = b
        return s
      })
    } else if (t >= BATIDA[de]) achado = []
    de = fim
  }
  return achado
}

function Quebrar() {
  const { jeito, feito, indo } = useLegIA()
  const { items } = useTrechos()
  const tem = useMemo(() => temQuebras(items), [items])
  const porPalavra = useLegendas((s) => s.estilo === 'palavra')
  const [t, setT] = useState(FIM - 1)
  useEffect(() => {
    if (semMovimento()) return
    const id = setInterval(() => setT((x) => (x + 1) % FIM), 300)
    return () => clearInterval(id)
  }, [])
  const parado = indo?.fn === 'quebrar'
  return (
    <>
      <Titulo
        nota={
          porPalavra && (
            <span className="lgso" title="No estilo Palavra a palavra, cada palavra entra sozinha no vídeo. A quebra vale para o arquivo da legenda.">
              <Nome n="Vale só para o arquivo" curto="Só no arquivo" />
            </span>
          )
        }
      >
        Como quebrar as legendas
      </Titulo>
      {tem && (
        <Feito voltar={parado ? undefined : voltarQuebra} rotulo={['Voltar à automática', 'Voltar']} dica="Ctrl+Z também desfaz">
          {feito?.fn === 'quebrar' ? feito.txt : 'Quebras feitas pela Zivo IA'}
        </Feito>
      )}
      <div className="lgjeitos" role="radiogroup" aria-label="Jeito de quebrar">
        {JEITOS.map((j) => (
          <button key={j.id} type="button" role="radio" aria-checked={jeito === j.id} disabled={parado} title={j.d} onClick={() => useLegIA.setState({ jeito: j.id })}>
            <span className={'lgtela ' + j.id} aria-hidden="true">
              {blocoAgora(j.id, t).map((l) => (
                <em key={l}>{l}</em>
              ))}
            </span>
            <b>{j.n}</b>
            <small>{j.d}</small>
          </button>
        ))}
      </div>
    </>
  )
}
function PeQuebrar() {
  const falas = useFalas()
  const est = useMemo(() => (falas.n ? somar({ nome: 'Quebra de linha (Claude)', usd: estimarQuebra(falas.letras, falas.n) }) : null), [falas])
  return (
    <Pedir fn="quebrar" off={!falas.n} dica={falas.n ? SO_TEXTO : semFalas} indo="Refazendo as quebras" est={est} aoClicar={() => void quebrarLinhas()}>
      Quebra de linha com Zivo IA
    </Pedir>
  )
}

// ---------- destaques ----------
function Destacar() {
  const { chave, emojis, feito, indo } = useLegIA()
  const { items } = useTrechos()
  const tem = useMemo(() => temDestaques(items), [items])
  const ac = useLegendas((s) => s.ac)
  const parado = indo?.fn === 'destacar'
  const cartao = (k: 'chave' | 'emojis', on: boolean, n: string, d: string, tela: ReactNode) => (
    <button type="button" role="checkbox" aria-checked={on} disabled={parado} title={d} onClick={() => useLegIA.setState({ [k]: !on })}>
      <span className="lgtela" aria-hidden="true">
        <em>{tela}</em>
      </span>
      <b>{n}</b>
      <small>{d}</small>
      <i>
        <Traco d={IC_CERTO} />
      </i>
    </button>
  )
  return (
    <>
      <Titulo>Destacar na legenda</Titulo>
      {tem && (
        <Feito voltar={parado ? undefined : voltarDestaques} rotulo={['Tirar os destaques', 'Tirar']} dica="Ctrl+Z também desfaz">
          {feito?.fn === 'destacar' ? feito.txt : 'Com destaques'}
        </Feito>
      )}
      <div className="lgjeitos dois" role="group" aria-label="O que destacar" style={{ '--ac': ac } as CSSProperties}>
        {cartao(
          'chave',
          chave,
          'Palavras-chave',
          'As mais fortes na cor de destaque',
          <>
            Isso <mark>muda</mark> tudo
          </>,
        )}
        {cartao('emojis', emojis, 'Emojis', 'Só onde eles ajudam', <>Vamos crescer 🚀</>)}
      </div>
      <div className="lgcena">
        <Cena k="chave" indo={parado}>
          {CENAS_LEGENDA[chave || !emojis ? 'chave' : 'emojis']}
        </Cena>
      </div>
    </>
  )
}
function PeDestacar() {
  const falas = useFalas()
  const nada = useLegIA((s) => !s.chave && !s.emojis)
  const est = useMemo(() => (falas.n ? somar({ nome: 'Destaques da legenda (Claude)', usd: estimarDestaques(falas.letras, falas.n) }) : null), [falas])
  return (
    <Pedir fn="destacar" off={!falas.n || nada} dica={!falas.n ? semFalas : nada ? 'Escolha o que destacar' : SO_TEXTO} indo="Escolhendo os destaques" est={est} aoClicar={() => void destacar()}>
      Destacar com Zivo IA
    </Pedir>
  )
}

const PARTES: Record<FnLeg, { Corpo: () => ReactNode; Pe: () => ReactNode }> = {
  revisar: { Corpo: Revisar, Pe: PeRevisar },
  traduzir: { Corpo: Traduzir, Pe: PeTraduzir },
  quebrar: { Corpo: Quebrar, Pe: PeQuebrar },
  destacar: { Corpo: Destacar, Pe: PeDestacar },
}
