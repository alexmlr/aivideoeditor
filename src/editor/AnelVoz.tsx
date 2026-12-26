// A nota da voz (0 a 100) num anel que se mexe com o som da prévia: o arco é a nota e as barrinhas em volta são o que está
// tocando agora. Enquanto o áudio é lido e analisado, o arco mostra o andamento.
import { useEffect, useRef } from 'react'
import { useTema } from '../lib/tema'
import { vozViva } from './vozViva'

const BARRAS = 60
/** Faixa que as barrinhas mostram (Hz): a da voz. */
const F0 = 90
const F1 = 7000

interface Props {
  /** A nota do som que se ouve agora (null = ainda sem nota). */
  nota: number | null
  /** A nota da gravação, quando o que se ouve é o tratado. */
  antes: number | null
  /** 0 a 100 = lendo, analisando ou ajustando. */
  carga: number | null
  /** É o 1 clique (e não a leitura do áudio). */
  ajustando: boolean
  /** O som de agora é o original (as barrinhas ouvem antes do tratamento). */
  original: boolean
  /** Com a voz da IA: o anel fica roxo. */
  api: boolean
}

export function AnelVoz({ nota, antes, carga, ajustando, original, api }: Props) {
  const tela = useRef<HTMLCanvasElement>(null)
  const num = useRef<HTMLElement>(null)
  const vai = useRef({ nota, carga, original })
  useEffect(() => {
    vai.current = { nota, carga, original }
  })
  const [tema] = useTema()

  useEffect(() => {
    const cv = tela.current
    const c = cv?.getContext('2d')
    if (!cv || !c) return
    const cs = getComputedStyle(cv)
    const cor = (n: string) => cs.getPropertyValue(n).trim()
    const cores = { trilha: cor('--trilha'), pa: cor('--pa'), pb: cor('--pb'), ruim: cor('--cut'), medio: cor('--g4'), apagado: cor('--faint') }
    const niveis = new Float32Array(BARRAS / 2 + 1)
    let dados = new Float32Array(1024)
    let mostra = 0
    let lia = false
    let gira = 0
    let volume = 0
    let ant = performance.now()
    let raf = 0
    let ultimo = ''
    const passo = (t: number) => {
      raf = requestAnimationFrame(passo)
      // (o primeiro quadro pode vir com a hora de antes deste efeito)
      const dt = Math.max(0, Math.min(0.1, (t - ant) / 1000))
      ant = t
      const { nota: n, carga: q, original: orig } = vai.current
      const carregando = q != null
      const alvo = carregando ? q : (n ?? 0)
      // começou ou terminou de ler: o arco parte do zero (a nota sobe até o valor dela)
      if (carregando !== lia) mostra = 0
      lia = carregando
      mostra += (alvo - mostra) * (1 - Math.exp(-dt * (carregando ? 9 : 4.5)))
      if (Math.abs(alvo - mostra) < 0.05) mostra = alvo
      gira = carregando ? (gira + dt * 1.6) % (Math.PI * 2) : 0

      // o som de agora em cada barrinha (sem som, elas voltam a ser pontinhos)
      const v = vozViva()
      const som = v?.ctx.state === 'running' ? (orig ? v.antes : v.depois) : null
      let soma = 0
      if (som) {
        if (dados.length !== som.frequencyBinCount) dados = new Float32Array(som.frequencyBinCount)
        som.getFloatFrequencyData(dados)
      }
      const hz = som ? som.context.sampleRate / som.fftSize : 1
      for (let k = 0; k < niveis.length; k++) {
        let y = 0
        if (som) {
          const f = F0 * Math.pow(F1 / F0, k / (niveis.length - 1))
          const a = Math.max(1, Math.floor(f / hz))
          const b = Math.max(a + 1, Math.ceil((f * 1.16) / hz))
          let m = -140
          for (let i = a; i < b && i < dados.length; i++) if (dados[i] > m) m = dados[i]
          // (os agudos são bem mais fracos na voz: sobem um pouco no desenho)
          y = Math.max(0, Math.min(1, ((isFinite(m) ? m : -140) + 3.2 * Math.log2(Math.max(1, f / 400)) + 82) / 52))
        }
        niveis[k] += (y - niveis[k]) * (1 - Math.exp(-dt * (y > niveis[k] ? 26 : 9)))
        soma += niveis[k]
      }
      volume = soma / niveis.length

      const w = cv.clientWidth
      // (com o bloco ampliado nas telas grandes, o desenho acompanha para não ficar borrado)
      const dpr = Math.min(3, (devicePixelRatio || 1) * (cv.currentCSSZoom || 1))
      // nada mudou desde o último desenho: não refaz
      const chave = [w, dpr, mostra.toFixed(2), volume.toFixed(3), gira.toFixed(2), n == null, orig, carregando].join()
      if (chave === ultimo || !w) return
      ultimo = chave
      if (cv.width !== Math.round(w * dpr)) cv.width = cv.height = Math.round(w * dpr)
      if (num.current) num.current.textContent = carregando || n == null ? '' : String(Math.round(mostra))

      const R = w / 2
      const larg = w * 0.058
      const r = R - w * 0.115
      c.setTransform(dpr, 0, 0, dpr, R * dpr, R * dpr)
      c.clearRect(-R, -R, w, w)
      const nivelCor = !carregando && !api && n != null ? (mostra < 50 ? cores.ruim : mostra < 80 ? cores.medio : '') : ''
      const c1 = nivelCor || cores.pa
      const c2 = nivelCor || cores.pb

      // uma luz no meio, que respira com a voz
      const luz = c.createRadialGradient(0, 0, r * 0.2, 0, 0, r)
      luz.addColorStop(0, c1)
      luz.addColorStop(1, 'transparent')
      c.globalAlpha = 0.07 + volume * 0.4
      c.fillStyle = luz
      c.beginPath()
      c.arc(0, 0, r, 0, Math.PI * 2)
      c.fill()

      // a trilha e o arco
      c.lineCap = 'round'
      c.lineWidth = larg
      c.globalAlpha = 1
      c.strokeStyle = cores.trilha
      c.beginPath()
      c.arc(0, 0, r, 0, Math.PI * 2)
      c.stroke()
      const ini = -Math.PI / 2 + gira
      const fim = ini + Math.max(0.001, Math.min(0.9999, mostra / 100)) * Math.PI * 2
      if (n != null || carregando) {
        const g = c.createConicGradient(ini - 0.12, 0, 0)
        g.addColorStop(0, c1)
        g.addColorStop(Math.min(0.98, Math.max(0.05, mostra / 100)), c2)
        g.addColorStop(1, c1)
        c.strokeStyle = g
        c.shadowColor = c1
        c.shadowBlur = 7 * dpr
        c.beginPath()
        c.arc(0, 0, r, ini, fim)
        c.stroke()
        c.shadowBlur = 0
        // a ponta acesa
        c.fillStyle = '#fff'
        c.globalAlpha = 0.95
        c.beginPath()
        c.arc(Math.cos(fim) * r, Math.sin(fim) * r, larg * 0.23, 0, Math.PI * 2)
        c.fill()
      }

      // as barrinhas: espelhadas, os graves em cima e os agudos embaixo
      const base = r + larg / 2 + w * 0.026
      const maior = R - base - 1
      c.lineWidth = Math.max(1.4, w * 0.0165)
      for (let k = 0; k < BARRAS; k++) {
        const y = niveis[k <= BARRAS / 2 ? k : BARRAS - k]
        const a = -Math.PI / 2 + (k / BARRAS) * Math.PI * 2
        const x1 = Math.cos(a)
        const y1 = Math.sin(a)
        c.globalAlpha = 0.28 + y * 0.72
        c.strokeStyle = y > 0.04 ? c1 : cores.apagado
        c.beginPath()
        c.moveTo(x1 * base, y1 * base)
        c.lineTo(x1 * (base + 0.1 + y * maior), y1 * (base + 0.1 + y * maior))
        c.stroke()
      }
      c.globalAlpha = 1
    }
    raf = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(raf)
  }, [tema, api])

  const era = antes != null && nota != null && carga == null && Math.abs(antes - nota) >= 1 ? antes : null
  return (
    <div
      className={'vzanel' + (api ? ' pr-api' : '')}
      role="img"
      aria-label={nota == null ? 'Analisando a voz' : 'Nota da voz: ' + nota + ' de 100' + (era != null ? '; antes do tratamento, ' + era : '')}
      title="Nota da sua voz, de 0 a 100: ruído, eco, volume, equilíbrio entre as falas e defeitos da gravação. Medida aqui no seu computador."
    >
      <canvas ref={tela} aria-hidden="true" />
      <span>
        <b ref={num} />
        <small>
          {carga != null ? (
            ajustando ? 'ajustando' : 'ouvindo'
          ) : nota == null ? null : era != null ? (
            'era ' + era
          ) : (
            <>
              nota<i> da voz</i>
            </>
          )}
        </small>
      </span>
    </div>
  )
}
