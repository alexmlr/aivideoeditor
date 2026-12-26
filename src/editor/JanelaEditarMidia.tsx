// "Editar mídia": editor básico para a imagem ou o vídeo de um insert (aberto pelo menu da mídia). Ajustes de cor e luz,
// filtros prontos, corte com proporção, girar/espelhar e cantos/contorno, com desfazer/refazer e "segure para comparar".
// "Aplicar" gera o arquivo editado e troca o do insert (imagem: edicaoImagem.ts; vídeo: videoEditado.ts, recodificado
// no navegador, com o andamento no próprio botão); fechar no ✕ ou com Esc descarta.
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { create } from 'zustand'
import { insDe } from '../core/inserts'
import type { Fala } from '../core/tipos'
import { BotaoFechar } from './BotaoFechar'
import { BotaoLocal } from './BotaoIA'
import { trocarArquivoInsert, type Insert } from './buscaInserts'
import { Traco } from './ControleVoz'
import {
  canvasParaArquivo, corteNaProporcao, dimsGiradas, edicaoPadrao, ehPadrao, espelhar, FILTROS, girar90, nomeEditado,
  normalizarHex, precisaPng, razaoDe, renderizarEdicao, tamanhoSaida, type Corte, type EdicaoImagem, type Proporcao,
} from './edicaoImagem'
import './editarMidia.css'
import { Cores, Regua, type Amostra } from './PecasMeio'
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
const ABAS: { k: Aba; nome: string; d: string }[] = [
  { k: 'ajustes', nome: 'Ajustes', d: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 3v1.8M12 19.2V21M3 12h1.8M19.2 12H21M5.6 5.6l1.3 1.3M17.1 17.1l1.3 1.3M5.6 18.4l1.3-1.3M17.1 6.9l1.3-1.3' },
  { k: 'filtros', nome: 'Filtros', d: 'M12 4a5 5 0 1 0 0 10 5 5 0 0 0 0-10M8 10a5 5 0 1 0 5.4 7.3M16 10a5 5 0 1 1-5.4 7.3' },
  { k: 'cortar', nome: 'Cortar', d: 'M7 3v12a2 2 0 0 0 2 2h12M3 7h12a2 2 0 0 1 2 2v12' },
  { k: 'bordas', nome: 'Bordas', d: 'M4 9V7a3 3 0 0 1 3-3h2M15 4h2a3 3 0 0 1 3 3v2M20 15v2a3 3 0 0 1-3 3h-2M9 20H7a3 3 0 0 1-3-3v-2' },
]
const VOLTAR = 'M4 12a8 8 0 1 0 2.4-5.7M4 4v4.6h4.6'
type ChaveAjuste = 'brilho' | 'contraste' | 'saturacao' | 'temperatura' | 'matiz' | 'nitidez' | 'desfoque' | 'vinheta'
const AJUSTES: { nome: string; itens: { k: ChaveAjuste; nome: string; min: number; d: string }[] }[] = [
  {
    nome: 'Luz',
    itens: [
      { k: 'brilho', nome: 'Brilho', min: -100, d: ABAS[0].d },
      { k: 'contraste', nome: 'Contraste', min: -100, d: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 4v16M12 8h6.9M12 12h8M12 16h6.9' },
    ],
  },
  {
    nome: 'Cor',
    itens: [
      { k: 'saturacao', nome: 'Saturação', min: -100, d: 'M12 3.5c3.6 4.2 6 7.3 6 10.5a6 6 0 0 1-12 0c0-3.2 2.4-6.3 6-10.5' },
      { k: 'temperatura', nome: 'Temperatura', min: -100, d: 'M10 13.6V5.5a2 2 0 0 1 4 0v8.1a4 4 0 1 1-4 0M12 9v7' },
      { k: 'matiz', nome: 'Matiz', min: -100, d: 'M12 4a8 8 0 1 0 0 16c1.2 0 1.8-.9 1.8-1.8 0-1.3-.9-1.6-.9-2.6 0-.9.7-1.6 1.7-1.6h1.9A3.5 3.5 0 0 0 20 10.6C19.6 6.9 16.2 4 12 4M8 11h.01M11 7.8h.01M15.5 8.8h.01' },
    ],
  },
  {
    nome: 'Detalhe',
    itens: [
      { k: 'nitidez', nome: 'Nitidez', min: 0, d: 'M12 4.5l8 14.5H4zM12 4.5V19' },
      { k: 'desfoque', nome: 'Desfoque', min: 0, d: 'M12 12h.01M8.5 8.5h.01M15.5 8.5h.01M8.5 15.5h.01M15.5 15.5h.01M12 5h.01M12 19h.01M5 12h.01M19 12h.01' },
      { k: 'vinheta', nome: 'Vinheta', min: 0, d: 'M4.5 7.5a3 3 0 0 1 3-3h9a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3zM12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6' },
    ],
  },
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
const CORES: Amostra[] = [
  { c: '#ffffff', dica: 'Branco' },
  { c: '#000000', dica: 'Preto' },
  { c: '#7c5cff', dica: 'Roxo' },
  { c: '#1c9bff', dica: 'Azul' },
  { c: '#ffc43a', dica: 'Amarelo' },
  { c: '#ff5a5f', dica: 'Vermelho' },
  { c: '#2fd18b', dica: 'Verde' },
]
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

  const zerados = AJUSTES.every((g) => g.itens.every((a) => !e[a.k]))
  const semCorte = e.proporcao === 'livre' && e.corte.join() === '0,0,1,1'
  const contorno = (corBorda: string, chave?: string) => mudar({ ...e, corBorda, borda: e.borda || 2 }, chave)

  return (
    <dialog
      ref={ref}
      className={'dlged pr-local' + (progresso != null ? ' ocupado' : '')}
      aria-label="Editar mídia"
      onCancel={(ev) => {
        ev.preventDefault()
        fechar()
      }}
    >
      <header className="blcab">
        <span className="blic">
          <Traco d="M4 7h7M17 7h3M4 17h3M13 17h7M14 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M10 14.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5" />
        </span>
        <div>
          <b>Editar mídia</b>
          <small title={nomeOrig}>{nomeOrig}</small>
        </div>
        <BotaoFechar aoClicar={fechar} dica="Fechar sem aplicar (Esc)" />
      </header>
      <div className="edcorpo">
        <section>
          <div ref={palco} className="edpalco">
            {erro && <div className="edaviso erro">{erro}</div>}
            {!img && !erro && <div className="edaviso">{ehVideo ? 'Abrindo o vídeo…' : 'Abrindo a imagem…'}</div>}
            <div className="edimg" style={{ width: disp.w, height: disp.h }}>
              <canvas ref={tela} style={{ width: disp.w, height: disp.h }} />
              {cortando && img && (
                <div className="edcorte" onPointerDown={(ev) => arrastaCorte(ev, 'mover')} style={estiloCorte(e.corte)}>
                  <i />
                  <i />
                  <i />
                  <i />
                  {(['nw', 'ne', 'sw', 'se'] as const).map((a) => (
                    <span key={a} className={a} onPointerDown={(ev) => arrastaCorte(ev, a)} />
                  ))}
                </div>
              )}
              {comparar && <span className="edselo">Original</span>}
            </div>
          </div>
          {ehVideo && (
            <div className="edtempo">
              <button type="button" onClick={tocarPausar} disabled={!img} aria-label={tempo.tocando ? 'Pausar' : 'Tocar'} title={tempo.tocando ? 'Pausar' : som ? 'Tocar' : 'Tocar (sem som)'}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  {tempo.tocando ? <path d="M8 5v14M16 5v14" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" /> : <path d="M8 5.2v13.6a1 1 0 0 0 1.5.9l10.7-6.8a1 1 0 0 0 0-1.7L9.5 4.4A1 1 0 0 0 8 5.2z" fill="currentColor" />}
                </svg>
              </button>
              <input
                type="range"
                min={0}
                max={tempo.dur || 1}
                step={0.01}
                value={Math.min(tempo.t, tempo.dur || 1)}
                style={{ '--v': Math.min(1, tempo.t / (tempo.dur || 1)) } as CSSProperties}
                disabled={!img}
                aria-label="Quadro do vídeo"
                onChange={(ev) => irParaTempo(+ev.target.value)}
              />
              <span>
                {fmtTempo(tempo.t)} / {fmtTempo(tempo.dur)}
              </span>
              {temSom && (
                <button type="button" className="mesom" aria-pressed={som} aria-label={som ? 'Desativar o som' : 'Ativar o som'} title={(som ? 'Desativar o som' : 'Ativar o som') + ' (só neste preview)'} onClick={() => setSom((x) => !x)}>
                  <Traco d={'M4 9.5h3.5L12 5.5v13l-4.5-4H4z' + (som ? 'M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5')} />
                </button>
              )}
            </div>
          )}
          <div className="edbarra">
            <div className="hist" role="group" aria-label="Histórico da edição">
              <button type="button" onClick={desfazer} disabled={hist.i === 0} title="Desfazer (Ctrl+Z)">
                <Traco d="M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
                Desfazer
              </button>
              <button type="button" onClick={refazer} disabled={hist.i >= hist.lista.length - 1} title="Refazer (Ctrl+Shift+Z)">
                <Traco d="M15 14l5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
                Refazer
              </button>
            </div>
            <button
              type="button"
              className={'mebt' + (comparar ? ' on' : '')}
              disabled={!editado}
              title="Segure para ver o original"
              onPointerDown={() => setComparar(true)}
              onPointerUp={() => setComparar(false)}
              onPointerLeave={() => setComparar(false)}
            >
              <Traco d="M12 3v18M9 6H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3M15 6h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-3" />
              Segure para comparar
            </button>
            {nFinal && (
              <small title={ehVideo ? 'Tamanho do vídeo final' : 'Tamanho da imagem final'}>
                {nFinal.w} × {nFinal.h}
              </small>
            )}
          </div>
        </section>
        <section>
          <div className="meioabas" role="tablist" aria-label="O que editar" style={{ '--i': ABAS.findIndex((a) => a.k === aba) } as CSSProperties}>
            {ABAS.map((a) => (
              <button key={a.k} type="button" role="tab" aria-selected={aba === a.k} onClick={() => setAba(a.k)}>
                <Traco d={a.d} />
                {a.nome}
              </button>
            ))}
          </div>
          <div className="edpainel" key={aba}>
            {aba === 'ajustes' && (
              <>
                {AJUSTES.map((g) => (
                  <Fragment key={g.nome}>
                    <h4 className="metit">{g.nome}</h4>
                    {g.itens.map(({ k, nome, min, d }) => (
                      <Regua
                        key={k}
                        d={d}
                        nome={nome}
                        txt={(e[k] > 0 && min < 0 ? '+' : '') + e[k]}
                        v={e[k]}
                        min={min}
                        max={100}
                        step={1}
                        title="Clique duas vezes para zerar"
                        tom={k === 'temperatura' && e[k] > 0 ? 'quente' : undefined}
                        mudar={(n) => mudar({ ...e, [k]: n }, k)}
                        onDoubleClick={() => mudar({ ...e, [k]: 0 })}
                      />
                    ))}
                  </Fragment>
                ))}
                <button type="button" className="mebt" disabled={zerados} onClick={() => mudar({ ...e, ...Object.fromEntries(AJUSTES.flatMap((g) => g.itens.map((a) => [a.k, 0]))) } as EdicaoImagem)}>
                  <Traco d={VOLTAR} />
                  Zerar ajustes
                </button>
              </>
            )}
            {aba === 'filtros' && (
              <>
                <div className="edfiltros" role="group" aria-label="Filtros">
                  {FILTROS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={e.filtro === f.id}
                      style={miniaturas[f.id] ? { backgroundImage: 'url("' + miniaturas[f.id] + '")' } : undefined}
                      onClick={() => mudar({ ...e, filtro: f.id, intensidade: e.filtro === f.id ? e.intensidade : 100 })}
                    >
                      <span>{f.nome}</span>
                      {e.filtro === f.id && <Traco d="M5 12.5l4.5 4.5L19 7.5" />}
                    </button>
                  ))}
                </div>
                <Regua
                  d="M4 18L20 6v12z"
                  nome="Intensidade"
                  txt={e.filtro === 'nenhum' ? '–' : e.intensidade + '%'}
                  v={e.filtro === 'nenhum' ? 0 : e.intensidade}
                  min={0}
                  max={100}
                  disabled={e.filtro === 'nenhum'}
                  title={e.filtro === 'nenhum' ? 'Escolha um filtro' : undefined}
                  mudar={(n) => mudar({ ...e, intensidade: n }, 'intensidade')}
                />
              </>
            )}
            {aba === 'cortar' && (
              <>
                <h4 className="metit">Proporção</h4>
                <div className="edformas" role="group" aria-label="Proporção">
                  {PROPORCOES.map(([p, nome]) => (
                    <button key={p} type="button" aria-pressed={e.proporcao === p} onClick={() => escolherProporcao(p)}>
                      <i className={p === 'livre' ? 'livre' : undefined} style={formaDe(p, W / H)} aria-hidden="true" />
                      {nome}
                    </button>
                  ))}
                </div>
                <h4 className="metit">Girar e espelhar</h4>
                <div className="edformas" role="group" aria-label="Girar e espelhar">
                  <button type="button" title="Girar 90° para a esquerda" onClick={() => mudar(girar90(e, -1))}>
                    <Traco d="M4 4v5h5M4.6 9A8 8 0 1 1 6 16.5" />
                    Esquerda
                  </button>
                  <button type="button" title="Girar 90° para a direita" onClick={() => mudar(girar90(e, 1))}>
                    <Traco d="M20 4v5h-5M19.4 9A8 8 0 1 0 18 16.5" />
                    Direita
                  </button>
                  <button type="button" aria-pressed={e.espH} title="Espelhar na horizontal" onClick={() => mudar(espelhar(e, 'h'))}>
                    <Traco d="M12 3v18M9 7L3 17h6zM15 7l6 10h-6z" />
                    Horizontal
                  </button>
                  <button type="button" aria-pressed={e.espV} title="Espelhar na vertical" onClick={() => mudar(espelhar(e, 'v'))}>
                    <Traco d="M3 12h18M7 9L17 3v6zM7 15l10 6v-6z" />
                    Vertical
                  </button>
                </div>
                <button type="button" className="mebt" disabled={semCorte} onClick={() => mudar({ ...e, corte: [0, 0, 1, 1], proporcao: 'livre' })}>
                  <Traco d={VOLTAR} />
                  Desfazer o corte
                </button>
                <p className="edfim">Arraste o quadro ou os cantos dele na mídia</p>
              </>
            )}
            {aba === 'bordas' && (
              <>
                <Regua
                  d="M4 20v-8a8 8 0 0 1 8-8h8"
                  nome="Cantos arredondados"
                  nota={ehVideo ? 'Só em imagens: o MP4 não tem transparência' : e.cantos > 0 ? 'Salva em PNG, com o fundo transparente' : undefined}
                  txt={e.cantos + '%'}
                  v={e.cantos}
                  min={0}
                  max={50}
                  disabled={ehVideo}
                  mudar={(n) => mudar({ ...e, cantos: n }, 'cantos')}
                />
                <Regua d="M6.5 4h11A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-11A2.5 2.5 0 0 1 6.5 4M8.5 8.5h7v7h-7z" nome="Contorno" txt={e.borda.toLocaleString('pt-BR') + '%'} v={e.borda} min={0} max={10} step={0.5} mudar={(n) => mudar({ ...e, borda: n }, 'borda')} />
                <Cores nome="Cor" amostras={CORES} atual={e.corBorda.toLowerCase()} escolher={(a) => contorno(a.c)} livre={(c) => contorno(c, 'cor')} />
                <CampoHex cor={e.corBorda} aoMudar={(c) => contorno(c, 'cor')} />
              </>
            )}
          </div>
          <footer className="edpe">
            {progresso != null ? (
              <button type="button" className="mebt" onClick={cancelarGeracao}>
                Cancelar
              </button>
            ) : (
              <button type="button" className="mebt" disabled={!editado} onClick={() => mudar(edicaoPadrao())}>
                Voltar ao original
              </button>
            )}
            <BotaoLocal d="M5 12.5l4.5 4.5L19 7.5" pct={progresso} off={!img || aplicando || (!editado && !v.orig)} aoClicar={aplicar}>
              {progresso != null ? 'Gerando o vídeo · ' + Math.round(progresso * 100) + '%' : aplicando ? 'Aplicando…' : 'Aplicar edição'}
            </BotaoLocal>
          </footer>
        </section>
      </div>
    </dialog>
  )
}

/** O retângulo com a forma da proporção (a original usa a da mídia). */
function formaDe(p: Proporcao, original: number): CSSProperties {
  const [a, b] = p.includes(':') ? p.split(':').map(Number) : [p === 'original' ? original : 1.25, 1]
  const r = a / b
  const L = r >= 1.15 ? 30 : 24
  return r >= L / 26 ? { width: L, height: Math.max(8, L / r) } : { width: Math.max(8, 26 * r), height: 26 }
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
    <label className={'mecampo edhex' + (txt && !valida ? ' erro' : '')} title="Código da cor em hexadecimal (ex.: #7C5CFF)">
      <span>Código da cor</span>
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
      <i style={{ background: valida || cor }} aria-hidden="true" />
    </label>
  )
}
