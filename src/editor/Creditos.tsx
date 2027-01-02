// O preço de cada ação da Zivo IA, dentro do botão que a faz: a moeda e quantos créditos ela deve descontar. O custo que o editor estima em dólar
// (estimativaIA.ts) vira créditos com a taxa que o administrador define em Planos (lib/creditosIA.ts). Vale para todos, também para o
// administrador; o custo real, em reais, só ele vê, ao parar o mouse na moeda. O bloqueio de verdade é no servidor (as funções de IA conferem o
// saldo antes de chamar a IA): aqui é só o aviso, embaixo do botão, quando o saldo não cobre a ação.
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { creditosDoCusto, textoCreditos, useCreditosIA } from '../lib/creditosIA'
import { detalhe, type Estimativa } from './estimativaIA'
import moeda from './img/moeda-zivo.svg'
import './creditos.css'

export function useEhAdmin(): boolean {
  return useAuth().perfil?.role === 'admin'
}

/** Créditos por US$ 1 até a taxa de verdade chegar do servidor: a dos Planos em 02/01/2027 (custo × 3, com o dólar a R$ 5,74 e o crédito a R$ 0,10). */
export const CREDITOS_POR_DOLAR = 172.2
/** Faixa provável em torno da estimativa (a resposta da IA varia de um vídeo para outro). */
const FAIXA = { min: 0.7, max: 1.5 }

interface Preco {
  /** Os créditos que a ação deve descontar. */
  n: number
  /** Quantos faltam no saldo (0 = ele cobre, ou ainda não se sabe). */
  falta: number
  saldo: number
  dica: string
}
/** null = a ação não custa nada (ou ainda não dá para saber quanto). */
export function usePreco(est: Estimativa | null | undefined): Preco | null {
  const { perfil } = useAuth()
  const admin = perfil?.role === 'admin'
  const tem = !!est && est.usd > 0
  const cred = useCreditosIA(tem && !!perfil)
  if (!est || !tem || !perfil) return null
  const taxa = cred && cred.creditos_por_dolar > 0 ? cred.creditos_por_dolar : CREDITOS_POR_DOLAR
  const n = creditosDoCusto(est.usd, taxa)
  const saldo = Math.max(0, Math.floor(cred?.saldo ?? 0))
  const de = creditosDoCusto(est.usd * FAIXA.min, taxa)
  const ate = creditosDoCusto(est.usd * FAIXA.max, taxa)
  const conta = 'Deve custar ' + textoCreditos(n) + (de < ate ? ' (de ' + de.toLocaleString('pt-BR') + ' a ' + ate.toLocaleString('pt-BR') + ')' : '')
  return {
    n,
    saldo,
    falta: admin || !cred || cred.saldo >= n ? 0 : Math.ceil(n - cred.saldo),
    dica: conta + (admin ? '\n\nCusto real (só o administrador vê):\n' + detalhe(est) : cred ? '\nSeu saldo: ' + textoCreditos(saldo) : ''),
  }
}

export const IconeMoeda = () => <img className="imoeda" src={moeda} alt="" draggable={false} />
/** A moeda e um número de créditos. */
export function Moedas({ n, dica, antes }: { n: number; dica?: string; antes?: string }) {
  return (
    <span className="moedas" role="img" aria-label={(antes ? antes + ' ' : '') + textoCreditos(n)} title={dica}>
      {antes && <small>{antes}</small>}
      <IconeMoeda />
      <b>{n.toLocaleString('pt-BR')}</b>
    </span>
  )
}

/** O preço, para pôr dentro de um botão que gasta. `quieto` = o botão já tem a explicação dele ao passar o mouse. */
export function Preco({ est, quieto }: { est: Estimativa | null | undefined; quieto?: boolean }) {
  const p = usePreco(est)
  return p && <Moedas n={p.n} dica={quieto ? undefined : p.dica} />
}

/** Embaixo do botão, só quando o saldo não cobre a ação. */
export function FaltaCredito({ est }: { est: Estimativa | null | undefined }) {
  const p = usePreco(est)
  if (!p?.falta) return null
  return (
    <small className="semcred" role="status">
      {p.saldo ? (p.falta === 1 ? 'Falta ' : 'Faltam ') + textoCreditos(p.falta) : 'Você está sem créditos'} · <Link to="/assinatura">Ver planos</Link>
    </small>
  )
}
