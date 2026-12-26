// O timbre da voz: um ponto para arrastar num quadro (encorpada ou brilhante, presente ou suave) e, ao lado, os quatro
// ganhos que ele mexe. O equalizador completo abre na janela dele.
import { useRef, useState } from 'react'
import { EQ_MAX, FAIXAS_EQ, type AjustesAudio } from '../core/audio/ajustes'
import { moverTimbre, nomeTimbre, posTimbre } from '../core/audio/timbre'
import { BotaoEqualizador } from './EqualizadorVoz'
import { useEditor } from './store'
import { mudarAudio } from './vozEstado'

const fmtG = (g: number) => (g > 0 ? '+' : g < 0 ? '−' : '') + Math.abs(g).toLocaleString('pt-BR', { maximumFractionDigits: 1 })
/** Perto do meio, o ponto gruda nele. */
const gruda = (v: number) => (Math.abs(v) < 0.06 ? 0 : v)

export function TimbreVoz({ parado }: { parado: boolean }) {
  const eq = useEditor((s) => s.audio.eq)
  const quadro = useRef<HTMLDivElement>(null)
  // arrastando, o ponto segue o cursor (os ganhos são arredondados e o fariam tremer)
  const [arr, setArr] = useState<{ x: number; y: number } | null>(null)
  const { x, y } = arr ?? posTimbre(eq)
  const mover = (nx: number, ny: number) => mudarAudio({ eq: moverTimbre(useEditor.getState().audio.eq, nx, ny) })
  const seguir = (e: React.PointerEvent) => {
    const r = quadro.current!.getBoundingClientRect()
    const p = {
      x: gruda(Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1))),
      y: gruda(Math.max(-1, Math.min(1, 1 - ((e.clientY - r.top) / r.height) * 2))),
    }
    setArr(p)
    mover(p.x, p.y)
  }
  const zerar = () => mudarAudio({ eq: eq.map((p) => ({ ...p, g: 0 })) as AjustesAudio['eq'] })
  const nome = nomeTimbre(x, y)
  const mexeu = eq.some((p) => p.g)
  return (
    <div className={'vztimbre' + (parado ? ' parado' : '')}>
      <div
        ref={quadro}
        className={'vzquadro' + (arr ? ' arr' : '')}
        style={{ '--x': (x + 1) * 50 + '%', '--y': (1 - y) * 50 + '%' } as React.CSSProperties}
        title="Arraste o ponto enquanto ouve (dois cliques voltam ao meio)"
        onPointerDown={(e) => {
          if (e.button || parado) return
          e.currentTarget.setPointerCapture(e.pointerId)
          seguir(e)
        }}
        onPointerMove={(e) => arr && seguir(e)}
        onPointerUp={() => setArr(null)}
        onLostPointerCapture={() => setArr(null)}
        onDoubleClick={() => mover(0, 0)}
      >
        <i className="vzluz" aria-hidden="true" />
        <span className="c">Presente</span>
        <span className="b">Suave</span>
        <span className="e">Encorpada</span>
        <span className="d">Brilhante</span>
        <button
          type="button"
          role="slider"
          className="vzponto"
          disabled={parado}
          aria-label="Timbre da voz (setas movem o ponto)"
          aria-valuemin={-100}
          aria-valuemax={100}
          aria-valuenow={Math.round(x * 100)}
          aria-valuetext={nome || 'como foi gravada'}
          onKeyDown={(e) => {
            const dx = e.key === 'ArrowRight' ? 0.05 : e.key === 'ArrowLeft' ? -0.05 : 0
            const dy = e.key === 'ArrowUp' ? 0.05 : e.key === 'ArrowDown' ? -0.05 : 0
            if (!dx && !dy) return
            e.preventDefault()
            e.stopPropagation()
            const p = posTimbre(useEditor.getState().audio.eq)
            mover(p.x + dx, p.y + dy)
          }}
        />
      </div>
      <div className="vztimlado">
        <header>
          <b>{nome ? 'Voz ' + nome : mexeu ? 'Ajuste próprio' : 'Como foi gravada'}</b>
          <button type="button" className="vzlink" disabled={!mexeu} onClick={zerar}>
            Zerar
          </button>
        </header>
        <div className="vzganhos">
          {FAIXAS_EQ.map((F, i) => (
            <label key={F.n} style={{ '--g': eq[i].g / EQ_MAX } as React.CSSProperties}>
              <span>{F.n}</span>
              <input
                type="range"
                min={-EQ_MAX}
                max={EQ_MAX}
                step={0.5}
                value={eq[i].g}
                disabled={parado}
                aria-valuetext={fmtG(eq[i].g) + ' dB'}
                onDoubleClick={() => mudarAudio({ eq: eq.map((p, j) => (j === i ? { ...p, g: 0 } : p)) as AjustesAudio['eq'] })}
                onChange={(e) => mudarAudio({ eq: eq.map((p, j) => (j === i ? { ...p, g: +e.target.value } : p)) as AjustesAudio['eq'] })}
              />
              <output>{fmtG(eq[i].g)}</output>
            </label>
          ))}
        </div>
        <BotaoEqualizador />
      </div>
    </div>
  )
}
