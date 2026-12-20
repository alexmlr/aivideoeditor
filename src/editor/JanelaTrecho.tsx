// Tratamento de um trecho (Tratamento de áudio): arrastar na onda da Linha do Tempo escolhe o trecho e abre esta janela,
// por cima dos controles, com a prévia desfocada e o trecho em destaque na Linha do Tempo e no roteiro. O que muda aqui
// vale só no trecho (volume, sem som, limpeza, voz e a IA) e toca na hora, mas só fica em "Aplicar tratamento neste
// trecho" (a faixa dele fica verde); fechar de outro jeito desfaz. Clicar na faixa na Linha do Tempo abre de novo.
import { useEffect, useLayoutEffect, useRef } from 'react'
import { create } from 'zustand'
import { MUDO, VOL_MAX } from '../core/audio/agenda'
import { EQ_MAX, FAIXAS_EQ, type TrechoAudio } from '../core/audio/ajustes'
import { src2ed } from '../core/trechos'
import { useTrechos } from './agora'
import { MelhorarIA } from './MelhorarIA'
import { previaAtual } from './previa'
import { semPasso } from './historico'
import { useEditor } from './store'
import { ligarCadeia } from './tratamento'
import { useVoz } from './vozEstado'

/** A janela aberta: o trecho escolhido (tempo T), o id dele (se já existe) e os trechos de antes de abrir (o aplicado). */
export const useJanelaTrecho = create<{ t: [number, number][] | null; id: number | null; antes: TrechoAudio[] }>(() => ({ t: null, id: null, antes: [] }))
export const abrirTrecho = (t: [number, number][], id: number | null = null) =>
  useJanelaTrecho.setState({ t, id, antes: useEditor.getState().audio.trechos || [] })

type Ctrl = 'ruido' | 'eco' | 'ronco' | 'sibilo' | 'respiros'
const GRUPOS: { n: string; itens: { k: Ctrl; n: string; d: string }[] }[] = [
  {
    n: 'Limpeza do trecho',
    itens: [
      { k: 'ruido', n: 'Tirar ruído de fundo', d: 'Um carro passou, um ventilador ligou' },
      { k: 'eco', n: 'Reduzir eco', d: 'A voz ecoou mais aqui' },
      { k: 'ronco', n: 'Tirar ronco e graves', d: 'Vento ou batida na mesa' },
    ],
  },
  {
    n: 'Voz do trecho',
    itens: [
      { k: 'sibilo', n: 'Suavizar o "S"', d: 'Assobio forte de S, X e CH' },
      { k: 'respiros', n: 'Suavizar respiros', d: 'Respiração alta entre as palavras' },
    ],
  },
]

const fmtT = (s: number) => {
  const m = Math.floor(s / 60)
  const r = s - m * 60
  return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1).replace('.', ',')
}
const fmtDb = (v: number) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toLocaleString('pt-BR') + ' dB'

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
/** Os trechos voltam a ser os de antes de abrir (sem virar passo) e, com `final`, passam a ser estes (um passo só). */
function concluir(final?: TrechoAudio[]) {
  const { antes } = useJanelaTrecho.getState()
  semPasso(() => useEditor.setState((s) => ({ audio: { ...s.audio, trechos: antes } })))
  if (!final) return
  useEditor.setState({ audio: { ...ligarCadeia().audio, trechos: final } })
}
const mesmos = (a: TrechoAudio[], b: TrechoAudio[]) => JSON.stringify(a) === JSON.stringify(b)

/** Põe a janela por cima da coluna dos controles, acima da Linha do Tempo (o roteiro e a linha do tempo ficam à vista). */
export function posicionarSobreMeio(d: HTMLDialogElement) {
  const meio = document.querySelector('.edv .meio')?.getBoundingClientRect()
  const tl = document.querySelector('.edv .vstrip')?.getBoundingClientRect()
  const W = innerWidth
  const H = innerHeight
  const larg = Math.min(560, W - 32)
  let l = 16
  let r = 16
  if (meio && meio.width > 0) {
    const c = Math.min(Math.max(meio.left + meio.width / 2, larg / 2 + 16), W - larg / 2 - 16)
    l = Math.max(16, Math.round(c - Math.max(larg, meio.width) / 2))
    r = Math.max(16, Math.round(W - (c + Math.max(larg, meio.width) / 2)))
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
    useJanelaTrecho.setState({ t: null, id: null, antes: [] })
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
  const controle = (k: Ctrl, n: string, d: string) => {
    const proprio = tr?.[k] != null
    const v = proprio ? tr![k]! : a[k]
    return (
      <div className={'trctl' + (proprio ? ' proprio' : '')} key={k}>
        <label htmlFor={'tr-' + k}>
          <b>{n}</b>
          <small>{d}</small>
        </label>
        <span className="trval">
          {proprio ? (
            <button type="button" title={'Voltar ao do vídeo (' + a[k] + '%)'} onClick={() => igualar(k)}>
              {v}% ↺
            </button>
          ) : (
            <em title="Igual ao resto do vídeo">igual ao vídeo</em>
          )}
        </span>
        <input
          id={'tr-' + k}
          type="range"
          min={0}
          max={100}
          step={5}
          value={v}
          style={{ '--p': v + '%' } as React.CSSProperties}
          onChange={(e) => mudar({ [k]: +e.target.value })}
        />
      </div>
    )
  }
  const eq = tr?.eq ?? ([0, 0, 0, 0] as [number, number, number, number])
  return (
    <dialog
      ref={ref}
      className="trfoco"
      aria-label="Tratamento do trecho"
      onCancel={(e) => {
        e.preventDefault()
        fechar()
      }}
      onClick={(e) => e.target === e.currentTarget && fechar()}
      onClose={() => useJanelaTrecho.getState().t && fechar()}
    >
      <div className="trjan">
        <header className="trtopo">
          <div>
            <b>Tratamento do trecho</b>
            <span>
              {fmtT(ini)} → {fmtT(fim)} · {(fim - ini).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s
            </span>
          </div>
          <button type="button" className="trouvir" onClick={ouvir}>
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M4.5 3v10l8.5-5z" fill="currentColor" />
            </svg>
            Ouvir o trecho
          </button>
          <button type="button" className="trx" aria-label="Fechar sem aplicar" title="Fechar sem aplicar" onClick={() => fechar()}>
            ×
          </button>
        </header>

        <section className="trgrupo">
          <h3>Volume do trecho</h3>
          <div className="trvol">
            <input
              type="range"
              min={-VOL_MAX}
              max={VOL_MAX}
              step={1}
              value={mudo ? -VOL_MAX : vol}
              disabled={mudo}
              aria-label="Volume do trecho"
              aria-valuetext={mudo ? 'sem som' : fmtDb(vol)}
              style={{ '--p': ((mudo ? 0 : vol + VOL_MAX) / (2 * VOL_MAX)) * 100 + '%' } as React.CSSProperties}
              onChange={(e) => mudar({ vol: +e.target.value })}
              onDoubleClick={() => mudar({ vol: 0 })}
            />
            <b>{mudo ? 'sem som' : fmtDb(vol)}</b>
            <button type="button" className={'trmudo' + (mudo ? ' on' : '')} aria-pressed={mudo} onClick={() => mudar({ vol: mudo ? 0 : MUDO })}>
              {mudo ? 'Devolver o som' : 'Tirar o som'}
            </button>
          </div>
        </section>

        {GRUPOS.map((g) => (
          <section className="trgrupo" key={g.n}>
            <h3>{g.n}</h3>
            {g.itens.map((x) => controle(x.k, x.n, x.d))}
            {g.n === 'Voz do trecho' && (
              <div className={'treq' + (tr?.eq ? ' proprio' : '')}>
                <span className="treqtit">
                  <b>Equalizador do trecho</b>
                  {tr?.eq ? (
                    <button type="button" onClick={() => igualar('eq')}>
                      Zerar ↺
                    </button>
                  ) : (
                    <em>igual ao vídeo</em>
                  )}
                </span>
                {FAIXAS_EQ.map((f, i) => (
                  <label key={f.n}>
                    <span>{f.n}</span>
                    <input
                      type="range"
                      min={-EQ_MAX}
                      max={EQ_MAX}
                      step={0.5}
                      value={eq[i]}
                      style={{ '--p': ((eq[i] + EQ_MAX) / (2 * EQ_MAX)) * 100 + '%' } as React.CSSProperties}
                      onChange={(e) => {
                        const n = [...eq] as typeof eq
                        n[i] = +e.target.value
                        mudar({ eq: n })
                      }}
                    />
                    <b>{(eq[i] > 0 ? '+' : '') + eq[i].toLocaleString('pt-BR')}</b>
                  </label>
                ))}
              </div>
            )}
          </section>
        ))}

        <section className="trgrupo">
          <MelhorarIA trecho quer={t} ligada={!!tr?.ia || a.ia} aoLigar={(on) => mudar({ ia: on })} />
          {a.ia && <p className="trnota">A voz da IA já está ligada no vídeo todo.</p>}
        </section>

        <footer className="trpe">
          <button
            type="button"
            className="trremover"
            disabled={!jaTinha && !mudou}
            title={jaTinha ? 'Tira o tratamento próprio: o trecho volta a soar como o resto do vídeo' : 'Desfaz o que mudou aqui'}
            onClick={() => fechar(jaTinha ? antes.filter((x) => x.id !== id) : undefined)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.6h4.6" />
            </svg>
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
