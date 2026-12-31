// Editor do motion → "Texto e posição": fonte, peso, tamanho, espaço entre letras, maiúsculas, cores (texto, destaque
// e fundo) e a posição (PosicaoMotion.tsx). Fica gravado no motion (tx e xf): vale na prévia, nas miniaturas e no export.
// Num motion feito do zero, só o tamanho e a posição: a letra e as cores de cada parte mudam no estúdio.
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { coresNoPar, NOMES_COR } from '../core/kits'
import { MO_TPL, type Motion, type TextoMo } from '../core/motion'
import { ehCena } from '../core/motionCena'
import { useTrechos } from './agora'
import { ligarFonte, ligarFontes, MO_FONTE_CATS, MO_FONTES, NOMES_PESO, pesoPerto } from './fontesMo'
import { useKits } from './kits'
import { fichaDe, moBBox, moXfEf, quadroMo } from './motionDesenho'
import { useVertical } from './MiniMotion'
import { mudarMotion } from './motionEstado'
import { situar } from './motionSituado'
import { Cores, Escolha, Regua, type Amostra } from './PecasMeio'
import { PosicaoMotion } from './PosicaoMotion'
import { useRostos } from './rostos'

const PESOS = [
  { id: '-200', n: 'Leve' },
  { id: '0', n: 'Normal' },
  { id: '100', n: 'Forte' },
  { id: '200', n: 'Extra' },
]
const IC_TAM = 'M3.5 18L8 7l4.5 11M5 14.5h6M14.5 18l3-7.5 3 7.5M15.5 15.5h4'
const IC_ESP = 'M5 5v14M19 5v14M9 16l3-8 3 8M10.2 13.5h3.6'
/** Além das do kit. */
const CORES = {
  cor: ['#ffffff', '#15151a', '#ffd84d', '#8fc6e8', '#3fe6a6'],
  ac: ['#ffd84d', '#ff7a45', '#e64980', '#6d5ff0', '#3fe6a6'],
  ac2: ['#8fc6e8', '#ffd84d', '#ff7a45', '#6d5ff0', '#3fe6a6'],
  ac3: ['#ffffff', '#ffd84d', '#e64980', '#8fc6e8', '#3fe6a6'],
  bg: ['#ffffff', '#15151a', '#6d5ff0', '#0f3d5c', '#ffe14a'],
}
const NOME_COR = { ac: NOMES_COR[0], ac2: NOMES_COR[1], ac3: NOMES_COR[2], cor: 'Texto', bg: 'Fundo' } as const
type CorMo = keyof typeof NOME_COR

const familiaCss = (fam: string) => ({ fontFamily: '"' + fam + '",sans-serif' }) as CSSProperties

/** Sem acento e em minúsculas, para a busca. */
const simples = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Onde a lista aparece: numa janela, dentro dela; senão, por cima da página. */
const emCima = (el: HTMLElement): HTMLElement => el.closest('dialog') ?? document.body

/**
 * Lista suspensa das fontes, por categoria e com busca: cada nome aparece escrito na própria fonte. Com `padrao`, a primeira opção
 * tem esse nome e vale por não escolher nenhuma (id vazio).
 */
export function SeletorFonte({ atual, escolher, padrao }: { atual: string; escolher: (id: string) => void; padrao?: string }) {
  const [pos, setPos] = useState<{ x: number; y: number; w: number; alt: number; cima: boolean; em: HTMLElement } | null>(null)
  const [busca, setBusca] = useState('')
  const bt = useRef<HTMLButtonElement>(null)
  const lista = useRef<HTMLDivElement>(null)
  const nenhuma = !!padrao && !atual
  const f = MO_FONTES.find((q) => q.id === atual) || MO_FONTES[0]
  const pegar = (id: string) => {
    escolher(id)
    setPos(null)
    bt.current?.focus()
  }
  useEffect(() => {
    if (!pos) return
    const fecha = () => setPos(null)
    const fora = (e: PointerEvent) => {
      const t = e.target as Node
      if (!lista.current?.contains(t) && !bt.current?.contains(t)) fecha()
    }
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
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
    setPos({ x: r.left, y: cima ? r.top - 4 : r.bottom + 4, w: r.width, alt: Math.min(440, Math.max(220, cima ? r.top - 12 : baixo)), cima, em: emCima(bt.current!) })
  }
  const q = simples(busca.trim())
  // acha pelo nome da fonte ou da categoria ("manuscritas", "serifa"...)
  const nomeCat = (c: string) => MO_FONTE_CATS.find((k) => k[0] === c)?.[1] || ''
  const achadas = q ? MO_FONTES.filter((x) => simples(x.n + ' ' + x.fam + ' ' + nomeCat(x.c)).includes(q)) : MO_FONTES
  return (
    <>
      <button ref={bt} type="button" className={'mtxfsel' + (pos ? ' on' : '')} aria-haspopup="listbox" aria-expanded={!!pos} onClick={abrir}>
        <span style={nenhuma ? undefined : familiaCss(f.fam)}>{nenhuma ? padrao : f.n}</span>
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
              {padrao && !q && (
                <button type="button" role="option" aria-selected={nenhuma} className={'mtxflop' + (nenhuma ? ' on' : '')} onClick={() => pegar('')}>
                  <span>{padrao}</span>
                </button>
              )}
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
                        aria-selected={!nenhuma && x.id === f.id}
                        className={'mtxflop' + (!nenhuma && x.id === f.id ? ' on' : '')}
                        onClick={() => pegar(x.id)}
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
          pos.em,
        )}
    </>
  )
}

/**
 * Lista suspensa das variações (pesos) da fonte: só as que ela tem, cada uma escrita no próprio peso. Com `padrao`,
 * a primeira opção (null) segue o peso do estilo.
 */
export function SeletorPeso({ fonte, atual, padrao, escolher }: { fonte: string; atual: number | null; padrao?: number; escolher: (w: number | null) => void }) {
  const [pos, setPos] = useState<{ x: number; y: number; w: number; cima: boolean; em: HTMLElement } | null>(null)
  const bt = useRef<HTMLButtonElement>(null)
  const lista = useRef<HTMLDivElement>(null)
  const f = MO_FONTES.find((q) => q.id === fonte) || MO_FONTES[0]
  const ef = pesoPerto(f, atual ?? padrao ?? 700)
  useEffect(() => {
    if (!pos) return
    const fecha = () => setPos(null)
    const fora = (e: PointerEvent) => !lista.current?.contains(e.target as Node) && !bt.current?.contains(e.target as Node) && fecha()
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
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
    setPos({ x: r.left, y: cima ? r.top - 4 : r.bottom + 4, w: r.width, cima, em: emCima(bt.current!) })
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
              {padrao != null && opcao(null, 'Do estilo', pesoPerto(f, padrao), NOMES_PESO[pesoPerto(f, padrao)])}
              <div className="mtxflcat">{f.n} · {f.pesos.length > 1 ? f.pesos.length + ' variações' : '1 variação'}</div>
              {f.pesos.map((w) => opcao(w, NOMES_PESO[w], w))}
            </div>
          </div>,
          pos.em,
        )}
    </>
  )
}

export function TextoMotion({ m }: { m: Motion }) {
  useKits() // (um ajuste no kit muda as cores e o tamanho daqui)
  const kit = fichaDe(m.kit)
  const Q = quadroMo(useVertical())
  const tx = m.tx || {}
  const { marca } = tx
  const mudaTx = (p: Partial<TextoMo>) =>
    mudarMotion(m.id, (x) => {
      const n: TextoMo = { ...x.tx, ...p }
      for (const k of Object.keys(n) as (keyof TextoMo)[]) if (n[k] == null || n[k] === '' || n[k] === 0) delete n[k]
      return { tx: Object.keys(n).length ? n : undefined }
    })
  useRostos((e) => e.v) // (o lugar dele muda quando o rosto é achado)
  const no = situar(m, useTrechos())
  const { x, y, s } = moXfEf(no, Q) ?? { x: 0, y: 0, s: 1 }
  // tamanho: escala em volta do centro do motion (ele cresce no lugar)
  const mudaTam = (s2: number) => {
    const { x0, y0, x1, y1 } = moBBox(no, Q)
    mudarMotion(m.id, { xf: { x: Math.round(x + ((x0 + x1) * (s - s2)) / 2), y: Math.round(y + ((y0 + y1) * (s - s2)) / 2), s: s2 } })
  }
  const caixa = tx.caixa ?? kit.caixa
  // a do template (ou a da marca da pessoa), as outras cores dele e mais algumas
  const { fundo, tinta, destaque, destaque2, extra } = marca ? coresNoPar(kit.cores, marca) : kit.cores
  const dele = { cor: kit.cores.tinta, ac: kit.cores.destaque, ac2: kit.cores.destaque2, ac3: kit.cores.extra, bg: kit.cores.fundo }
  const doKit = { cor: [tinta, fundo, destaque], ac: [destaque, destaque2, extra, ...(marca ? [kit.cores.destaque, kit.cores.destaque2] : [])], ac2: [destaque2, destaque, extra], ac3: [extra, destaque, destaque2], bg: [fundo, dele.bg, tinta, destaque, destaque2] }
  const cores = (k: CorMo): Amostra[] => {
    const [pad, ...outras] = doKit[k]
    const cs = [...new Set([...outras, ...CORES[k]])].filter((c) => c !== pad).slice(0, k === 'bg' ? 5 : 6)
    return [{ c: pad, dica: pad === dele[k] ? 'A do template' : 'A da sua marca', tipo: 'pad' }, ...(k === 'bg' && !ehCena(m.tpl) ? [{ c: 'none', dica: 'Sem fundo', tipo: 'nada' as const }] : []), ...cs.map((c) => ({ c, dica: c }))]
  }

  const tamanho = <Regua d={IC_TAM} nome="Tamanho" txt={Math.round(s * 100) + '%'} v={Math.round(s * 100)} min={30} max={160} step={1} mudar={(v) => mudaTam(v / 100)} />
  const lugar = !MO_TPL[m.tpl].cheia && <PosicaoMotion m={m} Q={Q} />
  if (m.tpl === 'lv')
    return (
      <section className="metxt" aria-label="Tamanho e posição">
        <header>
          <h3 className="metit">Tamanho e posição</h3>
        </header>
        <div className="mecorpos">
          <div>{tamanho}</div>
          {lugar}
        </div>
      </section>
    )

  return (
    <section className="metxt" aria-label="Texto e posição">
      <header>
        <h3 className="metit">Texto e posição</h3>
      </header>
      <div className="meduo">
        <SeletorFonte atual={tx.fonte || ''} padrao="Fontes do template" escolher={(id) => mudaTx({ fonte: id || undefined })} />
        <button type="button" className="meaa" aria-pressed={caixa} title="Títulos em maiúsculas" onClick={() => mudaTx({ caixa: !caixa === kit.caixa ? undefined : !caixa })}>
          AA
        </button>
      </div>
      <Escolha rotulo="Peso do texto" atual={String(tx.peso || 0)} escolher={(v) => mudaTx({ peso: +v })} opcoes={PESOS} />
      <div className="mereguas">
        {tamanho}
        <Regua d={IC_ESP} nome="Espaçamento" title="Espaço entre as letras" txt={(tx.esp || 0).toLocaleString('pt-BR') + ' px'} v={tx.esp || 0} min={0} max={16} step={0.5} mudar={(v) => mudaTx({ esp: v })} />
      </div>
      <div className="mecorpos">
        <div>
          {(Object.keys(NOME_COR) as CorMo[]).map((k) => (
            <Cores key={k} nome={NOME_COR[k]} amostras={cores(k)} atual={tx[k] || 'pad'} escolher={(a) => mudaTx({ [k]: a.tipo === 'pad' ? undefined : a.c })} livre={(c) => mudaTx({ [k]: c })} />
          ))}
        </div>
        {lugar}
      </div>
    </section>
  )
}
