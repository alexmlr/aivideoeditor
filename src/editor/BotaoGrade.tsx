// Grade de composição das prévias (Cortes e etapas seguintes, e o quadro do Upload): só uma ajuda visual, não vai
// para o vídeo. O botão liga e desliga; a setinha colada nele escolhe o tipo (3×3, 5×5, 7×7 ou 9×9). A escolha vale para
// todas as prévias e fica guardada no navegador.
import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import { GRADE_PADRAO, GRADES, lerGrade, linhasGrade, type TipoGrade } from './grade'

const CHAVE_GRADE = 'edv-grade'
const CHAVE_GRADE_TIPO = 'edv-grade-tipo'

const useGradeSt = create<{ on: boolean; tipo: TipoGrade }>(() => {
  try {
    return lerGrade(localStorage.getItem(CHAVE_GRADE), localStorage.getItem(CHAVE_GRADE_TIPO))
  } catch {
    return lerGrade(null, null)
  }
})

function definirGrade(on: boolean, tipo: TipoGrade) {
  useGradeSt.setState({ on, tipo })
  try {
    localStorage.setItem(CHAVE_GRADE, on ? '1' : '0')
    localStorage.setItem(CHAVE_GRADE_TIPO, String(tipo))
  } catch {
    /* sem armazenamento: vale só nesta sessão */
  }
}

/** Liga a grade padrão (3 × 3): cada vídeo novo, enviado ou de teste, já aparece com ela no quadro. */
export const ligarGrade = () => definirGrade(true, GRADE_PADRAO)
/** Desliga a grade, mantendo o tipo escolhido. */
export const desligarGrade = () => definirGrade(false, useGradeSt.getState().tipo)

/** Abrindo o enquadramento: a grade de 4 linhas (3 × 3) aparece; devolve como estava fora, para sairDaGrade. */
export function entrarNaGrade() {
  const antes = useGradeSt.getState()
  useGradeSt.setState({ on: true, tipo: GRADE_PADRAO })
  return antes
}
/** Saindo do enquadramento: a grade volta a ser a de fora (desligada, se estava desligada). */
export const sairDaGrade = (antes: { on: boolean; tipo: TipoGrade }) => definirGrade(antes.on, antes.tipo)

/** As partes da grade à vista (0 = desligada). */
export const useGrade = () => useGradeSt((s) => (s.on ? s.tipo : 0))
/** O mesmo, fora do React (ímã ao mover a mídia). */
export const gradeAtual = () => {
  const s = useGradeSt.getState()
  return s.on ? s.tipo : 0
}

/** As linhas da grade por cima de uma prévia (a caixa precisa ter position). */
export function LinhasGrade({ d }: { d: number }) {
  if (!d) return null
  const fs = linhasGrade(d)
  return (
    <div className="prevgrade" aria-hidden="true">
      {fs.map((f) => (
        <i key={'v' + f} className="v" style={{ left: f * 100 + '%' }} />
      ))}
      {fs.map((f) => (
        <i key={'h' + f} className="h" style={{ top: f * 100 + '%' }} />
      ))}
    </div>
  )
}

/** Botão da grade com a setinha do tipo (na barra embaixo da prévia e na do enquadramento em foco). */
export function BotaoGrade() {
  const { on, tipo } = useGradeSt()
  const [menu, setMenu] = useState<{ x: number; y: number; foco: HTMLElement | null } | null>(null)
  const fechar = useCallback(() => setMenu(null), [])
  return (
    <div className={'pbsplit' + (on ? ' on' : '')}>
      <button
        type="button"
        className={'tbtn texp tgrade' + (on ? ' on' : '')}
        aria-label={(on ? 'Esconder a grade' : 'Mostrar a grade') + ' (só na prévia, não vai para o vídeo)'}
        title={(on ? 'Esconder a grade' : 'Mostrar a grade') + ' (só na prévia, não vai para o vídeo)'}
        aria-pressed={on}
        onClick={(e) => {
          e.stopPropagation()
          definirGrade(!on, tipo)
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3.5" y="3.5" width="17" height="17" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.9" />
          <path d="M9.2 3.5v17M14.8 3.5v17M3.5 9.2h17M3.5 14.8h17" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </button>
      <button
        type="button"
        className={'tbtn texp tgradeseta' + (menu ? ' aberto' : '')}
        aria-label="Escolher o tipo de grade"
        title="Escolher o tipo de grade"
        aria-haspopup="menu"
        aria-expanded={!!menu}
        onClick={(e) => {
          e.stopPropagation()
          if (menu) return setMenu(null)
          const r = (e.currentTarget.parentElement || e.currentTarget).getBoundingClientRect()
          // acima da barra inteira, sem encostar nela
          const barra = e.currentTarget.closest('.enqbarra')?.getBoundingClientRect()
          setMenu({ x: r.right, y: barra ? barra.top - 4 : r.top, foco: e.currentTarget.closest('dialog') })
        }}
      >
        <svg viewBox="0 0 10 24" aria-hidden="true">
          <path d="M2 13.5l3-3 3 3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {menu && <MenuGrade x={menu.x} y={menu.y} foco={menu.foco} tipo={tipo} escolher={(t) => definirGrade(true, t)} fechar={fechar} />}
    </div>
  )
}

/** Menu da setinha: o tipo de grade (linhas iguais), abrindo acima do botão. Escolher um tipo liga a grade.
 *  Dentro de um <dialog> (foco), abre nele: fora, ficaria atrás; e o clique fora ou o Esc fecham só o menu. */
function MenuGrade({ x, y, foco, tipo, escolher, fechar }: { x: number; y: number; foco: HTMLElement | null; tipo: TipoGrade; escolher: (t: TipoGrade) => void; fechar: () => void }) {
  useEffect(() => {
    const fora = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest('.mgrade, .tgradeseta')) return
      if (foco) e.stopPropagation()
      fechar()
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (foco) e.preventDefault()
      fechar()
    }
    addEventListener('pointerdown', fora, true)
    addEventListener('keydown', esc)
    addEventListener('scroll', fechar, true)
    addEventListener('resize', fechar)
    return () => {
      removeEventListener('pointerdown', fora, true)
      removeEventListener('keydown', esc)
      removeEventListener('scroll', fechar, true)
      removeEventListener('resize', fechar)
      // o item clicado sumiu com o menu: o teclado (Enter, Esc) volta para o foco
      foco?.focus()
    }
  }, [fechar, foco])
  const ops = GRADES.map((g) => ({ g, rot: `${g - 1} linhas`, dica: `${g} × ${g}` }))
  return createPortal(
    <div className="mmenu mgrade" role="menu" style={{ right: innerWidth - x, bottom: innerHeight - y + 6 }}>
      {ops.map((o) => (
        <button
          key={o.g}
          type="button"
          role="menuitemradio"
          aria-checked={tipo === o.g}
          className={tipo === o.g ? 'on' : ''}
          onClick={() => {
            escolher(o.g)
            fechar()
          }}
        >
          <span className="mmic">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3.5" y="3.5" width="17" height="17" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
              {linhasGrade(o.g).map((f) => {
                const p = 3.5 + 17 * f
                return <path key={f} d={`M${p} 3.5v17M3.5 ${p}h17`} fill="none" stroke="currentColor" strokeWidth={o.g > 7 ? 0.5 : o.g > 5 ? 0.8 : 1.1} />
              })}
            </svg>
          </span>
          <span className="mgtx">{o.rot}</span>
          <small className="mgdica">{o.dica}</small>
        </button>
      ))}
      <div className="mmsep" />
      <p className="mgnota">Só na prévia, não vai para o vídeo. Em Mídias e Motion Graphics, com a grade ligada, a mídia gruda nas linhas ao mover (segure Alt para soltar).</p>
    </div>,
    foco ?? document.body,
  )
}
