// Transcrição (ElevenLabs Scribe). O servidor (função transcricao-token) gera um token de uso único com a chave
// guardada no Vault; o navegador manda o áudio direto para a ElevenLabs com esse token.
import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { PalavraTranscrita } from '../core/tipos'
import { semMarcas } from './papel'
import { souAdmin } from './quemVe'

export const MOTORES = { scribe_v3: 'Scribe v3', scribe_v2: 'Scribe v2', scribe_v1: 'Scribe v1' } as const
export type Motor = keyof typeof MOTORES
export const IDIOMAS = { 'PT-BR': 'Português (BR)', EN: 'Inglês', ES: 'Espanhol', auto: 'Detectar automaticamente' } as const
export type Idioma = keyof typeof IDIOMAS
const CODIGO_IDIOMA: Record<Idioma, string | null> = { 'PT-BR': 'pt', EN: 'en', ES: 'es', auto: null }

export interface Transcricao {
  text?: string
  words: PalavraTranscrita[]
  /** Transcrição de exemplo (desenvolvimento): o texto não corresponde ao áudio. */
  exemplo?: boolean
}

export interface OpcoesTranscricao {
  idioma: Idioma
  falantes: number
  motor: Motor
}

/** A chave da ElevenLabs ainda não foi configurada no servidor. */
export class SemChave extends Error {}

async function pedirToken(): Promise<string> {
  const { data, error } = await supabase.functions.invoke('transcricao-token', { method: 'POST' })
  if (error) {
    let corpo: { erro?: string; codigo?: string } = {}
    if (error instanceof FunctionsHttpError) corpo = await error.context.json().catch(() => ({}))
    const msg = semMarcas(corpo.erro || error.message)
    if (corpo.codigo === 'sem_chave') throw new SemChave(msg)
    throw new Error(msg)
  }
  return data.token
}

export async function transcrever(audio: ArrayBuffer, op: OpcoesTranscricao, motor: Motor = op.motor): Promise<Transcricao> {
  const fd = new FormData()
  fd.append('model_id', motor)
  fd.append('file', new Blob([audio], { type: 'audio/wav' }), 'audio.wav')
  const lc = CODIGO_IDIOMA[op.idioma]
  if (lc) fd.append('language_code', lc)
  fd.append('diarize', op.falantes > 1 ? 'true' : 'false')
  if (op.falantes === 2) fd.append('num_speakers', '2')
  fd.append('timestamps_granularity', 'word')
  fd.append('tag_audio_events', 'true')
  const token = await pedirToken()
  const r = await fetch('https://api.elevenlabs.io/v1/speech-to-text?token=' + encodeURIComponent(token), { method: 'POST', body: fd })
  if (!r.ok) {
    const t = await r.text()
    // motor indisponível: cai para o anterior (v3 → v2 → v1); cada tentativa usa um token novo
    if (r.status === 422 && motor !== 'scribe_v1' && /model/i.test(t)) {
      return transcrever(audio, op, motor === 'scribe_v3' ? 'scribe_v2' : 'scribe_v1')
    }
    throw new Error(souAdmin() ? 'ElevenLabs respondeu ' + r.status + ': ' + t.slice(0, 240) : 'A transcrição não respondeu (erro ' + r.status + '). Tente de novo em instantes.')
  }
  return r.json()
}

/**
 * Registra o custo de uma transcrição concluída em public.consumo_ia (tela Analytics). O áudio vai direto do navegador
 * para a ElevenLabs, então quem avisa o banco é o navegador. Não espera nem interrompe a edição se falhar.
 */
export function registrarTranscricao(projeto: { projeto: string; projeto_nome: string }, segundos: number, motor: Motor) {
  if (!(segundos > 0)) return
  supabase
    .rpc('consumo_transcricao', { p_projeto: projeto.projeto, p_projeto_nome: projeto.projeto_nome, p_segundos: segundos, p_modelo: motor })
    .then(({ error }) => {
      if (error) console.warn('Registro do consumo da transcrição falhou:', error.message)
    })
}

// ---------- transcrição de exemplo (só no desenvolvimento, sem gastar créditos) ----------

const FRASES = [
  'Olá, pessoal. Hoje a gente vai ver como funciona o processo do começo ao fim.',
  'Primeiro, vamos separar o material e conferir as medidas.',
  'Então, é, primeiro, vamos separar o material e conferir as medidas.',
  'Repare neste detalhe aqui: ele faz toda a diferença no resultado final.',
  'Se a medida estiver errada, a peça não encaixa e o trabalho volta para o início.',
  'Agora vamos para a segunda parte, que é a montagem.',
  'Com calma, a gente posiciona cada peça no lugar certo.',
  'Tipo assim, né, isso aqui, deixa eu ver.',
  'Pronto. Depois da montagem, vem a conferência.',
  'Usamos o instrumento para medir de novo e anotamos o valor.',
  'Atenção: nunca pule essa etapa, porque é ela que garante a qualidade.',
  'No fim, limpamos a área de trabalho e guardamos as ferramentas.',
  'E é isso. Obrigado por assistir e até o próximo vídeo.',
]

/**
 * Transcrição falsa no formato da ElevenLabs para a duração do vídeo: serve para desenvolver as etapas seguintes
 * sem a conta da ElevenLabs. Tem repetição de frase, hesitação e pausas longas, como uma gravação de verdade.
 */
export function transcricaoExemplo(dur: number, falantes: number): Transcricao {
  let semente = Math.round(dur * 1000) || 1
  const rnd = () => {
    semente = (semente * 1103515245 + 12345) & 0x7fffffff
    return semente / 0x7fffffff
  }
  const words: PalavraTranscrita[] = []
  let t = 0.6 + rnd()
  let f = 0
  while (t < dur - 2) {
    const frase = FRASES[f % FRASES.length].split(' ')
    const spk = falantes > 1 && f % 5 === 4 ? 'speaker_1' : 'speaker_0'
    for (const p of frase) {
      const d = 0.12 + p.length * 0.045 + rnd() * 0.08
      if (t + d > dur - 0.3) break
      if (words.length) words.push({ text: ' ', start: t - 0.05, end: t, type: 'spacing', speaker_id: spk })
      words.push({ text: p, start: +t.toFixed(3), end: +(t + d).toFixed(3), type: 'word', speaker_id: spk })
      t += d + 0.04 + rnd() * 0.12
    }
    // entre frases: respiro curto e, de vez em quando, uma pausa longa (vira silêncio cortado)
    t += rnd() < 0.2 ? 2 + rnd() * 2 : 0.3 + rnd() * 0.5
    f++
  }
  return { text: words.filter((w) => w.type === 'word').map((w) => w.text).join(' '), words, exemplo: true }
}
