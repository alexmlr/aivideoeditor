// Analytics (admin): formato da função analytics_ia do banco, períodos e agrupamento do gráfico.
// Datas são "AAAA-MM-DD" no horário de Brasília, como no banco; as contas usam UTC só para somar dias.

export const ETAPAS_IA = [
  { id: 'transcricao', nome: 'Transcrição', cor: 'var(--g1)' },
  { id: 'decupagem', nome: 'Decupagem', cor: 'var(--g2)' },
  { id: 'insert', nome: 'Inserts', cor: 'var(--g3)' },
  { id: 'motion', nome: 'Motion', cor: 'var(--g4)' },
] as const
export type EtapaIA = (typeof ETAPAS_IA)[number]['id']

export interface AnalyticsIA {
  total: number
  anterior: number
  chamadas: number
  falhas: number
  videos: number
  total_videos: number
  segundos: number
  desde: string | null
  dias: { dia: string; etapa: EtapaIA; custo: number }[]
  etapas: { etapa: EtapaIA; custo: number; chamadas: number }[]
  usuarios: { id: string | null; nome: string | null; email: string | null; avatar: string | null; custo: number; videos: number }[]
  organizacoes: { id: string | null; tipo: 'individual' | 'corporativo' | null; nome: string | null; custo: number; videos: number; usuarios: number }[]
  maiores_videos: { id: string; nome: string | null; usuario: string | null; custo: number; ultimo: string }[]
}

export const PERIODOS = {
  d7: 'Últimos 7 dias',
  d30: 'Últimos 30 dias',
  d90: 'Últimos 90 dias',
  mes: 'Este mês',
  mesPassado: 'Mês passado',
  ano: 'Últimos 12 meses',
  livre: 'Personalizado',
} as const
export type Periodo = keyof typeof PERIODOS
export interface Intervalo {
  de: string
  ate: string
}

const DIA = 86400000
const ms = (d: string) => Date.parse(d + 'T00:00:00Z')
const iso = (t: number) => new Date(t).toISOString().slice(0, 10)
/** Dia (AAAA-MM-DD) de um instante, no horário de Brasília. */
export const diaBrasilia = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(d)
export const somarDias = (d: string, n: number) => iso(ms(d) + n * DIA)
export const diasNoIntervalo = ({ de, ate }: Intervalo) => Math.round((ms(ate) - ms(de)) / DIA) + 1
/** Primeiro dia do mês de `d`, somando `n` meses. */
const inicioMes = (d: string, n: number) => iso(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1 + n, 1))

export function intervaloDe(p: Exclude<Periodo, 'livre'>, hoje: string): Intervalo {
  if (p === 'mes') return { de: inicioMes(hoje, 0), ate: hoje }
  if (p === 'mesPassado') return { de: inicioMes(hoje, -1), ate: somarDias(inicioMes(hoje, 0), -1) }
  if (p === 'ano') return { de: inicioMes(hoje, -11), ate: hoje }
  return { de: somarDias(hoje, 1 - Number(p.slice(1))), ate: hoje }
}

/** O banco aceita até 731 dias entre a primeira e a última data. */
export const intervaloValido = (i: Intervalo) => !!i.de && !!i.ate && i.de <= i.ate && diasNoIntervalo(i) <= 732

export interface Coluna {
  /** Primeiro dia da coluna. */
  dia: string
  valores: Record<EtapaIA, number>
  total: number
}

/** Colunas do gráfico, com os dias sem consumo: por dia até 92 dias; acima disso, por mês. */
export function colunas(dias: AnalyticsIA['dias'], int: Intervalo): { porMes: boolean; cols: Coluna[] } {
  const n = diasNoIntervalo(int)
  const porMes = n > 92
  const mapa = new Map<string, Coluna>()
  const chave = (d: string) => (porMes ? d.slice(0, 7) + '-01' : d)
  for (let i = 0; i < n; i++) {
    const k = chave(somarDias(int.de, i))
    if (!mapa.has(k)) mapa.set(k, { dia: k, valores: { transcricao: 0, decupagem: 0, insert: 0, motion: 0 }, total: 0 })
  }
  for (const d of dias) {
    const c = mapa.get(chave(d.dia))
    if (!c) continue
    c.valores[d.etapa] += d.custo
    c.total += d.custo
  }
  return { porMes, cols: [...mapa.values()] }
}

/** Marcas "redondas" do eixo, de 0 até cobrir o máximo. */
export function marcas(max: number, alvo = 4): number[] {
  if (!(max > 0)) return [0, 1]
  const bruto = max / alvo
  const pot = 10 ** Math.floor(Math.log10(bruto))
  const passo = [1, 2, 5, 10].map((m) => m * pot).find((p) => p >= bruto * 0.999)!
  const n = Math.ceil(max / passo - 1e-9)
  return Array.from({ length: n + 1 }, (_, i) => +(i * passo).toPrecision(12))
}

/** Variação contra o período anterior; null quando o registro não cobria aquele período inteiro ou ele foi zero. */
export function variacao(d: Pick<AnalyticsIA, 'total' | 'anterior' | 'desde'>, int: Intervalo): number | null {
  const inicioAnterior = somarDias(int.de, -diasNoIntervalo(int))
  if (!d.desde || diaBrasilia(new Date(d.desde)) > inicioAnterior || !(d.anterior > 0)) return null
  return d.total / d.anterior - 1
}
