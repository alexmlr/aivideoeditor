// A tela do Tratamento de áudio: os controles (nome, desenho e aba de cada um), a aba aberta, os avisos do que a gravação
// tem e o "Meu estilo", que fica guardado neste navegador para os próximos vídeos.
import { create } from 'zustand'
import type { Diagnostico } from '../core/audio/agenda'
import { CONTROLES_AUDIO, EQ_MAX, FAIXAS_EQ, TETO_MIN, TETO_PADRAO, type AjustesAudio, type AlvoVolume, type ControleAudio } from '../core/audio/ajustes'

export type AbaVoz = 'estilo' | 'limpeza' | 'voz' | 'timbre' | 'volume'

export interface ControleTela {
  n: string
  /** O que ele resolve (aparece ao passar o mouse). */
  d: string
  aba: AbaVoz
  /** O traço do ícone (24×24). */
  ic: string
  /** Quanto entra ao ligar, quando a gravação não pede nada. */
  liga: number
  /** Para os controles sem medida: o que aparece embaixo do nome. */
  sub?: string
}

export const CONTROLES_VOZ: Record<ControleAudio, ControleTela> = {
  ruido: { n: 'Tirar ruído', d: 'Ar-condicionado, ventilador e chiado do microfone', aba: 'limpeza', liga: 50, ic: 'M4 8.5v7M8 5v14M12 9v6M16 11.9v.2M20 11.9v.2' },
  eco: { n: 'Reduzir eco', d: 'Sala vazia ou com muito reflexo do som', aba: 'limpeza', liga: 40, ic: 'M5 11.9v.2M9 8.5a5 5 0 0 1 0 7M13 5.8a9 9 0 0 1 0 12.4M17 3.4a12.8 12.8 0 0 1 0 17.2' },
  ronco: { n: 'Tirar ronco', d: 'Vento, trânsito e batidas na mesa', aba: 'limpeza', liga: 50, ic: 'M3 13c2.6 0 2.8-7 5.4-7s3 12 5.8 12S17.2 11 21 11' },
  zumbido: { n: 'Tirar zumbido', d: 'O "hummm" da rede elétrica, de um cabo ou da caixa de som', aba: 'limpeza', liga: 70, ic: 'M13 3L6 13.5h5L10 21l8-11h-5.2z' },
  respiros: { n: 'Suavizar respiros', d: 'Abaixa o som entre uma palavra e outra', aba: 'limpeza', liga: 35, sub: 'entre as palavras', ic: 'M3 9h10.5A2.5 2.5 0 1 0 11 6.5M3 13h15a2.5 2.5 0 1 1-2.5 2.5M3 17h6a2 2 0 1 1-2 2' },
  estouro: { n: 'Consertar estouro', d: 'Refaz o som onde a voz passou do limite e distorceu', aba: 'limpeza', liga: 100, ic: 'M3 4.5h18M3 17l2.6-8.5h3.6L12 19l2.8-10.5h3.6L21 17' },
  falas: { n: 'Igualar as falas', d: 'Aproxima o volume das falas baixas e altas', aba: 'voz', liga: 70, ic: 'M3 6h18M6 9.5v8M10 9.5v8M14 9.5v8M18 9.5v8' },
  nivel: { n: 'Voz firme', d: 'Segura os picos e deixa a voz sempre presente', aba: 'voz', liga: 45, sub: 'sem sumir nem saltar', ic: 'M3 5h18M3 19h18M4 12h2.5L9 8.5l3 7 3-7 2.5 3.5H20' },
  sibilo: { n: 'Suavizar o "S"', d: 'Amacia o assobio de S, X e CH', aba: 'voz', liga: 35, ic: 'M16.5 8c0-2.2-2-3.5-4.5-3.5S7.6 5.9 7.6 8c0 5 9 2.6 9 7.8 0 2.2-2 3.7-4.6 3.7S7.3 18 7.3 15.8' },
  pop: { n: 'Suavizar o "P"', d: 'Tira o sopro de P e B no microfone', aba: 'voz', liga: 50, ic: 'M7 19.5v-15h4.6a4.2 4.2 0 0 1 0 8.4H7M18.5 7.5H21M18 11.5l2.2 1.2M18 3.5l2.2-1' },
  abafa: { n: 'Abrir a voz', d: 'Devolve o brilho da voz abafada', aba: 'voz', liga: 40, ic: 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4' },
}
export const controlesDaAba = (aba: AbaVoz) => CONTROLES_AUDIO.filter((k) => CONTROLES_VOZ[k].aba === aba)

export const ABAS_VOZ: { k: AbaVoz; n: string; ic: string }[] = [
  { k: 'estilo', n: 'Estilo', ic: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21' },
  { k: 'limpeza', n: 'Limpeza', ic: 'M19.5 4.5l-7 7M10.6 8.7l4.7 4.7c1 1 1 2-.2 2.9-2.7 2-6.4 3.4-11.1 3.2-.2-4.7 1.2-8.4 3.7-11 .9-1 1.9-.8 2.9.2zM8 13.5l3 3' },
  { k: 'voz', n: 'Voz', ic: 'M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4' },
  { k: 'timbre', n: 'Timbre', ic: 'M8 3v6.5a4 4 0 0 0 8 0V3M12 13.5V21' },
  { k: 'volume', n: 'Volume', ic: 'M4 9.5v5h3.5L12 19V5L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.3a8 8 0 0 1 0 11.4' },
]

/** O que a IA pode fazer pelo som (a tela do "Melhorar com Zivo IA"). */
export type OpcaoIA = 'separar' | 'pedir' | 'palavra' | 'trilha' | 'som' | 'estudio'

/** A aba aberta, a tela da IA por cima das abas (com a opção escolhida) e o controle para onde um aviso levou (pisca uma vez). */
export const usePainelVoz = create<{ aba: AbaVoz; ia: boolean; opcao: OpcaoIA; foco: ControleAudio | null }>(() => ({ aba: 'estilo', ia: false, opcao: 'separar', foco: null }))
export const irPara = (aba: AbaVoz, foco: ControleAudio | null = null) => usePainelVoz.setState({ aba, foco, ia: false })

/** Num campo de texto ainda vazio, o espaço continua sendo o tocar e pausar. */
export function espacoToca(e: React.KeyboardEvent<HTMLInputElement>) {
  if (e.key !== ' ' || e.currentTarget.value) return
  e.preventDefault()
  if (!e.repeat) document.getElementById(e.shiftKey ? 'bRestart' : 'bPlay')?.click()
}

/** O limitador de pico saiu do padrão. */
export const limiteMudou = (a: AjustesAudio) => (a.teto ?? TETO_PADRAO) !== TETO_PADRAO
/** A aba tem algo ligado. */
export function abaAtiva(aba: AbaVoz, a: AjustesAudio): boolean {
  if (aba === 'estilo') return false
  if (aba === 'timbre') return a.eq.some((p) => p.g)
  if (aba === 'volume') return a.alvo != null || limiteMudou(a)
  return controlesDaAba(aba).some((k) => a[k] > 0) || (aba === 'voz' && a.centro)
}

// ---------- o que a gravação tem ----------
export interface Aviso {
  k: Diagnostico['k']
  txt: string
  /** 'ok' = o tratamento resolveu. */
  estado: 'ruim' | 'medio' | 'ok'
  /** Como estava e, com o tratamento, como ficou. */
  de: string
  para?: string
}
/** O problema e o nome curto dele, para depois de resolvido. */
const PROBLEMA: Record<Diagnostico['k'], [string, string]> = {
  ruido: ['Ruído de fundo', 'Ruído'],
  volume: ['Volume', 'Volume'],
  falas: ['Falas desiguais', 'Falas'],
  ronco: ['Ronco grave', 'Ronco'],
  sibilo: ['"S" forte', '"S"'],
  eco: ['Eco da sala', 'Eco'],
  zumbido: ['Zumbido elétrico', 'Zumbido'],
  estouro: ['Som estourado', 'Estouro'],
  pop: ['Sopro no "P"', '"P"'],
  abafa: ['Voz abafada', 'Brilho'],
}
const PESO = { ruim: 0, medio: 1, ok: 2 }

/** Os problemas da gravação, os piores primeiro; com `depois` (ouvindo o tratado), os resolvidos vão para o fim. */
export function avisosDaVoz(antes: Diagnostico[], depois: Diagnostico[] | null): Aviso[] {
  return antes
    .filter((d) => d.grau)
    .map((d): Aviso => {
      const p = depois?.find((x) => x.k === d.k)
      // (melhorou, mas ainda sobra um pouco: conta como médio)
      const estado = !p ? (d.grau === 2 ? 'ruim' : 'medio') : !p.grau ? 'ok' : p.grau < d.grau ? 'medio' : p.grau === 2 ? 'ruim' : 'medio'
      const agora = p ?? d
      const txt = estado === 'ok' ? PROBLEMA[d.k][1] : d.k === 'volume' ? 'Volume ' + (agora.txt.includes('alto') ? 'alto' : 'baixo') : PROBLEMA[d.k][0]
      return { k: d.k, txt, estado, de: d.txt, para: p?.txt }
    })
    .sort((a, b) => PESO[a.estado] - PESO[b.estado])
}
export const abaDoAviso = (k: Diagnostico['k']): AbaVoz => (k === 'volume' ? 'volume' : CONTROLES_VOZ[k].aba)

// ---------- Meu estilo ----------
export type MeuEstilo = Pick<AjustesAudio, ControleAudio | 'eq' | 'alvo' | 'centro'> & { teto: number }
const CHAVE = 'edv-voz-meu'
const ALVOS: AlvoVolume[] = [null, -14, -16, -23]
const entre = (v: unknown, min: number, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : null)

/** Só o que é ajuste da voz, sem o que é deste vídeo (trechos e a voz da IA). */
export function receitaDe(a: AjustesAudio): MeuEstilo {
  const c = Object.fromEntries(CONTROLES_AUDIO.map((k) => [k, a[k]])) as Record<ControleAudio, number>
  return { ...c, eq: a.eq.map((p) => ({ f: p.f, g: p.g })) as AjustesAudio['eq'], alvo: a.alvo, centro: a.centro, teto: a.teto ?? TETO_PADRAO }
}

/** Confere uma receita que veio de fora (do navegador ou da IA): o que faltar ou não valer volta ao neutro. */
export function conferirReceita(x: unknown): MeuEstilo | null {
  if (!x || typeof x !== 'object') return null
  const o = x as Record<string, unknown>
  const c = Object.fromEntries(CONTROLES_AUDIO.map((k) => [k, Math.round(entre(o[k], 0, 100) ?? 0)])) as Record<ControleAudio, number>
  const eq = FAIXAS_EQ.map((F, i) => {
    const p = (Array.isArray(o.eq) ? o.eq[i] : null) as { f?: unknown; g?: unknown } | null
    return { f: Math.round(entre(p?.f, F.min, F.max) ?? F.f), g: Math.round((entre(p?.g, -EQ_MAX, EQ_MAX) ?? 0) * 10) / 10 }
  }) as AjustesAudio['eq']
  return { ...c, eq, alvo: ALVOS.includes(o.alvo as AlvoVolume) ? (o.alvo as AlvoVolume) : null, centro: o.centro === true, teto: entre(o.teto, TETO_MIN, 0) ?? TETO_PADRAO }
}

function ler(): MeuEstilo | null {
  try {
    return conferirReceita(JSON.parse(localStorage.getItem(CHAVE) ?? 'null'))
  } catch {
    return null
  }
}
export const useMeuEstilo = create<{ r: MeuEstilo | null }>(() => ({ r: ler() }))
export function guardarMeuEstilo(a: AjustesAudio | null) {
  const r = a && receitaDe(a)
  try {
    if (r) localStorage.setItem(CHAVE, JSON.stringify(r))
    else localStorage.removeItem(CHAVE)
  } catch {
    /* sem espaço ou bloqueado: vale só enquanto o app está aberto */
  }
  useMeuEstilo.setState({ r })
}
export const mesmaReceita = (a: AjustesAudio, r: MeuEstilo) => JSON.stringify(receitaDe(a)) === JSON.stringify(r)
