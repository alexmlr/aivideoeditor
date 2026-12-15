// Editor de enquadramento (etapa 1): arrastar = posição, zoom 100–300%, Centralizar, Voltar ao padrão,
// Aplicar a todas as partes. O vídeo do editor só toca no Upload, pelo play da linha do tempo das partes; na janela
// (Cortes e etapas seguintes) fica parado, porque um 4K tocando ali disputava o decodificador com a prévia.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { quadrosDe } from '../media/ler'
import { enqCSS, enqIgual, enqLimpa, enqPadrao, fmtAgulha, fmtT, quadroFinal } from './enquadramento'
import { useEditor, type Enquadramento, type FonteVideo } from './store'
import { pararEnq, useTocaEnq } from './tocaEnq'
import { LinhasGrade } from './BotaoGrade'

interface Props {
  fonte: FonteVideo
  fontes: FonteVideo[]
  vertical: boolean
  /** Botão "Trocar vídeos", que fica dentro do editor. */
  trocar?: ReactNode
  aoPiscar?: (ids: number[]) => void
  /** Na janela (Cortes e etapas seguintes): quadro grande, controles ao lado e "Aplicar" fecha mantendo o ajuste. */
  naJanela?: boolean
  aoAplicar?: () => void
  /**
   * Etapa Upload (layout como o de Cortes): em vez da caixa pronta, entrega as peças para a tela posicionar. O quadro
   * ocupa a célula onde for posto (no vertical, a altura toda; no horizontal, a largura), os controles e a linha dos quadros.
   */
  pecas?: (p: { quadro: ReactNode; controles: ReactNode }) => ReactNode
  /** Grade escolhida no botão da prévia (0 = sem grade). Sem ela, a grade fixa de terços. */
  grade?: number
}

export function EnquadramentoEditor({ fonte: f, fontes, vertical, trocar, aoPiscar, naJanela, aoAplicar, pecas, grade }: Props) {
  const emPecas = !!pecas
  const atualizarFonte = useEditor((s) => s.atualizarFonte)
  const set = useEditor((s) => s.set)
  const Q = quadroFinal(vertical)
  const empilha = !naJanela && Q.w >= Q.h
  const colRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const [tam, setTam] = useState<{ w: number; h: number } | null>(null)
  const [todasOk, setTodasOk] = useState(false)
  const e = f.enq

  const mudar = useCallback(
    (novo: Enquadramento) => atualizarFonte(f.id, { enq: enqLimpa(novo, f.w, f.h, vertical) }),
    [atualizarFonte, f.id, f.w, f.h, vertical],
  )

  // tamanho do quadro: mesma conta do protótipo (tamEnq), medido com o editor já na tela
  useLayoutEffect(() => {
    if (emPecas) return
    const medir = () => {
      const box = boxRef.current
      if (!box || !box.parentElement) return
      let altura: number
      let largura: number
      const disp = Math.max(320, box.parentElement.clientWidth - 30)
      if (naJanela) {
        // na janela o quadro ocupa quase toda a tela, deixando a coluna dos controles à direita
        const maxW = Math.min(innerWidth * 0.92, 1500) - 360
        const maxH = innerHeight * 0.78 - (Q.h > Q.w ? 70 : 110)
        const h = Math.min(maxH, (maxW * Q.h) / Q.w)
        largura = Math.round((h * Q.w) / Q.h)
        altura = Math.round(h)
      } else if (Q.h > Q.w) {
        altura = Math.round(Math.min(560, Math.max(380, innerHeight * 0.6)))
        largura = Math.round((altura * Q.w) / Q.h)
      } else {
        const baixa = innerHeight <= 820 && innerWidth >= 1101
        const maxH = baixa ? Math.min(Math.max(110, innerHeight - 800), innerHeight * 0.4) : Math.min(Math.max(160, innerHeight - 760), innerHeight * 0.56)
        largura = Math.round(Math.min(disp, (maxH * Q.w) / Q.h))
        altura = Math.round((largura * Q.h) / Q.w)
        // os quadrinhos dos vídeos embaixo nunca podem ficar cortados: o quadro encolhe o que faltar (mín. 160 px)
        // (o limite é o fim da área que rola, o painel da etapa, ou o fim da janela)
        const fl = document.querySelector('.flist')
        if (fl && fl.children.length) {
          let y = fl.getBoundingClientRect().bottom
          let limite = innerHeight - 14
          for (let p = fl.parentElement; p; p = p.parentElement) {
            if (/(auto|scroll)/.test(getComputedStyle(p).overflowY)) {
              y += p.scrollTop
              limite = Math.min(limite, p.getBoundingClientRect().bottom - 12)
              break
            }
          }
          const atual = stageRef.current?.offsetHeight || altura
          const passa = y - limite + (altura - atual)
          if (passa > 0 && altura > 160) {
            altura = Math.max(160, altura - passa)
            largura = Math.round((altura * Q.w) / Q.h)
          }
        }
      }
      setTam((t) => (t && Math.abs(t.w - largura) <= 1 && Math.abs(t.h - altura) <= 1 ? t : { w: largura, h: altura }))
    }
    medir()
    addEventListener('resize', medir)
    return () => removeEventListener('resize', medir)
    // mede de novo depois de aplicar o tamanho (a 1ª medida é feita com o quadro ainda sem altura); para quando estabiliza
  }, [Q.w, Q.h, fontes.length, tam, naJanela, emPecas])

  // em peças: o quadro ocupa a célula (no vertical, a altura; no horizontal, a largura, sem passar da altura)
  useLayoutEffect(() => {
    if (!emPecas) return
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
  }, [emPecas, Q.w, Q.h])

  // arrastar = posição; roda do mouse = zoom
  const ini = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null)
  const [arrasta, setArrasta] = useState(false)
  useEffect(() => {
    const st = stageRef.current
    if (!st) return
    const roda = (ev: WheelEvent) => {
      ev.preventDefault()
      const at = useEditor.getState().fontes.find((x) => x.id === f.id)!.enq
      mudar({ ...at, z: Math.max(1, Math.min(3, at.z * (ev.deltaY < 0 ? 1.04 : 1 / 1.04))) })
    }
    st.addEventListener('wheel', roda, { passive: false })
    return () => st.removeEventListener('wheel', roda)
  }, [f.id, mudar])

  const N = fontes.length
  const iguais = fontes.filter((o) => enqIgual(o.enq, e)).length
  const msg = N < 2 ? '' : iguais === N ? `✓ Mesmo enquadramento em todas as ${N} partes` : iguais > 1 ? `${iguais} de ${N} partes com este enquadramento` : 'Só esta parte está com este enquadramento'
  const aplicado = enqIgual(f.enqOk, e)

  const quadro = (
        <div
          ref={stageRef}
          className={'enqstage' + (arrasta ? ' arrasta' : '')}
          style={{ width: tam?.w, height: tam?.h, visibility: emPecas && !tam ? 'hidden' : undefined }}
          onPointerDown={(ev) => {
            ini.current = { x: ev.clientX, y: ev.clientY, ox: e.ox, oy: e.oy }
            ev.currentTarget.setPointerCapture(ev.pointerId)
            setArrasta(true)
          }}
          onPointerMove={(ev) => {
            const i = ini.current
            if (!i) return
            const st = ev.currentTarget
            mudar({ z: e.z, ox: i.ox + (ev.clientX - i.x) / st.clientWidth, oy: i.oy + (ev.clientY - i.y) / st.clientHeight })
          }}
          onPointerUp={() => {
            ini.current = null
            setArrasta(false)
          }}
          onPointerCancel={() => {
            ini.current = null
            setArrasta(false)
          }}
        >
          {f.ok && f.url ? (
            <VideoParado fonte={f} style={{ transform: enqCSS(e) }} />
          ) : (
            <img alt="" src={f.thumb || ''} style={{ transform: enqCSS(e) }} />
          )}
          {grade == null ? <div className="grade" /> : <LinhasGrade d={grade} />}
        </div>
  )
  const linha = f.ok && f.url && !emPecas ? <LinhaQuadros fonte={f} largura={tam?.w} /> : null
  const controles = (
      <div className="enqside">
        <div className="enqtop">
          <span className="lab">Enquadramento</span>
          <span className={'enqmsg' + (N > 1 && iguais === N ? ' ok' : '')}>{msg}</span>
        </div>
        <h3>{(N > 1 ? `Parte ${fontes.indexOf(f) + 1} · ` : '') + f.name}</h3>
        <div className="enqrow">
          Zoom
          <input type="range" min={100} max={300} step={1} value={Math.round(e.z * 100)} aria-label="Zoom" onChange={(ev) => mudar({ ...e, z: +ev.target.value / 100 })} />
          <b>{Math.round(e.z * 100)}%</b>
        </div>
        <div className="enqbtns">
          <button type="button" onClick={() => mudar({ ...e, ox: 0, oy: 0 })}>Centralizar</button>
          <button type="button" onClick={() => mudar(enqPadrao())}>Voltar ao padrão</button>
          {N > 1 && (
            <button
              type="button"
              onClick={() => {
                set({ fontes: useEditor.getState().fontes.map((o) => (o.id === f.id ? o : { ...o, enq: enqLimpa({ ...e }, o.w, o.h, vertical) })) })
                setTodasOk(true)
                setTimeout(() => setTodasOk(false), 2500)
                aoPiscar?.(fontes.map((o) => o.id))
              }}
            >
              {todasOk ? '✓ Aplicado a todas' : 'Aplicar a todas as partes'}
            </button>
          )}
        </div>
        {naJanela ? (
          <button type="button" className="btnp enqaplicar" onClick={aoAplicar}>
            Aplicar enquadramento
          </button>
        ) : (
          <button
            type="button"
            className={'btnp enqaplicar' + (aplicado ? ' feito' : '')}
            onClick={() => {
              atualizarFonte(f.id, { enqOk: { ...e } })
              aoPiscar?.([f.id])
            }}
          >
            {aplicado ? '✓ Enquadramento aplicado' : 'Aplicar enquadramento'}
          </button>
        )}
        {trocar}
      </div>
  )
  if (pecas) return <>{pecas({ quadro, controles })}</>
  return (
    <div ref={boxRef} className={'enq' + (empilha ? ' empilha' : '')} style={{ visibility: tam ? undefined : 'hidden' }}>
      <div className="enqcol" ref={colRef} style={{ width: tam?.w }}>
        {quadro}
        {linha}
      </div>
      {controles}
    </div>
  )
}

/**
 * Vídeo parado no quadro escolhido na agulha (f.enqT; padrão: metade do vídeo). Um seek de cada vez. No Upload, o play
 * da linha do tempo das partes faz ele tocar (com som) e, no fim da parte, passa para a seguinte.
 */
function VideoParado({ fonte: f, style }: { fonte: FonteVideo; style: React.CSSProperties }) {
  const ref = useRef<HTMLVideoElement>(null)
  const fila = useRef<{ ocupado: boolean; pend: number | null }>({ ocupado: false, pend: null })
  const tocando = useTocaEnq((s) => s.tocando)
  const tocandoRef = useRef(tocando)
  tocandoRef.current = tocando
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
      if (q.pend != null) {
        const t = q.pend
        q.pend = null
        seek(t)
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
      v.muted = false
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
    if (v.readyState >= 1) comecar()
    else v.addEventListener('loadedmetadata', comecar, { once: true })
    return () => {
      vivo = false
      cancelAnimationFrame(laco)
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
  return <video ref={ref} src={f.url} muted playsInline preload="auto" style={style} />
}

/** Linha do tempo do editor: régua, tira de 5 quadros e agulha. Arrastar escolhe o quadro de base. */
function LinhaQuadros({ fonte: f, largura }: { fonte: FonteVideo; largura?: number }) {
  const atualizarFonte = useEditor((s) => s.atualizarFonte)
  const ref = useRef<HTMLDivElement>(null)
  const [arrastando, setArrastando] = useState(false)
  const D = f.dur || 0
  const t = f.enqT ?? D / 2

  useEffect(() => {
    if (f.quadros || !f.url || !f.ok) return
    let vivo = true
    quadrosDe(f.url, D).then((q) => {
      if (vivo && q.length) atualizarFonte(f.id, { quadros: q })
    })
    return () => {
      vivo = false
    }
  }, [f.id, f.url, f.ok, f.quadros, D, atualizarFonte])

  const ir = (x: number) => {
    if (!D) return
    atualizarFonte(f.id, { enqT: Math.min(D - 0.05, Math.max(0, x)) })
  }
  const porX = (ev: React.PointerEvent) => {
    const r = ref.current!.querySelector('.tl')!.getBoundingClientRect()
    ir(Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)) * D)
  }

  const W = largura || 800
  const passos = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600]
  const step = passos.find((s) => s >= D / 8) || 1200
  const minor = step / 5
  const marcas: ReactNode[] = []
  if (D) {
    for (let k = 0; k <= Math.round(D / minor); k++) {
      const x = k * minor
      if (x > D) break
      const mj = Math.abs(x / step - Math.round(x / step)) < 1e-6
      const left = (x / D) * 100
      marcas.push(<i key={'i' + k} className={mj ? 'mj' : ''} style={{ left: left + '%' }} />)
      if (mj && (left / 100) * W + 38 <= W) marcas.push(<b key={'b' + k} style={{ left: left + '%' }}>{x < 60 ? Math.round(x) + 's' : fmtT(x)}</b>)
    }
  }
  const p = D ? Math.min(1, Math.max(0, t / D)) : 0
  const fr = 1 / (f.fps || 29.97)

  return (
    <div
      ref={ref}
      className={'tline enqtl' + (arrastando ? ' arrastando' : '')}
      tabIndex={0}
      role="slider"
      aria-label="Escolher o quadro do vídeo para o enquadramento"
      aria-valuenow={Math.round(t)}
      aria-valuemin={0}
      aria-valuemax={Math.round(D)}
      onPointerDown={(ev) => {
        setArrastando(true)
        ev.currentTarget.setPointerCapture(ev.pointerId)
        porX(ev)
      }}
      onPointerMove={(ev) => arrastando && porX(ev)}
      onPointerUp={() => setArrastando(false)}
      onPointerCancel={() => setArrastando(false)}
      onKeyDown={(ev) => {
        const d = ({ ArrowRight: ev.shiftKey ? 5 : fr, ArrowLeft: ev.shiftKey ? -5 : -fr, Home: -1e9, End: 1e9 } as Record<string, number>)[ev.key]
        if (d == null) return
        ev.preventDefault()
        ir(t + d)
      }}
    >
      <div className="truler">{marcas}</div>
      <div className={'tl' + (f.quadros ? '' : ' carregando')}>
        {f.quadros?.map((q, i, a) => (
          <span key={i} className="enqfr" style={{ left: (i / a.length) * 100 + '%', width: 100 / a.length + '%', backgroundImage: `url(${q.src})` }} />
        ))}
      </div>
      <div className={'tneedle' + (p < 0.06 ? ' borda-esq' : '') + (p > 0.94 ? ' borda-dir' : '')} style={{ left: p * 100 + '%' }}>
        <span className="thead" />
        <span className="ttip">{fmtAgulha(t)}</span>
      </div>
    </div>
  )
}
