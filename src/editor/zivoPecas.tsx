// As peças das cenas do Zivo (MundosZivo.tsx e AcoesZivo.tsx): ele num ponto da cena, o fundo, o que se mexe e o que ele veste.
import type { CSSProperties, ReactNode } from 'react'
import { Zivo, type PoseZivo } from './Zivo'
import './acoesZivo.css'

/** Ele num ponto da cena: os pés em (x, y), do tamanho s, inclinado r graus. */
export const Z = ({ x, y, s, r = 0, ...pose }: PoseZivo & { x: number; y: number; s: number; r?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s}) translate(-512 -897)`}>
    <Zivo {...pose} />
  </g>
)
export const Fundo = ({ id, de, ate, meio }: { id: string; de: string; ate: string; meio?: string }) => (
  <>
    <linearGradient id={'mz-' + id} x2=".35" y2="1">
      <stop stopColor={de} />
      {meio && <stop offset=".55" stopColor={meio} />}
      <stop offset="1" stopColor={ate} />
    </linearGradient>
    <path d="M0 0h160v90H0z" fill={`url(#mz-${id})`} />
  </>
)
export const atraso = (s: number) => ({ '--d': s + 's' }) as CSSProperties
export const Nota = ({ x, y, d = 0, cor = '#fff' }: { x: number; y: number; d?: number; cor?: string }) => (
  <g transform={`translate(${x} ${y})`}>
    <path className="zvsobe" style={atraso(d)} d="M2.6 7.6V0l5-1.2v7.4M2.6 7.6a1.9 1.5 0 1 1-3.8 0 1.9 1.5 0 0 1 3.8 0zM7.6 6.2a1.9 1.5 0 1 1-3.8 0 1.9 1.5 0 0 1 3.8 0z" fill={cor} stroke={cor} strokeWidth=".8" />
  </g>
)

// ---------- os acessórios, nas medidas do Zivo ----------

export const Fone = ({ cor = '#ff4fa3' }: { cor?: string }) => (
  <>
    <path d="M338 420C318 180 706 180 686 420" fill="none" stroke="#1a1548" strokeWidth="34" strokeLinecap="round" />
    <path d="M338 420C318 180 706 180 686 420" fill="none" stroke={cor} strokeWidth="12" strokeLinecap="round" />
    <rect x="288" y="356" width="66" height="130" rx="32" fill="#1a1548" />
    <rect x="670" y="356" width="66" height="130" rx="32" fill="#1a1548" />
    <rect x="299" y="374" width="24" height="94" rx="12" fill={cor} />
    <rect x="701" y="374" width="24" height="94" rx="12" fill={cor} />
  </>
)
export const Chef = (
  <>
    <path d="M394 206C318 196 316 88 402 84C426 18 566 0 606 66C696 56 720 176 634 206L622 294C560 316 464 316 408 294Z" fill="#fff" />
    <path d="M634 206L622 294C596 304 566 309 536 310C566 250 600 190 606 66C696 56 720 176 634 206Z" fill="#cfdcf5" />
    <path d="M404 246C464 268 562 268 628 246L622 296C560 318 464 318 408 296Z" fill="#e3ebfa" />
    <path d="M456 130v74M516 116v86M574 130v72" stroke="#c3d1ee" strokeWidth="11" strokeLinecap="round" />
  </>
)
export const Boina = (
  <>
    <path d="M356 268C300 176 420 92 540 104C668 116 730 208 668 268C560 236 450 238 356 268Z" fill="#f0426b" />
    <path d="M668 268C730 208 668 116 540 104C620 150 640 210 600 250C626 254 648 260 668 268Z" fill="#c12653" />
    <path d="M352 274C450 236 566 236 674 274" fill="none" stroke="#a51d45" strokeWidth="24" strokeLinecap="round" />
  </>
)
export const Oculos = (
  <>
    <path d="M338 386L380 396M644 396L688 386" stroke="#130f3d" strokeWidth="20" strokeLinecap="round" />
    <path d="M372 378C410 362 458 364 490 380C500 384 524 384 534 380C566 364 614 362 654 378C656 430 636 458 596 458C558 458 540 434 530 404C522 396 504 396 496 404C486 434 466 458 428 458C388 458 370 430 372 378Z" fill="#130f3d" />
    <path d="M394 390l34-6-26 52c-8-12-10-30-8-46zM556 390l34-6-22 50c-10-12-14-28-12-44z" fill="#7fe0ff" opacity=".7" />
  </>
)

/** Um pedaço que se mexe sozinho, sem parar: o movimento está no acoesZivo.css. o = o eixo, nas medidas de onde ele está; v = os valores do movimento;
 * p = como fica parado, para quem pediu menos movimento. */
export const A = ({ a, s = 3.6, d = 0, o = '0 0', e = 'ease-in-out', alt, v, p, children }: { a: string; s?: number; d?: number; o?: string; e?: string; alt?: boolean; v?: Record<string, string>; p?: CSSProperties; children?: ReactNode }) => (
  <g style={{ animation: `${a} ${s}s ${e} ${d}s infinite ${alt ? 'alternate' : 'normal'} both`, transformBox: 'view-box', transformOrigin: o, ...p, ...v } as CSSProperties}>{children}</g>
)
