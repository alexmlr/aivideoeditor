// Linha discreta abaixo de um botão que usa IA. O administrador vê o custo real estimado em reais
// ("Custo estimado da IA: ~R$ 0,38"); os outros usuários veem quantos créditos o uso deve descontar e, sem saldo
// para ele, um aviso com o link para a tela Assinatura. O bloqueio de verdade é no servidor (as funções de IA
// conferem o saldo antes de chamar a IA); aqui é só o aviso.
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { creditosDoCusto, textoCreditos, useCreditosIA } from '../lib/creditosIA'
import { detalhe, formatarBRL, type Estimativa } from './estimativaIA'
import './custoCreditos.css'

export function useEhAdmin(): boolean {
  return useAuth().perfil?.role === 'admin'
}

/** Faixa provável em créditos (a saída da IA varia de um vídeo para outro; mesma faixa do detalhe em reais). */
const FAIXA = { min: 0.7, max: 1.5 }

export function CustoEstimado({ est, rotulo = 'Custo estimado da IA' }: { est: Estimativa | null | undefined; rotulo?: ReactNode }) {
  const { perfil } = useAuth()
  const admin = perfil?.role === 'admin'
  const tem = !!est && est.usd > 0
  const cred = useCreditosIA(tem && !!perfil && !admin)
  if (!est || !tem || !perfil) return null
  if (admin) {
    return (
      <div className="custoest" title={detalhe(est)}>
        <span>
          {rotulo}: <b>~{formatarBRL(est.usd)}</b>
        </span>
      </div>
    )
  }
  if (!cred || !(cred.creditos_por_dolar > 0)) return null
  const precisa = creditosDoCusto(est.usd, cred.creditos_por_dolar)
  const saldo = Math.floor(cred.saldo)
  const falta = cred.saldo < precisa
  const dica =
    'Faixa provável: ' +
    textoCreditos(creditosDoCusto(est.usd * FAIXA.min, cred.creditos_por_dolar)) +
    ' a ' +
    textoCreditos(creditosDoCusto(est.usd * FAIXA.max, cred.creditos_por_dolar)) +
    '\nSeu saldo: ' +
    textoCreditos(saldo) +
    '\nEstimativa; o desconto final depende da resposta da IA.'
  return (
    <div className={'custoest' + (falta ? ' falta' : '')} title={dica}>
      <span>
        {rotulo}: <b>~{textoCreditos(precisa)}</b>
        {falta && (
          <>
            {' · '}
            {saldo > 0 ? 'seu saldo é de ' + textoCreditos(saldo) : 'você está sem créditos'}
            {' · '}
            <Link to="/assinatura">Ver planos</Link>
          </>
        )}
      </span>
    </div>
  )
}
