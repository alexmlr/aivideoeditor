// As imagens das explicações sem o mascote: uma pessoa qualquer gravando e as fotos e os vídeos dela. Têm os mesmos nomes dos mundos do Zivo
// (MundosZivo.tsx), para a mesma cena servir aos dois jeitos: quem escolhe é a preferência "guia", em Configurações, Aparência.
import { memo, useId, type ReactNode } from 'react'
import type { Mundo } from './MundosZivo'

type Desenho = (cor: (n: string) => string, Tom: (p: { n: string; de: string; ate: string; deitado?: boolean }) => ReactNode) => ReactNode
const TUDO = 'M0 0h160v90H0z'

/** Quem grava o vídeo: sem rosto, para ser qualquer pessoa. */
const Pessoa = ({ camisa = '#3f63e8', fone }: { camisa?: string; fone?: boolean }) => (
  <g transform="translate(11.2 12.6) scale(.86)"><g className="impessoa">
    <path d="M39 92c1-19 12-26 29-29h24c17 3 28 10 29 29z" fill={camisa} />
    <path d="M39 92c1-19 12-26 29-29l6 29z" fill="#fff" opacity=".1" />
    <path d="M71 50h18v14c-4 7-14 7-18 0z" fill="#c78a69" />
    <path d="M68 63l12 10 12-10 3 1-15 17-15-17z" fill="#fff" opacity=".88" />
    <path d="M62.5 34c0-13 7-20 17.5-20s17.5 7 17.5 20c0 14-8 24-17.5 24s-17.5-10-17.5-24z" fill="#e6b08e" />
    <path d="M80 58c9.5 0 17.5-10 17.5-24 0-6-1.5-10.5-4-14 1 16-3 30-13.5 38z" fill="#c78a69" opacity=".4" />
    <path d="M61 37c-4-18 5-28 19-28s24 9 19 28c-1.5-7-4-11-7-13-9 1-17-.500-22-4-4 4-7.5 9-9 17z" fill="#2b2140" />
    {fone && (
      <>
        <path d="M60 36C58 14 68 5 80 5s22 9 20 31" stroke="#14122a" strokeWidth="3.6" fill="none" />
        <rect x="56" y="31" width="8" height="15" rx="4" fill="#14122a" />
        <rect x="96" y="31" width="8" height="15" rx="4" fill="#14122a" />
      </>
    )}
  </g></g>
)
const Predios = ({ cl, y = 90 }: { cl: string; y?: number }) => <path d={`M0 ${y}V58h14V44h16v20h8V34h18v30h8V50h14V26l9-7 9 7v34h8V42h18v18h8V36h16v20h14v${y - 56}z`} fill={cl} />

const IMAGENS: Record<string, Desenho> = {
  fala: (c, Tom) => (
    <>
      <Tom n="a" de="#4a5478" ate="#20243c" />
      <path d={TUDO} fill={c('a')} />
      <circle cx="80" cy="36" r="46" fill="#fff" opacity=".07" />
      <path d="M0 24h34v2.4H0z" fill="#12152a" opacity=".7" />
      <path d="M5 11h4v13H5zM10.5 8h4.5v16h-4.5zM16.5 13h3.5v11h-3.5z" fill="#8fa3d8" opacity=".7" />
      <path d="M25 24v-6M25 18c-4-1-5-4-4.5-7 3 1 4.5 3 4.5 7zM25 19c4-1 5-4 4.5-7-3 1-4.5 3-4.5 7z" stroke="#4fae8b" strokeWidth="1" fill="#4fae8b" />
      <path d="M140 90V38" stroke="#12152a" strokeWidth="2" />
      <path d="M131 38l4-13h10l4 13z" fill="#ffd9a0" />
      <circle cx="140" cy="38" r="20" fill="#ffd9a0" opacity=".12" />
      <Pessoa />
    </>
  ),
  podcast: (c, Tom) => (
    <>
      <Tom n="a" de="#2f4668" ate="#161c30" />
      <path d={TUDO} fill={c('a')} />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <path key={i} d={`M${i * 20} 0h20l-10 12z M${i * 20 - 10} 24l10-12 10 12z`} fill="#fff" opacity=".045" />
      ))}
      <Pessoa camisa="#2f9e8f" fone />
      <path d="M160 66L124 58" stroke="#0e1222" strokeWidth="3.4" strokeLinecap="round" />
      <rect x="104" y="46" width="22" height="13" rx="6.5" transform="rotate(12 115 52)" fill="#0e1222" />
      <path d="M108 48.5l2 8M112.5 49.5l2 8" stroke="#5d6a94" strokeWidth="1.2" />
    </>
  ),
  surf: (c, Tom) => (
    <>
      <Tom n="a" de="#ff9d6c" ate="#ffe0b0" />
      <Tom n="b" de="#2aa6c9" ate="#0d5f8f" />
      <path d={TUDO} fill={c('a')} />
      <circle cx="108" cy="38" r="13" fill="#fff6dd" />
      <circle cx="108" cy="38" r="22" fill="#fff6dd" opacity=".25" />
      <path d="M0 48c14-9 26-9 38 0z" fill="#8a5a78" opacity=".55" />
      <path d="M0 46h160v44H0z" fill={c('b')} />
      <path className="imonda" d="M-20 58q10-5 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0v3q-10-5-20 0t-20 0-20 0-20 0-20 0-20 0-20 0-20 0-20 0z" fill="#fff" opacity=".45" />
      <path className="imonda lenta" d="M-20 68q10-5 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0v3.5q-10-5-20 0t-20 0-20 0-20 0-20 0-20 0-20 0-20 0-20 0z" fill="#fff" opacity=".65" />
      <path d="M0 90V79c40-8 100 8 160-3v14z" fill="#f3d3a0" />
      <path d="M38 84L30 52" stroke="#7a4a35" strokeWidth="2" />
      <path d="M8 60c2-14 13-21 24-18 11-1 20 5 23 15-16-4-31-3-47 3z" fill="#ef5b5b" />
      <path d="M22 57c0-7 4-12 9-15 6 2 10 7 10 13-6-1-13 0-19 2z" fill="#fff" />
    </>
  ),
  cozinha: (c, Tom) => (
    <>
      <Tom n="a" de="#f7e3c8" ate="#e3b98c" />
      <path d={TUDO} fill={c('a')} />
      <path d="M0 66h160v24H0z" fill="#a8693f" />
      <path d="M0 66h160v3H0z" fill="#c98956" />
      <ellipse cx="80" cy="73" rx="46" ry="8" fill="#5b3420" opacity=".35" />
      <ellipse cx="80" cy="69" rx="44" ry="8" fill="#fff" />
      <ellipse cx="80" cy="67.5" rx="33" ry="5" fill="#e4e6f0" />
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={`translate(${i % 2 ? 1.5 : -1} ${-i * 7})`}>
          <rect x="52" y="58" width="56" height="8.5" rx="4.2" fill="#c9803a" />
          <rect x="52" y="57" width="56" height="5" rx="2.5" fill="#f0b565" />
        </g>
      ))}
      <path d="M58 37c10-3 34-3 44 0 2 6-2 5-2 11 0 3-4 3-4 0 0-5-4-5-5 0-1 8-5 8-5 1 0-6-6-5-7 0 0 3-4 3-4 0 0-5-7-3-8 0-1 4-5 3-5 0 0-6-6-6-4-12z" fill="#7a3a16" />
      <path d="M73 32h13l-1 6H74z" fill="#ffe89a" />
      <path className="imfuma" d="M68 24c-4-5 4-7 0-13M80 22c-4-5 4-7 0-13M92 24c-4-5 4-7 0-13" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" fill="none" opacity=".8" />
    </>
  ),
  jogo: (c, Tom) => (
    <>
      <Tom n="a" de="#2a1a66" ate="#e0508f" />
      <path d={TUDO} fill={c('a')} />
      <circle cx="80" cy="42" r="19" fill="#ffd27a" />
      <path d="M58 40h44v2H58zM60 46h40v2.5H60z" fill="#c7468a" />
      <path d="M0 52h160v38H0z" fill="#170f3a" />
      <path d="M70 52h20l46 38H24z" fill="#2b2352" />
      <path className="impista" d="M80 52v38" stroke="#fff" strokeWidth="2.4" strokeDasharray="7 7" />
      <path d="M70 52L24 90M90 52l46 38" stroke="#38e1ff" strokeWidth="1.6" />
      <path d="M62 82c0-7 3-9 6-10l3-7h18l3 7c3 1 6 3 6 10z" fill="#ff4f6d" />
      <path d="M72 67h16l2 5H70z" fill="#1b1440" />
      <path d="M64 75h7v3h-7zM89 75h7v3h-7z" fill="#ffe08a" />
      <path d="M65 82h7v4h-7zM88 82h7v4h-7z" fill="#0b0720" />
      <rect x="8" y="8" width="38" height="5" rx="2.5" fill="#fff" opacity=".25" />
      <rect x="8" y="8" width="27" height="5" rx="2.5" fill="#4ff0a5" />
      <circle cx="146" cy="14" r="7.5" fill="none" stroke="#fff" strokeWidth="1.8" opacity=".7" />
    </>
  ),
  show: (c, Tom) => (
    <>
      <Tom n="a" de="#160f3c" ate="#4b1f7a" />
      <path d={TUDO} fill={c('a')} />
      <path className="imluz" d="M30 0L4 74h42zM80 0L52 74h56zM130 0l-16 74h42z" fill="#b58bff" opacity=".3" />
      <path d="M0 66h160v24H0z" fill="#0c0824" />
      <g fill="#ff6fb5">
        {[18, 30, 44, 34, 50, 38, 26, 42, 30, 20].map((h, i) => (
          <rect key={i} className="imbarra" style={{ animationDelay: -i * 0.23 + 's' }} x={43 + i * 7.6} y={66 - h} width="5" height={h} rx="1.5" />
        ))}
      </g>
      <path d="M0 90c0-9 5-13 10-13s9 4 10 9c1-7 5-11 11-11s10 4 11 11c1-6 5-9 10-9s9 3 10 9c1-7 5-12 12-12s11 5 12 12c1-6 5-9 10-9s9 3 10 9c1-7 5-11 11-11s10 4 11 11c1-5 5-9 10-9s12 4 12 13z" fill="#05030f" />
    </>
  ),
  cinema: (c, Tom) => (
    <>
      <Tom n="a" de="#1c2a5e" ate="#0b0f24" />
      <Tom n="b" de="#6d8bff" ate="#c56bff" deitado />
      <path d={TUDO} fill={c('a')} />
      <path d="M-6 70C40 40 110 100 166 48" stroke={c('b')} strokeWidth="16" fill="none" opacity=".35" />
      <path d="M-6 58C44 26 104 84 166 34" stroke={c('b')} strokeWidth="5" fill="none" opacity=".8" />
      <circle className="imbrilho" cx="128" cy="22" r="20" fill="#fff" opacity=".12" />
      <path d="M0 0h160v8H0zM0 82h160v8H0z" fill="#05060f" />
    </>
  ),
  foguete: (c, Tom) => (
    <>
      <Tom n="a" de="#8cc3f5" ate="#e4f2ff" />
      <path d={TUDO} fill={c('a')} />
      <Predios cl="#9db9dc" />
      <path d="M52 90V22l28-9 28 9v68z" fill="#33507f" />
      <path d="M80 13l28 9v68H80z" fill="#25406b" />
      {[0, 1, 2, 3, 4].map((l) => [0, 1, 2, 3].map((k) => <rect key={l + '-' + k} x={57 + k * 12.4} y={30 + l * 10} width="8" height="5.5" rx=".8" fill={(l * 3 + k) % 4 ? '#a9d4ff' : '#ffe3a1'} />))}
      <path d="M72 80h16v10H72z" fill="#0f2140" />
    </>
  ),
  espaco: (c, Tom) => (
    <>
      <Tom n="a" de="#141a40" ate="#5a4a9c" />
      <path d={TUDO} fill={c('a')} />
      <path d="M22 12h1.4v1.4H22zM52 20h1.2v1.2H52zM96 9h1.4v1.4H96zM140 16h1.2v1.2H140zM118 26h1v1h-1z" fill="#fff" />
      <circle cx="132" cy="20" r="8" fill="#ffeec2" />
      <Predios cl="#0d1130" />
      <path d="M6 66h3v3H6zM19 52h3v3h-3zM24 60h3v3h-3zM43 42h3v3h-3zM50 50h3v3h-3zM70 58h3v3h-3zM84 32h3v3h-3zM90 42h3v3h-3zM84 52h3v3h-3zM110 50h3v3h-3zM117 60h3v3h-3zM134 44h3v3h-3zM141 54h3v3h-3z" fill="#ffd98a" />
    </>
  ),
  heroi: (c, Tom) => (
    <>
      <Tom n="a" de="#ff8a5c" ate="#ffd9a3" />
      <path d={TUDO} fill={c('a')} />
      <g className="imraios" fill="#fff" opacity=".22">
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <path key={i} d="M80 40L74 -80h12z" transform={`rotate(${i * 40} 80 40)`} />
        ))}
      </g>
      <path d="M0 90l34-32 18 14 28-42 30 38 16-12 34 34z" fill="#5b3a78" />
      <path d="M80 30l30 38 16-12 34 34H88z" fill="#432a5e" />
      <path d="M80 30l-9 13 6-2 3 5 4-6 6 3z" fill="#fff" />
      <path d="M80 31V13" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
      <path className="imbandeira" d="M80.5 13.5c6-3 9 2 16-1v9c-7 3-10-2-16 1z" fill="#2f6bff" />
    </>
  ),
  montanha: (c, Tom) => (
    <>
      <Tom n="a" de="#5aa9e6" ate="#ffe3bf" />
      <path d={TUDO} fill={c('a')} />
      <circle cx="118" cy="28" r="11" fill="#fff4cf" />
      <path className="imnuvem" d="M20 26c0-5 7-6 9-2 3-3 9 0 8 4H18c0-1 1-2 2-2z" fill="#fff" opacity=".85" />
      <path d="M0 74l42-46 34 38 22-24 62 48H0z" fill="#6b83a8" />
      <path d="M42 28l34 38-16 8-14-22z" fill="#4e658c" />
      <path d="M42 28L30 41l7-1 5 6 6-6 6 1z" fill="#fff" />
      <path d="M0 90V74c26-12 52-10 78-1s54 4 82-7v24z" fill="#2f7d62" />
      <path d="M0 90v-7c40-10 90 6 160-6v13z" fill="#205c49" />
    </>
  ),
  detetive: (c, Tom) => (
    <>
      <Tom n="a" de="#dfe6f7" ate="#a9b8dc" />
      <path d={TUDO} fill={c('a')} />
      <circle cx="80" cy="38" r="33" fill="#fff" opacity=".55" />
      <path d="M46 72h68v18H46z" fill="#8294c2" />
      <ellipse cx="80" cy="72" rx="34" ry="6" fill="#f2f5ff" />
      <path d="M58 48C56 24 66 13 80 13s24 11 22 35" stroke="#1c2342" strokeWidth="5" fill="none" />
      <path d="M62 40C61 25 69 18 80 18s19 7 18 22" stroke="#5b6cff" strokeWidth="1.8" fill="none" />
      <rect x="51" y="42" width="15" height="26" rx="7" fill="#1c2342" />
      <rect x="94" y="42" width="15" height="26" rx="7" fill="#1c2342" />
      <rect x="62" y="45" width="6" height="20" rx="3" fill="#5b6cff" />
      <rect x="92" y="45" width="6" height="20" rx="3" fill="#5b6cff" />
    </>
  ),
  pintura: (c, Tom) => (
    <>
      <Tom n="a" de="#ffb26b" ate="#ff6f91" />
      <path d={TUDO} fill="#262b45" />
      <path d="M18 9h124v72H18z" fill={c('a')} />
      <circle cx="58" cy="34" r="12" fill="#fff0c9" />
      <path d="M18 81V64l30-20 26 24 20-16 48 29z" fill="#7a3f86" />
      <path d="M18 81v-8c40-12 80 4 124-5v13z" fill="#4b2a66" />
      <path d="M92 17h36v24H92z" fill="none" stroke="#fff" strokeWidth="1.2" strokeDasharray="3 2" />
      <path d="M90 15h4v4h-4zM126 15h4v4h-4zM90 39h4v4h-4zM126 39h4v4h-4z" fill="#fff" />
      <path d="M102 23h16M110 23v13" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />
    </>
  ),
  naveLivre: () => (
    <>
      <path d={TUDO} fill="var(--panel)" />
      <circle cx="80" cy="33" r="17" fill="var(--accent)" opacity=".16" />
      <path className="imcai" d="M80 25v13M74.5 33l5.5 5.5 5.5-5.5" stroke="var(--accent-ink)" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
}
export const IDS_IMAGEM = Object.keys(IMAGENS)

export const ImagemSem = memo(function ImagemSem({ k }: { k: Mundo }) {
  const id = 'im' + useId().replace(/[^\w-]/g, '')
  const Tom = ({ n, de, ate, deitado }: { n: string; de: string; ate: string; deitado?: boolean }) => (
    <linearGradient id={id + n} x1="0" y1="0" x2={deitado ? 1 : 0.25} y2={deitado ? 0 : 1}>
      <stop stopColor={de} />
      <stop offset="1" stopColor={ate} />
    </linearGradient>
  )
  return (
    <svg className="mundozv" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {(IMAGENS[k] ?? IMAGENS.fala)((n) => `url(#${id}${n})`, Tom)}
    </svg>
  )
})
