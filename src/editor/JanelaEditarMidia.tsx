// "Editar mídia": editor básico para a imagem ou o vídeo de um insert (aberto pelo menu da mídia). Ajustes de cor e luz,
// filtros prontos, corte com proporção, girar/espelhar e cantos/contorno, com desfazer/refazer e "segure para comparar".
// "Aplicar" gera o arquivo editado e troca o do insert (imagem: edicaoImagem.ts; vídeo: videoEditado.ts, recodificado
// no navegador com barra de progresso); fechar no ✕ ou com Esc descarta.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { create } from 'zustand'
import { insDe } from '../core/inserts'
import type { Fala } from '../core/tipos'
import { BarraViva } from './BarraViva'
import { trocarArquivoInsert, type Insert } from './buscaInserts'
import {
  canvasParaArquivo, corteNaProporcao, dimsGiradas, edicaoPadrao, ehPadrao, espelhar, FILTROS, girar90, nomeEditado,
  normalizarHex, precisaPng, razaoDe, renderizarEdicao, tamanhoSaida, type Corte, type EdicaoImagem, type Proporcao,
} from './edicaoImagem'
import { previaAtual } from './previa'
import { useEditor } from './store'
import { edicaoParaVideo, gerarVideoEditado, miniaturaEditada, tamanhoVideo, type Geracao } from './videoEditado'

export const useEditarMidia = create<{ uid: number | null; camada: number }>(() => ({ uid: null, camada: 0 }))
export const abrirEditarMidia = (uid: number, camada = 0) => {
  previaAtual.p?.pause()
  useEditarMidia.setState({ uid, camada })
}
/** Imagens e vídeos enviados (os do banco de vídeos e do YouTube não têm arquivo aqui). */
export const podeEditarMidia = (v: Insert | undefined) => !!v && v.kind === 'up' && !!(v.orig || v.file)

export function JanelaEditarMidia() {
  const uid = useEditarMidia((s) => s.uid)
  const camada = useEditarMidia((s) => s.camada)
  const it = useEditor((s) => (uid == null ? null : (s.items.find((x) => x.uid === uid) as Fala | undefined) || null))
  const v = it ? (insDe(it, camada) as Insert | undefined) : undefined
  if (uid == null || !podeEditarMidia(v)) return null
  return <Janela key={uid + ':' + camada} uid={uid} camada={camada} v={v!} />
}

type Aba = 'ajustes' | 'filtros' | 'cortar' | 'bordas'
const ABAS: [Aba, string][] = [
  ['ajustes', 'Ajustes'],
  ['filtros', 'Filtros'],
  ['cortar', 'Cortar e girar'],
  ['bordas', 'Bordas'],
]
type ChaveAjuste = 'brilho' | 'contraste' | 'saturacao' | 'temperatura' | 'matiz' | 'nitidez' | 'desfoque' | 'vinheta'
const AJUSTES: { k: ChaveAjuste; nome: string; min: number }[] = [
  { k: 'brilho', nome: 'Brilho', min: -100 },
  { k: 'contraste', nome: 'Contraste', min: -100 },
  { k: 'saturacao', nome: 'Saturação', min: -100 },
  { k: 'temperatura', nome: 'Temperatura', min: -100 },
  { k: 'matiz', nome: 'Matiz', min: -100 },
  { k: 'nitidez', nome: 'Nitidez', min: 0 },
  { k: 'desfoque', nome: 'Desfoque', min: 0 },
  { k: 'vinheta', nome: 'Vinheta', min: 0 },
]
const PROPORCOES: [Proporcao, string][] = [
  ['livre', 'Livre'],
  ['original', 'Original'],
  ['1:1', '1:1'],
  ['4:3', '4:3'],
  ['3:4', '3:4'],
  ['16:9', '16:9'],
  ['9:16', '9:16'],
]
const CORES = ['#ffffff', '#000000', '#7c5cff', '#ffc43a', '#ff5a5f', '#2fd18b']
/** Maior lado da imagem final (limita memória e tamanho do arquivo). */
const MAX_FINAL = 4096
const MAX_PREVIA = 1200

function Janela({ uid, camada, v }: { uid: number; camada: number; v: Insert }) {
  const ref = useRef<HTMLDialogElement>(null)
  const palco = useRef<HTMLDivElement>(null)
  const tela = useRef<HTMLCanvasElement>(null)
  const fonte = (v.orig || v.file)!
  const nomeOrig = v.origNome || v.name || fonte.name
  const ehVideo = !!v.isVideo
  // a imagem, ou o <video> parado no quadro escolhido (w×h = tamanho original)
  const [img, setImg] = useState<{ el: CanvasImageSource; w: number; h: number } | null>(null)
  const [quadro, setQuadro] = useState(0)
  const [tempo, setTempo] = useState({ t: 0, dur: 0, tocando: false })
  const video = useRef<HTMLVideoElement | null>(null)
  // som só do preview desta janela (começa mudo; não muda nada no insert)
  const temSom = ehVideo && !v.semAud
  const [som, setSom] = useState(false)
  useEffect(() => {
    if (video.current) video.current.muted = !som
  }, [som, img])
  const [erro, setErro] = useState<string | null>(null)
  const [aba, setAba] = useState<Aba>('ajustes')
  const [comparar, setComparar] = useState(false)
  const [aplicando, setAplicando] = useState(false)
  const [progresso, setProgresso] = useState<number | null>(null)
  const geracao = useRef<Geracao | null>(null)
  const [hist, setHist] = useState<{ lista: EdicaoImagem[]; i: number }>(() => ({ lista: [v.edicao || edicaoPadrao()], i: 0 }))
  const e = hist.lista[hist.i]
  const ultima = useRef<{ chave: string; t: number }>({ chave: '', t: 0 })

  /** Muda a edição; mudanças seguidas no mesmo controle (arrastar um slider, o corte) viram um passo só do desfazer. */
  const mudar = (n: EdicaoImagem, chave = '') => {
    const agora = performance.now()
    const junta = !!chave && ultima.current.chave === chave && agora - ultima.current.t < 700
    ultima.current = { chave, t: agora }
    setHist((h) => {
      if (junta) {
        const lista = h.lista.slice()
        lista[h.i] = n
        return { lista, i: h.i }
      }
      const lista = h.lista.slice(0, h.i + 1)
      lista.push(n)
      return { lista: lista.slice(-80), i: Math.min(lista.length, 80) - 1 }
    })
  }
  const desfazer = () => {
    ultima.current.chave = ''
    setHist((h) => ({ ...h, i: Math.max(0, h.i - 1) }))
  }
  const refazer = () => {
    ultima.current.chave = ''
    setHist((h) => ({ ...h, i: Math.min(h.lista.length - 1, h.i + 1) }))
  }

  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [])
  useEffect(() => {
    if (ehVideo) return
    let vivo = true
    let bm: ImageBitmap | null = null
    createImageBitmap(fonte)
      .then((b) => {
        bm = b
        if (vivo) setImg({ el: b, w: b.width, h: b.height })
        else b.close()
      })
      .catch(() => setErro('Não deu para abrir esta imagem.'))
    return () => {
      vivo = false
      bm?.close()
    }
  }, [fonte, ehVideo])
  // vídeo: um <video> fora da tela, parado no começo do trecho usado; cada quadro novo redesenha a prévia
  useEffect(() => {
    if (!ehVideo) return
    const url = URL.createObjectURL(fonte)
    const vid = document.createElement('video')
    vid.muted = true
    vid.playsInline = true
    vid.preload = 'auto'
    video.current = vid
    let primeiro = true
    const marcar = () => setTempo({ t: vid.currentTime, dur: isFinite(vid.duration) ? vid.duration : 0, tocando: !vid.paused })
    vid.onloadeddata = () => {
      const d = isFinite(vid.duration) ? vid.duration : 0
      const mi = Number(v.mi) || 0
      vid.currentTime = Math.min(mi > 0 ? mi : Math.min(1, d * 0.1), Math.max(0, d - 0.05))
    }
    vid.onseeked = () => {
      if (primeiro) {
        primeiro = false
        setImg({ el: vid, w: vid.videoWidth, h: vid.videoHeight })
      }
      setQuadro((q) => q + 1)
      marcar()
    }
    vid.onplay = marcar
    vid.onpause = marcar
    vid.onerror = () => setErro('Não deu para abrir este vídeo.')
    vid.src = url
    return () => {
      vid.pause()
      vid.removeAttribute('src')
      vid.load()
      URL.revokeObjectURL(url)
      video.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fonte, ehVideo])
  // tocando: redesenha a cada quadro do vídeo
  useEffect(() => {
    const vid = video.current
    if (!vid || !tempo.tocando) return
    let h = 0
    const passo = () => {
      setQuadro((q) => q + 1)
      setTempo((t) => ({ ...t, t: vid.currentTime }))
      h = vid.requestVideoFrameCallback(passo)
    }
    h = vid.requestVideoFrameCallback(passo)
    return () => vid.cancelVideoFrameCallback(h)
  }, [tempo.tocando])
  const tocarPausar = () => {
    const vid = video.current
    if (!vid) return
    if (vid.paused) {
      if (vid.ended || vid.currentTime >= vid.duration - 0.05) vid.currentTime = 0
      void vid.play()
    } else vid.pause()
  }
  const irParaTempo = (t: number) => {
    const vid = video.current
    if (!vid) return
    vid.pause()
    vid.currentTime = t
    setTempo((x) => ({ ...x, t }))
  }

  // tamanho do palco (a imagem cabe nele)
  const [area, setArea] = useState({ w: 800, h: 520 })
  useLayoutEffect(() => {
    const p = palco.current
    if (!p) return
    const ro = new ResizeObserver(() => setArea({ w: p.clientWidth - 32, h: p.clientHeight - 32 }))
    ro.observe(p)
    return () => ro.disconnect()
  }, [])

  const cortando = aba === 'cortar' && !comparar
  // a prévia: com a edição (no corte, a imagem girada inteira, para mostrar o retângulo); comparando, o original
  // (vídeo: sem cantos arredondados, que o MP4 não tem transparência)
  const previa = useMemo(() => {
    if (!img) return null
    if (comparar) return renderizarEdicao(img.el, img.w, img.h, edicaoPadrao(), { maxLado: MAX_PREVIA })
    return renderizarEdicao(img.el, img.w, img.h, ehVideo ? edicaoParaVideo(e) : e, { maxLado: MAX_PREVIA, semCorte: cortando })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [img, e, comparar, cortando, quadro, ehVideo])
  const disp = useMemo(() => {
    if (!previa) return { w: 0, h: 0 }
    const k = Math.min(area.w / previa.width, area.h / previa.height)
    return { w: Math.max(1, Math.round(previa.width * k)), h: Math.max(1, Math.round(previa.height * k)) }
  }, [previa, area])
  useLayoutEffect(() => {
    const c = tela.current
    if (!c || !previa) return
    c.width = previa.width
    c.height = previa.height
    const ctx = c.getContext('2d')!
    ctx.clearRect(0, 0, c.width, c.height)
    ctx.drawImage(previa, 0, 0)
  }, [previa])

  // miniaturas dos filtros (uma vez, da imagem pequena)
  const miniaturas = useMemo(() => {
    if (!img) return {} as Record<string, string>
    const base = renderizarEdicao(img.el, img.w, img.h, edicaoPadrao(), { maxLado: 150 })
    const r: Record<string, string> = {}
    for (const f of FILTROS) r[f.id] = renderizarEdicao(base, base.width, base.height, { ...edicaoPadrao(), filtro: f.id }).toDataURL('image/jpeg', 0.8)
    return r
  }, [img])

  // atalhos: Ctrl+Z desfaz, Ctrl+Shift+Z / Ctrl+Y refaz
  useEffect(() => {
    const d = ref.current
    if (!d) return
    const tecla = (ev: KeyboardEvent) => {
      if (!(ev.ctrlKey || ev.metaKey)) return
      const k = ev.key.toLowerCase()
      if (k === 'z' && !ev.shiftKey) {
        ev.preventDefault()
        desfazer()
      } else if ((k === 'z' && ev.shiftKey) || k === 'y') {
        ev.preventDefault()
        refazer()
      }
    }
    d.addEventListener('keydown', tecla)
    return () => d.removeEventListener('keydown', tecla)
  }, [])

  const fechar = () => {
    geracao.current?.cancelar()
    ref.current?.close()
    useEditarMidia.setState({ uid: null })
  }
  const cancelarGeracao = () => {
    geracao.current?.cancelar()
    geracao.current = null
    setProgresso(null)
    setAplicando(false)
  }
  const aplicar = async () => {
    if (!img || aplicando) return
    setAplicando(true)
    setErro(null)
    try {
      if (ehPadrao(e)) {
        if (v.orig) trocarArquivoInsert(uid, camada, null, img.w, img.h, null)
      } else if (ehVideo) {
        video.current?.pause()
        setProgresso(0)
        const g = gerarVideoEditado(fonte, nomeOrig, e, (p) => setProgresso(p))
        geracao.current = g
        const r = await g.pronto
        if (geracao.current !== g) return
        geracao.current = null
        const thumb = miniaturaEditada(img.el, img.w, img.h, e)
        trocarArquivoInsert(uid, camada, r.file, r.w, r.h, edicaoParaVideo(e), thumb)
      } else {
        const cv = renderizarEdicao(img.el, img.w, img.h, e, { maxLado: MAX_FINAL })
        const png = precisaPng(e, fonte.type)
        const f = await canvasParaArquivo(cv, nomeEditado(nomeOrig, png), png)
        trocarArquivoInsert(uid, camada, f, cv.width, cv.height, e)
      }
      const p = previaAtual.p
      if (p) p.irPara(p.currentTime, true)
      fechar()
    } catch (err) {
      const msg = (err as Error)?.message || String(err)
      if (msg !== 'cancelado' && !/cancel/i.test(msg)) setErro('Não deu para aplicar: ' + msg)
      setProgresso(null)
      setAplicando(false)
    }
  }

  // ---- corte: retângulo com alças sobre a imagem girada inteira ----
  const [W, H] = img ? dimsGiradas(img.w, img.h, e.giro) : [1, 1]
  const razao = razaoDe(e.proporcao, W, H)
  const escolherProporcao = (p: Proporcao) => {
    const r = razaoDe(p, W, H)
    mudar({ ...e, proporcao: p, corte: r == null ? e.corte : corteNaProporcao(r, W, H) })
  }
  const arrastaCorte = (ev: React.PointerEvent, alca: 'mover' | 'nw' | 'ne' | 'sw' | 'se') => {
    ev.preventDefault()
    ev.stopPropagation()
    const alvo = ev.currentTarget as HTMLElement
    alvo.setPointerCapture(ev.pointerId)
    const x0 = ev.clientX
    const y0 = ev.clientY
    const c0 = e.corte
    const base = e
    const MIN = 0.04
    const mv = (m: PointerEvent) => {
      const dx = (m.clientX - x0) / disp.w
      const dy = (m.clientY - y0) / disp.h
      let [x, y, w, h] = c0
      if (alca === 'mover') {
        x = Math.max(0, Math.min(1 - w, c0[0] + dx))
        y = Math.max(0, Math.min(1 - h, c0[1] + dy))
      } else {
        const sx = alca === 'ne' || alca === 'se' ? 1 : -1
        const sy = alca === 'sw' || alca === 'se' ? 1 : -1
        // o canto oposto fica parado
        const ax = sx > 0 ? c0[0] : c0[0] + c0[2]
        const ay = sy > 0 ? c0[1] : c0[1] + c0[3]
        const px = (sx > 0 ? c0[0] + c0[2] : c0[0]) + dx
        const py = (sy > 0 ? c0[1] + c0[3] : c0[1]) + dy
        const maxW = sx > 0 ? 1 - ax : ax
        const maxH = sy > 0 ? 1 - ay : ay
        w = (px - ax) * sx
        h = (py - ay) * sy
        if (razao != null) {
          // w e h normalizados: (w·W)/(h·H) = razão
          const k = W / (H * razao)
          w = Math.max(w, h / k)
          w = Math.max(MIN, Math.min(w, maxW, maxH / k))
          h = w * k
        } else {
          w = Math.max(MIN, Math.min(w, maxW))
          h = Math.max(MIN, Math.min(h, maxH))
        }
        x = sx > 0 ? ax : ax - w
        y = sy > 0 ? ay : ay - h
      }
      mudar({ ...base, corte: [x, y, w, h] as Corte }, 'corte')
    }
    const up = () => {
      alvo.removeEventListener('pointermove', mv)
      alvo.removeEventListener('pointerup', up)
      alvo.removeEventListener('pointercancel', up)
      ultima.current.chave = ''
    }
    alvo.addEventListener('pointermove', mv)
    alvo.addEventListener('pointerup', up)
    alvo.addEventListener('pointercancel', up)
  }

  const editado = !ehPadrao(e)
  const nFinal = img ? (ehVideo ? tamanhoVideo(img.w, img.h, e) : tamanhoSaida(img.w, img.h, e, MAX_FINAL)) : null

  return (
    <dialog
      ref={ref}
      className={'dlg dlged' + (progresso != null ? ' ocupado' : '')}
      aria-label="Editar mídia"
      onCancel={(ev) => {
        ev.preventDefault()
        fechar()
      }}
    >
      <div className="dlghead">
        <b>Editar mídia</b>
        <span className="ednome" title={nomeOrig}>
          {nomeOrig}
        </span>
        <button type="button" className="dlgx" aria-label="Fechar sem aplicar" title="Fechar sem aplicar (Esc)" onClick={fechar}>
          ✕
        </button>
      </div>
      <div className="edcorpo">
        <div className="edesq">
          <div ref={palco} className="edpalco">
            {erro && <div className="ederro">{erro}</div>}
            {!img && !erro && <div className="edcarregando">{ehVideo ? 'Abrindo o vídeo…' : 'Abrindo a imagem…'}</div>}
            <div className="edimg" style={{ width: disp.w, height: disp.h }}>
              <canvas ref={tela} style={{ width: disp.w, height: disp.h }} />
              {cortando && img && (
                <div className="edcorte" onPointerDown={(ev) => arrastaCorte(ev, 'mover')} style={estiloCorte(e.corte)}>
                  <span className="edterco v1" />
                  <span className="edterco v2" />
                  <span className="edterco h1" />
                  <span className="edterco h2" />
                  {(['nw', 'ne', 'sw', 'se'] as const).map((a) => (
                    <span key={a} className={'edalca ' + a} onPointerDown={(ev) => arrastaCorte(ev, a)} />
                  ))}
                </div>
              )}
              {comparar && <span className="edselo">Original</span>}
            </div>
          </div>
          {ehVideo && (
            <div className="edtempo">
              <button type="button" className="edplay" onClick={tocarPausar} disabled={!img} aria-label={tempo.tocando ? 'Pausar' : 'Tocar'} title={tempo.tocando ? 'Pausar' : som ? 'Tocar' : 'Tocar (sem som)'}>
                {tempo.tocando ? (
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M8 5v14M16 5v14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M7 4.5v15l12.5-7.5z" fill="currentColor" />
                  </svg>
                )}
              </button>
              <input
                type="range"
                min={0}
                max={tempo.dur || 1}
                step={0.01}
                value={Math.min(tempo.t, tempo.dur || 1)}
                disabled={!img}
                aria-label="Quadro do vídeo"
                onChange={(ev) => irParaTempo(+ev.target.value)}
              />
              <span className="edtempotxt">
                {fmtTempo(tempo.t)} / {fmtTempo(tempo.dur)}
              </span>
            </div>
          )}
          <div className="edbarra">
            <button type="button" onClick={desfazer} disabled={hist.i === 0} title="Desfazer (Ctrl+Z)" aria-label="Desfazer">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <button type="button" onClick={refazer} disabled={hist.i >= hist.lista.length - 1} title="Refazer (Ctrl+Shift+Z)" aria-label="Refazer">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M15 14l5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <span className="edsep" />
            <button
              type="button"
              className={'edcomparar' + (comparar ? ' on' : '')}
              disabled={!editado}
              title="Segure para ver o original"
              onPointerDown={() => setComparar(true)}
              onPointerUp={() => setComparar(false)}
              onPointerLeave={() => setComparar(false)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 3v18M5 5h5v14H5zM14 5h5v14h-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeDasharray="0" />
              </svg>
              Segure para comparar
            </button>
            {nFinal && (
              <span className="edtam" title={ehVideo ? 'Tamanho do vídeo final' : 'Tamanho da imagem final'}>
                {nFinal.w} × {nFinal.h}
              </span>
            )}
            {temSom && (
              <button
                type="button"
                className={'edsom' + (som ? ' on' : '')}
                aria-pressed={som}
                aria-label={som ? 'Desativar o som' : 'Ativar o som'}
                title={(som ? 'Desativar o som' : 'Ativar o som') + ' (só neste preview)'}
                onClick={() => setSom((x) => !x)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                  {som ? (
                    <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
                  ) : (
                    <path d="M16 9.5l5 5M21 9.5l-5 5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
                  )}
                </svg>
              </button>
            )}
          </div>
        </div>
        <div className="eddir">
          <div className="edabas" role="tablist">
            {ABAS.map(([k, nome]) => (
              <button key={k} type="button" role="tab" aria-selected={aba === k} className={aba === k ? 'on' : ''} onClick={() => setAba(k)}>
                {nome}
              </button>
            ))}
          </div>
          <div className="edpainel">
            {aba === 'ajustes' && (
              <>
                {AJUSTES.map(({ k, nome, min }) => (
                  <label key={k} className="edslider" onDoubleClick={() => mudar({ ...e, [k]: 0 })} title="Clique duas vezes para zerar">
                    <span>
                      {nome}
                      <b>{e[k] > 0 && min < 0 ? '+' + e[k] : e[k]}</b>
                    </span>
                    <input
                      type="range"
                      min={min}
                      max={100}
                      step={1}
                      value={e[k]}
                      className={min < 0 ? 'centro' : ''}
                      onChange={(ev) => mudar({ ...e, [k]: +ev.target.value }, k)}
                    />
                  </label>
                ))}
                <button
                  type="button"
                  className="edlink"
                  onClick={() => mudar({ ...e, ...Object.fromEntries(AJUSTES.map((a) => [a.k, 0])) } as EdicaoImagem)}
                >
                  Zerar ajustes
                </button>
              </>
            )}
            {aba === 'filtros' && (
              <>
                <div className="edfiltros">
                  {FILTROS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={e.filtro === f.id ? 'on' : ''}
                      onClick={() => mudar({ ...e, filtro: f.id, intensidade: e.filtro === f.id ? e.intensidade : 100 })}
                    >
                      {miniaturas[f.id] ? <img alt="" src={miniaturas[f.id]} /> : <span className="edmini" />}
                      <span>{f.nome}</span>
                    </button>
                  ))}
                </div>
                {e.filtro !== 'nenhum' && (
                  <label className="edslider">
                    <span>
                      Intensidade<b>{e.intensidade}%</b>
                    </span>
                    <input type="range" min={0} max={100} value={e.intensidade} onChange={(ev) => mudar({ ...e, intensidade: +ev.target.value }, 'intensidade')} />
                  </label>
                )}
              </>
            )}
            {aba === 'cortar' && (
              <>
                <div className="edrot">Proporção</div>
                <div className="edchips">
                  {PROPORCOES.map(([p, nome]) => (
                    <button key={p} type="button" className={e.proporcao === p ? 'on' : ''} onClick={() => escolherProporcao(p)}>
                      {nome}
                    </button>
                  ))}
                </div>
                <div className="tsub">Arraste o retângulo para mover e os cantos para mudar o tamanho.</div>
                <div className="edrot">Girar e espelhar</div>
                <div className="edicones">
                  <button type="button" title="Girar 90° para a esquerda" onClick={() => mudar(girar90(e, -1))}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M4 4v5h5M4.6 9A8 8 0 1 1 6 16.5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    Girar ←
                  </button>
                  <button type="button" title="Girar 90° para a direita" onClick={() => mudar(girar90(e, 1))}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M20 4v5h-5M19.4 9A8 8 0 1 0 18 16.5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    Girar →
                  </button>
                  <button type="button" className={e.espH ? 'on' : ''} title="Espelhar na horizontal" onClick={() => mudar(espelhar(e, 'h'))}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M12 3v18M9 7L3 17h6zM15 7l6 10h-6z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                    </svg>
                    Espelhar ↔
                  </button>
                  <button type="button" className={e.espV ? 'on' : ''} title="Espelhar na vertical" onClick={() => mudar(espelhar(e, 'v'))}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M3 12h18M7 9L17 3v6zM7 15l10 6v-6z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                    </svg>
                    Espelhar ↕
                  </button>
                </div>
                <button type="button" className="edlink" onClick={() => mudar({ ...e, corte: [0, 0, 1, 1], proporcao: 'livre' })}>
                  Desfazer o corte
                </button>
              </>
            )}
            {aba === 'bordas' && (
              <>
                {ehVideo ? (
                  <div className="tsub">Em vídeos não há cantos arredondados: o MP4 não tem transparência. O contorno funciona normalmente.</div>
                ) : (
                  <label className="edslider">
                    <span>
                      Cantos arredondados<b>{e.cantos}%</b>
                    </span>
                    <input type="range" min={0} max={50} value={e.cantos} onChange={(ev) => mudar({ ...e, cantos: +ev.target.value }, 'cantos')} />
                  </label>
                )}
                <label className="edslider">
                  <span>
                    Contorno<b>{e.borda}%</b>
                  </span>
                  <input type="range" min={0} max={10} step={0.5} value={e.borda} onChange={(ev) => mudar({ ...e, borda: +ev.target.value }, 'borda')} />
                </label>
                <div className="edrot">Cor do contorno</div>
                <div className="edcores">
                  {CORES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={e.corBorda.toLowerCase() === c ? 'on' : ''}
                      style={{ background: c }}
                      aria-label={'Cor ' + c}
                      onClick={() => mudar({ ...e, corBorda: c, borda: e.borda || 2 })}
                    />
                  ))}
                  <label className="edcorlivre" title="Outra cor">
                    <input type="color" value={e.corBorda} onChange={(ev) => mudar({ ...e, corBorda: ev.target.value, borda: e.borda || 2 }, 'cor')} />
                  </label>
                </div>
                <CampoHex cor={e.corBorda} aoMudar={(c) => mudar({ ...e, corBorda: c, borda: e.borda || 2 }, 'cor')} />
                {!ehVideo && e.cantos > 0 && <div className="tsub">Com cantos arredondados, a imagem é salva em PNG (com fundo transparente).</div>}
              </>
            )}
          </div>
          {progresso != null ? (
            <div className="edrodape edgerando" role="status">
              <div className="edprog">
                <span>Gerando o vídeo editado… {Math.round(progresso * 100)}%</span>
                <BarraViva pct={progresso * 100} tipo="local" estado="viva" />
              </div>
              <button type="button" className="edlink" onClick={cancelarGeracao}>
                Cancelar
              </button>
            </div>
          ) : (
            <div className="edrodape">
              <button type="button" className="edlink" disabled={!editado} onClick={() => mudar(edicaoPadrao())}>
                Voltar ao original
              </button>
              <button type="button" className="btnp edaplicar" disabled={!img || aplicando || (!editado && !v.orig)} onClick={aplicar}>
                {aplicando ? 'Aplicando…' : 'Aplicar edição'}
              </button>
            </div>
          )}
        </div>
      </div>
    </dialog>
  )
}

const pct = (n: number) => n * 100 + '%'
const fmtTempo = (s: number) => {
  const t = Math.max(0, Math.floor(s || 0))
  return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0')
}
const estiloCorte = (c: Corte): React.CSSProperties => ({ left: pct(c[0]), top: pct(c[1]), width: pct(c[2]), height: pct(c[3]) })

/** Campo da cor em hexadecimal: aplica assim que o código fica válido; ao sair com código inválido, volta ao atual. */
function CampoHex({ cor, aoMudar }: { cor: string; aoMudar: (c: string) => void }) {
  const [txt, setTxt] = useState(cor.replace('#', ''))
  const [focado, setFocado] = useState(false)
  const cancelado = useRef(false)
  // de fora (bolinhas, seletor, desfazer): mostra a cor nova, menos enquanto a pessoa digita
  useEffect(() => {
    if (!focado) setTxt(cor.replace('#', ''))
  }, [cor, focado])
  const valida = normalizarHex(txt)
  return (
    <div className="edhex">
      <span className="amostra" style={{ background: valida || cor }} aria-hidden="true" />
      <label className={txt && !valida ? 'erro' : ''} title="Código da cor em hexadecimal (ex.: #7C5CFF)">
        #
        <input
          value={txt}
          maxLength={7}
          spellCheck={false}
          aria-label="Cor do contorno em hexadecimal"
          onFocus={(ev) => {
            setFocado(true)
            ev.currentTarget.select()
          }}
          onChange={(ev) => {
            const t = ev.target.value.replace(/^#/, '').replace(/[^0-9a-fA-F]/g, '').slice(0, 6)
            setTxt(t)
            const c = normalizarHex(t)
            // 3 dígitos só valem ao sair do campo (senão "7c5" viraria a cor antes de terminar "7c5cff")
            if (c && t.length === 6 && c !== cor.toLowerCase()) aoMudar(c)
          }}
          onBlur={() => {
            setFocado(false)
            const c = cancelado.current ? null : normalizarHex(txt)
            cancelado.current = false
            if (c && c !== cor.toLowerCase()) aoMudar(c)
            else setTxt(cor.replace('#', ''))
          }}
          onKeyDown={(ev) => {
            if (ev.key === 'Enter') ev.currentTarget.blur()
            if (ev.key === 'Escape') {
              // Esc aqui só desiste do que foi digitado: não fecha a janela
              ev.preventDefault()
              cancelado.current = true
              ev.currentTarget.blur()
            }
            ev.stopPropagation()
          }}
        />
      </label>
      <small>Hexadecimal</small>
    </div>
  )
}
