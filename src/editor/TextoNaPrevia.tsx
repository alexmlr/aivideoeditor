// O campo que se abre junto do texto clicado na prévia (de um motion, da abertura ou do encerramento): a pessoa escreve ali, e o desenho acompanha
// letra por letra. Enter ou um clique fora terminam, Tab passa para o texto seguinte e Esc volta ao que estava escrito.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import type { Lugar } from '../core/escrito'
import { Traco } from './ControleVoz'
import { abrirCor, asCores, nomeDaVaga, type Vaga } from './coresVinheta'
import { quadroAgora } from './motionEstado'
import { areaPrevia } from './motionPrevia'
import { IC_DESFAZ } from './OutrosTextos'
import { useEditor } from './store'
import { corDoAberto, escrever, fecharTexto, outroTexto, textosDoDono, useTextoNaTela } from './textoNaTela'
import { vinhetaAtual } from './vinhetas'
import './textoNaPrevia.css'

/** Do texto até o campo, e do campo até a beirada da janela (px). */
const VAO = 14
const BEIRA = 10

export function TextoNaPrevia({ caixa }: { caixa: React.RefObject<HTMLElement | null> }) {
  const aberto = useTextoNaTela((s) => s.aberto)
  // (escrever muda o motion ou a abertura: o campo mostra o que ficou)
  useEditor((s) => s.motions)
  useEditor((s) => s.vinhetas)
  const el = useRef<HTMLDivElement>(null)
  const alvo = useRef<HTMLElement>(null)
  const campoRef = useRef<HTMLTextAreaElement>(null)
  const ultimo = useRef<{ l: Lugar; cima: boolean } | null>(null)
  const id = aberto?.campo.id
  // a cor destas letras (só na abertura e no encerramento: a do motion fica nos ajustes dele)
  const [vaga, setVaga] = useState<Vaga | null>(null)
  useEffect(() => {
    setVaga(null)
    if (aberto?.dono.k !== 'vinheta') return
    const h = setTimeout(() => setVaga(corDoAberto()), 60)
    return () => clearTimeout(h)
  }, [aberto])

  // o campo segue o texto: ele cresce, muda de linha e, com a fonte chegando, de tamanho
  useLayoutEffect(() => {
    if (!aberto) return
    ultimo.current = null
    const por = () => {
      const [box, c] = [caixa.current, el.current]
      const n = textosDoDono(aberto.dono)
      if (!box || !c || !n) return
      const Q = quadroAgora()
      // (vazio, ele fica onde estava; um que nunca esteve na tela, embaixo do desenho)
      const l = n.lugares.find((x) => x.id === id) ?? ultimo.current?.l ?? { x0: Q.w * 0.3, x1: Q.w * 0.7, y0: Q.h * 0.78, y1: Q.h * 0.86 }
      const r = box.getBoundingClientRect()
      const a = areaPrevia({ w: box.clientWidth, h: box.clientHeight }, Q)
      const t = { x0: r.left + a.ox + l.x0 * a.k, x1: r.left + a.ox + l.x1 * a.k, y0: r.top + a.oy + l.y0 * a.k, y1: r.top + a.oy + l.y1 * a.k }
      if (alvo.current) Object.assign(alvo.current.style, { left: t.x0 + 'px', top: t.y0 + 'px', width: t.x1 - t.x0 + 'px', height: t.y1 - t.y0 + 'px' })
      const [w, h] = [c.offsetWidth, c.offsetHeight]
      const embaixo = t.y1 + VAO + h <= innerHeight - BEIRA
      const emcima = t.y0 - VAO - h >= BEIRA
      // (escolhido um lado, ele não fica pulando para o outro)
      const cima = emcima && (ultimo.current?.cima || !embaixo)
      ultimo.current = { l, cima }
      // (dentro da prévia, se ele couber nela)
      const [e, d] = w <= r.width ? [r.left, r.right - w] : [BEIRA, innerWidth - w - BEIRA]
      c.style.left = Math.max(e, Math.min(d, (t.x0 + t.x1 - w) / 2)) + 'px'
      c.style.top = Math.max(BEIRA, Math.min(innerHeight - h - BEIRA, cima ? t.y0 - VAO - h : t.y1 + VAO)) + 'px'
    }
    por()
    const relogio = setInterval(por, 90)
    return () => clearInterval(relogio)
  }, [aberto, id, caixa])

  useEffect(() => {
    if (!aberto) return
    campoRef.current?.focus({ preventScroll: true })
    campoRef.current?.select()
    // (o clique fora fecha e segue o caminho dele)
    const fora = (e: PointerEvent) => !el.current?.contains(e.target as Node) && fecharTexto()
    addEventListener('pointerdown', fora, true)
    return () => removeEventListener('pointerdown', fora, true)
  }, [aberto])
  // (saindo da etapa com ele aberto)
  useEffect(() => () => fecharTexto(), [])

  if (!aberto) return null
  const n = textosDoDono(aberto.dono)
  if (!n) return null
  const c = n.campos.find((x) => x.id === id) ?? { ...aberto.campo, valor: '' }
  const mudou = c.doDesenho && c.valor !== c.padrao
  const lado = aberto.dono.k === 'vinheta' ? aberto.dono.lado : null
  const trocarCor = () => {
    const r = caixa.current?.getBoundingClientRect()
    const t = alvo.current?.getBoundingClientRect()
    if (!lado || !vaga || !r || !t) return
    fecharTexto()
    abrirCor(lado, vaga, { x0: r.left, x1: r.right, y0: t.top, y1: t.bottom, x: t.right })
  }
  const tecla = (e: React.KeyboardEvent) => {
    e.stopPropagation()
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Escape') fecharTexto(true)
    else if (e.key === 'Enter' && !(e.shiftKey && c.multi)) fecharTexto()
    else if (e.key === 'Tab') outroTexto(e.shiftKey ? -1 : 1)
    else return
    e.preventDefault()
  }
  return createPortal(
    <>
      <i className="txaberto" ref={alvo} aria-hidden="true" />
      <div className="txcampo" ref={el} role="dialog" aria-label={'Trocar texto: ' + c.nome} onKeyDown={tecla}>
        <label>
          <span>{c.nome}</span>
          <textarea
            key={c.id}
            ref={campoRef}
            rows={1}
            value={c.valor}
            maxLength={c.max}
            placeholder={c.doDesenho ? 'sem texto' : c.padrao || 'Escreva aqui'}
            onChange={(e) => escrever(aberto.dono, c, c.multi ? e.target.value : e.target.value.replace(/\s*\n\s*/g, ' '))}
          />
        </label>
        {mudou && (
          <button type="button" className="txvolta" title={'Voltar para “' + c.padrao + '”'} aria-label="Voltar ao texto do template" onClick={() => (escrever(aberto.dono, c, c.padrao!), campoRef.current?.focus())}>
            <Traco d={IC_DESFAZ} />
          </button>
        )}
        {lado && vaga && (
          <button type="button" className="txcor" title={'Trocar a ' + nomeDaVaga(vaga).toLowerCase()} aria-label={'Trocar a ' + nomeDaVaga(vaga).toLowerCase()} onClick={trocarCor}>
            <i style={{ '--c': asCores(vinhetaAtual(lado))[vaga] } as CSSProperties} />
          </button>
        )}
        <button type="button" className="txok" title="Pronto (Enter)" aria-label="Pronto" onClick={() => fecharTexto()}>
          <Traco d="M5.5 12.5l4.5 4.5 8.5-10" />
        </button>
      </div>
    </>,
    document.body,
  )
}
