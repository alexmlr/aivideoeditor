// Os motores de IA que criam imagem e vídeo (a miniatura da Finalização e "Gerar mídias com Zivo IA"): o que cada um faz e quanto
// custa. O Nano Banana 3 vai direto ao Google; os outros vão pelo Higgsfield (o pedido é do gerarIA.ts).
// Os preços espelham os das Edge Functions: "gerar-imagem" (26/12/2026) e "higgsfield" (24/12/2026).

import { souAdmin } from './quemVe'

export type TipoMotor = 'imagem' | 'video'
export type TarefaIA = 'miniatura' | 'imagem' | 'video'

export interface MotorIA {
  id: string
  nome: string
  tipo: TipoMotor
  /** Direto no Google (sem isto, pelo Higgsfield). */
  google?: boolean
  /** Uma linha: para que ele é bom. */
  d: string
  /** Aceita o quadro do vídeo como referência (só imagem). */
  edita?: boolean
  /** US$ por imagem ou por segundo de vídeo (o servidor registra o valor exato). */
  usd: number
  durs?: number[]
  durMin?: number
  durMax?: number
  selo?: string
}

export const MOTORES_IA: MotorIA[] = [
  // em 2K a imagem custa US$ 0,0504; o resto é quase todo o raciocínio dele (medido em 26/12/2026: US$ 0,0658 com o quadro)
  { id: 'nano-banana-3', nome: 'Nano Banana 3', tipo: 'imagem', google: true, edita: true, usd: 0.066, d: 'Direto no Google, fiel ao quadro', selo: 'Padrão' },
  { id: 'muse-image', nome: 'Muse Image 2.0', tipo: 'imagem', edita: true, usd: 0.01, d: 'Rápido e barato, usa o quadro como base', selo: 'Econômico' },
  // (medido em 27/12/2026, com o quadro)
  { id: 'ideogram', nome: 'Ideogram 4.0', tipo: 'imagem', edita: true, usd: 0.042, d: 'O melhor para texto escrito na imagem', selo: 'Texto' },
  { id: 'grok-image', nome: 'Grok Image 2.0', tipo: 'imagem', edita: true, usd: 0.04, d: 'Criativo e fiel às referências' },
  { id: 'qwen-image', nome: 'Qwen Image 3', tipo: 'imagem', edita: true, usd: 0.04, d: 'Detalhista, bom com texto' },
  { id: 'marketing-image', nome: 'Marketing Studio Image', tipo: 'imagem', edita: true, usd: 0.0126, d: 'Visual de anúncio e de capa' },
  { id: 'soul-cinema', nome: 'Soul Cinema', tipo: 'imagem', usd: 0.09, d: 'Fotos com cara de cinema' },
  { id: 'recraft-pro', nome: 'Recraft V4.1 Pro', tipo: 'imagem', usd: 0.035, d: 'Design e ilustração' },
  { id: 'z-image', nome: 'Z-Image Turbo', tipo: 'imagem', usd: 0.015, d: 'O mais rápido' },
  { id: 'kling-3-turbo', nome: 'Kling 3.0 Turbo', tipo: 'video', usd: 0.0714, durMin: 3, durMax: 15, d: 'Rápido e com boa qualidade', selo: 'Padrão' },
  { id: 'muse-video', nome: 'Muse Video 2.0', tipo: 'video', usd: 0.08, durMin: 4, durMax: 30, d: 'Equilibrado, de 4 a 30 s' },
  { id: 'seedance-2-5', nome: 'Seedance 2.5', tipo: 'video', usd: 0.1177, durMin: 4, durMax: 30, d: 'A melhor qualidade de imagem' },
  { id: 'happy-wan', nome: 'Happy Wan', tipo: 'video', usd: 0.1, durMin: 2, durMax: 45, d: 'Alta qualidade, cenas longas' },
  { id: 'kling-2-6', nome: 'Kling 2.6 Pro', tipo: 'video', usd: 0.0523, durs: [5, 10], d: 'Movimentos naturais, 5 ou 10 s' },
  { id: 'ltx-2-5', nome: 'LTX-2.5 Fast', tipo: 'video', usd: 0.09, durs: [6, 8, 10], d: 'Câmera cinematográfica, 6 a 10 s' },
  { id: 'wan-3', nome: 'Wan 3.0', tipo: 'video', usd: 0.0375, durMin: 2, durMax: 30, d: 'Barato, de 2 a 30 s', selo: 'Econômico' },
  { id: 'pixverse-v6', nome: 'PixVerse V6', tipo: 'video', usd: 0.025, durMin: 1, durMax: 15, d: 'O mais barato, até 15 s', selo: 'Econômico' },
]
export const motorIA = (id: string) => MOTORES_IA.find((m) => m.id === id) ?? null

export const MOTOR_PADRAO: Record<TarefaIA, string> = { miniatura: 'nano-banana-3', imagem: 'nano-banana-3', video: 'kling-3-turbo' }

/** Onde fica a escolha de cada tarefa. As de imagem têm nome novo: a escolha feita antes do Nano Banana 3 não o esconde. */
const GUARDA: Record<TarefaIA, string> = { miniatura: 'edv-motor-miniatura-2', imagem: 'edv-motor-imagem-2', video: 'edv-motor-video' }

/** O motor guardado para a tarefa (fica entre sessões). Só o administrador escolhe: para as outras pessoas vale o padrão. */
export function motorGuardado(t: TarefaIA): string {
  try {
    const m = souAdmin() ? motorIA(localStorage.getItem(GUARDA[t]) ?? '') : null
    if (m && m.tipo === (t === 'video' ? 'video' : 'imagem')) return m.id
  } catch {
    /* sem localStorage */
  }
  return MOTOR_PADRAO[t]
}
export function guardarMotor(t: TarefaIA, id: string) {
  try {
    localStorage.setItem(GUARDA[t], id)
  } catch {
    /* sem localStorage */
  }
}

/** O motor de outro serviço que faz a mesma tarefa, para quando um não atende: o que mais se parece com ele. */
const RESERVA = { google: 'nano-banana-3', miniatura: 'ideogram', imagem: 'grok-image' }
/** O reserva deste motor (nunca mais caro do que ele; null = não há). */
export function motorReserva(id: string, t: TarefaIA): string | null {
  const m = motorIA(id)
  if (!m || t === 'video') return null
  const r = motorIA(m.google ? RESERVA[t] : RESERVA.google)
  return r && r.usd <= m.usd ? r.id : null
}
/** Os que não atendem esta conta (sem chave, sem faturamento…), e por quê: até a página ser recarregada, "Editar com Zivo IA" usa o reserva deles. */
const fora = new Map<string, string>()
export const motorNaoAtende = (id: string, porque: string) => void fora.set(id, porque)
export const porqueNaoAtende = (id: string) => fora.get(id)
export const motorQueAtende = (id: string, t: TarefaIA) => (fora.has(id) ? (motorReserva(id, t) ?? id) : id)

/** A duração que o motor aceita mais perto da pedida (como na função). */
export function duracaoDoMotor(m: MotorIA, d: number): number {
  if (m.durs) return m.durs.reduce((a, b) => (Math.abs(b - d) < Math.abs(a - d) ? b : a))
  return Math.max(m.durMin ?? 1, Math.min(m.durMax ?? 30, Math.round(d)))
}
/** US$ de uma geração (vídeo: pela duração que o motor aceita). */
export const usdMotor = (m: MotorIA, dur = 0) => m.usd * (m.tipo === 'video' ? duracaoDoMotor(m, dur) : 1)

/** Segundos que uma geração costuma levar, para o andamento na tela (nenhum motor diz quanto falta). */
export function esperaDoMotor(id: string, dur = 0): number {
  const m = motorIA(id)
  if (m?.tipo === 'video') return 45 + duracaoDoMotor(m, dur) * 8
  return m?.google ? 25 : 15
}
