// Upload: o vídeo que vai ser editado, já com o enquadramento. Com várias partes, um cartão para cada, na ordem em que vão entrar: clicar mostra
// a parte no quadro, arrastar (ou as setas) troca a ordem. Com um vídeo só, alguns quadros ao longo dele. Antes de decupar, dá para juntar mais
// partes (soltando os arquivos aqui, também) e tirar as que sobram. Se o processamento parar, a etapa e o motivo aparecem aqui.
import { useState, type CSSProperties, type DragEvent } from 'react'
import { Traco } from './ControleVoz'
import { enqEstilo, fmtT, quadroFinal } from './enquadramento'
import { pedirVideos, videosSoltos } from './escolherVideo'
import { adicionarPartes, fmtDur, fmtTamanho, moverParte, removerParte } from './processar'
import { N_QUADROS, temposDosQuadros, useQuadrosDaFonte } from './quadrosFonte'
import { ehVertical, ETAPAS_PROC, useEditor, type FonteVideo } from './store'
import { pararEnq } from './tocaEnq'
import { useEncaixe } from './useEncaixe'

const IC_FILME = 'M6 4.5h12A1.5 1.5 0 0 1 19.5 6v12a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18V6A1.5 1.5 0 0 1 6 4.5zM8.7 4.5v15M15.3 4.5v15M4.5 9.5h4.2M4.5 14.5h4.2M15.3 9.5h4.2M15.3 14.5h4.2'
const IC_TROCAR = 'M4 8.5h13.5M14 5l3.5 3.5L14 12M20 15.5H6.5M10 12l-3.5 3.5L10 19'
const IC_VIDEO = 'M5.5 6h8A2.5 2.5 0 0 1 16 8.5v7a2.5 2.5 0 0 1-2.5 2.5h-8A2.5 2.5 0 0 1 3 15.5v-7A2.5 2.5 0 0 1 5.5 6zM16 10.5l5-3v9l-5-3z'
const IC_MAIS = 'M12 5.5v13M5.5 12h13'
const IC_LIXO = 'M5 7h14M10 7V5h4v2M7 7l.8 12h8.4L17 7M10.5 10.5v5M13.5 10.5v5'
const ANTES = 'M14 6.5L8.5 12l5.5 5.5'
const DEPOIS = 'M10 6.5l5.5 5.5-5.5 5.5'
/** As etapas do processamento (ETAPAS_PROC), com o nome curto. */
const CURTO = ['Leitura', 'Áudio', 'Transcrição', 'Decupagem']
/** O nome embaixo do cartão e o espaço entre eles (px). */
const PE = 25
const VAO = 10

interface Props {
  /** As partes que acabaram de receber o enquadramento: piscam uma vez. */
  pisca: { ids: number[]; n: number }
  trocar: () => void
}

export function PartesVideo({ pisca, trocar }: Props) {
  const fontes = useEditor((s) => s.fontes)
  const enviado = useEditor((s) => s.enviado)
  const pronto = useEditor((s) => s.pronto)
  const proc = useEditor((s) => s.proc)
  const [sobre, setSobre] = useState(false)

  const N = fontes.length
  const total = fontes.reduce((a, f) => a + (f.dur || 0), 0)
  const lido = proc?.estados[0] === 'ok'
  const erro = !!proc?.estados.includes('err')
  // antes de decupar, as partes ainda mudam
  const livre = lido && !enviado && !pronto
  // arquivos do computador soltos aqui viram partes
  const trazArquivo = (ev: DragEvent) => livre && ev.dataTransfer.types.includes('Files')
  const solta = {
    onDragOver: (ev: DragEvent) => {
      if (!trazArquivo(ev)) return
      ev.preventDefault()
      setSobre(true)
    },
    onDragLeave: (ev: DragEvent) => {
      if (!ev.currentTarget.contains(ev.relatedTarget as Node | null)) setSobre(false)
    },
    onDrop: (ev: DragEvent) => {
      setSobre(false)
      if (!trazArquivo(ev)) return
      ev.preventDefault()
      void videosSoltos(ev.dataTransfer).then(adicionarPartes)
    },
  }
  const juntar = livre ? () => void pedirVideos().then(adicionarPartes) : undefined

  return (
    <section className={'bloco upartes pr-local' + (sobre ? ' over' : '')} aria-label="Partes do vídeo" {...solta}>
      <header className="blcab">
        <span className="blic" aria-hidden="true">
          <Traco d={IC_FILME} />
        </span>
        <div>
          <b>{N > 1 ? N + ' partes' : 'Seu vídeo'}</b>
          <small title={N > 1 ? undefined : fontes[0]?.name}>{!lido && !enviado ? 'Lendo…' : N > 1 ? fmtDur(total) + ' no total' : fontes[0]?.name}</small>
        </div>
        <button type="button" className="mebt" onClick={trocar}>
          <Traco d={IC_TROCAR} />
          {N > 1 ? 'Trocar vídeos' : 'Trocar vídeo'}
        </button>
      </header>
      {N > 1 ? <Cartoes fontes={fontes} vertical={ehVertical(fontes)} livre={livre} pisca={pisca} juntar={juntar} /> : fontes[0] && <UmVideo f={fontes[0]} juntar={erro ? undefined : juntar} semTira={erro} />}
      {erro && proc && (
        <div className="upassos" role="alert">
          <ol>
            {CURTO.map((nome, i) => {
              const st = proc.estados[i]
              return (
                <li key={nome} className={st + (i ? ' pr-api' : ' pr-local')} title={ETAPAS_PROC[i].t + (st === 'ok' && proc.msgs[i] ? ' · ' + proc.msgs[i] : '')}>
                  <i>{st === 'ok' ? <Traco d="M6 12.5l4 4 8-9" /> : st === 'err' ? '!' : i + 1}</i>
                  <span>{nome}</span>
                </li>
              )
            })}
          </ol>
          <p>{proc.msgs[proc.estados.indexOf('err')]}</p>
        </div>
      )}
    </section>
  )
}

const estiloQuadro = (f: FonteVideo, Q: { w: number; h: number }) => enqEstilo(f.enq, f.w, f.h, Q.w, Q.h) as CSSProperties
const medidas = (f: FonteVideo) => [f.w && f.w + '×' + f.h, fmtTamanho(f.size)].filter(Boolean) as string[]

/** Várias partes: os cartões crescem até ocupar o lugar que há, sem barra de rolagem enquanto couberem. */
function Cartoes({ fontes, vertical, livre, pisca, juntar }: { fontes: FonteVideo[]; vertical: boolean; livre: boolean; pisca: Props['pisca']; juntar?: () => void }) {
  const fonteSel = useEditor((s) => s.fonteSel)
  const set = useEditor((s) => s.set)
  const [arrastando, setArrastando] = useState<number | null>(null)
  const [alvo, setAlvo] = useState<number | null>(null)
  const N = fontes.length
  const sel = fontes.find((f) => f.id === fonteSel) || fontes[0]
  const Q = quadroFinal(vertical)
  const { ref, estilo, apertado } = useEncaixe<HTMLDivElement>({
    n: N + (juntar ? 1 : 0),
    razao: Q.w / Q.h,
    pe: PE,
    vao: VAO,
    max: vertical ? 230 : 320,
    min: vertical ? 62 : 88,
    maxSolto: 150,
    aperto: vertical ? 50 : 64,
  })
  const solto = () => {
    setArrastando(null)
    setAlvo(null)
  }
  const escolhe = (id: number) => {
    pararEnq()
    set({ fonteSel: id })
  }
  return (
    <div className={'upcartoes' + (apertado ? ' semnome' : '')} ref={ref} style={{ '--ar': Q.w + '/' + Q.h, ...estilo } as CSSProperties}>
      {fontes.map((f, i) => {
        const piscando = pisca.ids.includes(f.id)
        return (
          <div
            key={f.id + '-' + (piscando ? pisca.n : 0)}
            className={'upparte' + (f === sel ? ' sel' : '') + (piscando ? ' pisca' : '') + (arrastando === i ? ' arrastando' : '') + (alvo === i && arrastando !== i ? ' alvo' : '')}
            role="button"
            tabIndex={0}
            aria-pressed={f === sel}
            aria-label={'Parte ' + (i + 1) + ': ' + f.name}
            title={f.name + '\n' + medidas(f).join(' · ') + (f.pxmsg ? '\n' + f.pxmsg : '') + (livre ? '\nArraste para trocar a ordem' : '')}
            onClick={() => escolhe(f.id)}
            onKeyDown={(ev) => {
              if (ev.target !== ev.currentTarget || (ev.key !== 'Enter' && ev.key !== ' ')) return
              ev.preventDefault()
              escolhe(f.id)
            }}
            draggable={livre}
            onDragStart={(ev) => {
              setArrastando(i)
              ev.dataTransfer.effectAllowed = 'move'
              ev.dataTransfer.setData('text/plain', String(i))
            }}
            onDragEnd={solto}
            onDragOver={(ev) => {
              if (arrastando == null) return
              ev.preventDefault()
              setAlvo(i)
            }}
            onDrop={(ev) => {
              if (arrastando == null) return
              ev.preventDefault()
              if (arrastando !== i) moverParte(arrastando, i)
              solto()
            }}
          >
            <span className="upquadro">
              {f.thumb ? <img alt="" src={f.thumb} draggable={false} style={estiloQuadro(f, Q)} /> : <Traco d={IC_VIDEO} />}
              <em>{i + 1}</em>
              {!!f.dur && f.dur > 0 && <small>{fmtT(f.dur)}</small>}
              {f.proxying && <i className="upcopia" style={{ '--p': f.pxpct || 0 } as CSSProperties} />}
              {livre && (
                <span className="upmexe">
                  <button type="button" aria-label="Mover para antes" title="Mover para antes" disabled={i === 0} onClick={(ev) => (ev.stopPropagation(), moverParte(i, i - 1))}>
                    <Traco d={ANTES} />
                  </button>
                  <button type="button" className="tira" aria-label={'Tirar a parte ' + (i + 1)} title="Tirar esta parte (o arquivo continua no seu computador)" onClick={(ev) => (ev.stopPropagation(), removerParte(f.id))}>
                    <Traco d={IC_LIXO} />
                  </button>
                  <button type="button" aria-label="Mover para depois" title="Mover para depois" disabled={i === N - 1} onClick={(ev) => (ev.stopPropagation(), moverParte(i, i + 1))}>
                    <Traco d={DEPOIS} />
                  </button>
                </span>
              )}
            </span>
            <b>{f.name}</b>
          </div>
        )
      })}
      {juntar && (
        <button type="button" className="upparte upmais" title="Juntar mais uma parte (ou solte o arquivo aqui)" onClick={juntar}>
          <span className="upquadro">
            <Traco d={IC_MAIS} />
          </span>
          <b>Adicionar</b>
        </button>
      )}
    </div>
  )
}

/** Um vídeo só: ele do começo ao fim, com o enquadramento de agora. Clicar num quadro mostra aquele momento. */
function UmVideo({ f, juntar, semTira }: { f: FonteVideo; juntar?: () => void; semTira?: boolean }) {
  const atualizarFonte = useEditor((s) => s.atualizarFonte)
  const vertical = ehVertical([f])
  const Q = quadroFinal(vertical)
  const quadros = useQuadrosDaFonte(semTira ? undefined : f)
  const { ref, estilo } = useEncaixe<HTMLDivElement>({ n: N_QUADROS, razao: Q.w / Q.h, vao: VAO, max: vertical ? 230 : 320, min: vertical ? 34 : 60, maxSolto: 150 })
  const tempos = temposDosQuadros(f.dur || 0)
  const agora = f.enqT ?? (f.dur || 0) / 2
  // aceso: o quadro mais perto da agulha
  const perto = tempos.reduce((a, t, i) => (Math.abs(t - agora) < Math.abs(tempos[a] - agora) ? i : a), 0)
  return (
    <div className="upum">
      {!semTira && (
        <div className="upcartoes uptira" ref={ref} role="group" aria-label="O vídeo do começo ao fim" style={{ '--ar': Q.w + '/' + Q.h, ...estilo } as CSSProperties}>
          {tempos.map((t, i) => {
            const q = quadros.find((x) => x.t === t)
            return (
              <button
                key={i}
                type="button"
                className={'upquadro' + (q ? '' : ' vindo')}
                aria-pressed={i === perto}
                aria-label={'Ver em ' + fmtT(t)}
                title={'Ver em ' + fmtT(t)}
                disabled={!f.dur}
                onClick={() => {
                  pararEnq()
                  atualizarFonte(f.id, { enqT: t })
                }}
              >
                {q && <img alt="" src={q.src} draggable={false} style={estiloQuadro(f, Q)} />}
                {!!f.dur && <small>{fmtT(t)}</small>}
              </button>
            )
          })}
        </div>
      )}
      <p className="upfatos">
        {[f.dur && f.dur > 0 ? fmtDur(f.dur) : '', ...medidas(f)].filter(Boolean).map((x) => (
          <span key={x}>{x}</span>
        ))}
        {juntar && (
          <button type="button" className="mebt" title="Juntar outra parte: elas viram um vídeo só (ou solte o arquivo aqui)" onClick={juntar}>
            <Traco d={IC_MAIS} />
            Adicionar parte
          </button>
        )}
      </p>
      {f.pxmsg && <p className="uppx">{f.pxmsg}</p>}
    </div>
  )
}
