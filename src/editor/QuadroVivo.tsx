// O quadro que um <video> da tela mostra agora, copiado para dentro do enquadramento em foco. Acompanha a agulha da linha do
// tempo e o play sem abrir o arquivo de novo. Enquanto não houver quadro para copiar, mostra a `reserva`.
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'

/** Lado maior da cópia (px): passa disso, o quadro é reduzido. */
const MAX = 1920

interface Props {
  /** O vídeo a copiar agora (muda ao trocar de parte); nada = espera. */
  pegar: () => HTMLVideoElement | null | undefined
  /** Desenho próprio (o padrão é o quadro inteiro), no tamanho `tam`. */
  desenhar?: (c: CanvasRenderingContext2D, W: number, H: number) => void
  tam?: { w: number; h: number }
  className?: string
  style?: CSSProperties
  reserva?: ReactNode
}

export function QuadroVivo(p: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [pintou, setPintou] = useState(false)
  const props = useRef(p)
  props.current = p
  useLayoutEffect(() => {
    let vivo = true
    let v: HTMLVideoElement | null = null
    let espera = 0
    let laco = 0
    const pintar = () => {
      const c = ref.current
      if (!vivo || !c || !v || v.readyState < 2 || !v.videoWidth) return
      const { desenhar, tam } = props.current
      const s = Math.min(1, MAX / Math.max(v.videoWidth, v.videoHeight))
      const W = tam?.w ?? Math.round(v.videoWidth * s)
      const H = tam?.h ?? Math.round(v.videoHeight * s)
      if (c.width !== W || c.height !== H) {
        c.width = W
        c.height = H
      }
      const cx = c.getContext('2d')
      if (!cx) return
      cx.setTransform(1, 0, 0, 1, 0, 0)
      cx.clearRect(0, 0, W, H)
      if (desenhar) desenhar(cx, W, H)
      else cx.drawImage(v, 0, 0, W, H)
      setPintou(true)
    }
    // a cada quadro novo na tela (tocando ou depois de mover a agulha)
    const quadro = () => {
      pintar()
      if (vivo && v) espera = v.requestVideoFrameCallback(quadro)
    }
    const soltar = () => {
      if (!v) return
      v.cancelVideoFrameCallback(espera)
      v.removeEventListener('seeked', pintar)
      v.removeEventListener('loadeddata', pintar)
    }
    const vigiar = () => {
      const novo = props.current.pegar() || null
      if (novo && novo !== v) {
        soltar()
        v = novo
        v.addEventListener('seeked', pintar)
        v.addEventListener('loadeddata', pintar)
        espera = v.requestVideoFrameCallback(quadro)
        pintar()
      }
      laco = requestAnimationFrame(vigiar)
    }
    vigiar()
    return () => {
      vivo = false
      cancelAnimationFrame(laco)
      soltar()
    }
  }, [])
  return (
    <>
      {!pintou && p.reserva}
      <canvas ref={ref} aria-hidden="true" className={p.className} style={{ ...p.style, ...(pintou ? {} : { visibility: 'hidden' }) }} />
    </>
  )
}
