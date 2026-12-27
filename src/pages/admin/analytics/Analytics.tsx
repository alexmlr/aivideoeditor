// Analytics: sete abas com o mesmo filtro de período. Só administradores (as tabelas e funções do banco também exigem).
import { useEffect, useMemo, useState } from 'react'
import { Navigate, NavLink, useParams } from 'react-router-dom'
import { diaBrasilia, intervaloDe, intervaloValido, PERIODOS, type AnalyticsIA, type Intervalo, type Periodo } from '../../../lib/analytics'
import type { Evento } from '../../../lib/metricas'
import type { Plano } from '../../../lib/planos'
import { supabase } from '../../../lib/supabase'
import { Clientes } from './Clientes'
import { Creditos } from './Creditos'
import { montar, type AnalyticsClientes } from './comum'
import { Custos } from './Custos'
import { PlanosVendidos } from './PlanosVendidos'
import { Recebimentos } from './Recebimentos'
import { Receita } from './Receita'
import { VisaoGeral } from './VisaoGeral'

const ABAS = [
  { id: '', nome: 'Visão geral', sub: 'Como está o negócio e o que mudou no período.', Tela: VisaoGeral },
  { id: 'receita', nome: 'Receita', sub: 'Estamos crescendo? De onde vem cada aumento e cada queda.', Tela: Receita },
  { id: 'recebimentos', nome: 'Recebimentos', sub: 'O dinheiro que de fato entrou, o que está atrasado e o que foi devolvido.', Tela: Recebimentos },
  { id: 'planos', nome: 'Planos', sub: 'O que vende mais e o que rende mais.', Tela: PlanosVendidos },
  { id: 'creditos', nome: 'Créditos', sub: 'Venda de créditos avulsos: quanto, o que e para quem.', Tela: Creditos },
  { id: 'clientes', nome: 'Clientes', sub: 'Eles ficam? Eles usam?', Tela: Clientes },
  { id: 'custos', nome: 'Custos de IA', sub: 'Quanto gastamos com IA e quanto sobra por cliente.', Tela: Custos },
]

const PAGINA = 1000
/** Histórico inteiro: o MRR de um dia é a soma de tudo que aconteceu antes. A API devolve no máximo 1000 linhas por vez. */
async function lerEventos(): Promise<Evento[]> {
  const todos: Evento[] = []
  for (;;) {
    const { data, error } = await supabase.from('assinatura_eventos').select('*').order('id').range(todos.length, todos.length + PAGINA - 1)
    if (error) throw error
    todos.push(...(data as Evento[]))
    if (data.length < PAGINA) return todos
  }
}

async function lerPlanos(): Promise<Plano[]> {
  const { data, error } = await supabase.from('planos').select('*').order('created_at')
  if (error) throw error
  return data as Plano[]
}

async function lerRpc<T>(nome: string, int: Intervalo): Promise<T> {
  const { data, error } = await supabase.rpc(nome, { p_de: int.de, p_ate: int.ate })
  if (error) throw error
  return data as T
}

export function Analytics() {
  const { aba = '' } = useParams()
  const atual = ABAS.find((a) => a.id === aba)
  const [hoje] = useState(() => diaBrasilia(new Date()))
  const [periodo, setPeriodo] = useState<Periodo>('d30')
  const [int, setInt] = useState<Intervalo>(() => intervaloDe('d30', hoje))
  const [res, setRes] = useState<{ int: Intervalo; ia: AnalyticsIA; uso: AnalyticsClientes; eventos: Evento[]; planos: Plano[] } | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const valido = intervaloValido(int)

  useEffect(() => {
    if (!valido) return
    let vale = true
    setCarregando(true)
    setErro('')
    Promise.all([lerRpc<AnalyticsIA>('analytics_ia', int), lerRpc<AnalyticsClientes>('analytics_clientes', int), lerEventos(), lerPlanos()])
      .then(([ia, uso, eventos, planos]) => vale && setRes({ int, ia, uso, eventos, planos }))
      .catch((e: { message?: string }) => vale && setErro(e.message || 'Não foi possível carregar os dados.'))
      .finally(() => vale && setCarregando(false))
    return () => {
      vale = false
    }
  }, [int, valido])

  const dados = useMemo(() => res && montar(res.int, hoje, res.ia, res.uso, res.eventos, res.planos), [res, hoje])

  function escolher(p: Periodo) {
    setPeriodo(p)
    if (p !== 'livre') setInt(intervaloDe(p, hoje))
  }

  if (!atual) return <Navigate to="/admin/analytics" replace />
  const { Tela } = atual
  return (
    <div className="ana">
      <div className="ana-topo">
        <div>
          <h1>Analytics</h1>
          <p>{atual.sub}</p>
        </div>
        <div className="ana-filtro">
          {periodo === 'livre' && (
            <>
              <input type="date" aria-label="De" value={int.de} max={int.ate || hoje} onChange={(e) => setInt({ ...int, de: e.target.value })} />
              até
              <input type="date" aria-label="Até" value={int.ate} min={int.de} max={hoje} onChange={(e) => setInt({ ...int, ate: e.target.value })} />
            </>
          )}
          <select aria-label="Período" value={periodo} onChange={(e) => escolher(e.target.value as Periodo)}>
            {Object.entries(PERIODOS).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
          </select>
        </div>
      </div>
      <nav className="seg abas" aria-label="Seções do Analytics">
        {ABAS.map((a) => <NavLink key={a.id} end to={'/admin/analytics' + (a.id && '/' + a.id)}>{a.nome}</NavLink>)}
      </nav>
      {!valido && <div className="msg err" role="alert">Escolha um período válido, de até 2 anos.</div>}
      {erro && <div className="msg err" role="alert">{erro}</div>}
      {dados ? (
        <div className={'ana-dados' + (carregando ? ' recarregando' : '')} aria-busy={carregando}><Tela {...dados} /></div>
      ) : (
        carregando && <p className="nota">Carregando…</p>
      )}
    </div>
  )
}
