// As camadas do estúdio e o tempo delas, juntos: cada linha é uma camada (a de cima fica na frente), e a barra dela começa na hora em que ela entra. A parte
// clara do começo é a chegada. Arrastar a barra muda a hora; arrastar o nome muda a ordem.
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { adiar, horaPerto, porNaOrdem } from '../core/estudio'
import { ehTexto, type CamadaLivre, type DesenhoLivre } from '../core/motionLivre'
import { Segundos } from './EscolherMotion'
import { alternar, arrastar, escolher, escreverEm, irParaInstante, mudar, mudarDuracao, pausarEstudio, relogio, tocarEstudio, useEstudio } from './estudioEstado'
import { abrirMenuCamada } from './EstudioMenu'
import { IconeCamada, nomeDaCamada } from './EstudioPecas'
import { pecaDo } from './motionLivre'

const segs = (t: number) => t.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' s'
let nGesto = 0

export function Camadas() {
  const d = useEstudio((s) => s.d)!
  const sel = useEstudio((s) => s.sel)
  const tocando = useEstudio((s) => s.tocando)
  const { entram } = pecaDo(d)
  const linhas = d.camadas.toReversed()

  // a agulha: anda sem passar pelo React
  const grade = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let antes: number | null | undefined
    const andar = (t: number | null, dur: number) => {
      const x = t == null ? null : Math.min(1, t / dur)
      if (x === antes || !grade.current) return
      antes = x
      grade.current.style.setProperty('--t', String(x ?? 0))
      grade.current.classList.toggle('noinstante', x != null)
    }
    relogio.ouvem.add(andar)
    return () => void relogio.ouvem.delete(andar)
  }, [])

  // ---------- a régua ----------
  const rolar = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    irParaInstante(((e.clientX - r.left) / r.width) * d.dur)
  }

  // ---------- a hora de entrar ----------
  const barra = useRef<{ base: DesenhoLivre; ids: string[]; x: number; q: number; w: number; gesto: string; andou: boolean } | null>(null)
  const pegar = (e: PointerEvent<HTMLElement>, c: CamadaLivre) => {
    if (e.button !== 0) return
    if (e.shiftKey || e.ctrlKey || e.metaKey) return alternar(c.id)
    const ids = sel.includes(c.id) ? sel : [c.id]
    if (ids !== sel) escolher(ids)
    if (!(e.target as HTMLElement).closest('.estbarrinha')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    barra.current = { base: d, ids, x: e.clientX, q: c.quando, w: e.currentTarget.clientWidth, gesto: 't' + ++nGesto, andou: false }
  }
  const levar = (e: PointerEvent<HTMLElement>) => {
    const b = barra.current
    if (!b || (!b.andou && Math.abs(e.clientX - b.x) < 3)) return
    b.andou = true
    const porPx = b.base.dur / b.w
    const q = Math.max(0, horaPerto(b.base, b.ids, b.q + (e.clientX - b.x) * porPx, e.ctrlKey ? 0 : 6 * porPx))
    arrastar(adiar(b.base, b.ids, q - b.q), b.base, b.gesto, true)
  }

  // ---------- a ordem ----------
  const [solta, setSolta] = useState<{ id: string; de: number; dy: number; alt: number } | null>(null)
  const nome = useRef<{ id: string; i: number; y: number; alt: number } | null>(null)
  const para = solta ? Math.max(0, Math.min(linhas.length - 1, solta.de + Math.round(solta.dy / solta.alt))) : 0
  const largar = () => {
    if (solta) mudar((x) => porNaOrdem(x, solta.id, linhas.length - 1 - para))
    nome.current = null
    setSolta(null)
  }
  const passos = Array.from({ length: Math.floor(d.dur) + 1 }, (_, i) => i)
  return (
    <section className="estcam" aria-label="Camadas e tempo">
      <div className={'estgrade' + (solta ? ' arrasta' : '')} ref={grade} style={{ '--n': linhas.length } as CSSProperties}>
        <div className="estcab">
          <button type="button" className="estplay" disabled={!d.camadas.length} aria-label={tocando ? 'Pausar' : 'Tocar'} title={(tocando ? 'Pausar' : 'Tocar') + ' (Espaço)'} onClick={() => (tocando ? pausarEstudio() : tocarEstudio())}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={tocando ? 'M8 6.5h2.6v11H8zM13.4 6.5H16v11h-2.6z' : 'M8.5 5.8v12.4L18.6 12z'} fill="currentColor" />
            </svg>
          </button>
          <Segundos valor={d.dur} padrao={5} dica="Quanto tempo o motion fica na tela" mudar={(v) => mudarDuracao(v ?? 5)} />
        </div>
        <div
          className="estregua"
          title="Clique para ver um instante"
          onPointerDown={(e) => {
            if (e.button !== 0 || !d.camadas.length) return
            e.currentTarget.setPointerCapture(e.pointerId)
            rolar(e)
          }}
          onPointerMove={(e) => e.buttons && e.currentTarget.hasPointerCapture(e.pointerId) && rolar(e)}
        >
          {passos.map((s) => (
            <i key={s} style={{ left: (s / d.dur) * 100 + '%' }}>
              {s / d.dur < 0.97 && s + 's'}
            </i>
          ))}
        </div>
        {linhas.map((c, i) => {
          const on = sel.includes(c.id)
          const minha = solta?.id === c.id
          const vai = !solta || minha ? 0 : solta.de < i && i <= para ? -1 : solta.de > i && i >= para ? 1 : 0
          const nomeDela = nomeDaCamada(c)
          return (
            <div
              key={c.id}
              className={'estlin' + (on ? ' on' : '') + (minha ? ' solta' : '')}
              style={solta ? ({ transform: `translateY(${minha ? solta.dy : vai * solta.alt}px)` } as CSSProperties) : undefined}
              onContextMenu={(e) => abrirMenuCamada(e, c.id)}
            >
              <button
                type="button"
                className="estnome"
                aria-pressed={on}
                title={nomeDela + '\nArraste para mudar a ordem'}
                onPointerDown={(e) => {
                  if (e.button !== 0) return
                  if (e.shiftKey || e.ctrlKey || e.metaKey) return alternar(c.id)
                  if (!on || sel.length > 1) escolher([c.id])
                  nome.current = { id: c.id, i, y: e.clientY, alt: e.currentTarget.parentElement!.offsetHeight + 2 }
                  e.currentTarget.setPointerCapture(e.pointerId)
                }}
                onPointerMove={(e) => {
                  const n = nome.current
                  if (n && (solta || Math.abs(e.clientY - n.y) > 4)) setSolta({ id: n.id, de: n.i, dy: e.clientY - n.y, alt: n.alt })
                }}
                onPointerUp={largar}
                onPointerCancel={largar}
                onDoubleClick={() => ehTexto(c) && escreverEm(c.id)}
              >
                <IconeCamada c={c} />
                <span>{nomeDela}</span>
              </button>
              <div className="esttrilho" onPointerDown={(e) => pegar(e, c)} onPointerMove={levar} onPointerUp={() => (barra.current = null)} onPointerCancel={() => (barra.current = null)}>
                <div className="estbarrinha" title={'Entra em ' + segs(c.quando) + '\nArraste para mudar a hora'} style={{ left: (c.quando / d.dur) * 100 + '%', '--e': Math.min(1, ((entram.get(c.id) ?? c.quando) - c.quando) / Math.max(0.1, d.dur - c.quando)) } as CSSProperties} />
              </div>
            </div>
          )
        })}
        <i className="estagulha" aria-hidden="true" />
      </div>
    </section>
  )
}
