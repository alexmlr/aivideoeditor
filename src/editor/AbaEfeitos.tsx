// Aba "Controle de Efeitos" da coluna do meio: os controles do que está escolhido na linha do tempo (ou na prévia). Cada coisa traz os dela: a
// mídia (uma ou várias), o bloco do vídeo gravado, o espaço em branco, o motion, a trilha ou um efeito sonoro, a abertura e o encerramento. Sem
// nada escolhido, ela fica vazia. O que está escolhido quem diz é o useAlvo (controle.ts).
import { CENA_LINHA, ITENS_LINHA } from './cenas'
import { Cena, useQuadros } from './Cena'
import { useEffect, useReducer, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { MUDO, VOL_MAX } from '../core/audio/agenda'
import { forcaFx, usaPonto } from '../core/efeitosVideo'
import { INSERT_MIN, quadrosEmS } from '../core/inserts'
import { VAO_MIN, velDaFala } from '../core/montagem'
import { fonteDe } from '../core/partes'
import { ed2src, ed2srcIni } from '../core/trechos'
import type { EfeitoFala, Fala } from '../core/tipos'
import { ControleSom } from './AbaSons'
import { trechosAgora, useTrechos } from './agora'
import {
  definirAudioInsert, definirEnqInsert, definirOpInsert, fxDaMidia, fxNovo, insertAtual, insRotulo, mudarEfeitosMidia, removerInsert, type Insert,
} from './buscaInserts'
import { CriarMotion } from './CriarMotion'
import { useAlvo, useControle, type Alvo, type LadoTr, type ParteMidia, type ParteVideo } from './controle'
import { Traco } from './ControleVoz'
import { baixarArquivo } from './downloads'
import { EditorMotion } from './EditorMotion'
import { enqLimpaMidia, enqNoLugar, enqPadrao, lugarDaMidia, posParaZoom, zoomParaPos, type EnqMidia, type Lugar } from './enquadramento'
import { EscolherEfeitos } from './EscolherEfeitos'
import { volumeDaFala } from './FalaAudio'
import { fmtSeg, fmtVel, textoDoBloco } from './FaixaVideo'
import { relogio } from './formato'
import { JanelaAberturas } from './GaleriaAberturas'
import { JanelaArtes } from './JanelaArtes'
import { JanelaTemplates } from './GaleriaTemplates'
import { abrirRegenerar } from './geracaoIA'
import { semPasso } from './historico'
import { IconeIA } from './IconeIA'
import { IconeLixeira } from './IconeLixeira'
import { IconeTocar } from './IconeTocar'
import {
  abrirEnqInsert, agulhaDentro, cortarClipe, durarMidia, duplicarClipe, removerSelVarias, selecionarMidia, trechoDaMidia, useNumCamadas, type RefMidia,
} from './insercaoPool'
import { ControleAbertura } from './IntroVinhetas'
import { abrirEditarMidia, podeEditarMidia } from './JanelaEditarMidia'
import { temSom } from './MenuMidia'
import { acoesDoBloco, ESPACOS, posDe, VELOCIDADES, velEm } from './MenuVideo'
import { carregarSons } from './meusSons'
import { quadroGuardado, useQuadrosDoVideo } from './miniaturasVideo'
import {
  blocoDe, cortarBloco, desfazerMontagem, divisaNaAgulha, foraDoLugar, mudarEfeitos, mudarEspaco, temAlgoMontado, todosOsBlocos, velocidadeDosBlocos, voltarBloco,
} from './montagemVideo'
import { PainelCores } from './PainelCores'
import { Chave, Escolha, Regua } from './PecasMeio'
import { midiaPorId } from './pool'
import { previaAtual } from './previa'
import { centroDoRosto } from './rostos'
import { ehVertical, useEditor, type FonteVideo } from './store'
import { SubirTrilha } from './SubirTrilha'
import { EditorTransicao } from './Transicoes'
import './abaEfeitos.css'

const IC = {
  efeitos: 'M12 4l1.9 5.1L19 11l-5.1 1.9L12 18l-1.9-5.1L5 11l5.1-1.9zM19 16.5v4M17 18.5h4',
  ajustes: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
  transicao: 'M3.5 6.5h9v11h-9zM11.5 6.5h9v11h-9z',
  som: 'M4 10v4h3l5 4V6l-5 4zM16 9a4 4 0 0 1 0 6M18.8 6.5a7.5 7.5 0 0 1 0 11',
  velocidade: 'M4.5 16.5a8.5 8.5 0 1 1 15 0M12 13.5l4-4.5M12 14.5h.01',
  bloco: 'M4 7.5h7v9H4zM13 7.5h7v9h-7zM12 4.5v15',
  tamanho: 'M4 9V4h5M20 15v5h-5M4 4l6 6M20 20l-6-6',
  opacidade: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 4v16M12 8h7M12 12h8M12 16h7',
  giro: 'M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4v4.5H15',
  duracao: 'M12 7.5V12l3 2M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17',
  espaco: 'M4 6v12M20 6v12M8 12h8M10 9.5L7.5 12l2.5 2.5M14 9.5l2.5 2.5-2.5 2.5',
  enquadrar: 'M7 3v14h14M3 7h14v14',
  cortar: 'M8.4 6a2.4 2.4 0 1 1-4.8 0a2.4 2.4 0 0 1 4.8 0zM8.4 18a2.4 2.4 0 1 1-4.8 0a2.4 2.4 0 0 1 4.8 0zM8 7.5L20 17M8 16.5L20 7',
  duplicar: 'M8.5 8.5h11v11h-11zM15.5 5.5v-1h-11v11h1',
  baixar: 'M12 4v11M7.5 11l4.5 4.5L16.5 11M5 19.5h14',
  volta: 'M9 14.5L4.5 10 9 5.5M4.5 10H14a5 5 0 0 1 0 10h-3',
  original: 'M4 5v5h5M4.5 10a8 8 0 1 1-.5 4',
  xis: 'M7 7l10 10M17 7L7 17',
}

export function AbaEfeitos({ abas }: { abas: ReactNode }) {
  const alvo = useAlvo()
  const m = useEditor((s) => (alvo?.k === 'motion' ? s.motions.find((x) => x.id === alvo.id) : undefined))
  const ped = useEditor((s) => (alvo?.k === 'rascunho' ? s.moPeds.find((p) => p.uid === alvo.uid) : undefined))
  const fala = useEditor((s) => (ped ? (s.items.find((x) => x.uid === ped.uid) as Fala | undefined) : undefined))
  useEffect(() => void carregarSons(), [])
  const classe = m ? ' moedcol' : ped ? ' mopool' : alvo?.k === 'som' ? ' mopool intpool sompool' : alvo?.k === 'abertura' ? ' mopool intpool' : ''
  return (
    <section className={'pool cepool pr-local' + classe} aria-label="Controle de Efeitos">
      {abas}
      {m ? (
        <>
          <EditorMotion key={m.id} m={m} />
          <JanelaTemplates />
        </>
      ) : ped && fala ? (
        <>
          <CriarMotion key={ped.uid} it={fala} p={ped} />
          <JanelaTemplates />
        </>
      ) : (
        <div className="inttudo" key={alvo ? chaveDo(alvo) : ''}>
          <Painel alvo={alvo} />
        </div>
      )}
      {alvo?.k === 'abertura' && (
        <>
          <JanelaAberturas />
          <JanelaArtes lado={alvo.lado} />
          <PainelCores />
        </>
      )}
    </section>
  )
}

const chaveDo = (a: Alvo) => a.k + ('id' in a ? a.id : 'uid' in a ? a.uid : 'lado' in a ? a.lado : a.refs.map((r) => r.uid + '.' + r.camada).join())

function Painel({ alvo }: { alvo: Alvo | null }) {
  if (alvo?.k === 'midias') return <PainelMidia refs={alvo.refs} />
  if (alvo?.k === 'bloco') return <PainelVideo uid={alvo.uid} />
  if (alvo?.k === 'espaco') return <PainelEspaco uid={alvo.uid} />
  if (alvo?.k === 'som') return <ControleSom id={alvo.id} />
  if (alvo?.k === 'abertura') return <ControleAbertura lado={alvo.lado} />
  return <Vazio />
}

/** Nada escolhido: o ponteiro clica em cada item das quatro camadas e conta o que se ajusta nele, até voltar ao primeiro. */
function Vazio() {
  const [q] = useQuadros(CENA_LINHA, 2300)
  // (o nome troca com o clique, quando o ponteiro chega ao item)
  const [dito, setDito] = useState(0)
  useEffect(() => {
    const t = window.setTimeout(() => setDito(q), 720)
    return () => clearTimeout(t)
  }, [q])
  return (
    <div className="cevazio">
      <Cena c={CENA_LINHA} q={q} className="celinha" />
      <p key={dito} aria-hidden="true">
        <b>{ITENS_LINHA[dito][0]}</b>
        {ITENS_LINHA[dito][1]}
      </p>
      <b>Clique em algo na linha do tempo</b>
      <span>Os controles dele aparecem aqui</span>
    </div>
  )
}

/** Toca na prévia de a até b (s do vídeo editado), já com o que acabou de mudar. */
const tocarEntre = (a: number, b: number) =>
  requestAnimationFrame(() => {
    const { ranges, edDur } = trechosAgora()
    previaAtual.p?.tocarAte(ed2srcIni(ranges, Math.max(0, a)), ed2src(ranges, Math.min(edDur, b)))
  })

/** Refaz a tela quando muda a resposta de algo que depende de onde a agulha está. */
function useComAgulha(f: () => unknown) {
  const [, refaz] = useReducer((n: number) => n + 1, 0)
  const pergunta = useRef(f)
  useEffect(() => {
    pergunta.current = f
  })
  useEffect(() => {
    let era = pergunta.current()
    const t = setInterval(() => {
      const e = pergunta.current()
      if (e === era) return
      era = e
      refaz()
    }, 200)
    return () => clearInterval(t)
  }, [])
}

interface PropsCabeca {
  /** A cor da camada dele na linha do tempo. */
  cor: string
  foto?: string | null
  /** Sem foto: o desenho no lugar dela. */
  d?: string
  nome: string
  linha: ReactNode
  /** Quantas estão escolhidas, se for mais de uma. */
  n?: number
  ver?: () => void
  tirar?: { dica: string; f: () => void; off?: boolean }
}
/** O que está sendo controlado: a imagem dele (que toca na prévia), o nome e onde ele está. */
function Cabeca({ cor, foto, d, nome, linha, n, ver, tirar }: PropsCabeca) {
  const figura = (
    <>
      {foto ? <img src={foto} alt="" draggable={false} /> : d && <Traco d={d} />}
      {ver && <IconeTocar tocando={false} />}
    </>
  )
  return (
    <header className="cecab" style={{ '--cl': cor } as CSSProperties}>
      <span className="cefoto">
        {ver ? (
          <button type="button" title="Ver na prévia" aria-label={'Ver na prévia: ' + nome} onClick={ver}>
            {figura}
          </button>
        ) : (
          <span>{figura}</span>
        )}
        {n && <em>{n}</em>}
      </span>
      <div>
        <b title={nome}>{nome}</b>
        <small>{linha}</small>
      </div>
      {tirar && (
        <button type="button" className="mebt tira" disabled={tirar.off} title={tirar.dica} aria-label={tirar.dica} onClick={tirar.f}>
          <IconeLixeira />
        </button>
      )}
    </header>
  )
}

interface AcaoCartao {
  nome: string
  d: string
  f: () => void
  dica?: string
  off?: boolean
  on?: boolean
  ia?: boolean
}
const Acoes = ({ lista }: { lista: AcaoCartao[] }) => (
  <div className="ceacoes">
    {lista.map((a) => (
      <button key={a.nome} type="button" className={(a.on ? 'on' : '') + (a.ia ? ' pr-api ia' : '')} disabled={a.off} title={a.dica} onClick={a.f}>
        {a.ia ? <IconeIA /> : <Traco d={a.d} />}
        <span>{a.nome}</span>
      </button>
    ))}
  </div>
)

// ---------- a mídia (uma ou várias) ----------

function PainelMidia({ refs }: { refs: RefMidia[] }) {
  const { fontes } = useTrechos()
  const camadas = useNumCamadas()
  const pedida = useControle((s) => s.midia)
  const [uma] = refs
  const v = insertAtual(uma.uid, uma.camada)
  const t = trechoDaMidia(uma)
  if (!v || v.kind !== 'up' || !t) return <Vazio />
  const varias = refs.length > 1
  const comSom = refs.filter((r) => {
    const x = insertAtual(r.uid, r.camada)
    return !!x && temSom(x)
  })
  /** Toca a passagem da transição: o que vem antes, ela e um pouco depois. */
  const ver = (lado: LadoTr) => {
    const agora = trechoDaMidia(uma) ?? t
    const tr = insertAtual(uma.uid, uma.camada)?.tr
    const [e, d] = [quadrosEmS(tr?.e?.quadros ?? 0), quadrosEmS(tr?.d?.quadros ?? 0)]
    if (lado === 'd') return tocarEntre(Math.max(agora.a, agora.b - d - 1), agora.b + 0.8)
    // (uma mídia curta mostra as duas pontas de uma vez)
    tocarEntre(agora.a - 0.8, lado === 'ed' && agora.b - agora.a <= 4 ? agora.b + 0.8 : Math.min(agora.b, agora.a + e + 1))
  }
  return (
    <>
      <Cabeca
        cor="var(--accent)"
        foto={v.thumb || (v.isVideo ? null : v.url)}
        nome={varias ? refs.length + ' mídias escolhidas' : insRotulo(v)}
        linha={varias ? 'O que mudar aqui vale para todas' : [v.isVideo ? 'Vídeo' : 'Imagem', 'entra em ' + relogio(t.a), fmtSeg(t.b - t.a), camadas > 1 && 'Camada ' + (uma.camada + 1)].filter(Boolean).join(' · ')}
        n={varias ? refs.length : undefined}
        ver={() => tocarEntre(t.a, t.b)}
        tirar={{
          dica: (varias ? 'Tirar as ' + refs.length : 'Tirar') + ' do vídeo (Delete)',
          f: () => {
            if (varias) return removerSelVarias()
            selecionarMidia(null)
            removerInsert(uma.uid, uma.camada)
          },
        }}
      />
      <Escolha
        rotulo="O que ajustar"
        atual={pedida}
        escolher={(midia: ParteMidia) => useControle.setState({ midia, volta: null })}
        opcoes={[
          { id: 'efeitos', n: 'Efeitos', d: IC.efeitos, acesa: !!fxDaMidia(v).length },
          { id: 'ajustes', n: 'Ajustes', d: IC.ajustes, acesa: !!v.enq || v.op != null },
          { id: 'transicao', n: 'Transição', d: IC.transicao, peso: 1.1, acesa: !!v.tr },
          { id: 'som', n: 'Som', d: IC.som, peso: 0.8, acesa: !!v.aud || !!v.sobe },
        ]}
      />
      {pedida === 'efeitos' ? (
        <EscolherEfeitos
          fx={fxDaMidia(v)}
          mudar={(f) => mudarEfeitosMidia(refs, f)}
          novo={fxNovo}
          tocar={(s) => tocarEntre(t.a, Math.min(t.b, t.a + s))}
          src={v.thumb || (!v.isVideo && v.url) || ''}
          emPe={ehVertical(fontes)}
        />
      ) : pedida === 'ajustes' ? (
        <AjustesMidia refs={refs} v={v} />
      ) : pedida === 'transicao' ? (
        <EditorTransicao alvos={refs} ver={ver} />
      ) : (
        <>
          {comSom.length > 0 && <SomMidia refs={comSom} />}
          <SubirTrilha refs={refs} tocar={tocarEntre} />
        </>
      )}
    </>
  )
}

const LUGARES: [Lugar, string][] = [
  ['cheia', 'Tela cheia'],
  ['meio', 'No meio'],
  ['ce', 'No canto de cima, à esquerda'],
  ['cd', 'No canto de cima, à direita'],
  ['be', 'No canto de baixo, à esquerda'],
  ['bd', 'No canto de baixo, à direita'],
]
/** O quadro e, dentro dele, onde a mídia fica. */
function DesenhoLugar({ l, emPe }: { l: Lugar; emPe: boolean }) {
  const [x, y, w, h] = emPe ? [6.5, 3.5, 11, 17] : [3.5, 5.5, 17, 13]
  const [mw, mh] = l === 'cheia' ? [w - 4, h - 4] : l === 'meio' ? [w * 0.5, h * 0.44] : emPe ? [5, 4.6] : [6.6, 4.6]
  const mx = l === 'cheia' || l === 'meio' ? x + (w - mw) / 2 : l[1] === 'e' ? x + 2 : x + w - 2 - mw
  const my = l === 'cheia' || l === 'meio' ? y + (h - mh) / 2 : l[0] === 'c' ? y + 2 : y + h - 2 - mh
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x={x} y={y} width={w} height={h} rx="2.6" />
      <rect className="c" x={mx} y={my} width={mw} height={mh} rx="1.1" />
    </svg>
  )
}
/** Perto de um quarto de volta (ou do 0), o giro gruda nele. */
const comIma = (g: number) => {
  const m = Math.round(g / 45) * 45
  return Math.abs(g - m) <= 2 ? m : g
}

function AjustesMidia({ refs, v }: { refs: RefMidia[]; v: Insert }) {
  const emPe = ehVertical(useEditor((s) => s.fontes))
  const [uma] = refs
  const varias = refs.length > 1
  const t = trechoDaMidia(uma)
  useComAgulha(() => !varias && agulhaDentro(uma.uid, uma.camada) != null)
  const enq: EnqMidia = v.enq ?? enqPadrao()
  /** Muda o enquadramento de cada uma, a partir do que ela já tem. */
  const enquadrar = (f: (e: EnqMidia, x: Insert) => EnqMidia) => {
    for (const r of refs) {
      const x = insertAtual(r.uid, r.camada)
      if (x?.kind === 'up') definirEnqInsert(r.uid, enqLimpaMidia(f(x.enq ?? enqPadrao(), x), x.w, x.h, emPe), r.camada)
    }
  }
  const op = Math.round((v.op ?? 1) * 100)
  const lugar = lugarDaMidia(v.enq, v.w, v.h, emPe)
  const dentro = !varias && agulhaDentro(uma.uid, uma.camada) != null
  const ia = typeof v.pool === 'string' && !!midiaPorId(v.pool)?.ia
  // (a régua vai até 20 s: mais que isso, na linha do tempo)
  const ate = t ? Math.min(t.ate - t.a, Math.max(20, t.b - t.a)) : 0
  return (
    <>
      <div className="celugar" role="radiogroup" aria-label="Lugar da mídia na tela">
        <span>Lugar</span>
        {LUGARES.map(([l, nome]) => (
          <button key={l} type="button" role="radio" aria-checked={lugar === l} aria-label={nome} title={nome} onClick={() => enquadrar((e, x) => enqNoLugar(e, l, x.w, x.h, emPe))}>
            <DesenhoLugar l={l} emPe={emPe} />
          </button>
        ))}
      </div>
      <div className="ceregs">
        <Regua d={IC.tamanho} nome="Tamanho" txt={Math.round(enq.z * 100) + '%'} v={zoomParaPos(enq.z)} min={0} max={1000} step={1} title="100% cobre a tela toda" mudar={(p) => enquadrar((e) => ({ ...e, z: posParaZoom(p) }))} />
        <Regua d={IC.opacidade} nome="Opacidade" txt={op + '%'} v={op} min={0} max={100} step={1} mudar={(p) => refs.forEach((r) => definirOpInsert(r.uid, p / 100, r.camada))} />
        <Regua d={IC.giro} nome="Giro" txt={Math.round(enq.r ?? 0) + '°'} v={Math.round(enq.r ?? 0)} min={-180} max={180} step={1} mudar={(g) => enquadrar((e) => ({ ...e, r: comIma(g) }))} />
        {t && !varias && (
          <Regua
            d={IC.duracao}
            nome="Duração"
            txt={fmtSeg(t.b - t.a)}
            v={t.b - t.a}
            min={INSERT_MIN}
            max={Math.max(INSERT_MIN + 0.1, ate)}
            step={0.1}
            title={v.isVideo ? 'Até onde o vídeo tem imagem, ou até a mídia seguinte' : 'Até a mídia seguinte'}
            disabled={ate <= INSERT_MIN}
            mudar={(s) => durarMidia(uma, s)}
          />
        )}
      </div>
      {!varias && (
        <Acoes
          lista={[
            { nome: 'Enquadrar', d: IC.enquadrar, f: () => abrirEnqInsert(uma.uid, uma.camada), dica: 'Posição, zoom, recorte e giro, na tela' },
            { nome: 'Editar', d: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4', f: () => abrirEditarMidia(uma.uid, uma.camada), dica: podeEditarMidia(v) ? 'Cor, filtros, corte e bordas ' + (v.isVideo ? 'do vídeo' : 'da imagem') : 'Esta mídia não pode ser editada aqui', off: !podeEditarMidia(v) },
            { nome: 'Cortar', d: IC.cortar, f: () => cortarClipe(uma.uid, uma.camada), dica: dentro ? 'Divide a mídia em duas onde a agulha está' : 'Ponha a agulha dentro da mídia para cortar', off: !dentro },
            { nome: 'Duplicar', d: IC.duplicar, f: () => duplicarClipe(uma.uid, uma.camada), dica: 'A cópia entra na camada de cima' },
            ...(v.file ? [{ nome: 'Baixar', d: IC.baixar, f: () => baixarArquivo(v.file!, v.name || v.file!.name), dica: 'Guarda o arquivo no seu computador' }] : []),
            ...(ia ? [{ nome: 'Regenerar', d: '', ia: true, f: () => abrirRegenerar(v.pool as string), dica: 'A Zivo IA gera outra no lugar desta. Dá para mudar o texto antes' }] : []),
          ]}
        />
      )}
    </>
  )
}

function SomMidia({ refs }: { refs: RefMidia[] }) {
  const [uma] = refs
  const v = insertAtual(uma.uid, uma.camada)
  if (!v) return null
  const vol = Math.round((v.vol ?? 1) * 100)
  const cada = (m: { aud?: boolean; vol?: number }) => refs.forEach((r) => definirAudioInsert(r.uid, m, r.camada))
  return (
    <div className="cesom">
      <Chave on={!!v.aud} rotulo={v.aud ? 'Tirar o som do vídeo' : 'Ligar o som do vídeo'} mudar={(aud) => cada({ aud })}>
        {refs.length > 1 ? 'Som destes vídeos' : 'Som deste vídeo'}
      </Chave>
      <Regua d={IC.som} nome="Volume" txt={vol + '%'} v={vol} min={0} max={100} step={1} disabled={!v.aud} mudar={(p) => cada({ vol: p / 100 })} />
    </div>
  )
}

// ---------- o vídeo gravado ----------

const fmtDb = (v: number) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + ' dB'

function PainelVideo({ uid }: { uid: number }) {
  const { fontes } = useTrechos()
  const parte = useControle((s) => s.video)
  // (o quadro do bloco é o da faixa do vídeo; enquanto ele não chega, a capa da parte)
  useQuadrosDoVideo()
  const b = blocoDe(uid)
  if (!b) return <Vazio />
  const f = fontes[fonteDe(fontes, b.s)]
  const quadro = quadroGuardado(f, b.s - f.off + Math.min(0.6, (b.e - b.s) / 2), Infinity) ?? f.thumb ?? ''
  const vel = velDaFala(b.it)
  const so = todosOsBlocos().length < 2
  const tocar = (s = Infinity) =>
    requestAnimationFrame(() => {
      const x = blocoDe(uid)
      if (x) previaAtual.p?.tocarAte(x.s, Math.min(x.e, x.s + s * (x.it.vel ?? 1)))
    })
  return (
    <>
      <Cabeca
        cor="#6f86b8"
        foto={quadro}
        nome={'“' + textoDoBloco(b) + '”'}
        linha={['Vídeo gravado', fmtSeg(b.b - b.a), vel !== 1 && fmtVel(vel)].filter(Boolean).join(' · ')}
        ver={() => tocar()}
        tirar={{ dica: so ? 'É a única fala do vídeo' : 'Cortar do vídeo (Delete). Dá para devolver na Decupagem', f: () => cortarBloco(uid), off: so }}
      />
      <Escolha
        rotulo="O que ajustar"
        atual={parte}
        escolher={(video: ParteVideo) => useControle.setState({ video })}
        opcoes={[
          { id: 'efeitos', n: 'Efeitos', d: IC.efeitos, acesa: !!b.it.fx?.length },
          { id: 'velocidade', n: 'Velocidade', d: IC.velocidade, peso: 1.25, acesa: vel !== 1 },
          { id: 'bloco', n: 'Bloco', d: IC.bloco },
        ]}
      />
      {parte === 'efeitos' ? <EfeitosDoBloco uid={uid} f={f} src={quadro} tocar={tocar} /> : parte === 'velocidade' ? <VelocidadeDoBloco uid={uid} /> : <AcoesDoBloco uid={uid} />}
    </>
  )
}

const mesmos = (a: EfeitoFala[] = [], b: EfeitoFala[] = []) => a.length === b.length && a.every((e) => b.some((y) => y.id === e.id && forcaFx(e) === forcaFx(y)))

function EfeitosDoBloco({ uid, f, src, tocar }: { uid: number; f: FonteVideo; src: string; tocar: (s: number) => void }) {
  const emPe = ehVertical(useEditor((s) => s.fontes))
  const fx = blocoDe(uid)?.it.fx ?? []
  const uids = todosOsBlocos()
  const [todos, setTodos] = useState(() => uids.length > 1 && !!fx.length && uids.every((u) => mesmos(blocoDe(u)?.it.fx, fx)))
  const alvos = todos ? uids : [uid]
  // o rosto é procurado ao abrir; escolhido antes de ele ser achado, o efeito recebe o ponto depois
  const centro = useRef<[number, number] | null>(null)
  const esperam = useRef(new Set<string>())
  const alvosAgora = useRef(alvos)
  useEffect(() => {
    alvosAgora.current = alvos
  })
  useEffect(() => {
    let vivo = true
    void centroDoRosto(f).then((c) => {
      if (!vivo || !c) return
      centro.current = c
      const l = esperam.current
      if (l.size) semPasso(() => mudarEfeitos(alvosAgora.current, (fx) => fx.map((e) => (l.has(e.id) && !e.c ? { ...e, c } : e))))
    })
    return () => {
      vivo = false
    }
  }, [f])
  const novo = (id: string): EfeitoFala => {
    const c = usaPonto(id) ? centro.current : null
    if (usaPonto(id) && !c) esperam.current.add(id)
    return { id, ...(c && { c }) }
  }
  const onde = (v: 'bloco' | 'todos') => {
    setTodos(v === 'todos')
    // (os efeitos deste bloco vão para todos, e cada um continua com os que já tinha)
    if (v === 'todos' && fx.length) mudarEfeitos(uids, (l) => [...l.filter((e) => !fx.some((n) => n.id === e.id)), ...fx])
  }
  return (
    <EscolherEfeitos fx={fx} mudar={(g) => mudarEfeitos(alvos, g)} novo={novo} tocar={tocar} src={src} enq={f.enq} centro={centro} emPe={emPe}>
      {uids.length > 1 && (
        <Escolha
          rotulo="Onde os efeitos entram"
          atual={todos ? 'todos' : 'bloco'}
          escolher={onde}
          opcoes={[
            { id: 'bloco', n: 'Neste bloco' },
            { id: 'todos', n: 'No vídeo todo', dica: 'O que você escolher aqui entra em todos os blocos, e cada um continua com os efeitos que já tinha' },
          ]}
        />
      )}
    </EscolherEfeitos>
  )
}

function VelocidadeDoBloco({ uid }: { uid: number }) {
  const vel = velDaFala(blocoDe(uid)!.it)
  const uids = todosOsBlocos()
  const iguais = uids.every((u) => velDaFala(blocoDe(u)!.it) === vel)
  return (
    <>
      <Regua
        d={IC.velocidade}
        nome="Velocidade"
        nota={vel < 1 ? 'Câmera lenta' : vel > 1 ? 'Mais rápido' : 'A da gravação'}
        txt={fmtVel(vel)}
        v={Math.round(posDe(vel) * 1000)}
        min={0}
        max={1000}
        step={1}
        mudar={(p) => velocidadeDosBlocos([uid], velEm(p / 1000))}
      />
      <div className="cefichas">
        {VELOCIDADES.map((v) => (
          <button key={v} type="button" aria-pressed={vel === v} onClick={() => velocidadeDosBlocos([uid], v)}>
            {fmtVel(v)}
          </button>
        ))}
      </div>
      <p className="cenota">
        A voz continua no mesmo tom.
        {uids.length > 1 && !iguais && (
          <button type="button" className="vzlink" onClick={() => velocidadeDosBlocos(uids, vel)}>
            Usar {fmtVel(vel)} no vídeo todo
          </button>
        )}
      </p>
    </>
  )
}

function AcoesDoBloco({ uid }: { uid: number }) {
  useComAgulha(() => !!divisaNaAgulha(uid))
  const it = blocoDe(uid)!.it
  const vol = it.vol ?? 0
  const mudo = vol <= MUDO
  return (
    <>
      <Regua
        d={IC.som} nome="Volume da voz" txt={mudo ? 'sem som' : fmtDb(vol)} v={mudo ? -VOL_MAX : vol} min={-VOL_MAX} max={VOL_MAX} step={1} disabled={mudo} title="0 dB é o da gravação. O resto da voz está na etapa Tratamento da Voz"
        mudar={(v) => volumeDaFala(uid, v)}
      />
      <Acoes
        lista={[
          { nome: 'Enquadrar', d: IC.enquadrar, f: () => previaAtual.enquadrar?.(), dica: 'Posição, zoom e giro do vídeo gravado' },
          ...acoesDoBloco(uid),
          ...(foraDoLugar(uid) ? [{ nome: 'Lugar original', d: IC.volta, f: () => void voltarBloco(uid), dica: 'O bloco volta para onde estava na gravação' }] : []),
        ]}
      />
      {temAlgoMontado() && (
        <button type="button" className="mebt ceoutro" title="Tira a ordem nova, os espaços, as velocidades e os efeitos do vídeo todo" onClick={desfazerMontagem}>
          <Traco d={IC.original} />
          Deixar o vídeo como veio da Decupagem
        </button>
      )}
    </>
  )
}

/** O espaço em branco antes de um bloco: a tela fica preta. */
function PainelEspaco({ uid }: { uid: number }) {
  useTrechos()
  const b = blocoDe(uid)
  if (!b?.vao) return <Vazio />
  const max = Math.max(10, Math.ceil(b.vao))
  return (
    <>
      <Cabeca cor="#6f86b8" d={IC.espaco} nome="Espaço em branco" linha="Tela preta, sem som" tirar={{ dica: 'Fechar o espaço (Delete)', f: () => mudarEspaco(uid, 0) }} />
      <Regua d={IC.espaco} nome="Tamanho" txt={fmtSeg(b.vao)} v={b.vao} min={VAO_MIN} max={max} step={0.1} mudar={(s) => mudarEspaco(uid, s)} />
      <div className="cefichas">
        {ESPACOS.map((s) => (
          <button key={s} type="button" aria-pressed={Math.abs(b.vao - s) < 0.05} onClick={() => mudarEspaco(uid, s)}>
            {String(s).replace('.', ',')} s
          </button>
        ))}
      </div>
      <p className="cenota">Com a agulha aqui, o Inserir das suas mídias põe a imagem ou o vídeo neste espaço.</p>
    </>
  )
}
