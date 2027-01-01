// Medidor de pico (esquerdo e direito) no canto da linha do tempo, em todas as etapas: mostra o som que sai da prévia (já
// com o tratamento) ou, no Upload, o do quadro do vídeo, com a marca do maior pico recente e um aviso no alto quando o som
// estoura (0 dB). A borda esquerda alarga o medidor (AlcaMedidor).
import { useEffect, useRef, useState } from 'react'
import { TETO_PADRAO } from '../core/audio/ajustes'
import { AlcaMedidor } from './AlcasLinha'
import { previaAtual } from './previa'
import { somUpload } from './somUpload'
import { useEditor } from './store'
import { useTocaEnq } from './tocaEnq'
import { vozViva } from './vozViva'

/** Faixa do medidor, em dB (embaixo) até 0 (em cima). */
const PISO = -48
/** A escala não é reta: de 0 a −12 dB fica com metade da altura (é onde se olha o pico), −12 a −24 com um quarto e o resto
 *  com o último quarto. Cada ponto é [dB, altura de 0 a 1]. */
const ESCALA: [number, number][] = [
  [PISO, 0],
  [-24, 0.25],
  [-12, 0.5],
  [0, 1],
]
/** As marcas da escala, da mais simples (o medidor pequeno) à mais cheia (o medidor alto, com a linha do tempo maior). */
const MARCAS = [
  [0, -3, -6, -9, -12, -24, -48],
  [0, -3, -6, -9, -12, -18, -24, -36, -48],
  [0, -3, -6, -9, -12, -15, -18, -21, -24, -30, -36, -42, -48],
  [0, -1, -2, -3, -4, -5, -6, -7, -8, -9, -10, -11, -12, -15, -18, -21, -24, -30, -36, -42, -48],
]
/** Medidor baixo (janela pequena): só as marcas que não encostam. */
const POUCAS = [
  [0, -6, -12, -24, -48],
  [0, -12, -48],
]
/** Distância mínima entre duas marcas da escala (px), para os números não encostarem. */
const VAO = 12
/** A partir daqui o pico conta como estouro. */
const ESTOURO = -0.3
/** Quanto a barra cai por segundo (dB) e quanto tempo a marca do pico fica parada (ms). */
const QUEDA = 26
const SEGURA = 1500
/** Sem som nenhum, de quanto em quanto tempo ele confere se algo começou a tocar (ms). A cada quadro, a página parada trabalharia à toa. */
const DORME = 100

function fracao(db: number) {
  if (db <= PISO) return 0
  if (db >= 0) return 1
  for (let i = 1; i < ESCALA.length; i++) {
    const [d1, f1] = ESCALA[i]
    if (db <= d1) {
      const [d0, f0] = ESCALA[i - 1]
      return f0 + ((db - d0) / (d1 - d0)) * (f1 - f0)
    }
  }
  return 1
}
/** As marcas que cabem na altura das barras: a mais cheia em que nenhum par fica mais perto que VAO. A segunda lista só
 *  entra quando o medidor já cresceu bem (a pequena é a de sempre). */
function marcasPara(h: number) {
  const cabe = (lista: number[]) => Math.min(...lista.slice(1).map((m, i) => fracao(lista[i]) - fracao(m))) * h >= VAO
  if (!cabe(MARCAS[0])) return POUCAS.find(cabe) ?? POUCAS[1]
  let escolha = MARCAS[0]
  if (h >= 170) for (const lista of MARCAS.slice(1)) if (cabe(lista)) escolha = lista
  return escolha
}
const fmtDb = (db: number) => (db <= PISO ? '−∞' : (db > 0.05 ? '+' : '') + db.toFixed(1).replace('.', ',').replace('-', '−'))

/** De onde vem o som: a prévia do editor ou o quadro do Upload. */
function fonteDoSom(origem: 'previa' | 'upload'): AnalyserNode[] | null {
  if (origem === 'upload') {
    const u = somUpload()
    return u && u.ctx.state === 'running' && useTocaEnq.getState().tocando ? u.canais : null
  }
  // o som da prévia só passa pelo medidor depois de entrar no caminho do áudio (no Tratamento da Voz ele já entra)
  let v = vozViva()
  if (!v && previaAtual.p) {
    previaAtual.p.tratarSom()
    v = vozViva()
  }
  return v && v.ctx.state === 'running' && previaAtual.p && !previaAtual.p.paused ? v.canais : null
}

export function MedidorAudio({ origem = 'previa' }: { origem?: 'previa' | 'upload' }) {
  const barras = useRef<(HTMLElement | null)[]>([])
  const marcas = useRef<(HTMLElement | null)[]>([])
  const leitura = useRef<HTMLElement>(null)
  // estourou desde o último clique (fica aceso até a pessoa limpar)
  const [estouro, setEstouro] = useState<[boolean, boolean]>([false, false])
  const estouroRef = useRef<[boolean, boolean]>([false, false])
  // com o tratamento ligado, a linha do teto do limitador de pico aparece nas barras
  const teto = useEditor((s) => (origem === 'previa' && s.audio.ligado ? (s.audio.teto ?? TETO_PADRAO) : null))
  // a altura das barras escolhe quantas marcas a escala mostra (cresce junto com a linha do tempo)
  const corpo = useRef<HTMLDivElement>(null)
  const [escala, setEscala] = useState(MARCAS[0])
  useEffect(() => {
    const el = corpo.current
    if (!el) return
    const ro = new ResizeObserver(() => setEscala(marcasPara(el.clientHeight)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const d = new Float32Array(1024)
    const nivel = [PISO, PISO]
    const pico = [PISO, PISO]
    const picoEm = [0, 0]
    let ant = performance.now()
    let raf = 0
    let sono = 0
    const passo = (t: number) => {
      // (ao abrir a página, a hora do quadro pode ser anterior à da montagem: com o tempo negativo, a barra subiria sozinha)
      const dt = Math.max(0, Math.min(0.1, (t - ant) / 1000))
      ant = t
      const canais = fonteDoSom(origem)
      for (let c = 0; c < 2; c++) {
        let m = 0
        if (canais) {
          canais[c].getFloatTimeDomainData(d)
          for (const x of d) m = Math.max(m, x < 0 ? -x : x)
        }
        const db = m > 0 ? 20 * Math.log10(m) : PISO
        nivel[c] = Math.max(db, nivel[c] - QUEDA * dt)
        if (nivel[c] >= pico[c] || t - picoEm[c] > SEGURA) {
          pico[c] = nivel[c]
          picoEm[c] = t
        }
        if (db >= ESTOURO && !estouroRef.current[c]) {
          estouroRef.current = c ? [estouroRef.current[0], true] : [true, estouroRef.current[1]]
          setEstouro(estouroRef.current)
        }
        const b = barras.current[c]
        if (b) b.style.clipPath = `inset(${((1 - fracao(nivel[c])) * 100).toFixed(1)}% 0 0 0 round 4px)`
        const k = marcas.current[c]
        if (k) {
          k.style.bottom = fracao(pico[c]) * 100 + '%'
          k.style.opacity = pico[c] > PISO + 0.5 ? '1' : '0'
          k.classList.toggle('alto', pico[c] > -6)
        }
      }
      if (leitura.current) {
        const p = Math.max(pico[0], pico[1])
        const txt = fmtDb(p)
        // (escrever o mesmo texto a cada quadro obrigaria o navegador a repintar, mesmo parado)
        if (leitura.current.textContent !== txt) leitura.current.textContent = txt
        leitura.current.classList.toggle('alto', p > -6)
      }
      const quieto = !canais && Math.max(...nivel, ...pico) <= PISO
      if (quieto) sono = window.setTimeout(() => (raf = requestAnimationFrame(passo)), DORME)
      else raf = requestAnimationFrame(passo)
    }
    raf = requestAnimationFrame(passo)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(sono)
    }
  }, [origem])

  const limpar = () => {
    estouroRef.current = [false, false]
    setEstouro(estouroRef.current)
  }
  const estourou = estouro[0] || estouro[1]
  return (
    <div className={'mdpico' + (estourou ? ' estourou' : '')} role="meter" aria-label="Nível do som (pico)">
      <AlcaMedidor />
      <button
        type="button"
        className="mdtopo"
        title={estourou ? 'O som passou de 0 dB (estourou). Clique para limpar o aviso.' : 'Maior pico recente, em dB'}
        onClick={limpar}
      >
        <b ref={leitura}>−∞</b>
        <span className="mdleds" aria-hidden="true">
          <i className={estouro[0] ? 'on' : ''} />
          <i className={estouro[1] ? 'on' : ''} />
        </span>
      </button>
      <div className="mdcorpo" ref={corpo}>
        {teto != null && <span className="mdteto" style={{ bottom: fracao(teto) * 100 + '%' }} title={'Limitador de pico: ' + fmtDb(teto) + ' dB'} />}
        {[0, 1].map((c) => (
          <div key={c} className="mdcanal">
            <em
              ref={(el) => {
                barras.current[c] = el
              }}
            />
            <u
              ref={(el) => {
                marcas.current[c] = el
              }}
            />
          </div>
        ))}
        <ol className="mdescala" aria-hidden="true">
          {escala.map((m) => (
            <li key={m} style={{ bottom: fracao(m) * 100 + '%' }}>
              {m === 0 ? '0' : '−' + -m}
            </li>
          ))}
        </ol>
      </div>
      <div className="mdpe" aria-hidden="true">
        <span>L</span>
        <span>R</span>
        <span>dB</span>
      </div>
    </div>
  )
}
