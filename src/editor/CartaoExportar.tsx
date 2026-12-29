// Finalização: o cartão de exportar. A pessoa diz o que quer (o vídeo pronto, o projeto para o Premiere e o DaVinci, ou os dois), como saem as
// legendas, em que idiomas e onde salvar. O mesmo cartão mostra o andamento e, no fim, o que foi gravado. Tudo roda no computador dela.
import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { create } from 'zustand'
import { nomeExportacao } from '../core/plano'
import { limparCaminho } from '../exportar/pasta'
import { abrirIntro } from './abrirIntro'
import { useTrechos } from './agora'
import { Bandeira } from './Bandeira'
import { IconeArquivo } from './BandejaDownloads'
import { BotaoLocal } from './BotaoIA'
import { Traco } from './ControleVoz'
import { fraseFalta, mudarAviso, podeAvisar, useDownloads } from './downloads'
import { useDublagens } from './dubEstado'
import { exportando, exportarTudo, limparExportacao, pararExportacao, useExporta } from './exportaEstado'
import { fmtDur, fmtPeso } from './formato'
import { Ilustra } from './Ilustra'
import { idiomaDe, useTraducoes } from './legendasIdiomas'
import { ESTILOS_LEG, useLegendas } from './legendas'
import { escolherModoLegenda, useModoLegenda, useTemTexto, type ModoLegenda } from './modoLegenda'
import { irParaDownloads, mudarCaminho, podeExportar, problemaDoCaminho, trocarPasta, useOnde } from './ondeSalvar'
import { Pasta } from './Pasta'
import { Chave, Escolha, type OpcaoEscolha } from './PecasMeio'
import { ResultadoExportacao } from './ResultadoExportacao'
import { ehVertical, useEditor } from './store'
import { mostrarVinheta, textoDeExemplo } from './vinhetas'
import { temDownloads } from '../exportar/saida'
import './cartaoExportar.css'

const EXPORTAR = 'M12 15V4.5M7.7 8.7L12 4.4l4.3 4.3M4.5 14v3.5A2.5 2.5 0 0 0 7 20h10a2.5 2.5 0 0 0 2.5-2.5V14'
const AVISO = 'M12 7v6M12 16.8v.2'
const CERTO = 'M6 12.5l4 4 8-9'
const IC_LEGENDA = 'M5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9A2.5 2.5 0 0 1 5.5 5zM7 11.5h5M15 11.5h2M7 15h2M12 15h5'
const IC_VOZ = 'M4.5 10v4M8.2 7v10M12 4.5v15M15.8 7v10M19.5 10v4'
const IC_PASTA = 'M5.5 5.5h4.2l2.2 2.5h6.6A2.5 2.5 0 0 1 21 10.5v6a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5V8a2.5 2.5 0 0 1 2.5-2.5z'
const IC_BAIXAR = 'M12 4.5v10.6M7.8 11.2l4.2 4.2 4.2-4.2M5.5 19.5h13'

// ---------- o que a pessoa quer ----------
type Saidas = { mp4: boolean; xml: boolean }
const SAIDAS: { id: keyof Saidas; nome: string; desc: string }[] = [
  { id: 'mp4', nome: 'Vídeo pronto', desc: 'Em MP4, para publicar' },
  { id: 'xml', nome: 'Projeto editável', desc: 'Para o Premiere e o DaVinci' },
]
const PREF = 'edv-exp-saidas'
function lerSaidas(): Saidas {
  try {
    const v = JSON.parse(localStorage.getItem(PREF) || '')
    if (v && typeof v.xml === 'boolean' && typeof v.mp4 === 'boolean') return { mp4: v.mp4 || !v.xml, xml: v.xml }
  } catch {
    /* padrão */
  }
  return { mp4: true, xml: false }
}
const useSaidas = create<Saidas>(lerSaidas)
function mudarSaida(p: Partial<Saidas>) {
  useSaidas.setState(p)
  try {
    localStorage.setItem(PREF, JSON.stringify(useSaidas.getState()))
  } catch {
    /* sem localStorage: só não lembra */
  }
}
/** Os idiomas que a pessoa tirou da exportação ('' = a voz gravada). */
const useFora = create<{ fora: string[] }>(() => ({ fora: [] }))

/** A abertura (ou o encerramento) ficou com um texto de exemplo: um clique leva até ele. */
function AvisoExemplo() {
  const vinhetas = useEditor((s) => s.vinhetas)
  const ir = useNavigate()
  return vinhetas.filter(textoDeExemplo).map((v) => (
    <p key={v.lado} className="expnota atencao">
      <Traco d={AVISO} />
      <span>
        {v.lado === 'abre' ? 'A abertura' : 'O encerramento'} ainda está com o texto de exemplo <b>{textoDeExemplo(v)}</b>.{' '}
        <button
          type="button"
          className="vzlink"
          onClick={() => {
            ir('/inserts')
            abrirIntro(v.lado, 'visual')
            // (a prévia da etapa nasce logo depois)
            setTimeout(() => mostrarVinheta(v.lado), 400)
          }}
        >
          Trocar o texto
        </button>
      </span>
    </p>
  ))
}

/** Os trechos do YouTube não estão no computador: quem baixa é a pessoa. */
function AvisoYoutube() {
  const n = useEditor((s) => s.items.reduce((a, i) => a + (i.type === 'row' && !i.cut && i.v?.kind === 'yt' ? 1 : 0), 0))
  if (!n) return null
  const v = n > 1
  return (
    <p className="expnota">
      <Traco d={AVISO} />
      <span>
        {n} {v ? 'mídias' : 'mídia'} do YouTube: no projeto, {v ? 'elas apontam' : 'ela aponta'} para a pasta inserts (o creditos_youtube.txt diz o que baixar). No vídeo
        pronto, {v ? 'elas não entram' : 'ela não entra'}.
      </span>
    </p>
  )
}

const MODOS: OpcaoEscolha<ModoLegenda | 'sem'>[] = [
  { id: 'video', n: 'No vídeo', dica: 'Desenhadas no vídeo, com a animação' },
  { id: 'arquivo', n: 'Arquivo', dica: 'Num .srt ao lado do vídeo: o texto continua editável' },
  { id: 'sem', n: 'Sem', dica: 'O vídeo sai sem legenda' },
]
function LinhaLegendas() {
  const modo = useModoLegenda()
  const tem = useTemTexto()
  const estilo = useLegendas((s) => s.estilo)
  const trads = useTraducoes((s) => s.lista)
  const nome = ESTILOS_LEG.find((e) => e.id === estilo)!.n
  const diz = !tem ? 'O vídeo não tem falas' : !modo ? 'O vídeo sai sem elas' : modo === 'video' ? nome : 'Um arquivo .srt'
  return (
    <div className="exlinha">
      <Traco d={IC_LEGENDA} />
      <span>
        <b>Legendas</b>
        <small title={trads.length && modo ? 'As traduções saem em arquivos .srt, na pasta: ' + trads.map((t) => idiomaDe(t.id).n).join(', ') : undefined}>
          {diz}
          {!!modo && trads.length > 0 && ' + ' + trads.length + (trads.length > 1 ? ' idiomas' : ' idioma')}
        </small>
      </span>
      {tem && <Escolha rotulo="Como as legendas saem" opcoes={MODOS} atual={modo ?? 'sem'} escolher={(m) => escolherModoLegenda(m === 'sem' ? null : m)} />}
    </div>
  )
}
function LinhaIdiomas() {
  const dubs = useDublagens((s) => s.lista)
  const fora = useFora((s) => s.fora)
  if (!dubs.length) return null
  const mudar = (id: string) => useFora.setState({ fora: fora.includes(id) ? fora.filter((x) => x !== id) : [...fora, id] })
  return (
    <div className="exlinha">
      <Traco d={IC_VOZ} />
      <span>
        <b>Idiomas</b>
        <small>Um vídeo de cada</small>
      </span>
      <div className="exidiomas" role="group" aria-label="Idiomas do vídeo">
        {[{ id: '', n: 'Original' }, ...dubs.map((d) => ({ id: d.id, n: idiomaDe(d.id).n }))].map((x) => (
          <button key={x.id} type="button" aria-pressed={!fora.includes(x.id)} onClick={() => mudar(x.id)}>
            {x.id && <Bandeira id={x.id} />}
            {x.n}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Onde os arquivos ficam. O projeto editável precisa de uma pasta, e de saber onde ela está. */
function LinhaOnde({ xml }: { xml: boolean }) {
  const { pasta, caminho, como, downloads, erro } = useOnde()
  const nosDownloads = !xml && temDownloads() && (downloads || !pasta)
  const problema = xml && pasta ? problemaDoCaminho({ pasta, caminho }) : ''
  const campo = useRef<HTMLInputElement>(null)
  // (pasta nova e ainda sem o lugar dela: o cursor já espera no campo)
  const trocar = () => void trocarPasta().then(() => setTimeout(() => campo.current?.matches('.pede input') && campo.current.focus(), 60))
  if (xml && !pasta)
    return (
      <button type="button" className="exescolhe" onClick={trocar}>
        <Pasta />
        <span>
          <b>Escolher a pasta do projeto</b>
          <small>De preferência, a mesma do vídeo original</small>
        </span>
      </button>
    )
  return (
    <>
      <div className={'exlinha' + (xml ? ' expasta' + (problema || !caminho ? ' pede' : '') : '')}>
        {xml ? <Pasta /> : <Traco d={nosDownloads ? IC_BAIXAR : IC_PASTA} />}
        <span>
          <b title={xml ? pasta?.name : undefined}>{xml ? pasta?.name : 'Salvar em'}</b>
          {xml ? (
            <input
              ref={campo}
              type="text"
              aria-label="Caminho desta pasta no computador"
              title={caminho || 'Caminho desta pasta no computador'}
              value={caminho}
              placeholder={'C:\\Users\\voce\\Videos\\' + pasta?.name}
              spellCheck={false}
              onChange={(e) => mudarCaminho(e.target.value)}
            />
          ) : (
            <small title={nosDownloads ? undefined : pasta?.name}>{nosDownloads ? 'Downloads' : pasta?.name}</small>
          )}
        </span>
        {xml || !temDownloads() ? (
          <button type="button" className="mebt" onClick={trocar}>
            Trocar
          </button>
        ) : (
          <div className="exonde">
            <Escolha
              rotulo="Onde salvar"
              atual={nosDownloads ? 'downloads' : 'pasta'}
              escolher={(x) => (x === 'downloads' ? irParaDownloads(true) : pasta ? irParaDownloads(false) : void trocarPasta())}
              opcoes={[
                { id: 'downloads', n: 'Downloads', dica: 'A pasta de Downloads do navegador' },
                { id: 'pasta', n: pasta && !nosDownloads ? 'Pasta' : 'Uma pasta', dica: pasta ? pasta.name : 'Escolher uma pasta do computador' },
              ]}
            />
            {!nosDownloads && (
              <button type="button" className="vzlink" onClick={() => void trocarPasta()}>
                Trocar
              </button>
            )}
          </div>
        )}
      </div>
      {xml && (problema || como === 'sugerido' || !caminho) && (
        <p className={'expnota ' + (caminho && problema ? 'erro' : 'atencao')}>
          <Traco d={AVISO} />
          <span>
            {!caminho
              ? 'Cole aqui em cima onde esta pasta fica: no Explorer, abra a pasta, clique na barra de endereço e copie. É só na primeira vez.'
              : problema || 'Confira se é este mesmo o lugar da pasta: ele veio da última que você usou.'}
          </span>
        </p>
      )}
      {erro && (
        <p className="expnota erro">
          <Traco d={AVISO} />
          <span>{erro}</span>
        </p>
      )}
    </>
  )
}

function Opcoes({ erro }: { erro: string }) {
  const { mp4, xml } = useSaidas()
  const legendas = useModoLegenda()
  const dubs = useDublagens((s) => s.lista)
  const fora = useFora((s) => s.fora)
  const onde = useOnde()
  const vozes = ['', ...dubs.map((d) => d.id)].filter((id) => !dubs.length || !fora.includes(id)).map((id) => id || null)
  const nada = !mp4 && !xml
  const falta = !podeExportar()
    ? 'Use o Google Chrome ou o Microsoft Edge no computador para exportar'
    : nada
      ? 'Escolha o que exportar'
      : !vozes.length
        ? 'Escolha um idioma'
        : xml && !onde.pasta
          ? 'O projeto precisa de uma pasta'
          : xml && problemaDoCaminho(onde)
            ? (onde.caminho ? 'Confira' : 'Falta') + ' o caminho da pasta'
            : ''
  const n = mp4 ? vozes.length : 0
  const nome = nada ? 'Exportar' : 'Exportar ' + [n > 1 ? n + ' vídeos' : n ? 'vídeo' : '', xml ? 'projeto' : ''].filter(Boolean).join(' e ')
  const comecar = () => void exportarTudo({ pasta: xml || !(onde.downloads && temDownloads()) ? onde.pasta : null, caminho: limparCaminho(onde.caminho), mp4, xml, legendas, vozes })
  return (
    <>
      <div className={'exrol' + (xml ? ' comprojeto' : '')}>
        <div className="exquer" role="group" aria-label="O que exportar">
        {SAIDAS.map((s) => {
          const on = s.id === 'mp4' ? mp4 : xml
          return (
            <button key={s.id} type="button" aria-pressed={on} onClick={() => mudarSaida({ [s.id]: !on })}>
              <Ilustra k={s.id} />
              <span>
                <b>{s.nome}</b>
                <small>{s.desc}</small>
              </span>
              <i aria-hidden="true">
                <Traco d={CERTO} />
              </i>
            </button>
          )
        })}
        </div>
        <div className="exlinhas">
          <LinhaLegendas />
          <LinhaIdiomas />
          <LinhaOnde xml={xml} />
        </div>
        <AvisoExemplo />
        <AvisoYoutube />
        <VaiSair {...{ mp4, xml, legendas, vozes }} />
      </div>
      <div className="exacao">
        <BotaoLocal id="exportar" d={EXPORTAR} pct={null} off={!!falta} aoClicar={comecar}>
          {nome}
        </BotaoLocal>
        {erro ? (
          <p className="vzerro" role="alert">
            {erro}
          </p>
        ) : (
          <p>{falta || 'Feito no seu computador, sem custo'}</p>
        )}
      </div>
    </>
  )
}

/** Mais ou menos o tamanho do vídeo pronto (bytes): 6 Mbps em Full HD, mais o som. */
const pesoDoVideo = (dur: number) => {
  const mb = Math.max(1, (dur * ((6.1e6 + 192e3) / 8)) / 2 ** 20)
  // (só os dois primeiros algarismos: é uma conta por alto)
  const casa = 10 ** Math.max(0, Math.floor(Math.log10(mb)) - 1)
  return Math.round(mb / casa) * casa * 2 ** 20
}
/** Os arquivos que a exportação vai entregar, com o nome de cada um. */
function VaiSair({ mp4, xml, legendas, vozes }: { mp4: boolean; xml: boolean; legendas: ModoLegenda | null; vozes: (string | null)[] }) {
  const { fontes, edDur } = useTrechos()
  const nome = nomeExportacao(fontes)
  const video = (fontes[0] && ehVertical(fontes) ? '1080 × 1920' : 'Full HD') + ' · ' + fmtDur(edDur) + ' · cerca de ' + fmtPeso(pesoDoVideo(edDur))
  const arqs = [
    ...(mp4 ? vozes.map((v) => ({ n: nome + '_editado' + (v ? '_' + v : '') + '.mp4', d: video })) : []),
    ...(xml ? [{ n: nome + '.xml', d: 'O projeto, com as pastas de mídias, motions e áudio' }] : []),
    ...(legendas === 'arquivo' ? [{ n: nome + '_editado.srt', d: 'A legenda, no tempo do vídeo' }] : []),
  ]
  if (!arqs.length) return null
  return (
    <section className="exsai" aria-label="O que vai sair">
      <h3 className="metit">O que vai sair</h3>
      <ul>
        {arqs.map((a) => (
          <li key={a.n}>
            <IconeArquivo nome={a.n} />
            <span>
              <b title={a.n}>{a.n}</b>
              <small>{a.d}</small>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

// ---------- o andamento ----------
export function AnelPct({ pct }: { pct: number }) {
  return (
    <div className="exanel" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct * 100)} aria-label="Exportando">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <defs>
          <linearGradient id="exgrad" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#45d0ff" />
            <stop offset=".55" stopColor="#1c74fd" />
            <stop offset="1" stopColor="#6a5cff" />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r="51" />
        <circle className="vai" cx="60" cy="60" r="51" pathLength="100" style={{ stroke: 'url(#exgrad)', strokeDasharray: Math.max(0.6, pct * 100) + ' 100' }} />
      </svg>
      <b>
        {Math.floor(pct * 100)}
        <small>%</small>
      </b>
    </div>
  )
}
function Andamento() {
  const { prog, passos, falta } = useExporta()
  const avisar = useDownloads((s) => s.avisar)
  const [parando, setParando] = useState(false)
  const i = Math.max(0, passos.findIndex((p) => p.id === prog?.passo))
  return (
    <div className="exindo">
      <AnelPct pct={prog?.pct ?? 0} />
      <div className="exagora">
        <b>{parando ? 'Parando…' : 'Exportando'}</b>
        <span role="status">{fraseFalta(falta)}</span>
      </div>
      {passos.length > 1 && (
        <ol>
          {passos.map((p, k) => (
            <li key={p.id} className={k < i ? 'feito' : k === i ? 'agora' : undefined}>
              <i aria-hidden="true">{k < i && <Traco d={CERTO} />}</i>
              {p.n}
            </li>
          ))}
        </ol>
      )}
      <p>Pode usar outra aba: só não feche esta.</p>
      <footer>
        {podeAvisar() && (
          <Chave on={avisar} mudar={(v) => void mudarAviso(v)} rotulo="Avisar no computador quando terminar">
            Avisar quando terminar
          </Chave>
        )}
        <button
          type="button"
          className="mebt"
          disabled={parando}
          onClick={() => {
            setParando(true)
            pararExportacao()
          }}
        >
          Cancelar
        </button>
      </footer>
    </div>
  )
}

export function CartaoExportar() {
  const exp = useExporta()
  const token = useEditor((s) => s.token)
  // (o andamento e o resultado são deste vídeo?)
  const meu = exp.token === token
  const indo = exportando(exp) && exp.de === 'video'
  const res = meu && !indo ? exp.res : null
  const outro = exportando(exp) && exp.de === 'clipes'
  const titulo = useMemo(() => (indo ? 'Exportando' : res ? (!res.nomeXml ? 'Vídeo exportado' : res.videos.length ? 'Vídeo e projeto exportados' : 'Projeto exportado') : 'Exportar'), [indo, res])
  return (
    <section className={'bloco excard pr-local' + (indo ? ' indo' : res ? ' fim' : '')} aria-label={titulo}>
      <header className="blcab">
        <span className="blic" aria-hidden="true">
          <Traco d={res ? CERTO : EXPORTAR} />
        </span>
        <div>
          <b>{titulo}</b>
          <small>{indo ? 'O vídeo bruto não sai do seu computador' : res ? 'Salvo ' + (exp.pasta ? 'na pasta ' + exp.pasta.name : 'nos Downloads') : 'Escolha o que você quer levar'}</small>
        </div>
      </header>
      {indo ? (
        <Andamento />
      ) : res ? (
        <ResultadoExportacao r={res} pasta={exp.pasta} deNovo={() => limparExportacao()} />
      ) : outro ? (
        <p className="exocupado">Os vídeos curtos estão sendo exportados. Assim que terminarem, dá para exportar o vídeo.</p>
      ) : (
        <Opcoes erro={meu && exp.de === 'video' ? exp.erro : ''} />
      )}
    </section>
  )
}
