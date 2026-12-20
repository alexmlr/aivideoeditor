// Desenho da onda do som: na linha do tempo da etapa (o vídeo inteiro) e em cada fala do roteiro. Em cinza, sem
// tratamento (ou com "Original" escolhido); roxo, com o tratamento do vídeo todo; verde, nos trechos com tratamento
// próprio aplicado.
import { useEffect, useMemo, useRef, useState } from 'react'
import { PASSO_ONDA } from '../core/audio/agenda'
import { src2ed } from '../core/trechos'
import { useTema } from '../lib/tema'
import { useTrechos } from './agora'
import { useJanelaTrecho } from './JanelaTrecho'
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
  const audio = useEditor((s) => s.audio)
  // com a janela do trecho aberta, o trecho dela ainda é rascunho: verdes são só os de antes
  const janela = useJanelaTrecho((s) => (s.t ? s.antes : null))
  const { ranges, edDur } = useTrechos()
  const roxo = ligado && tratamentoGeral(audio)
  const verdes = useMemo(() => {
    if (!ligado || !edDur) return []
    const out: [number, number][] = []
    for (const t of janela ?? audio.trechos) for (const [s, e] of t.t) out.push([src2ed(ranges, edDur, s), src2ed(ranges, edDur, e)])
    return out
  }, [ligado, janela, audio.trechos, ranges, edDur])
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
    // cada barra: no meio de um trecho aplicado, verde
    const verde = (k: number) => {
      if (!verdes.length) return false
      const t = de + ((ate - de) * (k + 0.5)) / n
      return verdes.some(([a, b]) => t >= a && t < b)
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
    const resto = (k: number) => !verde(k)
    // o cinza some onde o tratamento está aplicado (roxo no vídeo todo, verde nos trechos)
    if (!roxo) pinta(ligado ? vol.depois : vol.antes, v('--faint'), 0.9, resto)
    if (roxo) pinta(vol.depois, grad(v('--g1'), v('--g3')), 0.95, resto)
    if (verdes.length) pinta(vol.depois, v('--ok'), 0.95, verde)
  }, [vol, ligado, roxo, verdes, de, ate, tema, larg, barra, vao])
  return <canvas ref={ref} className={'onda ' + className} aria-hidden="true" />
}
