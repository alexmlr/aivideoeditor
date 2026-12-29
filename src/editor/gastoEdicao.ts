// O dinheiro de "Editar o vídeo todo com Zivo IA": o que a conversa e a edição já gastaram de verdade, o que está reservado para as chamadas em
// andamento e o que ainda cabe no valor que a pessoa autorizou. O administrador recebe das funções o custo em dólar de cada chamada; para
// os outros, o gasto sai do extrato de créditos (e vale a estimativa, se ele não puder ser lido).
import { create } from 'zustand'
import { supabase } from '../lib/supabase'
import { cabeEm, type Custo } from './custoEdicao'
import { useEditor } from './store'

interface Caixa {
  /** US$ que a pessoa autorizou, com a conversa incluída (null = ainda não escolheu). */
  limite: number | null
  gasto: number
  reservado: number
}
const VAZIO: Caixa = { limite: null, gasto: 0, reservado: 0 }
export const useCaixa = create<Caixa>(() => VAZIO)

/** Quem paga: a tela informa (o administrador vê reais; os outros, créditos). */
export interface Conta {
  admin: boolean
  usuario: string
  /** Créditos descontados por US$ 1 de custo. */
  porDolar: number
}
let conta: Conta = { admin: false, usuario: '', porDolar: 0 }
export const definirConta = (c: Conta) => {
  conta = c
}

/** Muda a cada vídeo: o que terminar depois não conta no novo. */
let vez = 0
let ativos = 0
/** O gasto antes da primeira das chamadas em andamento, o ponto de onde se conta e as estimativas das que já terminaram. */
let base = 0
let marco: Promise<number | null> = Promise.resolve(null)
let estimado = 0
export function zerarCaixa() {
  vez++
  ativos = 0
  useCaixa.setState(VAZIO)
}

/** O último lançamento do extrato da pessoa. */
async function ultimoLancamento(): Promise<number | null> {
  const { data, error } = await supabase.from('creditos_movimentos').select('id').order('id', { ascending: false }).limit(1)
  return error ? null : (data?.[0]?.id ?? 0)
}
const marcar = async (): Promise<number | null> => (conta.admin ? useEditor.getState().custoIA : ultimoLancamento().catch(() => null))
/** US$ gastos desde o marco (null = não deu para saber). */
async function desde(m: number | null): Promise<number | null> {
  if (m == null) return null
  if (conta.admin) return useEditor.getState().custoIA - m
  if (!(conta.porDolar > 0) || !conta.usuario) return null
  const { data, error } = await supabase.from('creditos_movimentos').select('quantidade').eq('tipo', 'uso').eq('autor_id', conta.usuario).gt('id', m)
  return error || !data ? null : data.reduce((a, x) => a - Number(x.quantidade), 0) / conta.porDolar
}

/** Quanto ainda pode ser gasto (sem um valor escolhido, não há limite: cada envio da conversa mostra o custo dele). */
export const resta = () => {
  const { limite, gasto, reservado } = useCaixa.getState()
  return limite == null ? Infinity : limite - gasto - reservado
}
export const cabe = (c: Custo) => cabeEm(c, resta())

/** Faz uma chamada paga: o valor dela fica reservado até terminar, e aí entra o que ela gastou mesmo. */
export async function pagar<T>(c: Custo, f: () => Promise<T>): Promise<T> {
  const v = vez
  if (!ativos++) {
    base = useCaixa.getState().gasto
    estimado = 0
    marco = marcar()
  }
  useCaixa.setState((s) => ({ reservado: s.reservado + c.max }))
  const m = await marco
  let ok = false
  try {
    const r = await f()
    ok = true
    return r
  } finally {
    const real = await desde(m).catch(() => null)
    if (v === vez) {
      if (ok) estimado += c.usd
      ativos--
      useCaixa.setState((s) => ({ reservado: ativos ? s.reservado - c.max : 0, gasto: Math.max(s.gasto, base + (real ?? estimado)) }))
    }
  }
}
