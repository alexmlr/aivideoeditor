// "Prepare a publicação" → Cortes para Reels e Shorts: a Zivo IA escolhe os melhores momentos e cada um vira um vídeo em pé. Antes, as escolhas e três
// telinhas com quadros do próprio vídeo; depois, a lista dos momentos, a prévia de verdade e o que dá para mudar em cada um.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { Clipe } from '../core/clipes'
import { pontoDe } from '../core/publicar'
import { useTrechos } from './agora'
import { assistir } from './BandejaDownloads'
import { BotaoIA, BotaoLocal } from './BotaoIA'
import { clipePronto, midiasDoClipe, type CenaPronta } from './cenaFinal'
import { acharMomentos, ajustarPonta, curtoDemais, DURACOES, larguraJanela, limitesAgora, marcarClipe, mudarClipe, quantosCabem, tirarClipe, useClipes } from './clipes'
import { Traco } from './ControleVoz'
import { CustoEstimado } from './CustoEstimado'
import { fraseFalta } from './downloads'
import { useDublagens } from './dubEstado'
import { exportando, exportarClipes, pararExportacao, useExporta } from './exportaEstado'
import { estimarCortes, somar } from './estimativaIA'
import { falasDaGravacao } from './falasVideo'
import { fmtPeso, relogio } from './formato'
import { escolherGrafico } from './graficosClipe'
import { graficosDe, GraficosDoClipe } from './GraficosDoClipe'
import { IconeIA } from './IconeIA'
import { IconeLixeira } from './IconeLixeira'
import { DemoLeg, useRelogioLeg } from './LegendasAnimadas'
import { useLegendas } from './legendas'
import { useTraducoes } from './legendasIdiomas'
import { Chave, Escolha } from './PecasMeio'
import { Escolhas, Grupo, OndeVai } from './PecasPublicar'
import { Tocador, type Comando, type Montada } from './PlayerFinal'
import { usePosters } from './postersClipes'
import { useRostos } from './rostos'
import { useEditor } from './store'

const CERTO = 'M6 12.5l4 4 8-9'
const TOCAR = 'M8.5 5.8v12.4L18.5 12z'
const EXPORTAR = 'M12 15V4.5M7.7 8.7L12 4.4l4.3 4.3M4.5 14v3.5A2.5 2.5 0 0 0 7 20h10a2.5 2.5 0 0 0 2.5-2.5V14'
const VOLTAR = 'M14.5 5.5L8 12l6.5 6.5'

/** O que vale para todos: a janela que segue o rosto, a legenda e a frase no alto. */
function Jeitos() {
  const { seguir, legendas, gancho } = useClipes()
  const { fontes } = useTrechos()
  const opcoes = [
    ...(larguraJanela(fontes) < 1 ? [{ k: 'seguir', on: seguir, n: 'Seguir o rosto', d: 'O enquadramento em pé acompanha quem fala' }] : []),
    { k: 'legendas', on: legendas, n: 'Legendas', d: 'No estilo escolhido em Legendas Animadas' },
    { k: 'gancho', on: gancho, n: 'Frase de impacto', d: 'Escrita no alto, nos primeiros segundos: é também a capa' },
  ]
  return (
    <div className="jpjeitos">
      {opcoes.map((o) => (
        <Chave key={o.k} on={o.on} mudar={(v) => useClipes.setState({ [o.k]: v })} rotulo={o.n + '. ' + o.d}>
          {o.n}
        </Chave>
      ))}
    </div>
  )
}

// ---------- antes: as escolhas ----------
/** As frases dos exemplos. */
const FRASES = ['Você faz isso errado', 'Ninguém te conta isso', 'Olha o que acontece']
function Exemplo({ i, foto, fala, k }: { i: number; foto?: string; fala: string; k: number }) {
  const { legendas, gancho, indo } = useClipes()
  const estilo = useLegendas((s) => s.estilo)
  return (
    <figure className={'jpcel c' + i + (foto ? '' : ' sem') + (indo != null ? ' procura' : '')}>
      {foto && <img src={foto} alt="" />}
      <b className={gancho ? undefined : 'fora'}>
        <span>{FRASES[i]}</span>
      </b>
      <div className={legendas && fala ? undefined : 'fora'}>{fala && <DemoLeg estilo={estilo} k={k} frase={fala} />}</div>
    </figure>
  )
}
function Exemplos() {
  const { items, fontes } = useTrechos()
  const k = useRelogioLeg()
  // três falas ao longo do vídeo: o quadro delas, já em pé, e as primeiras palavras
  const deles = useMemo(() => {
    const falas = falasDaGravacao().filter((f) => f.fim - f.ini > 1.2)
    return [0.5, 0.15, 0.85].flatMap((u) => {
      const f = falas[Math.min(falas.length - 1, Math.floor(u * falas.length))]
      return f ? [{ c: { id: 'ex' + u, de: pontoDe(fontes, f.T[0]), ate: pontoDe(fontes, f.T[1]), titulo: '', gancho: '', motivo: '', nota: 0 } as Clipe, fala: f.t.split(/\s+/).slice(0, 3).join(' ').replace(/[,;:]$/, '') }] : []
    })
    // (as falas moram no roteiro)
  }, [items, fontes]) // eslint-disable-line react-hooks/exhaustive-deps
  const fotos = usePosters(deles.map((x) => x.c))
  return (
    <section className="jpcels" aria-hidden="true">
      {[1, 0, 2].map((i) => (
        <Exemplo key={i} i={i} foto={fotos[i]} fala={deles[i]?.fala ?? ''} k={k} />
      ))}
    </section>
  )
}
/** De um até quantos couberem no vídeo: os botões, as setas, a régua ou o número digitado. */
function Quantos({ n, cabem }: { n: number; cabem: number }) {
  const [txt, setTxt] = useState<string | null>(null)
  const por = (v: number) => useClipes.setState({ quantos: Math.min(cabem, Math.max(1, Math.round(v))) })
  return (
    <div className="jpquantos" style={{ '--n': cabem > 1 ? (n - 1) / (cabem - 1) : 1 } as CSSProperties}>
      <button type="button" aria-label="Um vídeo a menos" disabled={n <= 1} onClick={() => por(n - 1)}>
        <Traco d="M6 12h12" />
      </button>
      <label>
        <input
          type="text"
          inputMode="numeric"
          aria-label="Quantos vídeos"
          value={txt ?? String(n)}
          onFocus={(e) => (setTxt(String(n)), e.currentTarget.select())}
          onChange={(e) => {
            const t = e.target.value.replace(/\D/g, '').slice(0, 3)
            setTxt(t)
            if (+t >= 1) por(+t)
          }}
          onBlur={() => setTxt(null)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault()
              setTxt(null)
              por(n + (e.key === 'ArrowUp' ? 1 : -1))
            }
          }}
        />
        <span>{n === 1 ? 'vídeo' : 'vídeos'}</span>
      </label>
      <button type="button" aria-label="Um vídeo a mais" disabled={n >= cabem} onClick={() => por(n + 1)}>
        <Traco d="M12 6v12M6 12h12" />
      </button>
      {cabem > 1 && <input type="range" aria-label="Quantos vídeos" min={1} max={cabem} value={n} onChange={(e) => por(+e.target.value)} />}
    </div>
  )
}
function Procurar() {
  const { dur, quantos: pedidos, procurar, indo, erro, lista } = useClipes()
  const { items, fontes } = useTrechos()
  const cabem = quantosCabem(dur)
  const quantos = Math.min(pedidos, cabem)
  const est = useMemo(() => {
    const falas = falasDaGravacao()
    return falas.length ? somar({ nome: 'Melhores momentos (Claude)', usd: estimarCortes(falas.reduce((a, f) => a + f.t.length, 0), falas.length, quantos) }) : null
  }, [items, fontes, quantos]) // eslint-disable-line react-hooks/exhaustive-deps
  const curto = curtoDemais()
  return (
    <>
      <Escolhas
        pe={
          <>
            <BotaoIA pct={indo} off={!est || curto || indo != null} aoClicar={() => void acharMomentos()}>
              {indo != null ? 'Procurando… ' + Math.round(indo * 100) + '%' : lista.length ? 'Achar outros com Zivo IA' : 'Achar momentos com Zivo IA'}
            </BotaoIA>
            {erro && indo == null && (
              <p className="vzerro" role="alert">
                {erro}
              </p>
            )}
            {curto ? <p className="jpnota">O vídeo é curto: ele já serve inteiro para os Reels e os Shorts.</p> : <CustoEstimado est={est} rotulo="Custo estimado" />}
          </>
        }
      >
        {lista.length > 0 && (
          <button type="button" className="vzlink jpvolta" onClick={() => useClipes.setState({ procurando: false, erro: '' })}>
            <Traco d={VOLTAR} />
            {lista.length === 1 ? 'Voltar para o momento' : 'Voltar para os ' + lista.length + ' momentos'}
          </button>
        )}
        <Grupo nome="Quantos vídeos" nota={cabem === 1 ? 'Cabe 1 neste vídeo' : 'Cabem até ' + cabem + ' neste vídeo'}>
          <Quantos n={quantos} cabem={cabem} />
        </Grupo>
        <Grupo nome="Duração de cada um">
          <Escolha rotulo="Duração de cada vídeo" atual={dur} escolher={(d) => useClipes.setState({ dur: d })} opcoes={DURACOES.map(({ id, n }) => ({ id, n }))} />
        </Grupo>
        <Grupo nome="Como eles saem">
          <Jeitos />
        </Grupo>
        <label className="mecampo jplivre">
          <span>O que não pode faltar? (opcional)</span>
          <textarea rows={2} maxLength={600} value={procurar} placeholder="Ex.: o exemplo da padaria, as três dicas do final" onChange={(e) => useClipes.setState({ procurar: e.target.value })} />
        </label>
      </Escolhas>
      <Exemplos />
    </>
  )
}

// ---------- depois: os momentos ----------
function Momento({ c, foto, aberto }: { c: Clipe; foto?: string; aberto: boolean }) {
  const on = useClipes((s) => !s.fora.includes(c.id))
  const saindo = useExporta((s) => (exportando(s) && s.clipe?.id === c.id ? s.clipe.pct : null))
  const saiu = useExporta((s) => s.clipes.find((x) => x.id === c.id))
  // (os cortes podem ter mudado)
  useTrechos()
  const lim = limitesAgora(c)
  return (
    <li className={(aberto ? 'aberto' : '') + (on && lim ? '' : ' fora')}>
      {saindo != null && <i className="vzenche" style={{ width: saindo * 100 + '%' }} aria-hidden="true" />}
      <button type="button" className="jpver" aria-current={aberto || undefined} onClick={() => useClipes.setState({ ver: c.id })}>
        <span className={foto == null ? 'espera' : undefined} style={{ backgroundImage: foto ? `url("${foto}")` : undefined }} aria-hidden="true" />
        <span>
          <b>{c.titulo}</b>
          <small>
            {!lim ? 'Saiu do vídeo num corte' : saindo != null ? 'Exportando… ' + Math.round(saindo * 100) + '%' : relogio(lim[1] - lim[0])}
            {lim && saindo == null && saiu && (
              <em>
                <Traco d={CERTO} />
                Exportado
              </em>
            )}
          </small>
        </span>
      </button>
      <button type="button" className="jpmarca" role="checkbox" aria-checked={on} aria-label={'Exportar ' + c.titulo} title={on ? 'Vai ser exportado' : 'Fica de fora'} disabled={!lim} onClick={() => marcarClipe(c.id)}>
        <i>
          <Traco d={CERTO} />
        </i>
      </button>
    </li>
  )
}
function PeExportar({ marcados }: { marcados: string[] }) {
  const { de, prog, falta, erro, clipes, token } = useExporta()
  const indo = useExporta(exportando)
  const meu = useEditor((s) => s.token) === token
  const [parando, setParando] = useState(false)
  useEffect(() => {
    if (!indo) setParando(false)
  }, [indo])
  if (indo && de === 'clipes')
    return (
      <>
        <BotaoLocal d={EXPORTAR} pct={prog?.pct ?? 0} aoClicar={() => undefined}>
          {parando ? 'Parando…' : 'Exportando… ' + Math.round((prog?.pct ?? 0) * 100) + '%'}
        </BotaoLocal>
        <p className="jpnota">
          {fraseFalta(falta)}{' '}
          <button
            type="button"
            className="vzlink"
            disabled={parando}
            onClick={() => {
              setParando(true)
              pararExportacao()
            }}
          >
            Cancelar
          </button>
        </p>
      </>
    )
  // (os que já saíram só vão de novo quando não falta nenhum)
  const novos = marcados.filter((id) => !clipes.some((x) => x.id === id))
  const ids = novos.length ? novos : marcados
  const n = ids.length
  return (
    <>
      <BotaoLocal d={EXPORTAR} pct={null} off={!n || indo} aoClicar={() => void exportarClipes(ids, OndeVai.agora())}>
        {!n ? 'Escolha o que exportar' : (novos.length ? 'Exportar ' : 'Exportar de novo ') + n + (n === 1 ? ' vídeo' : ' vídeos')}
      </BotaoLocal>
      {erro && meu && de === 'clipes' ? (
        <p className="vzerro" role="alert">
          {erro}
        </p>
      ) : indo ? (
        <p className="jpnota">Esperando o vídeo inteiro terminar de exportar.</p>
      ) : (
        <OndeVai />
      )}
    </>
  )
}

/** O começo ou o fim: o que é dito ali, e uma fala a mais ou a menos. */
function Ponta({ c, ponta, nome, children }: { c: Clipe; ponta: 'de' | 'ate'; nome: string; children: ReactNode }) {
  return (
    <div className="jpponta" role="group" aria-label={nome}>
      <span>
        <small>{nome}</small>
        <q>{children}</q>
      </span>
      {([-1, 1] as const).map((d) => (
        <button key={d} type="button" className="mebt" disabled={!ajustarPonta(c, ponta, d, true)} title={ponta === 'de' ? (d < 0 ? 'Começar uma fala antes' : 'Começar uma fala depois') : d < 0 ? 'Terminar uma fala antes' : 'Terminar uma fala depois'} onClick={() => ajustarPonta(c, ponta, d)}>
          {d < 0 ? 'Antes' : 'Depois'}
        </button>
      ))}
    </div>
  )
}
const inicio = (t: string, n = 6) => {
  const ps = t.split(/\s+/)
  return ps.slice(0, n).join(' ') + (ps.length > n ? '…' : '')
}
const final = (t: string, n = 6) => {
  const ps = t.split(/\s+/)
  return (ps.length > n ? '…' : '') + ps.slice(-n).join(' ')
}
function Detalhes({ c, lim, cena, ir }: { c: Clipe; lim: [number, number] | null; cena: CenaPronta | null; ir: (x: number) => void }) {
  const saiu = useExporta((s) => s.clipes.find((x) => x.id === c.id))
  const [sumiu, setSumiu] = useState('')
  const falas = falasDaGravacao()
  const a = lim && falas.find((f) => f.fim > lim[0] + 0.05)
  const b = lim && falas.findLast((f) => f.ini < lim[1] - 0.05)
  return (
    <section className="jpdet pr-local" aria-label="Ajustes deste vídeo">
      <div className="jpcampos">
        <label className="mecampo">
          <span>Título</span>
          <input type="text" maxLength={100} value={c.titulo} onChange={(e) => mudarClipe(c.id, { titulo: e.target.value })} />
        </label>
        <label className="mecampo">
          <span>Frase de impacto</span>
          <input type="text" className="jpfrase" maxLength={80} value={c.gancho} placeholder="Aparece no alto, no começo do vídeo" onChange={(e) => mudarClipe(c.id, { gancho: e.target.value })} />
        </label>
      </div>
      {a && b && (
        <div className="jppontas">
          <Ponta c={c} ponta="de" nome="Começa em">
            {inicio(a.t)}
          </Ponta>
          <Ponta c={c} ponta="ate" nome="Termina em">
            {final(b.t)}
          </Ponta>
        </div>
      )}
      {lim && <GraficosDoClipe c={c} lim={lim} cena={cena} ir={ir} />}
      {c.motivo && (
        <div className="jpporque">
          <i style={{ '--n': c.nota / 100 } as CSSProperties} title={'Nota da Zivo IA: ' + c.nota + ' de 100'}>
            <b>{c.nota}</b>
          </i>
          <p>
            <small>
              <IconeIA />
              Por que este momento
            </small>
            {c.motivo}
          </p>
        </div>
      )}
      <Grupo nome="Em todos os vídeos">
        <Jeitos />
      </Grupo>
      <footer>
        {saiu && (
          <button type="button" className="mebt" onClick={() => void assistir(saiu).then((ok) => setSumiu(ok ? '' : c.id))}>
            <Traco d={TOCAR} />
            {sumiu === c.id ? 'O arquivo não está mais lá' : 'Assistir ao exportado · ' + fmtPeso(saiu.bytes)}
          </button>
        )}
        <button type="button" className="jptira1" title="Tirar este momento da lista" onClick={() => tirarClipe(c.id)}>
          <IconeLixeira />
          Tirar da lista
        </button>
      </footer>
    </section>
  )
}

/** O clipe montado, com a janela no rosto, a legenda e a frase; enquanto o próximo não fica pronto, segue o de antes. */
function useCena(c: Clipe, lim: [number, number] | null) {
  const { items, fontes, ranges } = useTrechos()
  const { seguir, legendas, gancho } = useClipes()
  const motions = useEditor((s) => s.motions)
  const cfg = useLegendas()
  const trads = useTraducoes()
  const rostos = useRostos((s) => s.v)
  const [feita, setFeita] = useState<{ id: string; m: Montada } | null>(null)
  const onde = lim?.join()
  useEffect(() => {
    if (!lim) return
    let vale = true
    const id = setTimeout(
      () => {
        clipePronto(c, lim, { seguir, legendas, gancho }).then((cena) => vale && setFeita({ id: c.id, m: { cena, midias: midiasDoClipe(lim) } }), (e) => console.error('prévia do vídeo curto', e))
      },
      feita?.id === c.id ? 320 : 0,
    )
    return () => {
      vale = false
      clearTimeout(id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.id, c.gancho, c.ajustes, onde, items, fontes, ranges, seguir, legendas, gancho, motions, cfg, trads, rostos])
  return feita
}
function Momentos() {
  const { lista, fora, ver, poucos, dur } = useClipes()
  useTrechos()
  const fotos = usePosters(lista)
  const c = lista.find((x) => x.id === ver) ?? lista[0]
  const lim = limitesAgora(c)
  const cena = useCena(c, lim)
  const pronta = !!lim && cena?.id === c.id
  const foto = fotos[lista.indexOf(c)]
  const marcados = lista.filter((x) => !fora.includes(x.id) && limitesAgora(x)).map((x) => x.id)
  const indo = useExporta(exportando)
  // (a prévia é sempre com a voz gravada)
  useEffect(() => useDublagens.setState({ ouvir: null }), [])
  // (cada vídeo tem os gráficos dele)
  useEffect(() => () => escolherGrafico(null), [c.id])
  const graficos = useMemo(() => graficosDe(c.id), [c.id])
  const tocador = useRef<Comando>(null)
  return (
    <>
      <Escolhas className="jplista pr-local" pe={<PeExportar marcados={marcados} />}>
        <h3>
          {lista.length} {lista.length === 1 ? 'momento' : 'momentos'}
          <button type="button" className="vzlink pr-api" disabled={indo} onClick={() => useClipes.setState({ procurando: true, erro: '' })}>
            <IconeIA />
            Achar outros
          </button>
        </h3>
        <ul>
          {lista.map((x, i) => (
            <Momento key={x.id} c={x} foto={fotos[i]} aberto={x === c} />
          ))}
        </ul>
        {poucos && (
          <p className="jpnota">
            Você pediu {poucos[0]}: a Zivo IA achou {poucos[1]} que {poucos[1] === 1 ? 'funciona sozinho' : 'funcionam sozinhos'}.{dur !== 'curto' && ' Uma duração menor pode render mais.'}
          </p>
        )}
      </Escolhas>
      <div className="jpdupla">
        <div className="jpvert">
          <Tocador ref={tocador} id={cena?.id} m={cena?.m ?? null} rotulo={'Prévia de ' + c.titulo} emPe graficos={graficos} />
          <div className={'jpcobre' + (pronta ? ' some' : '')} style={{ backgroundImage: foto ? `url("${foto}")` : undefined }} aria-hidden={pronta}>
            {!pronta && <span className="anelvivo pr-local">{lim ? 'Montando…' : 'Este trecho saiu do vídeo'}</span>}
          </div>
        </div>
        <Detalhes key={c.id} c={c} lim={lim} cena={pronta ? cena.m.cena : null} ir={(x) => (tocador.current?.pausar(), tocador.current?.irPara(x))} />
      </div>
    </>
  )
}

export function AbaCortes() {
  const { lista, procurando, indo } = useClipes()
  return lista.length && !procurando && indo == null ? <Momentos /> : <Procurar />
}
