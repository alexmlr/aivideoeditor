// Desenha uma cena que explica a tela (cenas.ts): as peças vão de um lugar ao outro sozinhas (a transição é do CSS), e o ponteiro clica. Com
// menos movimento, ela fica parada no quadro que se pedir.
import { memo, useEffect, useState, type CSSProperties } from 'react'
import { mouseEm, poseEm, type CenaDados, type Peca, type Pose, type Sinal } from './cenaDados'
import { semMascote } from './cenasSem'
import { IconeVidro } from './IconesVidro'
import { ImagemSem } from './ImagensSem'
import { MundoZivo } from './MundosZivo'
import { semMovimento, usePref } from './preferencias'
import './cena.css'

/** O quadro de agora, que anda sozinho e volta ao começo, e como ir a um deles. A aba escondida espera. */
export function useQuadros(c: CenaDados, ms = 1900): [number, (q: number) => void] {
  const [{ q, vez }, setQ] = useState({ q: 0, vez: 0 })
  const n = c.quadros.length
  useEffect(() => {
    if (n < 2 || semMovimento()) return
    const t = window.setInterval(() => document.hidden || setQ((s) => ({ q: (s.q + 1) % n, vez: s.vez })), ms)
    return () => clearInterval(t)
  }, [n, ms, vez])
  return [q % n, (x) => setQ((s) => ({ q: x, vez: s.vez + 1 }))]
}

const ONDA = Array.from({ length: 46 }, (_, i) => 0.28 + 0.72 * Math.abs(Math.sin(i * 1.9) * Math.cos(i * 0.47 + 0.6)))
const SINAIS: Record<Sinal, string> = {
  toca: 'M9 6.5v11l9-5.500z',
  corta: 'M9.3 8.300a2.8 2.8 0 1 1-5.6 0 2.8 2.8 0 0 1 5.6 0zM9.3 15.700a2.8 2.8 0 1 1-5.6 0 2.8 2.8 0 0 1 5.6 0zM8.8 9.800L20 17M8.8 14.200L20 7',
  lapis: 'M4.5 19.500l1-4L16 5l3 3L8.5 18.500zM14 7l3 3',
  nota: 'M9 17.500V6.500l10-2v11M9 17.500a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 15.500a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  certo: 'M5 12.500l4.5 4.500L19 7.5',
}

function Dentro({ p, a, sem }: { p: Peca; a: Pose; sem: boolean }) {
  const { v } = a
  const escrito = a.txt ?? p.txt
  const txt = sem && escrito ? semMascote(escrito) : escrito
  if (p.t === 'pessoa' || p.t === 'foto') return sem ? <ImagemSem k={a.mundo ?? 'fala'} /> : <MundoZivo k={a.mundo ?? 'fala'} />
  if (p.t === 'pasta')
    return (
      <>
        <svg viewBox="0 0 48 38">
          <path d="M3 8a4 4 0 0 1 4-4h11l5 5h18a4 4 0 0 1 4 4v18a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z" />
          <path d="M3 15h42v16a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z" />
        </svg>
        <span>{txt}</span>
      </>
    )
  if (p.t === 'onda')
    return (
      <svg viewBox="0 0 138 100" preserveAspectRatio="none">
        <path d={ONDA.map((h, k) => `M${k * 3 + 0.4} ${50 - h * 48}h1.9v${h * 96}h-1.9z`).join('')} />
      </svg>
    )
  if (p.t === 'fala')
    return (
      <>
        <span>
          {txt}
          <s />
        </span>
        <u style={{ width: (v ?? 0) + '%' }} />
      </>
    )
  if (p.t === 'sinal') return <svg viewBox="0 0 24 24"><path d={SINAIS[p.sinal!]} /></svg>
  if (p.t === 'icone') return <IconeVidro k={p.ico!} />
  if (p.t === 'regua' || p.t === 'enche') return v == null ? null : <><i style={{ width: v + '%' }} />{p.t === 'regua' && <b style={{ left: v + '%' }} />}</>
  if (p.t === 'chave') return <i />
  if (p.t === 'solta') return <><svg viewBox="0 0 24 24"><path d="M12 16V5M7.5 9.5L12 5l4.5 4.5M5 19h14" /></svg>{txt && <span>{txt}</span>}</>
  // (a fala muda: o balão de agora entra no lugar do outro)
  if (p.t === 'balao') return <span key={txt}>{txt}</span>
  return txt ? <span>{txt}</span> : null
}

/** sem = nunca com o mascote (senão, vale a preferência da pessoa). */
export const Cena = memo(function Cena({ c, q, className = '', sem }: { c: CenaDados; q: number; className?: string; sem?: boolean }) {
  const guia = usePref((s) => s.guia)
  const semEle = sem || guia === 'sem'
  const m = mouseEm(c, q)
  return (
    <div className={'cncena ' + className + (m?.clica ? ' clica' : '')} aria-hidden="true">
      {c.pecas.map((p, i) => {
        const a = poseEm(p, q)
        const de = { left: a.x + '%', top: a.y + '%', width: a.w + '%', height: a.h + '%', opacity: a.o ?? 1, '--s': a.s ?? 1, '--h': a.h, '--cl': a.cl, '--v': (a.v ?? 100) / 100, '--r': (a.r ?? 0) + 'deg', '--r2': (a.r2 ?? 0) + 'deg', '--tom': (a.tom ?? 0) + 'deg' } as CSSProperties
        return (
          <div key={i} className={'cnp cn-' + p.t + (p.ia ? ' ia' : '') + (p.pe ? ' pe' : '') + (a.on ? ' on' : '')} style={de}>
            <Dentro p={p} a={a} sem={semEle} />
          </div>
        )
      })}
      {m && (
        <span className="cnmouse" style={{ left: m.x + '%', top: m.y + '%' }}>
          {m.clica && <i key={'c' + q} />}
          <svg key={'m' + q} viewBox="0 0 24 24">
            <path d="M5 3.5l14 8-6.2 1.6L9.6 19z" />
          </svg>
        </span>
      )}
    </div>
  )
})

/** A cena que se repete sozinha, sem texto ao lado. */
export function CenaViva({ c, ms, className, sem }: { c: CenaDados; ms?: number; className?: string; sem?: boolean }) {
  const [q] = useQuadros(c, ms)
  // (sem movimento, ela mostra como ficou)
  return <Cena c={c} q={semMovimento() ? c.quadros.length - 1 : q} className={className} sem={sem} />
}
