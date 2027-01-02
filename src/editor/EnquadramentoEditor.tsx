// Enquadramento na etapa Upload: o quadro (um clique abre o modo de foco; arrastar = posição, roda = zoom) e os controles ao
// lado. O vídeo só toca pelo play da linha do tempo das partes.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { enqEstilo, enqIgual, enqLimpa, quadroFinal, zoomMinimo } from './enquadramento'
import { useEditor, type Enquadramento, type FonteVideo } from './store'
import { pararEnq, useTocaEnq } from './tocaEnq'
import { AvisoImagem } from './AvisoImagem'
import { reabrirVideo, VigiaImagem } from './imagemPresa'
import { guardarQuadro, segurarQuadro } from './quadroPreso'
import { LinhasGrade } from './BotaoGrade'
import { ControlesEnq } from './ControlesEnq'
import { Traco } from './ControleVoz'
import { ligarSomUpload } from './somUpload'
import { porVeloc, useVeloc } from './velocidade'

/** Até onde o mouse pode andar (px) e ainda ser um clique, não um arraste. */
const CLIQUE = 4

interface Props {
  fonte: FonteVideo
  fontes: FonteVideo[]
  vertical: boolean
  aoPiscar?: (ids: number[]) => void
  /** As peças para a tela posicionar: o quadro ocupa a célula onde for posto (no vertical, a altura toda; no horizontal, a largura). */
  pecas: (p: { quadro: ReactNode; controles: ReactNode }) => ReactNode
  /** Grade escolhida no botão da prévia (0 = sem grade). */
  grade: number
  /** Um clique no quadro: abre o modo de foco. */
  aoExpandir: () => void
}

export function EnquadramentoEditor({ fonte: f, fontes, vertical, aoPiscar, pecas, grade, aoExpandir }: Props) {
  const atualizarFonte = useEditor((s) => s.atualizarFonte)
  const set = useEditor((s) => s.set)
  const Q = quadroFinal(vertical)
  const stageRef = useRef<HTMLDivElement>(null)
  const [tam, setTam] = useState<{ w: number; h: number } | null>(null)
  const e = f.enq
  const zMin = zoomMinimo(f.w, f.h, e.r, vertical)

  const mudar = useCallback(
    (novo: Enquadramento) => {
      atualizarFonte(f.id, { enq: enqLimpa(novo, f.w, f.h, vertical) })
      if (!useEditor.getState().enqOk) set({ enqOk: true })
    },
    [atualizarFonte, set, f.id, f.w, f.h, vertical],
  )

  // o quadro ocupa a célula (no vertical, a altura; no horizontal, a largura, sem passar da altura)
  useLayoutEffect(() => {
    const cel = stageRef.current?.parentElement
    if (!cel) return
    const medir = () => {
      const cs = getComputedStyle(cel)
      const aw = cel.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
      let ah = cel.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)
      // tela estreita (as colunas empilham e a célula não tem altura): um tamanho fixo
      if (ah < 160) ah = Math.round(Math.min(560, Math.max(320, innerHeight * 0.6)))
      let h: number
      let w: number
      if (Q.h > Q.w) {
        h = ah
        w = (h * Q.w) / Q.h
      } else {
        w = aw
        h = (w * Q.h) / Q.w
        if (h > ah) {
          h = ah
          w = (h * Q.w) / Q.h
        }
      }
      const nw = Math.max(1, Math.round(w))
      const nh = Math.max(1, Math.round(h))
      setTam((t) => (t && Math.abs(t.w - nw) <= 1 && Math.abs(t.h - nh) <= 1 ? t : { w: nw, h: nh }))
    }
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(cel)
    return () => ro.disconnect()
  }, [Q.w, Q.h])

  // arrastar = posição; roda do mouse = zoom; clicar sem arrastar = modo de foco
  const ini = useRef<{ x: number; y: number; ox: number; oy: number; andou: boolean } | null>(null)
  const [arrasta, setArrasta] = useState(false)
  useEffect(() => {
    const st = stageRef.current
    if (!st) return
    const roda = (ev: WheelEvent) => {
      ev.preventDefault()
      const at = useEditor.getState().fontes.find((x) => x.id === f.id)!.enq
      mudar({ ...at, z: Math.max(zoomMinimo(f.w, f.h, at.r, vertical), Math.min(3, at.z * (ev.deltaY < 0 ? 1.04 : 1 / 1.04))) })
    }
    st.addEventListener('wheel', roda, { passive: false })
    return () => st.removeEventListener('wheel', roda)
  }, [f.id, f.w, f.h, vertical, mudar])

  // o que cada parte teria com este enquadramento (a de outro tamanho pode parar na beira dela)
  const comEste = (o: FonteVideo) => enqLimpa({ ...e }, o.w, o.h, vertical)
  const solta = () => {
    ini.current = null
    setArrasta(false)
  }

  const estilo = enqEstilo(e, f.w, f.h, Q.w, Q.h) as CSSProperties
  const quadro = (
        <div
          ref={stageRef}
          className={'enqstage' + (arrasta ? ' arrasta' : '')}
          style={{ width: tam?.w, height: tam?.h, visibility: tam ? undefined : 'hidden' }}
          onPointerDown={(ev) => {
            if (ev.button !== 0) return
            ini.current = { x: ev.clientX, y: ev.clientY, ox: e.ox, oy: e.oy, andou: false }
            ev.currentTarget.setPointerCapture(ev.pointerId)
          }}
          onPointerMove={(ev) => {
            const i = ini.current
            if (!i) return
            const [dx, dy] = [ev.clientX - i.x, ev.clientY - i.y]
            if (!i.andou) {
              if (Math.hypot(dx, dy) < CLIQUE) return
              i.andou = true
              setArrasta(true)
            }
            const st = ev.currentTarget
            mudar({ ...e, ox: i.ox + dx / st.clientWidth, oy: i.oy + dy / st.clientHeight })
          }}
          onPointerUp={() => {
            const clicou = ini.current && !ini.current.andou
            solta()
            if (clicou) aoExpandir()
          }}
          onPointerCancel={solta}
        >
          {f.ok && f.url ? (
            <VideoParado fonte={f} style={estilo} />
          ) : (
            <img alt="" src={f.thumb || ''} style={estilo} />
          )}
          <LinhasGrade d={grade} />
          <AvisoImagem />
          <span className="enqdica" aria-hidden="true">
            <Traco d="M7 3v11.5A2.5 2.5 0 0 0 9.5 17H21M3 7h11.5A2.5 2.5 0 0 1 17 9.5V21" />
            Clique para enquadrar
          </span>
        </div>
  )
  const controles = (
    <ControlesEnq
      fonte={f}
      vertical={vertical}
      partes={fontes.length}
      iguais={fontes.filter((o) => enqIgual(o.enq, comEste(o))).length}
      zoomMin={zMin}
      mudar={mudar}
      aTodas={() => {
        set({ enqOk: true, fontes: useEditor.getState().fontes.map((o) => (o.id === f.id ? o : { ...o, enq: comEste(o) })) })
        aoPiscar?.(fontes.map((o) => o.id))
      }}
    />
  )
  return <>{pecas({ quadro, controles })}</>
}

/**
 * Vídeo parado no quadro escolhido na agulha (f.enqT; padrão: metade do vídeo). Um seek de cada vez. No Upload, o play
 * da linha do tempo das partes faz ele tocar (com som) e, no fim da parte, passa para a seguinte.
 */
function VideoParado({ fonte: f, style }: { fonte: FonteVideo; style: React.CSSProperties }) {
  const ref = useRef<HTMLVideoElement>(null)
  // de que vídeo é a imagem que já chegou: até lá aparece a miniatura dele, e não um quadro preto
  const [veio, setVeio] = useState('')
  const fila = useRef<{ ocupado: boolean; pend: number | null }>({ ocupado: false, pend: null })
  const tocando = useTocaEnq((s) => s.tocando)
  const tocandoRef = useRef(tocando)
  tocandoRef.current = tocando
  // sair do Upload (e voltar), ou passar de uma parte para a outra, não pisca: o último quadro fica até o novo chegar
  useLayoutEffect(() => {
    const v = ref.current
    const caixa = v?.parentElement
    if (!v || !caixa) return
    const soltar = segurarQuadro(caixa, useEditor.getState().fontes, () => v)
    return () => {
      guardarQuadro(v, f.url)
      soltar()
    }
  }, [f.url])
  useEffect(() => {
    const v = ref.current
    if (!v) return
    const alvo = f.enqT ?? (f.dur || 0) / 2
    // tocando (ou já no quadro): não volta o vídeo
    if (tocandoRef.current || (v.readyState >= 1 && Math.abs(v.currentTime - alvo) < 0.04)) return
    const q = fila.current
    const seek = (t: number) => {
      if (q.ocupado) {
        q.pend = t
        return
      }
      q.ocupado = true
      v.currentTime = t
    }
    v.onseeked = () => {
      q.ocupado = false
      setVeio(f.url!)
      if (q.pend != null) {
        const t = q.pend
        q.pend = null
        // (pedido repetido do mesmo quadro: ele já está na tela)
        if (Math.abs(v.currentTime - t) > 1e-3) seek(t)
      }
    }
    if (v.readyState >= 1) seek(alvo)
    else v.addEventListener('loadedmetadata', () => seek(alvo), { once: true })
  }, [f.enqT, f.dur, f.url])

  useEffect(() => {
    const v = ref.current
    if (!v || !tocando) return
    let vivo = true
    let laco = 0
    const conta = () => {
      if (!vivo) return
      useTocaEnq.setState({ id: f.id, t: v.currentTime })
      laco = requestAnimationFrame(conta)
    }
    const comecar = () => {
      if (!vivo) return
      const alvo = f.enqT ?? 0
      if (Math.abs(v.currentTime - alvo) > 0.05) v.currentTime = alvo
      // o som passa pelo medidor de pico da linha do tempo
      ligarSomUpload(v)
      v.muted = false
      porVeloc(v)
      // se o navegador não deixar tocar com som, toca mudo
      v.play()
        .catch(() => {
          v.muted = true
          return v.play()
        })
        .then(conta, () => pararEnq())
    }
    // no fim da parte: a seguinte, do começo (na última, para)
    const fim = () => {
      const ed = useEditor.getState()
      const k = ed.fontes.findIndex((x) => x.id === f.id)
      const prox = ed.fontes[k + 1]
      ed.atualizarFonte(f.id, { enqT: Math.max(0, (f.dur || v.duration || 0) - 0.05) })
      if (!prox) return pararEnq()
      ed.atualizarFonte(prox.id, { enqT: 0 })
      ed.set({ fonteSel: prox.id })
    }
    v.addEventListener('ended', fim)
    const semVeloc = useVeloc.subscribe(() => porVeloc(v))
    if (v.readyState >= 1) comecar()
    else v.addEventListener('loadedmetadata', comecar, { once: true })
    return () => {
      vivo = false
      cancelAnimationFrame(laco)
      semVeloc()
      v.removeEventListener('ended', fim)
      v.removeEventListener('loadedmetadata', comecar)
      if (!v.paused) {
        v.pause()
        // parou no meio: o quadro escolhido passa a ser onde parou
        if (!v.ended) useEditor.getState().atualizarFonte(f.id, { enqT: v.currentTime })
      }
      v.muted = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tocando, f.id])
  // o navegador parou de entregar a imagem: abre o vídeo de novo, no mesmo ponto
  useEffect(() => {
    const vigia = new VigiaImagem(() => {
      if (!ref.current) return
      setVeio('')
      reabrirVideo(ref.current, tocandoRef.current)
    })
    const iv = setInterval(() => vigia.olhar(ref.current), 250)
    return () => {
      clearInterval(iv)
      vigia.soltar()
    }
  }, [f.url])
  return (
    <>
      {f.thumb && veio !== f.url && <img alt="" src={f.thumb} style={style} />}
      <video ref={ref} src={f.url} muted playsInline preload="auto" style={style} />
    </>
  )
}
