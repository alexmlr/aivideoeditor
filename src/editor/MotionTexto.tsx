// Editor do motion → "Texto e posição": fonte, peso, tamanho, espaço entre letras, maiúsculas, cores (texto, destaque
// e fundo) e a posição na grade 3×3. Fica gravado no motion (tx e xf): vale na prévia, nas miniaturas e no export.
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import type { Motion, TextoMo } from '../core/motion'
import { ligarFonte, ligarFontes, MO_EST, MO_FONTE_CATS, MO_FONTES, moBBox, moXfEf, moXfEm, NOMES_PESO, pesoPerto } from './motionDesenho'
import { mudarMotion, useMotion } from './motionEstado'
import { Cores, Escolha, Regua, type Amostra } from './PecasMeio'

const PESOS = [
  { id: '-200', n: 'Leve' },
  { id: '0', n: 'Normal' },
  { id: '100', n: 'Forte' },
  { id: '200', n: 'Extra' },
]
const IC_TAM = 'M3.5 18L8 7l4.5 11M5 14.5h6M14.5 18l3-7.5 3 7.5M15.5 15.5h4'
const IC_ESP = 'M5 5v14M19 5v14M9 16l3-8 3 8M10.2 13.5h3.6'
const CORES = {
  cor: ['#ffffff', '#15151a', '#ffd84d', '#8fc6e8', '#3fe6a6', '#ff8f8f'],
  ac: ['#2b86bd', '#6d5ff0', '#3fe6a6', '#ffd84d', '#ff7a45', '#e64980'],
  bg: ['none', '#343c42', '#15151a', '#ffffff', '#6d5ff0', '#0f3d5c'],
}
const NOME_COR = { cor: 'Texto', ac: 'Destaque', bg: 'Fundo' } as const
const H = ['esq', 'centro', 'dir'] as const
const V = ['topo', 'meio', 'base'] as const
const NOME_POS = { esq: 'esquerda', centro: 'centro', dir: 'direita', topo: 'em cima', meio: 'no meio', base: 'embaixo' }

const familiaCss = (fam: string) => ({ fontFamily: '"' + fam + '",sans-serif' }) as CSSProperties

/** Sem acento e em minúsculas, para a busca. */
const simples = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Lista suspensa das fontes, por categoria e com busca: cada nome aparece escrito na própria fonte. */
export function SeletorFonte({ atual, escolher }: { atual: string; escolher: (id: string) => void }) {
  const [pos, setPos] = useState<{ x: number; y: number; w: number; alt: number; cima: boolean } | null>(null)
  const [busca, setBusca] = useState('')
  const bt = useRef<HTMLButtonElement>(null)
  const lista = useRef<HTMLDivElement>(null)
  const f = MO_FONTES.find((q) => q.id === atual) || MO_FONTES[0]
  useEffect(() => {
    if (!pos) return
    const fecha = () => setPos(null)
    const fora = (e: PointerEvent) => {
      const t = e.target as Node
      if (!lista.current?.contains(t) && !bt.current?.contains(t)) fecha()
    }
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        fecha()
        bt.current?.focus()
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        // setas: anda pelas fontes (da busca também)
        e.preventDefault()
        const bs = Array.from(lista.current?.querySelectorAll<HTMLButtonElement>('.mtxflop') || [])
        const i = bs.indexOf(document.activeElement as HTMLButtonElement)
        const n = bs.length
        if (n) bs[i < 0 ? (e.key === 'ArrowDown' ? 0 : n - 1) : (i + (e.key === 'ArrowDown' ? 1 : n - 1)) % n].focus()
      } else if (e.key === 'Enter' && document.activeElement?.tagName === 'INPUT') {
        // Enter na busca: a primeira que achou
        e.preventDefault()
        lista.current?.querySelector<HTMLButtonElement>('.mtxflop')?.click()
      }
    }
    addEventListener('pointerdown', fora, true)
    addEventListener('keydown', tecla, true)
    addEventListener('resize', fecha)
    // rolar a página fecha (rolar a própria lista não)
    const rola = (e: Event) => !lista.current?.contains(e.target as Node) && fecha()
    addEventListener('scroll', rola, true)
    lista.current?.querySelector<HTMLElement>('[aria-selected=true]')?.scrollIntoView({ block: 'center' })
    lista.current?.querySelector<HTMLInputElement>('input')?.focus()
    return () => {
      removeEventListener('pointerdown', fora, true)
      removeEventListener('keydown', tecla, true)
      removeEventListener('resize', fecha)
      removeEventListener('scroll', rola, true)
    }
  }, [pos])
  const abrir = () => {
    if (pos) return setPos(null)
    ligarFontes()
    setBusca('')
    const r = bt.current!.getBoundingClientRect()
    // abre embaixo; em cima se lá couber mais
    const baixo = innerHeight - r.bottom - 12
    const cima = r.top - 12 > baixo
    setPos({ x: r.left, y: cima ? r.top - 4 : r.bottom + 4, w: r.width, alt: Math.min(440, Math.max(220, cima ? r.top - 12 : baixo)), cima })
  }
  const q = simples(busca.trim())
  // acha pelo nome da fonte ou da categoria ("manuscritas", "serifa"...)
  const nomeCat = (c: string) => MO_FONTE_CATS.find((k) => k[0] === c)?.[1] || ''
  const achadas = q ? MO_FONTES.filter((x) => simples(x.n + ' ' + x.fam + ' ' + nomeCat(x.c)).includes(q)) : MO_FONTES
  return (
    <>
      <button ref={bt} type="button" className={'mtxfsel' + (pos ? ' on' : '')} aria-haspopup="listbox" aria-expanded={!!pos} onClick={abrir}>
        <span style={familiaCss(f.fam)}>{f.n}</span>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7 10l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {pos &&
        createPortal(
          <div
            ref={lista}
            className={'mtxflista' + (pos.cima ? ' cima' : '')}
            style={{ left: pos.x, width: Math.max(pos.w, 300), maxHeight: pos.alt, ...(pos.cima ? { bottom: innerHeight - pos.y } : { top: pos.y }) }}
          >
            <label className="mtxfbusca">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
                <path d="M16 16l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <input type="text" placeholder={'Buscar entre ' + MO_FONTES.length + ' fontes'} value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar fonte" />
            </label>
            <div className="mtxflrol" role="listbox" aria-label="Fonte">
              {MO_FONTE_CATS.map(([c, nome]) => {
                const fs = achadas.filter((x) => x.c === c)
                if (!fs.length) return null
                return (
                  <div key={c} role="group" aria-label={nome}>
                    <div className="mtxflcat">{nome}</div>
                    {fs.map((x) => (
                      <button
                        key={x.id}
                        type="button"
                        role="option"
                        aria-selected={x.id === f.id}
                        className={'mtxflop' + (x.id === f.id ? ' on' : '')}
                        onClick={() => {
                          escolher(x.id)
                          setPos(null)
                          bt.current?.focus()
                        }}
                      >
                        <span style={familiaCss(x.fam)}>{x.n}</span>
                        <small>{x.pesos.length > 1 ? x.pesos.length + ' variações' : '1 variação'}</small>
                      </button>
                    ))}
                  </div>
                )
              })}
              {!achadas.length && <div className="mtxflnada">Nenhuma fonte com “{busca.trim()}”</div>}
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}

/**
 * Lista suspensa das variações (pesos) da fonte: só as que ela tem, cada uma escrita no próprio peso. Com `padrao`,
 * a primeira opção (null) segue o peso do estilo.
 */
export function SeletorPeso({ fonte, atual, padrao, escolher }: { fonte: string; atual: number | null; padrao: number; escolher: (w: number | null) => void }) {
  const [pos, setPos] = useState<{ x: number; y: number; w: number; cima: boolean } | null>(null)
  const bt = useRef<HTMLButtonElement>(null)
  const lista = useRef<HTMLDivElement>(null)
  const f = MO_FONTES.find((q) => q.id === fonte) || MO_FONTES[0]
  const ef = pesoPerto(f, atual ?? padrao)
  useEffect(() => {
    if (!pos) return
    const fecha = () => setPos(null)
    const fora = (e: PointerEvent) => !lista.current?.contains(e.target as Node) && !bt.current?.contains(e.target as Node) && fecha()
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        fecha()
        bt.current?.focus()
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const bs = Array.from(lista.current?.querySelectorAll<HTMLButtonElement>('button') || [])
        const i = bs.indexOf(document.activeElement as HTMLButtonElement)
        const n = bs.length
        if (n) bs[i < 0 ? 0 : (i + (e.key === 'ArrowDown' ? 1 : n - 1)) % n].focus()
      }
    }
    const rola = (e: Event) => !lista.current?.contains(e.target as Node) && fecha()
    addEventListener('pointerdown', fora, true)
    addEventListener('keydown', tecla, true)
    addEventListener('resize', fecha)
    addEventListener('scroll', rola, true)
    lista.current?.querySelector<HTMLElement>('[aria-selected=true]')?.focus()
    return () => {
      removeEventListener('pointerdown', fora, true)
      removeEventListener('keydown', tecla, true)
      removeEventListener('resize', fecha)
      removeEventListener('scroll', rola, true)
    }
  }, [pos])
  const abrir = () => {
    if (pos) return setPos(null)
    void ligarFonte(f)
    const r = bt.current!.getBoundingClientRect()
    const alt = 46 + (f.pesos.length + 1) * 38
    const cima = innerHeight - r.bottom - 12 < Math.min(alt, 380) && r.top > innerHeight - r.bottom
    setPos({ x: r.left, y: cima ? r.top - 4 : r.bottom + 4, w: r.width, cima })
  }
  const opcao = (w: number | null, nome: string, peso: number, dica?: string) => {
    const on = w === atual
    return (
      <button
        key={String(w)}
        type="button"
        role="option"
        aria-selected={on}
        className={'mtxflop' + (on ? ' on' : '')}
        onClick={() => {
          escolher(w)
          setPos(null)
          bt.current?.focus()
        }}
      >
        <span style={{ ...familiaCss(f.fam), fontWeight: peso }}>{nome}</span>
        <small>{dica ?? peso}</small>
      </button>
    )
  }
  const so1 = f.pesos.length < 2
  return (
    <>
      <button
        ref={bt}
        type="button"
        className={'mtxfsel mtxpsel' + (pos ? ' on' : '')}
        aria-haspopup="listbox"
        aria-expanded={!!pos}
        aria-label={'Variação da fonte: ' + NOMES_PESO[ef] + (atual == null ? ' (do estilo)' : '')}
        title={so1 ? f.n + ' tem uma variação só' : 'Variação da fonte (' + f.pesos.length + ' no ' + f.n + ')'}
        onClick={abrir}
      >
        <span style={{ ...familiaCss(f.fam), fontWeight: ef }}>{NOMES_PESO[ef]}</span>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7 10l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {pos &&
        createPortal(
          <div
            ref={lista}
            className={'mtxflista mtxplista' + (pos.cima ? ' cima' : '')}
            style={{ left: pos.x, width: Math.max(pos.w, 220), maxHeight: 380, ...(pos.cima ? { bottom: innerHeight - pos.y } : { top: pos.y }) }}
          >
            <div className="mtxflrol" role="listbox" aria-label={'Variações do ' + f.n}>
              {opcao(null, 'Do estilo', pesoPerto(f, padrao), NOMES_PESO[pesoPerto(f, padrao)])}
              <div className="mtxflcat">{f.n} · {f.pesos.length > 1 ? f.pesos.length + ' variações' : '1 variação'}</div>
              {f.pesos.map((w) => opcao(w, NOMES_PESO[w], w))}
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}

export function TextoMotion({ m }: { m: Motion }) {
  const est = useMotion((s) => s.estilo)
  const tx = m.tx || {}
  const P = MO_EST[est]
  const mudaTx = (p: Partial<TextoMo>) =>
    mudarMotion(m.id, (x) => {
      const n: TextoMo = { ...x.tx, ...p }
      for (const k of Object.keys(n) as (keyof TextoMo)[]) if (n[k] == null || n[k] === '' || n[k] === 0 || n[k] === false) delete n[k]
      return { tx: Object.keys(n).length ? n : undefined }
    })
  const ef = moXfEf(m, est)
  const s = ef?.s ?? 1
  // tamanho: escala em volta do centro do motion (ele cresce no lugar)
  const mudaTam = (s2: number) => {
    const e = moXfEf(m, est) || { x: 0, y: 0, s: 1 }
    const b = moBBox(m, est)
    const bx = (b.x0 + b.x1) / 2
    const by = (b.y0 + b.y1) / 2
    const cx = (e.x || 0) + bx * (e.s || 1)
    const cy = (e.y || 0) + by * (e.s || 1)
    mudarMotion(m.id, { xf: { x: Math.round(cx - bx * s2), y: Math.round(cy - by * s2), s: s2 } })
  }
  const temPos = !!moXfEm(m, est, 'esq', 'topo')
  const padraoCor = { cor: P.tx, ac: P.ac, bg: P.bg }

  const cores = (k: 'cor' | 'ac' | 'bg'): Amostra[] => [
    { c: padraoCor[k], dica: 'A do estilo', tipo: 'pad' },
    ...CORES[k].map((c) => ({ c, dica: c === 'none' ? 'Sem fundo' : c, tipo: c === 'none' ? ('nada' as const) : undefined })),
  ]

  return (
    <section className="metxt" aria-label="Texto e posição">
      <header>
        <h3 className="metit">Texto e posição</h3>
        {(m.tx || m.xf) && (
          <button type="button" className="vzlink" onClick={() => mudarMotion(m.id, { tx: undefined, xf: undefined })}>
            Voltar ao padrão
          </button>
        )}
      </header>
      <div className="meduo">
        <SeletorFonte atual={tx.fonte || 'poppins'} escolher={(id) => mudaTx({ fonte: id === 'poppins' ? undefined : id })} />
        <button type="button" className="meaa" aria-pressed={!!tx.caixa} title="Tudo em maiúsculas" onClick={() => mudaTx({ caixa: !tx.caixa })}>
          AA
        </button>
      </div>
      <Escolha rotulo="Peso do texto" atual={String(tx.peso || 0)} escolher={(v) => mudaTx({ peso: +v })} opcoes={PESOS} />
      <div className="mereguas">
        <Regua d={IC_TAM} nome="Tamanho" txt={Math.round(s * 100) + '%'} v={Math.round(s * 100)} min={30} max={160} step={1} mudar={(v) => mudaTam(v / 100)} />
        <Regua d={IC_ESP} nome="Espaçamento" title="Espaço entre as letras" txt={(tx.esp || 0).toLocaleString('pt-BR') + ' px'} v={tx.esp || 0} min={0} max={16} step={0.5} mudar={(v) => mudaTx({ esp: v })} />
      </div>
      <div className="mecorpos">
        <div>
          {(['cor', 'ac', 'bg'] as const).map((k) => (
            <Cores key={k} nome={NOME_COR[k]} amostras={cores(k)} atual={tx[k] || 'pad'} escolher={(a) => mudaTx({ [k]: a.tipo === 'pad' ? undefined : a.c })} livre={(c) => mudaTx({ [k]: c })} />
          ))}
        </div>
        {temPos && (
          // o quadro do vídeo em nove partes, com o apresentador no meio
          <div className="meposg" role="group" aria-label="Posição no quadro">
            <svg viewBox="0 0 96 54" aria-hidden="true">
              <path d="M48 12a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19zM24 54c1.5-13 10-19 24-19s22.5 6 24 19z" />
            </svg>
            {V.map((v) =>
              H.map((h) => (
                <button
                  key={h + v}
                  type="button"
                  title={'Encostar ' + NOME_POS[v] + ', ' + NOME_POS[h]}
                  aria-label={'Encostar ' + NOME_POS[v] + ', ' + NOME_POS[h]}
                  onClick={() => {
                    const x = moXfEm(m, est, h, v)
                    if (x) mudarMotion(m.id, { xf: x })
                  }}
                >
                  <i />
                </button>
              )),
            )}
          </div>
        )}
      </div>
    </section>
  )
}
