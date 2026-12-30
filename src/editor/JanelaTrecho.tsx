// Tratamento de um trecho (Tratamento da Voz): arrastar na onda da Linha do Tempo escolhe o trecho e abre esta janela,
// por cima dos controles, com a prévia desfocada e o trecho em destaque na Linha do Tempo e no roteiro. O que muda aqui
// vale só no trecho (volume, sem som, limpeza, voz e a IA) e toca na hora, mas só fica em "Aplicar tratamento neste
// trecho" (a faixa dele fica azul); fechar de outro jeito desfaz. Clicar na faixa na Linha do Tempo abre de novo.
import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react'
import { create } from 'zustand'
import { MUDO, VOL_MAX } from '../core/audio/agenda'
import { EQ_MAX, FAIXAS_EQ, type AjustesAudio, type TrechoAudio } from '../core/audio/ajustes'
import { src2ed } from '../core/trechos'
import { useTrechos } from './agora'
import { aoCancelar } from './aoCancelar'
import { BotaoFechar } from './BotaoFechar'
import { CartaoControle, Traco } from './ControleVoz'
import { MelhorarIA } from './MelhorarIA'
import { Regua } from './PecasMeio'
import { previaAtual } from './previa'
import { semPasso } from './historico'
import { useEditor } from './store'
import { comTrechos, ligarCadeia } from './tratamento'
import { useVoz } from './vozEstado'
import './janelaTrecho.css'

interface Janela {
  /** O trecho escolhido (tempo T); null = fechada. */
  t: [number, number][] | null
  /** O id dele, se já existe. */
  id: number | null
  /** Os trechos de antes de abrir (os aplicados). */
  antes: TrechoAudio[]
  /** Os ajustes de antes e o que tocava (Original ou Tratado): fechar sem aplicar volta a eles. */
  volta: { audio: AjustesAudio; original: boolean } | null
}
const FECHADA: Janela = { t: null, id: null, antes: [], volta: null }
export const useJanelaTrecho = create<Janela>(() => FECHADA)
export function abrirTrecho(t: [number, number][], id: number | null = null) {
  const { audio } = useEditor.getState()
  useJanelaTrecho.setState({ t, id, antes: audio.trechos || [], volta: { audio, original: useVoz.getState().original } })
}

/** Os cartões da janela (os mesmos do painel: nome, ícone e desenho vêm de lá). */
const CONTROLES = ['ruido', 'eco', 'ronco', 'sibilo', 'respiros'] as const

const IC = {
  trecho: 'M7 4.5H4.5v15H7M17 4.5h2.5v15H17M9 10.5v3M12 7.5v9M15 10.5v3',
  volume: 'M4 9.5v5h3.5L12 19V5L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.3a8 8 0 0 1 0 11.4',
  mudo: 'M4 9.5v5h3.5L12 19V5L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5',
  eq: 'M3 17c3 0 3-7 6-7s3 5 6 5 3-9 6-9',
  volta: 'M5.5 12a6.5 6.5 0 1 0 2.1-4.8M4.6 4v4.6h4.6',
}

const fmtT = (s: number) => {
  const m = Math.floor(s / 60)
  const r = s - m * 60
  return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1).replace('.', ',')
}
const fmtG = (v: number) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toLocaleString('pt-BR')

/** Muda o trecho aberto (cria na primeira vez): é rascunho, não vira passo do desfazer. */
function mudar(p: Partial<TrechoAudio>) {
  const { t, id } = useJanelaTrecho.getState()
  if (!t) return
  const s = useEditor.getState()
  const lista = s.audio.trechos || []
  let trechos: TrechoAudio[]
  if (id != null && lista.some((x) => x.id === id)) trechos = lista.map((x) => (x.id === id ? { ...x, ...p } : x))
  else {
    const novo = lista.reduce((m, x) => Math.max(m, x.id), 0) + 1
    trechos = [...lista, { id: novo, t, vol: 0, ...p }]
    useJanelaTrecho.setState({ id: novo })
  }
  semPasso(() => useEditor.setState({ audio: { ...ligarCadeia().audio, trechos } }))
  useVoz.setState({ original: false })
}
/** Tira uma chave do trecho (volta a ser igual ao vídeo). */
function igualar(k: keyof TrechoAudio) {
  const { id } = useJanelaTrecho.getState()
  if (id == null) return
  semPasso(() => useEditor.setState((s) => ({
    audio: {
      ...s.audio,
      trechos: s.audio.trechos.map((x) => {
        if (x.id !== id) return x
        const y = { ...x }
        delete y[k]
        return y
      }),
    },
  })))
}
/** Tudo volta a ser como antes de abrir (sem virar passo) e, com `final`, os trechos passam a ser estes (um passo só). */
function concluir(final?: TrechoAudio[]) {
  const { volta } = useJanelaTrecho.getState()
  if (!volta) return
  semPasso(() => useEditor.setState({ audio: volta.audio }))
  if (final) useEditor.setState({ audio: comTrechos(volta.audio, final) })
  else useVoz.setState({ original: volta.original })
}
const mesmos = (a: TrechoAudio[], b: TrechoAudio[]) => JSON.stringify(a) === JSON.stringify(b)

/** Põe a janela por cima da coluna dos controles, acima da Linha do Tempo. Mais larga que a coluna, ela cresce para o lado da
 *  prévia: o roteiro e a linha do tempo ficam à vista. */
export function posicionarSobreMeio(d: HTMLDialogElement) {
  const meio = document.querySelector('.edv .meio')?.getBoundingClientRect()
  const tl = document.querySelector('.edv .vstrip')?.getBoundingClientRect()
  const W = innerWidth
  const H = innerHeight
  const larg = Math.min(640, W - 32)
  let l = 16
  let r = 16
  if (meio && meio.width > 0) {
    const dir = Math.min(W - 16, Math.max(meio.right, larg + 16))
    l = Math.max(16, Math.round(Math.min(meio.left, dir - larg)))
    r = Math.round(W - dir)
  }
  const fundo = tl && tl.top > 300 ? Math.round(H - tl.top + 10) : 16
  d.style.setProperty('--tr-l', l + 'px')
  d.style.setProperty('--tr-r', r + 'px')
  d.style.setProperty('--tr-b', fundo + 'px')
}

export function JanelaTrecho() {
  const { t, id } = useJanelaTrecho()
  const ref = useRef<HTMLDialogElement>(null)
  const a = useEditor((s) => s.audio)
  const { ranges, edDur } = useTrechos()
  const antes = useJanelaTrecho((s) => s.antes)
  const tr = id != null ? a.trechos.find((x) => x.id === id) : undefined
  useLayoutEffect(() => {
    const d = ref.current
    if (!t || !d) return
    posicionarSobreMeio(d)
    if (!d.open) d.showModal()
    document.body.classList.add('trecho-aberto')
    // o roteiro mostra a primeira fala do trecho
    requestAnimationFrame(() => document.querySelector('.edv .right .row.notrecho')?.scrollIntoView({ block: 'center', behavior: 'smooth' }))
    return () => document.body.classList.remove('trecho-aberto')
  }, [t])
  useEffect(() => {
    const d = ref.current
    if (!t || !d) return
    const ajusta = () => posicionarSobreMeio(d)
    addEventListener('resize', ajusta)
    return () => removeEventListener('resize', ajusta)
  }, [t])
  if (!t) return null
  const fechar = (final?: TrechoAudio[]) => {
    concluir(final)
    ref.current?.close()
    previaAtual.p?.pause()
    useJanelaTrecho.setState(FECHADA)
  }
  const mudou = !mesmos(a.trechos || [], antes)
  const jaTinha = id != null && antes.some((x) => x.id === id)
  const ini = src2ed(ranges, edDur, t[0][0])
  const fim = src2ed(ranges, edDur, t[t.length - 1][1])
  const vol = tr?.vol ?? 0
  const mudo = vol <= MUDO
  const ouvir = () => {
    const p = previaAtual.p
    if (!p) return
    useVoz.setState({ original: false })
    p.tocarAte(t[0][0], t[t.length - 1][1])
  }
  /** O que o trecho herda: o tratamento do vídeo só conta com ele ligado. */
  const doVideo = (k: (typeof CONTROLES)[number]) => (a.ligado ? a[k] : 0)
  const eq = tr?.eq ?? ([0, 0, 0, 0] as [number, number, number, number])
  return (
    <dialog
      ref={ref}
      className="trfoco trtrecho pr-local"
      aria-label="Tratamento do trecho"
      onCancel={aoCancelar(fechar)}
      onClick={(e) => e.target === e.currentTarget && fechar()}
      onClose={() => useJanelaTrecho.getState().t && fechar()}
    >
      <div className="trjan">
        <header className="trtopo">
          <span className="blic" aria-hidden="true">
            <Traco d={IC.trecho} />
          </span>
          <div>
            <b>Tratamento do trecho</b>
            <span>
              {fmtT(ini)} → {fmtT(fim)} · {(fim - ini).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s
            </span>
          </div>
          <button type="button" className="mebt" onClick={ouvir}>
            <Traco d="M8 5.5v13l10.5-6.5z" />
            Ouvir o trecho
          </button>
          <BotaoFechar aoClicar={() => fechar()} dica="Fechar sem aplicar" />
        </header>

        <div className="trvolume">
          <Regua
            d={IC.volume}
            nome="Volume do trecho"
            txt={mudo ? 'sem som' : fmtG(vol) + ' dB'}
            v={mudo ? 0 : vol}
            min={-VOL_MAX}
            max={VOL_MAX}
            step={1}
            disabled={mudo}
            title="Dois cliques voltam ao zero"
            mudar={(v) => mudar({ vol: v })}
            onDoubleClick={() => mudar({ vol: 0 })}
          />
          <button type="button" className="mebt" aria-pressed={mudo} onClick={() => mudar({ vol: mudo ? 0 : MUDO })}>
            <Traco d={mudo ? IC.volume : IC.mudo} />
            {mudo ? 'Devolver o som' : 'Tirar o som'}
          </button>
        </div>

        <div className="trgrade">
          {CONTROLES.map((k) => {
            const proprio = tr?.[k] != null
            return (
              <CartaoControle key={k} k={k} v={proprio ? tr![k]! : doVideo(k)} sug={doVideo(k)} classe={proprio ? ' proprio' : ''} mudar={(v) => mudar({ [k]: v })}>
                <span>{proprio ? 'só neste trecho' : 'igual ao vídeo'}</span>
                {proprio && (
                  <button type="button" className="trvolta" title={'Voltar ao do vídeo (' + (doVideo(k) ? doVideo(k) + '%' : 'desligado') + ')'} aria-label="Voltar a ser igual ao vídeo" onClick={() => igualar(k)}>
                    <Traco d={IC.volta} />
                  </button>
                )}
              </CartaoControle>
            )
          })}
        </div>

        <section className={'treq' + (tr?.eq ? ' proprio' : '')} aria-label="Equalizador do trecho">
          <span className="vzci" aria-hidden="true">
            <Traco d={IC.eq} />
          </span>
          <div>
            <b>Equalizador</b>
            {tr?.eq ? (
              <button type="button" className="vzlink" onClick={() => igualar('eq')}>
                Zerar
              </button>
            ) : (
              <small>igual ao vídeo</small>
            )}
          </div>
          {FAIXAS_EQ.map((f, i) => {
            const por = (g: number) => mudar({ eq: eq.map((x, j) => (j === i ? g : x)) as typeof eq })
            return (
              <label key={f.n} style={{ '--g': eq[i] / EQ_MAX } as CSSProperties}>
                <span>{f.n}</span>
                <output>{fmtG(eq[i])}</output>
                <input type="range" min={-EQ_MAX} max={EQ_MAX} step={0.5} value={eq[i]} aria-valuetext={fmtG(eq[i]) + ' dB'} onDoubleClick={() => tr?.eq && por(0)} onChange={(e) => por(+e.target.value)} />
              </label>
            )
          })}
        </section>

        <MelhorarIA quer={t} ligada={!!tr?.ia || a.ia} aoLigar={(on) => mudar({ ia: on })} />
        {a.ia && <p className="trnota">A voz da Zivo IA já está ligada no vídeo todo.</p>}

        <footer className="trpe">
          <button
            type="button"
            className="trremover"
            disabled={!jaTinha && !mudou}
            title={jaTinha ? 'Tira o tratamento próprio: o trecho volta a soar como o resto do vídeo' : 'Desfaz o que mudou aqui'}
            onClick={() => fechar(jaTinha ? antes.filter((x) => x.id !== id) : undefined)}
          >
            <Traco d={IC.volta} />
            Restaurar original
          </button>
          <button type="button" className="trok" disabled={!mudou} onClick={() => fechar(a.trechos)}>
            {mudou || !jaTinha ? 'Aplicar tratamento neste trecho' : 'Tratamento aplicado'}
          </button>
        </footer>
      </div>
    </dialog>
  )
}
