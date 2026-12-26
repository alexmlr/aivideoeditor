// Leitura dos vídeos no navegador (o arquivo nunca sai do computador do usuário).
// Mesma lógica do protótipo: <video> + Canvas para duração, resolução e miniatura; Mediabunny para o áudio
// e para a cópia leve da prévia quando o navegador não toca o formato (ex.: câmera Sony XAVC).

export interface Sonda {
  url: string
  ok: boolean
  dur?: number
  w?: number
  h?: number
  thumb?: string
}

/** Duração, resolução e uma miniatura (a 10% do vídeo). `ok` = o navegador consegue tocar o arquivo. */
export async function sondar(file: Blob): Promise<Sonda> {
  const r = await sondarVideo(file)
  // o <video> não soube a duração (ex.: WebM gravado no navegador): lê do arquivo com a Mediabunny
  if (!(r.dur && isFinite(r.dur) && r.dur > 0)) {
    try {
      const M = await import('mediabunny')
      const d = await new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(file) }).computeDuration()
      if (d > 0) r.dur = d
    } catch {
      /* fica sem duração até a extração do áudio */
    }
  }
  return r
}

/**
 * Leva um <video> parado ao instante t e espera o quadro de lá dar para desenhar. No Chrome, o "seeked" pode chegar um pouco antes do
 * quadro: o canvas sairia vazio (preto no JPEG) ou com o quadro de antes.
 */
export function quadroEm(v: HTMLVideoElement, t: number): Promise<void> {
  return new Promise((ok) => {
    let aviso = 0
    let fim = 0
    const pronto = () => {
      clearTimeout(fim)
      v.cancelVideoFrameCallback(aviso)
      v.removeEventListener('seeked', chegou)
      ok()
    }
    // (numa aba escondida o navegador não avisa do quadro: um respiro depois da busca basta)
    const chegou = () => {
      fim = window.setTimeout(pronto, 400)
    }
    const espera = () => {
      aviso = v.requestVideoFrameCallback((_, q) => (Math.abs(q.mediaTime - t) < 0.1 ? pronto() : espera()))
    }
    espera()
    v.addEventListener('seeked', chegou, { once: true })
    v.currentTime = t
  })
}

function sondarVideo(file: Blob): Promise<Sonda> {
  return new Promise((res) => {
    let feito = false
    const url = URL.createObjectURL(file)
    const fim = (r: Omit<Sonda, 'url'>) => {
      if (!feito) {
        feito = true
        res({ url, ...r })
      }
    }
    const v = document.createElement('video')
    v.muted = true
    v.preload = 'metadata'
    v.playsInline = true
    v.onerror = () => fim({ ok: false })
    v.onloadedmetadata = async () => {
      if (!v.videoWidth) {
        fim({ ok: false, dur: v.duration })
        return
      }
      // sem duração no cabeçalho (ex.: WebM gravado no navegador) o <video> diz Infinity: a miniatura sai do 1º segundo
      // e a duração vem depois, da Mediabunny, na extração do áudio
      const d = isFinite(v.duration) && v.duration > 0 ? v.duration : 10
      await quadroEm(v, Math.min(Math.max(1, d * 0.1), Math.max(0, d - 0.1)))
      const dur = isFinite(v.duration) ? v.duration : undefined
      const base: Omit<Sonda, 'url'> = { ok: true, dur, w: v.videoWidth, h: v.videoHeight }
      try {
        const c = document.createElement('canvas')
        c.width = 640
        c.height = Math.round((640 * v.videoHeight) / v.videoWidth)
        c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height)
        base.thumb = c.toDataURL('image/jpeg', 0.85)
      } catch {
        /* sem miniatura */
      }
      fim(base)
    }
    v.src = url
    setTimeout(() => fim({ ok: false }), 20000)
  })
}

/** O arquivo tem faixa de áudio? (null = não deu para ler) */
export async function temAudio(file: Blob): Promise<boolean | null> {
  try {
    const M = await import('mediabunny')
    return !!(await new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(file) }).getPrimaryAudioTrack())
  } catch {
    return null
  }
}

/** Impressão digital: SHA-256 de 3 trechos de 64 KB (a 25%, 50% e 75% do arquivo), 16 primeiros dígitos hex. */
export async function assinaturaArquivo(file: Blob): Promise<string> {
  if (!crypto.subtle) return ''
  const n = file.size
  const L = Math.min(65536, n)
  const partes: Uint8Array[] = []
  for (const p of [0.25, 0.5, 0.75]) {
    const o = Math.min(Math.floor(n * p), Math.max(0, n - L))
    partes.push(new Uint8Array(await file.slice(o, o + L).arrayBuffer()))
  }
  const tudo = new Uint8Array(partes.reduce((a, b) => a + b.length, 0))
  let k = 0
  for (const b of partes) {
    tudo.set(b, k)
    k += b.length
  }
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', tudo))
  return [...h.slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export interface Audio {
  buf: ArrayBuffer
  info: { dur?: number; w?: number; h?: number; fps?: number }
}

/** Áudio em WAV pcm-s16 mono de 16 kHz (o que a transcrição precisa), mais duração, resolução e fps. */
export async function extrairAudio(file: Blob, aoProgredir: (p: number) => void): Promise<Audio> {
  const M = await import('mediabunny')
  const input = new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(file) })
  const info: Audio['info'] = {}
  try {
    info.dur = await input.computeDuration()
  } catch {
    /* segue sem */
  }
  try {
    const v = await input.getPrimaryVideoTrack()
    if (v) {
      info.w = await v.getDisplayWidth()
      info.h = await v.getDisplayHeight()
      try {
        info.fps = (await v.computeFrameRateMetrics()).bestGuessFrameRate
      } catch {
        /* segue sem */
      }
    }
  } catch {
    /* segue sem */
  }
  const a = await input.getPrimaryAudioTrack()
  if (!a) throw new Error('O arquivo não tem faixa de áudio.')
  const output = new M.Output({ format: new M.WavOutputFormat(), target: new M.BufferTarget() })
  const conv = await M.Conversion.init({
    input,
    output,
    video: { discard: true },
    audio: { codec: 'pcm-s16', numberOfChannels: 1, sampleRate: 16000 },
    tracks: 'primary',
  })
  if (!conv.isValid) throw new Error('Não deu para extrair o áudio: ' + conv.discardedTracks.map((d) => d.reason).join(', '))
  conv.onProgress = aoProgredir
  await conv.execute()
  if (!output.target.buffer) throw new Error('A extração do áudio não terminou.')
  return { buf: output.target.buffer, info }
}

/** Cópia leve 540p só para a prévia (o XML continua apontando para o original). */
export async function copiaLeve(file: Blob, aoProgredir: (p: number) => void): Promise<File> {
  const M = await import('mediabunny')
  const W = 960
  const H = 540
  let mp4 = true
  try {
    const vOk = await M.canEncodeVideo('avc', { width: W, height: H })
    const aOk = await M.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000 })
    if (!vOk || !aOk) mp4 = false
  } catch {
    mp4 = false
  }
  const input = new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(file) })
  const output = new M.Output({
    format: mp4 ? new M.Mp4OutputFormat({ fastStart: 'in-memory' }) : new M.WebMOutputFormat(),
    target: new M.BufferTarget(),
  })
  const conv = await M.Conversion.init({
    input,
    output,
    tracks: 'primary',
    video: { height: H, codec: mp4 ? 'avc' : 'vp9', bitrate: 1.2e6, keyFrameInterval: 1 },
    audio: { codec: mp4 ? 'aac' : 'opus', numberOfChannels: 2, sampleRate: 48000, bitrate: 96e3 },
  })
  if (!conv.isValid) throw new Error(conv.discardedTracks.map((d) => d.reason).join(', '))
  conv.onProgress = aoProgredir
  await conv.execute()
  return new File([output.target.buffer!], 'previa.' + (mp4 ? 'mp4' : 'webm'), { type: mp4 ? 'video/mp4' : 'video/webm' })
}

/** 5 quadros parados (10, 30, 50, 70 e 90%) para a faixa da linha do tempo do enquadramento. */
export function quadrosDe(url: string, durPadrao: number): Promise<{ t: number; src: string }[]> {
  const POS = [0.1, 0.3, 0.5, 0.7, 0.9]
  return new Promise((res) => {
    const v = document.createElement('video')
    v.muted = true
    v.preload = 'auto'
    v.playsInline = true
    const out: { t: number; src: string }[] = []
    let feito = false
    const fim = () => {
      if (feito) return
      feito = true
      try {
        v.removeAttribute('src')
        v.load()
      } catch {
        /* nada */
      }
      res(out)
    }
    v.onerror = fim
    v.onloadedmetadata = async () => {
      const d = isFinite(v.duration) && v.duration > 0 ? v.duration : durPadrao || 10
      for (const p of POS) {
        await quadroEm(v, Math.min(d - 0.05, Math.max(0, d * p)))
        if (feito) return
        try {
          const c = document.createElement('canvas')
          const W = Math.min(1280, v.videoWidth || 1280)
          c.width = W
          c.height = Math.round((W * (v.videoHeight || 9)) / (v.videoWidth || 16))
          c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height)
          out.push({ t: v.currentTime, src: c.toDataURL('image/jpeg', 0.85) })
        } catch {
          /* pula o quadro */
        }
      }
      fim()
    }
    setTimeout(fim, 30000)
    v.src = url
  })
}
