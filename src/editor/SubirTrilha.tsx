// "Subir a trilha com esta mídia" (Controle de Efeitos, na parte Som): enquanto a mídia aparece, a música cresce; quando ela acaba, já voltou ao
// normal. O desenho é a própria trilha naquele ponto do vídeo, e tocar nele faz ouvir a passagem. A conta está em core/audio/sons.ts (subidaEm).
import { useRef, type CSSProperties } from 'react'
import { SOBE_COM, type Mistura } from '../core/audio/sons'
import { abrirSons } from './abrirSons'
import { useAcompanha, useBarrasDaTrilha } from './AbaSons'
import { trechosAgora } from './agora'
import { definirSubida, insertAtual, insRotulo } from './buscaInserts'
import { Traco } from './ControleVoz'
import { IconeTocar } from './IconeTocar'
import { trechoDaMidia, type RefMidia } from './insercaoPool'
import { OndaBarras } from './OndaBarras'
import { Regua } from './PecasMeio'
import { previaAtual } from './previa'
import { useCriados, useMistura } from './sonsVideo'
import './abaSons.css'
import './subirTrilha.css'

export const IC_SOBE = 'M8.3 17.2V5.6l5.4-1.2M8.3 17.2a2.6 2.6 0 1 1-5.2 0 2.6 2.6 0 0 1 5.2 0zM17.8 19.5V9.5M14.2 13.1l3.6-3.6 3.6 3.6'
const IC_RAMPA = 'M2.5 17.5h3.8l3.2-10h5l3.2 10h3.8'
/** O quanto em palavras: até quantos dB cada uma vale. */
const FORCA: [number, string][] = [[5, 'Um pouco'], [8, 'Presente'], [12, 'Em destaque'], [99, 'Toma conta']]
const pt = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** tocar = ouvir de um ponto a outro do vídeo editado (s). */
export function SubirTrilha({ refs, tocar }: { refs: RefMidia[]; tocar: (a: number, b: number) => void }) {
  const tr = useMistura()?.trilha
  const v = insertAtual(refs[0].uid, refs[0].camada)
  const nome = 'Subir a trilha com esta' + (refs.length > 1 ? 's mídias' : ' mídia')
  if (!v) return null
  if (!tr)
    return (
      <button type="button" className="asmtroca cesobe sem" title="Abre a aba Trilha e Efeitos Sonoros" onClick={() => abrirSons()}>
        <Traco d={IC_SOBE} />
        <span>
          {nome}
          <small>O vídeo ainda não tem trilha sonora</small>
        </span>
        <b>Escolher a trilha</b>
      </button>
    )
  const { db, s } = v.sobe ?? SOBE_COM.padrao
  const on = !!v.sobe
  return (
    <section className={'cesobe' + (on ? ' on' : '')} aria-label={nome}>
      <button type="button" role="switch" aria-checked={on} className="asmliga" onClick={() => definirSubida(refs, on ? null : {})}>
        <Traco d={IC_SOBE} />
        <span>
          {nome}
          <small>A música cresce enquanto ela aparece e volta ao normal no fim</small>
        </span>
        <i className="vzchave" aria-hidden="true" />
      </button>
      {on && (
        <>
          <Passagem refs={refs} tr={tr} s={s} tocar={tocar} />
          <div className="ceregs">
            <Regua d={IC_SOBE} nome="Quanto sobe" nota={FORCA.find(([ate]) => db <= ate)![1]} txt={'+' + db + ' dB'} v={db} {...SOBE_COM.db} step={1} mudar={(x) => definirSubida(refs, { db: x })} />
            <Regua d={IC_RAMPA} nome="Transição" nota="Para subir e para voltar" txt={s < 0.05 ? 'de uma vez' : pt(s) + ' s'} v={s} {...SOBE_COM.s} step={0.1} mudar={(x) => definirSubida(refs, { s: x })} />
          </div>
        </>
      )}
    </section>
  )
}

/** A trilha em volta das mídias, com o lugar de cada uma marcado por cima. */
function Passagem({ refs, tr, s, tocar }: { refs: RefMidia[]; tr: NonNullable<Mistura['trilha']>; s: number; tocar: (a: number, b: number) => void }) {
  const ref = useRef<HTMLButtonElement>(null)
  const som = useCriados((x) => x.lista.find((c) => c.id === tr.som))?.som
  const zonas = refs.flatMap((r) => {
    const t = trechoDaMidia(r)
    const v = insertAtual(r.uid, r.camada)
    return t && v ? [{ ...t, v, k: r.uid + '.' + r.camada }] : []
  })
  const a = Math.min(...zonas.map((z) => z.a))
  const b = Math.max(...zonas.map((z) => z.b))
  const folga = Math.max(1.2, s, (b - a) * 0.28)
  const x0 = Math.max(0, a - folga)
  const x1 = Math.min(trechosAgora().edDur, b + folga)
  const forca = useBarrasDaTrilha(som, tr, x0, x1)
  useAcompanha(ref, (el, ag, tocando) => {
    el.style.setProperty('--ag', String((ag - x0) / (x1 - x0)))
    el.classList.toggle('toca', tocando)
  })
  if (!zonas.length) return null
  const pc = (x: number) => ((x - x0) / (x1 - x0)) * 100 + '%'
  // (a trilha pode ter sido encurtada: aqui ela não toca)
  const muda = tr.ate <= a || tr.desde >= b
  const ouvir = () => {
    const p = previaAtual.p
    if (p && !p.paused) p.pause()
    else tocar(x0, x1)
  }
  return (
    <button type="button" ref={ref} className="cespas" title={muda ? 'A trilha não toca neste ponto do vídeo' : 'Ouvir a passagem'} aria-label="Ouvir a passagem" onClick={ouvir}>
      <span className="cesonda">
        {zonas.map((z) => (
          <span key={z.k} className="zona" style={{ left: pc(z.a), width: ((z.b - z.a) / (x1 - x0)) * 100 + '%' } as CSSProperties}>
            <i style={z.v.thumb ? { backgroundImage: `url("${z.v.thumb}")` } : undefined} />
            <b>{insRotulo(z.v)}</b>
          </span>
        ))}
        <OndaBarras forca={forca} barra={2.5} vao={1.5} />
        {muda && <em>A trilha não toca neste ponto do vídeo</em>}
        <i className="ag" aria-hidden="true" />
      </span>
      <span className="asmtoca" aria-hidden="true">
        <IconeTocar tocando={false} />
        <IconeTocar tocando />
      </span>
    </button>
  )
}
