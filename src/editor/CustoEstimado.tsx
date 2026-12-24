// Linha discreta abaixo de um botão que usa IA: "Custo estimado da IA: ~R$ 0,38". Só para administradores, por
// enquanto; para os usuários, o custo em créditos entra com a cobrança (etapa 4 do roteiro da plataforma).
import { useAuth } from '../auth/AuthProvider'
import { detalhe, formatarBRL, type Estimativa } from './estimativaIA'

export function useEhAdmin(): boolean {
  return useAuth().perfil?.role === 'admin'
}

export function CustoEstimado({ est, rotulo = 'Custo estimado da IA' }: { est: Estimativa | null | undefined; rotulo?: string }) {
  if (!est || !(est.usd > 0)) return null
  return (
    <div className="custoest" title={detalhe(est)}>
      <span>
        {rotulo}: <b>~{formatarBRL(est.usd)}</b>
      </span>
    </div>
  )
}
