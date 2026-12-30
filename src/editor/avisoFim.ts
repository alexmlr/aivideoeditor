// Avisos de quando um trabalho demorado acaba (Configurações → Edição): o do sistema, se a página está escondida, e dois toques suaves.
import { useEffect } from 'react'
import { avisarSistema } from './downloads'
import { emAndamento, type EmAndamento } from './emAndamento'
import { usePref } from './preferencias'

/** Trabalho mais curto que isto (ms) não avisa: a pessoa ainda está olhando. */
const DEMORADO = 6000
const TXT: Record<Exclude<EmAndamento, '' | 'exportar'>, string> = {
  decupar: 'A leitura e os cortes do vídeo acabaram.',
  editar: 'A edição do vídeo todo acabou.',
  ia: 'O que você pediu acabou. O resultado está no editor.',
}

let ctx: AudioContext | null = null
/** Dois toques suaves, feitos na hora. */
export function tocarFim() {
  try {
    ctx ??= new AudioContext()
    void ctx.resume()
    const t0 = ctx.currentTime + 0.03
    ;[587.33, 880].forEach((f, i) => {
      const t = t0 + i * 0.15
      const o = ctx!.createOscillator()
      const g = ctx!.createGain()
      o.type = 'sine'
      o.frequency.value = f
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(0.16, t + 0.012)
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.75)
      o.connect(g).connect(ctx!.destination)
      o.start(t)
      o.stop(t + 0.8)
    })
  } catch {
    // (sem saída de som)
  }
}

/** Confere de tempos em tempos se o que andava acabou. A exportação já tem o aviso dela (exportar.ts): aqui, só o toque. */
export function useAvisoFim() {
  useEffect(() => {
    let antes: EmAndamento = emAndamento()
    let desde = Date.now()
    const id = setInterval(() => {
      const agora = emAndamento()
      if (agora === antes) return
      const levou = Date.now() - desde
      const era = antes
      antes = agora
      desde = Date.now()
      if (!era || agora || levou < DEMORADO) return
      if (usePref.getState().som) tocarFim()
      if (era !== 'exportar') avisarSistema('A Zivo IA terminou', TXT[era])
    }, 1000)
    return () => clearInterval(id)
  }, [])
}
