// Assinatura: o plano atual de cada organização do usuário e os planos à venda, com o resumo do que muda ao escolher
// um. O pagamento online entra quando o gateway for escolhido; até lá, o resumo explica que a equipe ativa o plano.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { Modal } from '../components/Modal'
import { lerMinhasAssinaturas, lerPlanosAVenda, maiorDescontoAnual, resumoCompra, type OrgAssinatura, type PlanoVenda } from '../lib/compra'
import { dataCurta, numero, useSaldosOrgs } from '../lib/creditos'
import { reais, type Ciclo } from '../lib/planos'

const nomeOrg = (o: OrgAssinatura) => (o.tipo === 'individual' ? 'Você' : o.nome || 'Empresa')
const porCiclo = (c: Ciclo) => (c === 'anual' ? 'por ano' : 'por mês')

function PlanoAtual({ org }: { org: OrgAssinatura }) {
  const saldo = useSaldosOrgs()?.find((s) => s.id === org.id)
  const a = org.assinatura
  return (
    <section className="assin-atual">
      <h2 className="equipe-secao">Plano atual</h2>
      {a ? (
        <dl className="assin-dados">
          <div><dt>Plano</dt><dd>{a.plano} <span className="tag">{a.ciclo}</span></dd></div>
          <div><dt>Valor</dt><dd>{a.preco ? `${reais(a.preco)} ${porCiclo(a.ciclo)}` : 'Cortesia'}</dd></div>
          <div><dt>Créditos por mês</dt><dd>{numero(a.creditos)}</dd></div>
          {org.tipo === 'corporativo' && <div><dt>Usuários</dt><dd>{numero(org.usuarios)} de {numero(a.usuarios)}</dd></div>}
          {saldo && <div><dt>Saldo agora</dt><dd>{numero(saldo.restante)}</dd></div>}
          {saldo?.renova_em && <div><dt>Renova em</dt><dd>{dataCurta(saldo.renova_em)}</dd></div>}
        </dl>
      ) : (
        <p className="nota">{org.tipo === 'individual' ? 'Você' : 'A empresa'} ainda não tem um plano. Escolha um abaixo.</p>
      )}
    </section>
  )
}

function Confirmar({ plano, ciclo, org, aoFechar }: { plano: PlanoVenda; ciclo: Ciclo; org: OrgAssinatura; aoFechar: () => void }) {
  const r = resumoCompra(plano, ciclo, org)
  const quando = {
    nova: `${numero(r.creditosAgora)} créditos entram assim que o pagamento for confirmado${r.bonus ? `, com ${numero(r.bonus)} de bônus que não vencem` : ''}.`,
    mais: `A diferença de ${numero(r.creditosAgora)} créditos entra na hora, no mês atual.`,
    menos: `Os ${numero(r.creditosMes)} créditos por mês valem a partir da próxima renovação.`,
    igual: 'Os créditos por mês continuam os mesmos.',
    atual: '',
  }[r.situacao]
  return (
    <Modal titulo={r.situacao === 'nova' ? 'Assinar' : 'Mudar de plano'} sub={org.tipo === 'corporativo' ? nomeOrg(org) : undefined} aoFechar={aoFechar}>
      <dl className="assin-dados">
        <div><dt>Plano</dt><dd>{plano.nome} <span className="tag">{ciclo}</span></dd></div>
        {org.assinatura && <div><dt>Plano de hoje</dt><dd>{org.assinatura.plano} ({org.assinatura.ciclo})</dd></div>}
        {plano.tipo === 'corporativo' && <div><dt>Usuários</dt><dd>{numero(r.usuarios)}{r.usuarios > plano.vagas ? ` (${numero(r.usuarios - plano.vagas)} além dos ${numero(plano.vagas)} do plano)` : ''}</dd></div>}
        <div><dt>Créditos por mês</dt><dd>{numero(r.creditosMes)}</dd></div>
        <div className="assin-total"><dt>Valor</dt><dd>{reais(r.preco)} {porCiclo(ciclo)}</dd></div>
      </dl>
      <p className="nota">{quando}{ciclo === 'anual' ? ' Os créditos do plano renovam todo mês, e o pagamento é um só por ano.' : ''}</p>
      <div className="msg info">O pagamento online ainda não está disponível. Por enquanto, quem ativa o plano é a nossa equipe.</div>
      <div className="modal-acoes">
        <button type="button" onClick={aoFechar}>Fechar</button>
        <button type="button" className="btn-grad" disabled>Ir para o pagamento</button>
      </div>
    </Modal>
  )
}

function CartaoVenda({ p, ciclo, org, aoEscolher }: { p: PlanoVenda; ciclo: Ciclo; org: OrgAssinatura; aoEscolher: () => void }) {
  const r = resumoCompra(p, ciclo, org)
  const semAnual = ciclo === 'anual' && p.preco_anual == null
  const desconto = p.preco_anual != null && p.preco_mensal > 0 ? Math.round((1 - p.preco_anual / (p.preco_mensal * 12)) * 100) : 0
  const rotulo = { atual: 'Plano atual', nova: 'Assinar', mais: 'Mudar para este', menos: 'Mudar para este', igual: 'Mudar para este' }[r.situacao]
  return (
    <li className={'plano' + (r.situacao === 'atual' ? ' assin-este' : '')}>
      <div className="plano-topo">
        <h3>{p.nome}</h3>
        {r.situacao === 'atual' && <span className="tag ok">Seu plano</span>}
      </div>
      {p.descricao && <p className="plano-desc">{p.descricao}</p>}
      {semAnual ? (
        <div className="plano-preco"><b>{reais(p.preco_mensal)}</b><span>por mês</span></div>
      ) : (
        <div className="plano-preco"><b>{reais(r.porMes)}</b><span>por mês</span></div>
      )}
      <p className="plano-anual">
        {semAnual ? 'Só no mensal' : ciclo === 'anual' ? `${reais(r.preco)} cobrados por ano${desconto ? ` (${desconto}% de desconto)` : ''}` : 'Cobrado todo mês'}
      </p>
      {r.bonus > 0 && <p className="assin-bonus">+{numero(r.bonus)} créditos de bônus na primeira assinatura</p>}
      <dl>
        <div><dt>Créditos por mês</dt><dd>{numero(p.creditos)}</dd></div>
        {p.tipo === 'corporativo' && (
          <>
            <div><dt>Usuários incluídos</dt><dd>{numero(p.vagas)}</dd></div>
            <div><dt>Usuário extra</dt><dd>{p.preco_vaga_extra == null ? '—' : `${reais(p.preco_vaga_extra)}/mês`}</dd></div>
          </>
        )}
      </dl>
      {r.bloqueio && r.situacao !== 'atual' && <p className="nota">{r.bloqueio}</p>}
      <button type="button" className={r.bloqueio ? '' : 'btn-grad'} disabled={!!r.bloqueio} onClick={aoEscolher}>{rotulo}</button>
    </li>
  )
}

export function Assinatura() {
  const { perfil } = useAuth()
  const [planos, setPlanos] = useState<PlanoVenda[] | null>(null)
  const [orgs, setOrgs] = useState<OrgAssinatura[] | null>(null)
  const [erro, setErro] = useState('')
  const [orgId, setOrgId] = useState('')
  const [ciclo, setCiclo] = useState<Ciclo>('mensal')
  const [escolhido, setEscolhido] = useState<PlanoVenda | null>(null)

  useEffect(() => {
    Promise.all([lerPlanosAVenda(), lerMinhasAssinaturas()])
      .then(([p, o]) => {
        setPlanos(p)
        setOrgs(o)
        // começa pela empresa em que a pessoa é gestora; senão, pela conta individual
        setOrgId((o.find((x) => x.tipo === 'corporativo' && x.papel === 'gestor') ?? o.find((x) => x.tipo === 'individual') ?? o[0])?.id ?? '')
      })
      .catch((e) => setErro(e.message))
  }, [])

  const org = orgs?.find((o) => o.id === orgId)
  const lista = planos?.filter((p) => p.tipo === org?.tipo) ?? []
  const outros = planos?.filter((p) => p.tipo !== org?.tipo) ?? []
  const desconto = maiorDescontoAnual(lista)
  const temAnual = lista.some((p) => p.preco_anual != null)

  return (
    <div className="card pagina assin-pg">
      <div className="equipe-topo">
        <div>
          <h1>Assinatura</h1>
          <p className="sub">Todas as funções do editor estão em todos os planos. O que muda é a quantidade de créditos por mês.</p>
        </div>
      </div>
      {erro && <div className="msg err" role="alert">{erro}</div>}
      {!orgs && !erro && <p className="nota">Carregando…</p>}

      {orgs && orgs.length > 1 && (
        <div className="seg assin-seg" role="group" aria-label="Assinatura de">
          {orgs.map((o) => (
            <button key={o.id} type="button" className={o.id === orgId ? 'on' : ''} aria-pressed={o.id === orgId} onClick={() => setOrgId(o.id)}>{nomeOrg(o)}</button>
          ))}
        </div>
      )}

      {org && <PlanoAtual org={org} />}

      {org && planos && (
        <section>
          <div className="assin-topo">
            <h2 className="equipe-secao">{org.assinatura ? 'Mudar de plano' : 'Escolha um plano'}</h2>
            {temAnual && (
              <div className="seg assin-seg" role="group" aria-label="Forma de cobrança">
                <button type="button" className={ciclo === 'mensal' ? 'on' : ''} aria-pressed={ciclo === 'mensal'} onClick={() => setCiclo('mensal')}>Mensal</button>
                <button type="button" className={ciclo === 'anual' ? 'on' : ''} aria-pressed={ciclo === 'anual'} onClick={() => setCiclo('anual')}>
                  Anual{desconto ? <span className="assin-economia">até {desconto}% off</span> : null}
                </button>
              </div>
            )}
          </div>
          {lista.length ? (
            <ul className="planos">
              {lista.map((p) => <CartaoVenda key={p.id} p={p} ciclo={ciclo} org={org} aoEscolher={() => setEscolhido(p)} />)}
            </ul>
          ) : (
            <p className="nota">
              Nenhum plano {org.tipo === 'corporativo' ? 'de empresa' : 'individual'} disponível no momento.
              {perfil?.role === 'admin' && <> Os planos marcados como “à venda” em <Link to="/admin/planos">Planos</Link> aparecem aqui.</>}
            </p>
          )}
          {org.tipo === 'individual' && outros.some((p) => p.tipo === 'corporativo') && (
            <p className="nota assin-equipe">Trabalha em equipe? Há planos para empresas, com vários usuários dividindo os créditos. Fale com a gente para criar a sua.</p>
          )}
        </section>
      )}

      {escolhido && org && <Confirmar plano={escolhido} ciclo={ciclo} org={org} aoFechar={() => setEscolhido(null)} />}
    </div>
  )
}
