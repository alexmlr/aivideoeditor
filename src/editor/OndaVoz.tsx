// Desenho da onda do som: na linha do tempo da etapa (o vídeo inteiro) e em cada fala do roteiro. Em cinza, sem
// tratamento (ou com "Original" escolhido); azul claro, com o tratamento feito no computador do usuário; outro azul
// (--trecho), nos trechos com tratamento próprio; roxo só onde a voz da IA está ligada e nas palavras regravadas.
import { useEffect, useMemo, useRef, useState } from 'react'
import { PASSO_ONDA } from '../core/audio/agenda'
import { src2ed } from '../core/trechos'
import { useTema } from '../lib/tema'
import { useTrechos } from './agora'
import { useJanelaTrecho } from './JanelaTrecho'
import { palavrasNovas } from './palavrasNovas'
import { useEditor } from './store'
import { tratamentoGeral } from './tratamento'
import { useVoz } from './vozEstado'

interface Props {
  /** Trecho do vídeo editado (s). */
  de: number
  ate: number
  className?: string
  /** Largura de cada barra e do espaço entre elas (px). */
  barra?: number
  vao?: number
}

/** Em escala reta a voz baixa quase some, e em decibéis tudo parece do mesmo tamanho: o meio-termo mostra os dois. */
const altura = (v: number) => Math.pow(Math.min(1, v), 0.7)

export function OndaVoz({ de, ate, className = '', barra = 2, vao = 1 }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const vol = useVoz((s) => s.volume)
  const original = useVoz((s) => s.original)
  const ligado = useEditor((s) => s.audio.ligado) && !original
  // só o que muda a cor: mexer num controle já ligado não redesenha a onda de cada fala
  const temGeral = useEditor((s) => tratamentoGeral(s.audio))
  const ia = useEditor((s) => s.audio.ia)
  const trechos = useEditor((s) => s.audio.trechos)
  // com a janela do trecho aberta, o trecho dela ainda é rascunho: coloridos são só os de antes
  const janela = useJanelaTrecho((s) => (s.t ? s.antes : null))
  const { items, ranges, edDur } = useTrechos()
  const novas = palavrasNovas(items)
  const geral = ligado && temGeral
  const proprios = useMemo(() => {
    if (!edDur) return []
    const pos = (s: number, e: number, ia: boolean, palavra = false) => ({ a: src2ed(ranges, edDur, s), b: src2ed(ranges, edDur, e), ia, palavra })
    // (as palavras regravadas valem com ou sem o tratamento)
    const out = novas.map((w) => pos(w.s, w.e, true, true))
    if (ligado) for (const t of janela ?? trechos) for (const [s, e] of t.t) out.push(pos(s, e, !!t.ia))
    return out
  }, [ligado, janela, trechos, novas, ranges, edDur])
  const [tema] = useTema()
  const [larg, setLarg] = useState(0)
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const ro = new ResizeObserver(() => setLarg(cv.clientWidth * 10000 + cv.clientHeight))
    ro.observe(cv)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    const cv = ref.current
    const c = cv?.getContext('2d')
    if (!cv || !c) return
    const w = cv.clientWidth
    const h = cv.clientHeight
    if (!w || !h) return
    // com muito zoom a faixa passa do tamanho que o navegador desenha: fica um pouco menos nítida
    const esc = Math.min(Math.min(2, devicePixelRatio || 1), 16000 / w)
    cv.width = Math.round(w * esc)
    cv.height = Math.round(h * Math.max(1, esc))
    c.setTransform(esc, 0, 0, Math.max(1, esc), 0, 0)
    c.clearRect(0, 0, w, h)
    if (!vol) return
    const cs = getComputedStyle(cv)
    const p = barra + vao
    const n = Math.max(1, Math.floor(w / p))
    const maior = (x: Float32Array, k: number) => {
      const a = Math.floor((de + ((ate - de) * k) / n) / PASSO_ONDA)
      const b = Math.max(a + 1, Math.floor((de + ((ate - de) * (k + 1)) / n) / PASSO_ONDA))
      let m = 0
      for (let i = Math.max(0, a); i < b && i < x.length; i++) if (x[i] > m) m = x[i]
      return m
    }
    // cada barra: se cai num trecho com tratamento próprio, qual
    const proprio = (k: number) => {
      if (!proprios.length) return undefined
      const passo = (ate - de) / n
      const t = de + passo * (k + 0.5)
      // (uma palavra pode ser mais curta que uma barra: basta encostar nela)
      return proprios.find((x) => (x.palavra ? t + passo / 2 > x.a && t - passo / 2 < x.b : t >= x.a && t < x.b))
    }
    const pinta = (x: Float32Array, cor: string | CanvasGradient, alfa: number, qual: (k: number) => boolean) => {
      c.fillStyle = cor
      c.globalAlpha = alfa
      c.beginPath()
      for (let k = 0; k < n; k++) {
        if (!qual(k)) continue
        const y = Math.max(1.5, altura(maior(x, k)) * h)
        c.roundRect(k * p, (h - y) / 2, barra, y, barra / 2)
      }
      c.fill()
    }
    const grad = (meio: string, borda: string) => {
      const g = c.createLinearGradient(0, 0, 0, h)
      g.addColorStop(0, borda)
      g.addColorStop(0.5, meio)
      g.addColorStop(1, borda)
      return g
    }
    const v = (n: string) => cs.getPropertyValue(n).trim()
    const resto = (k: number) => !proprio(k)
    // o cinza some onde o tratamento está aplicado
    if (!geral) pinta(ligado ? vol.depois : vol.antes, v('--faint'), 0.9, resto)
    else pinta(vol.depois, ia ? grad(v('--g1'), v('--g3')) : grad(v('--ok'), `color-mix(in srgb,${v('--ok')} 30%,#1c74fd)`), 0.95, resto)
    if (proprios.length) {
      pinta(vol.depois, v('--trecho'), 0.95, (k) => proprio(k)?.ia === false)
      pinta(vol.depois, v('--accent-ink'), 0.95, (k) => !!proprio(k)?.ia)
    }
  }, [vol, ligado, geral, ia, proprios, de, ate, tema, larg, barra, vao])
  return <canvas ref={ref} className={'onda ' + className} aria-hidden="true" />
}
