// As bandeiras dos idiomas, desenhadas aqui: o Windows não mostra os emojis de bandeira. São versões simples, para reconhecer em
// tamanho pequeno (o quadro é de 24 × 16).
import type { ReactNode } from 'react'

const R = (x: number, y: number, w: number, h: number, c: string, k?: number) => <rect key={k} x={x} y={y} width={w} height={h} fill={c} />
/** Faixas deitadas ou em pé; cada uma é uma cor ou [cor, quanto ela ocupa]. */
type Faixa = string | [string, number]
function faixas(l: Faixa[], emPe = false): ReactNode {
  const ps = l.map((x) => (typeof x === 'string' ? ([x, 1] as const) : x))
  const total = ps.reduce((a, [, n]) => a + n, 0)
  let em = 0
  return ps.map(([c, n], i) => {
    const t = ((emPe ? 24 : 16) * n) / total
    // (um tantinho a mais: sem uma linha clara entre as faixas)
    const r = emPe ? R(em, 0, t + 0.3, 16, c, i) : R(0, em, 24, t + 0.3, c, i)
    em += t
    return r
  })
}
const cruz = (fundo: string, larga: string, fina?: string) => (
  <>
    {R(0, 0, 24, 16, fundo)}
    {R(6.5, 0, 4, 16, larga)}
    {R(0, 6, 24, 4, larga)}
    {fina && R(7.5, 0, 2, 16, fina)}
    {fina && R(0, 7, 24, 2, fina)}
  </>
)
const estrela = (x: number, y: number, r: number, c: string) => (
  <polygon fill={c} points={Array.from({ length: 10 }, (_, i) => [x + Math.sin((i * Math.PI) / 5) * (i % 2 ? r * 0.4 : r), y - Math.cos((i * Math.PI) / 5) * (i % 2 ? r * 0.4 : r)].map((v) => v.toFixed(2)).join(',')).join(' ')} />
)
const bola = (x: number, y: number, r: number, c: string) => <circle cx={x} cy={y} r={r} fill={c} />

const DESENHOS: Record<string, ReactNode> = {
  en: (
    <>
      {faixas(['#b22234', '#fff', '#b22234', '#fff', '#b22234', '#fff', '#b22234'])}
      {R(0, 0, 11, 9.2, '#3c3b6e')}
      {[2, 5.5, 9].flatMap((x) => [2.2, 4.7, 7.2].map((y) => <circle key={x + '-' + y} cx={x} cy={y} r={0.75} fill="#fff" />))}
    </>
  ),
  es: faixas(['#c60b1e', ['#ffc400', 2], '#c60b1e']),
  fr: faixas(['#0055a4', '#fff', '#ef4135'], true),
  de: faixas(['#1b1b1b', '#dd0000', '#ffce00']),
  it: faixas(['#009246', '#fff', '#ce2b37'], true),
  ja: (
    <>
      {R(0, 0, 24, 16, '#fff')}
      {bola(12, 8, 4.7, '#bc002d')}
    </>
  ),
  zh: (
    <>
      {R(0, 0, 24, 16, '#de2910')}
      {estrela(5.5, 5.8, 3.2, '#ffde00')}
      {[[10.4, 2.6], [12.3, 4.7], [12.3, 7.4], [10.4, 9.4]].map(([x, y]) => (
        <g key={y}>{estrela(x, y, 1.15, '#ffde00')}</g>
      ))}
    </>
  ),
  ko: (
    <>
      {R(0, 0, 24, 16, '#fff')}
      <path d="M8.2 6.4A4.1 4.1 0 0 1 15.8 9.6C14.6 11 12.9 9.9 12 8S9.2 5 8.2 6.4z" fill="#cd2e3a" />
      <path d="M8.2 6.4A4.1 4.1 0 0 0 15.8 9.6C14.6 11 12.9 9.9 12 8S9.2 5 8.2 6.4z" fill="#0047a0" />
      <path d="M3 5l2.4-3M4.2 5.9l2.4-3M18.6 2l2.4 3M17.4 2.9l2.4 3M3 11l2.4 3M4.2 10.1l2.4 3M18.6 14l2.4-3M17.4 13.1l2.4-3" stroke="#1b1b1b" strokeWidth=".9" fill="none" />
    </>
  ),
  'pt-BR': (
    <>
      {R(0, 0, 24, 16, '#009b3a')}
      <path d="M12 2l9.5 6L12 14 2.5 8z" fill="#fedf00" />
      {bola(12, 8, 3.2, '#002776')}
      <path d="M9 7.3q3.3-.6 6 1.6" stroke="#fff" strokeWidth=".8" fill="none" />
    </>
  ),
  'pt-PT': (
    <>
      {faixas([['#046a38', 2], ['#da291c', 3]], true)}
      {bola(9.6, 8, 3, '#ffe900')}
      <path d="M8 6.3h3.2v2.2a1.6 1.6 0 0 1-3.2 0z" fill="#da291c" stroke="#fff" strokeWidth=".6" />
    </>
  ),
  nl: faixas(['#ae1c28', '#fff', '#21468b']),
  ru: faixas(['#fff', '#0039a6', '#d52b1e']),
  uk: faixas(['#0057b7', '#ffd700']),
  pl: faixas(['#fff', '#dc143c']),
  tr: (
    <>
      {R(0, 0, 24, 16, '#e30a17')}
      {bola(9, 8, 4.2, '#fff')}
      {bola(10.2, 8, 3.4, '#e30a17')}
      {estrela(14.6, 8, 1.9, '#fff')}
    </>
  ),
  ar: (
    <>
      {faixas(['#00732f', '#fff', '#1b1b1b'])}
      {R(0, 0, 6.5, 16, '#e8112d')}
    </>
  ),
  he: (
    <>
      {R(0, 0, 24, 16, '#fff')}
      {R(0, 1.8, 24, 2.2, '#0038b8')}
      {R(0, 12, 24, 2.2, '#0038b8')}
      <path d="M12 5.3l2.4 4.1H9.6zM12 10.7L9.6 6.6h4.8z" stroke="#0038b8" strokeWidth=".8" fill="none" />
    </>
  ),
  hi: (
    <>
      {faixas(['#ff9933', '#fff', '#138808'])}
      <circle cx="12" cy="8" r="1.9" stroke="#000080" strokeWidth=".8" fill="none" />
      {bola(12, 8, 0.6, '#000080')}
    </>
  ),
  id: faixas(['#ce1126', '#fff']),
  vi: (
    <>
      {R(0, 0, 24, 16, '#da251d')}
      {estrela(12, 8.3, 4.6, '#ffff00')}
    </>
  ),
  th: faixas(['#a51931', '#f4f5f8', ['#2d2a4a', 2], '#f4f5f8', '#a51931']),
  sv: cruz('#006aa7', '#fecc00'),
  no: cruz('#ba0c2f', '#fff', '#00205b'),
  da: cruz('#c8102e', '#fff'),
  fi: cruz('#fff', '#003580'),
  ro: faixas(['#002b7f', '#fcd116', '#ce1126'], true),
  cs: (
    <>
      {faixas(['#fff', '#d7141a'])}
      <path d="M0 0l12 8L0 16z" fill="#11457e" />
    </>
  ),
  hu: faixas(['#cd2a3e', '#fff', '#436f4d']),
  el: (
    <>
      {faixas(['#0d5eaf', '#fff', '#0d5eaf', '#fff', '#0d5eaf', '#fff', '#0d5eaf', '#fff', '#0d5eaf'])}
      {R(0, 0, 9, 8.9, '#0d5eaf')}
      {R(3.6, 0, 1.8, 8.9, '#fff')}
      {R(0, 3.55, 9, 1.8, '#fff')}
    </>
  ),
}

/** A bandeira de um idioma (sem desenho: o código dele). */
export function Bandeira({ id }: { id: string }) {
  const d = DESENHOS[id]
  return d ? (
    <svg className="bandeira" viewBox="0 0 24 16" preserveAspectRatio="none" aria-hidden="true">
      {d}
    </svg>
  ) : (
    <span className="bandeira" aria-hidden="true">
      {id.slice(0, 2).toUpperCase()}
    </span>
  )
}
export const temBandeira = (id: string) => id in DESENHOS
