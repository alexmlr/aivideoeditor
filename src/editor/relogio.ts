// Esperas para as tarefas longas (a edição do vídeo todo, a mídia sendo gerada), que seguem com a aba em segundo plano. Escondida há alguns
// minutos, a página só tem os relógios dela atendidos uma vez por minuto; os de um worker, não.
let relogio: Worker | null | undefined
let seq = 0
const esperando = new Map<number, () => void>()
function ligar(): Worker | null {
  if (relogio !== undefined) return relogio
  try {
    relogio = new Worker(new URL('./relogioWorker.ts', import.meta.url), { type: 'module' })
    relogio.onmessage = (e: MessageEvent<number>) => {
      esperando.get(e.data)?.()
      esperando.delete(e.data)
    }
    // (sem o worker, o relógio da página serve)
    relogio.onerror = () => {
      relogio = null
      for (const ok of esperando.values()) ok()
      esperando.clear()
    }
  } catch {
    relogio = null
  }
  return relogio
}

export function pausa(ms: number): Promise<void> {
  const w = ligar()
  if (!w) return new Promise((ok) => setTimeout(ok, ms))
  const id = ++seq
  return new Promise((ok) => {
    esperando.set(id, ok)
    w.postMessage([id, ms])
  })
}

/** Espera a condição (falso = passou do tempo, em ms). */
export async function ate(f: () => boolean, ms: number): Promise<boolean> {
  for (const t0 = performance.now(); !f(); await pausa(80)) if (performance.now() - t0 > ms) return false
  return true
}

/** O computador não dorme e o navegador não congela a aba até chamar a função devolvida. */
export function manterAcordado(): () => void {
  const fim = new AbortController()
  let tela: WakeLockSentinel | null = null
  // (o navegador solta a tela quando a aba some, e ela é pedida de novo quando a aba volta)
  const pedir = async () => {
    if (document.visibilityState !== 'visible') return
    const nova = await navigator.wakeLock?.request('screen').catch(() => null)
    if (fim.signal.aborted) void nova?.release()
    else tela = nova ?? null
  }
  void pedir()
  document.addEventListener('visibilitychange', () => void pedir(), { signal: fim.signal })
  void navigator.locks?.request('edv-trabalhando-' + Math.random(), () => new Promise<void>((ok) => fim.signal.addEventListener('abort', () => ok())))
  return () => {
    fim.abort()
    void tela?.release()
  }
}
