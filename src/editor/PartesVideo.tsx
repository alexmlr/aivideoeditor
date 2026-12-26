// Upload: as partes do vídeo, na ordem em que vão entrar. Clicar numa mostra ela no quadro; antes de decupar, dá para trocar a
// ordem arrastando ou pelas setas. Se o processamento parar, a etapa e o motivo aparecem aqui.
import { useState } from 'react'
import { Traco } from './ControleVoz'
import { fmtDur, fmtTamanho, moverParte } from './processar'
import { ETAPAS_PROC, useEditor } from './store'

const IC_FILME = 'M6 4.5h12A1.5 1.5 0 0 1 19.5 6v12a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18V6A1.5 1.5 0 0 1 6 4.5zM8.7 4.5v15M15.3 4.5v15M4.5 9.5h4.2M4.5 14.5h4.2M15.3 9.5h4.2M15.3 14.5h4.2'
const IC_TROCAR = 'M4 8.5h13.5M14 5l3.5 3.5L14 12M20 15.5H6.5M10 12l-3.5 3.5L10 19'
const IC_VIDEO = 'M5.5 6h8A2.5 2.5 0 0 1 16 8.5v7a2.5 2.5 0 0 1-2.5 2.5h-8A2.5 2.5 0 0 1 3 15.5v-7A2.5 2.5 0 0 1 5.5 6zM16 10.5l5-3v9l-5-3z'
const ANTES = 'M18.5 12h-13M11 6.5L5.5 12l5.5 5.5'
const DEPOIS = 'M5.5 12h13M13 6.5l5.5 5.5-5.5 5.5'
/** As etapas do processamento (ETAPAS_PROC), com o nome curto. */
const CURTO = ['Leitura', 'Áudio', 'Transcrição', 'Decupagem']

interface Props {
  /** As partes que acabaram de receber o enquadramento: piscam uma vez. */
  pisca: { ids: number[]; n: number }
  trocar: () => void
}

export function PartesVideo({ pisca, trocar }: Props) {
  const fontes = useEditor((s) => s.fontes)
  const fonteSel = useEditor((s) => s.fonteSel)
  const enviado = useEditor((s) => s.enviado)
  const pronto = useEditor((s) => s.pronto)
  const proc = useEditor((s) => s.proc)
  const set = useEditor((s) => s.set)
  const [arrastando, setArrastando] = useState<number | null>(null)
  const [alvo, setAlvo] = useState<number | null>(null)

  const N = fontes.length
  const sel = fontes.find((f) => f.id === fonteSel) || fontes[0]
  const total = fontes.reduce((a, f) => a + (f.dur || 0), 0)
  const lido = proc?.estados[0] === 'ok'
  const erro = !!proc?.estados.includes('err')
  const podeMover = N > 1 && !enviado && !pronto
  const solto = () => {
    setArrastando(null)
    setAlvo(null)
  }

  return (
    <section className="bloco upartes" aria-label="Partes do vídeo">
      <header className="blcab">
        <span className="blic" aria-hidden="true">
          <Traco d={IC_FILME} />
        </span>
        <div>
          <b>{!N ? 'Partes do vídeo' : N > 1 ? N + ' partes' : 'Seu vídeo'}</b>
          <small>{!N ? 'Um arquivo só ou várias partes' : !lido ? 'Lendo…' : N > 1 ? fmtDur(total) + ' no total' : enviado || erro ? fmtDur(total) : 'Pronto para decupar'}</small>
        </div>
        {N > 0 && (
          <button type="button" className="mebt" onClick={trocar}>
            <Traco d={IC_TROCAR} />
            {N > 1 ? 'Trocar vídeos' : 'Trocar vídeo'}
          </button>
        )}
      </header>
      {!N ? (
        <div className="upvazias">
          <div aria-hidden="true">
            {[1, 2, 3].map((n) => (
              <i key={n}>
                <Traco d={IC_VIDEO} />
              </i>
            ))}
          </div>
          <p>Elas aparecem aqui, na ordem em que vão entrar.</p>
        </div>
      ) : (
        <div className="uplista">
          {fontes.map((f, i) => {
            const piscando = pisca.ids.includes(f.id)
            const medidas = [fmtTamanho(f.size), f.dur && f.dur > 0 ? fmtDur(f.dur) : null, f.w ? f.w + '×' + f.h : null].filter(Boolean).join(' · ')
            return (
              <div
                key={f.id + '-' + (piscando ? pisca.n : 0)}
                className={'upcard' + (f === sel ? ' sel' : '') + (piscando ? ' pisca' : '') + (arrastando === i ? ' arrastando' : '') + (alvo === i && arrastando !== i ? ' alvo' : '')}
                role="button"
                tabIndex={0}
                aria-pressed={f === sel}
                title={(N > 1 ? 'Parte ' + (i + 1) + ' · ' : '') + f.name + '\nClique para ajustar o enquadramento'}
                onClick={() => set({ fonteSel: f.id })}
                onKeyDown={(ev) => {
                  if (ev.target !== ev.currentTarget || (ev.key !== 'Enter' && ev.key !== ' ')) return
                  ev.preventDefault()
                  set({ fonteSel: f.id })
                }}
                draggable={podeMover}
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
                  ev.preventDefault()
                  if (arrastando != null && arrastando !== i) moverParte(arrastando, i)
                  solto()
                }}
              >
                <span className={'upthumb' + (f.w && f.h && f.h > f.w ? ' em-pe' : '')}>
                  {f.thumb ? <img alt="" src={f.thumb} draggable={false} /> : <Traco d={IC_VIDEO} />}
                  {N > 1 && <em>{i + 1}</em>}
                </span>
                <span className="upinfo">
                  <b>{f.name}</b>
                  <small>{medidas}</small>
                  {!f.thumb && <small>{f.ok === false ? 'O navegador não exibe este formato: a prévia usa uma cópia leve.' : 'Lendo…'}</small>}
                  {f.pxmsg && <small>{f.pxmsg}</small>}
                </span>
                {podeMover && (
                  <span className="upmove">
                    <button type="button" aria-label="Mover para antes" title="Mover para antes" disabled={i === 0} onClick={(ev) => (ev.stopPropagation(), moverParte(i, i - 1))}>
                      <Traco d={ANTES} />
                    </button>
                    <button type="button" aria-label="Mover para depois" title="Mover para depois" disabled={i === N - 1} onClick={(ev) => (ev.stopPropagation(), moverParte(i, i + 1))}>
                      <Traco d={DEPOIS} />
                    </button>
                  </span>
                )}
              </div>
            )
          })}
        </div>
      )}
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
      {/* na sobra do bloco, no fundo */}
      {N > 1 && !erro && (
        <div className="poolmarca" aria-hidden="true">
          <p>{podeMover ? 'Arraste as partes para trocar a ordem' : 'A ordem das partes também pode ser trocada na Decupagem'}</p>
        </div>
      )}
    </section>
  )
}
