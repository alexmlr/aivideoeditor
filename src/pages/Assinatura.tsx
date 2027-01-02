// Assinatura: o plano atual de cada organização do usuário e os planos à venda, com o resumo do que muda ao escolher
// um. O pagamento é online, pelo Stripe: em reais para quem está no Brasil (cartão ou boleto) e em dólar para quem está
// fora (cartão). A assinatura começa quando o pagamento é confirmado.
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { CompraCreditos } from '../components/CompraCreditos'
import { Modal } from '../components/Modal'
import {
  abrirPagamento, cancelarAssinatura, desfazerTroca, lerMinhasAssinaturas, lerPagamentos, lerPlanosAVenda, maiorDescontoAnual,
  moedaProvavel, resumoCompra, type OrgAssinatura, type Pagamento, type PlanoVenda,
} from '../lib/compra'
import { dataCurta, numero, recarregarSaldo, useSaldosOrgs } from '../lib/creditos'
import { documentoValido, formatarDocumento } from '../lib/documento'
import { precosEm, valorEm, type Ciclo, type Moeda } from '../lib/planos'

const nomeOrg = (o: OrgAssinatura) => (o.tipo === 'individual' ? 'Você' : o.nome || 'Empresa')
const porCiclo = (c: Ciclo) => (c === 'anual' ? 'por ano' : 'por mês')
const GATEWAY = { asaas: 'Asaas', stripe: 'Stripe' } as const
const SITUACAO: Record<Pagamento['situacao'], string> = {
  pendente: 'Aguardando', pago: 'Pago', atrasado: 'Vencido', estornado: 'Estornado', cancelado: 'Cancelado',
}
const MEIO = { pix: 'Pix', boleto: 'Boleto', cartao: 'Cartão' } as const

function PlanoAtual({ org, aoMudar }: { org: OrgAssinatura; aoMudar: () => void }) {
  const saldo = useSaldosOrgs()?.find((s) => s.id === org.id)
  const a = org.assinatura
  const [confirmar, setConfirmar] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')

  const troca = org.troca
  const reativacao = troca && a && troca.plano_id === a.plano_id && troca.ciclo === a.ciclo

  async function desfazer() {
    setOcupado(true)
    setErro('')
    try {
      await desfazerTroca(org.id)
      aoMudar()
    } catch (e) {
      setErro((e as Error).message)
    }
    setOcupado(false)
  }

  async function cancelar() {
    setOcupado(true)
    setErro('')
    try {
      await cancelarAssinatura(org.id)
      setConfirmar(false)
      aoMudar()
    } catch (e) {
      setErro((e as Error).message)
    }
    setOcupado(false)
  }

  const valor = a && (a.gateway && a.valor_moeda != null ? valorEm(a.moeda, a.valor_moeda) : a.preco ? valorEm('BRL', a.preco) : null)
  return (
    <section className="assin-atual">
      <h2 className="equipe-secao">Plano atual</h2>
      {a ? (
        <>
          <dl className="assin-dados">
            <div><dt>Plano</dt><dd>{a.plano} <span className="tag">{a.ciclo}</span></dd></div>
            <div><dt>Valor</dt><dd>{valor ? `${valor} ${porCiclo(a.ciclo)}` : 'Cortesia'}</dd></div>
            <div><dt>Créditos por mês</dt><dd>{numero(a.creditos)}</dd></div>
            {org.tipo === 'corporativo' && <div><dt>Usuários</dt><dd>{numero(org.usuarios)} de {numero(a.usuarios)}</dd></div>}
            {saldo && <div><dt>Saldo agora</dt><dd>{numero(saldo.restante)}</dd></div>}
            {a.cancelar_em && !troca ? (
              <div><dt>Cancelada</dt><dd>Vale até {dataCurta(a.cancelar_em)}</dd></div>
            ) : a.gateway && a.pago_ate && !a.cancelar_em ? (
              <div><dt>Próxima cobrança</dt><dd>{dataCurta(a.pago_ate)}</dd></div>
            ) : (
              !a.cancelar_em && saldo?.renova_em && <div><dt>Renova em</dt><dd>{dataCurta(saldo.renova_em)}</dd></div>
            )}
          </dl>
          {troca && (
            <div className="msg info assin-pedido" role="status">
              <span>
                {reativacao
                  ? <>Reativação agendada: a cobrança de {valorEm(troca.moeda, troca.valor)} volta em <b>{dataCurta(troca.inicia_em)}</b>.</>
                  : <>Em <b>{dataCurta(troca.inicia_em)}</b> o plano muda para <b>{troca.plano}</b> ({troca.ciclo}), {valorEm(troca.moeda, troca.valor)} {porCiclo(troca.ciclo)}.</>}
                {troca.pago && ' Já está paga.'}
              </span>
              {!troca.pago && org.papel === 'gestor' && (
                <span className="assin-acoes">
                  {troca.url && <a href={troca.url} target="_blank" rel="noreferrer">Ver fatura</a>}
                  <button type="button" disabled={ocupado} onClick={desfazer}>{ocupado ? 'Desfazendo…' : 'Desfazer'}</button>
                </span>
              )}
            </div>
          )}
          {a.gateway && !troca && (
            <p className="nota">
              Pagamento online pelo {GATEWAY[a.gateway]}.
              {a.cancelar_em
                ? ' Não haverá novas cobranças. Os créditos do plano continuam até o fim do período pago.'
                : ' Os créditos de cada mês entram quando o pagamento daquele período é confirmado.'}
            </p>
          )}
          {erro && <div className="msg err" role="alert">{erro}</div>}
          {a.gateway && !a.cancelar_em && org.papel === 'gestor' && (
            confirmar ? (
              <div className="org-confirma" role="alert">
                <span>Cancelar a assinatura? Ela continua valendo até {a.pago_ate ? dataCurta(a.pago_ate) : 'o fim do período pago'} e não será cobrada de novo.</span>
                <div className="modal-acoes">
                  <button type="button" onClick={() => setConfirmar(false)}>Manter</button>
                  <button type="button" className="perigo" disabled={ocupado} onClick={cancelar}>{ocupado ? 'Cancelando…' : 'Cancelar assinatura'}</button>
                </div>
              </div>
            ) : (
              <button type="button" className="assin-cancelar" onClick={() => setConfirmar(true)}>Cancelar assinatura</button>
            )
          )}
        </>
      ) : (
        <p className="nota">{org.tipo === 'individual' ? 'Você' : 'A empresa'} ainda não tem um plano. Escolha um abaixo.</p>
      )}
    </section>
  )
}

function PedidoAberto({ org }: { org: OrgAssinatura }) {
  const p = org.pedido
  if (!p) return null
  return (
    <div className="msg info assin-pedido" role="status">
      <span>
        Pedido em aberto: <b>{p.plano}</b> ({p.ciclo}), {valorEm(p.moeda, p.valor)}. {org.assinatura ? 'A troca é feita' : 'A assinatura começa'} assim que o pagamento for confirmado.
      </span>
      <a className="btn-grad" href={p.url}>Pagar agora</a>
    </div>
  )
}

function Historico({ org }: { org: OrgAssinatura }) {
  const [lista, setLista] = useState<Pagamento[] | null>(null)
  useEffect(() => {
    lerPagamentos(org.id).then(setLista).catch(() => setLista([]))
  }, [org.id, org.assinatura?.pago_ate])
  if (!lista?.length) return null
  return (
    <section>
      <h2 className="equipe-secao">Pagamentos</h2>
      <ul className="assin-historico">
        {lista.map((p) => (
          <li key={p.id}>
            <span>{dataCurta(p.pago_em ?? p.vencimento ?? p.criado_em)}</span>
            <div>
              <b>{valorEm(p.moeda, p.valor)}</b> · {SITUACAO[p.situacao]}{p.meio ? ` · ${MEIO[p.meio]}` : ''}
              {p.fatura_url && <small><a href={p.fatura_url} target="_blank" rel="noreferrer">{p.situacao === 'pago' ? 'Ver recibo' : 'Ver fatura'}</a></small>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Confirmar({ plano, ciclo, moeda, org, aoFechar, aoAgendar }: {
  plano: PlanoVenda; ciclo: Ciclo; moeda: Moeda; org: OrgAssinatura; aoFechar: () => void; aoAgendar: () => void
}) {
  const r = resumoCompra(plano, ciclo, org, moeda)
  const [documento, setDocumento] = useState('')
  const [erro, setErro] = useState('')
  const [indo, setIndo] = useState(false)
  const brasil = moeda === 'BRL'
  const online = !!org.assinatura?.gateway
  const quando = r.inicia
    ? `Nada é cobrado agora. A primeira cobrança é em ${dataCurta(r.inicia)}, quando ${r.acao === 'reativar' ? 'a assinatura volta a renovar' : 'o plano novo começa'}.`
    : online
      ? `${numero(r.creditosAgora)} créditos entram assim que o pagamento for confirmado, e substituem o que sobrou do plano de hoje.${r.desconto > 0 ? ' Essa sobra virou o desconto acima: o que você gastar dela até a confirmação sai dos créditos novos.' : ''} Bônus e créditos avulsos continuam.`
      : {
    nova: `${numero(r.creditosAgora)} créditos entram assim que o pagamento for confirmado${r.bonus ? `, com ${numero(r.bonus)} de bônus que não vencem` : ''}.`,
    mais: `Os ${numero(r.creditosMes)} créditos por mês começam assim que o pagamento for confirmado.`,
    menos: `Os ${numero(r.creditosMes)} créditos por mês começam assim que o pagamento for confirmado.`,
    igual: 'Os créditos por mês continuam os mesmos.',
    atual: '',
  }[r.situacao]

  async function pagar(e: FormEvent) {
    e.preventDefault()
    setErro('')
    if (brasil && !documentoValido(documento)) return setErro('Informe um CPF ou CNPJ válido.')
    setIndo(true)
    try {
      const resp = await abrirPagamento(org.id, plano.id, ciclo, moeda, brasil ? documento : undefined)
      if (resp.url) window.location.href = resp.url
      else aoAgendar()
    } catch (e) {
      setErro((e as Error).message)
      setIndo(false)
    }
  }

  return (
    <Modal titulo={{ assinar: 'Assinar', mudar: 'Mudar de plano', upgrade: 'Fazer upgrade', agendar: 'Mudar de plano', reativar: 'Reativar plano' }[r.acao]} sub={org.tipo === 'corporativo' ? nomeOrg(org) : undefined} aoFechar={aoFechar}>
      <form className="modal-form" onSubmit={pagar}>
        <dl className="assin-dados">
          <div><dt>Plano</dt><dd>{plano.nome} <span className="tag">{ciclo}</span></dd></div>
          {org.assinatura && <div><dt>Plano de hoje</dt><dd>{org.assinatura.plano} ({org.assinatura.ciclo})</dd></div>}
          {plano.tipo === 'corporativo' && <div><dt>Usuários</dt><dd>{numero(r.usuarios)}{r.usuarios > plano.vagas ? ` (${numero(r.usuarios - plano.vagas)} além dos ${numero(plano.vagas)} do plano)` : ''}</dd></div>}
          <div><dt>Créditos por mês</dt><dd>{numero(r.creditosMes)}</dd></div>
          {r.desconto > 0 ? (
            <>
              <div><dt>Valor do plano</dt><dd>{valorEm(moeda, r.preco)} {porCiclo(ciclo)}</dd></div>
              <div><dt>Créditos do plano não usados</dt><dd>− {valorEm(moeda, r.desconto)}</dd></div>
              <div className="assin-total"><dt>Você paga agora</dt><dd>{valorEm(moeda, r.aPagar)}</dd></div>
            </>
          ) : (
            <div className="assin-total"><dt>{r.inicia ? `A partir de ${dataCurta(r.inicia)}` : 'Valor'}</dt><dd>{valorEm(moeda, r.preco)} {porCiclo(ciclo)}</dd></div>
          )}
        </dl>
        <p className="nota">
          {quando}{ciclo === 'anual' ? ' Os créditos do plano renovam todo mês, e o pagamento é um só por ano.' : ''}
          {org.assinatura && !r.inicia && !online ? ' O plano de hoje termina quando o novo começar.' : ''}
        </p>
        {brasil && (
          <label className="field">
            <span>CPF ou CNPJ de quem paga</span>
            <input inputMode="numeric" autoComplete="off" required placeholder="000.000.000-00" value={documento}
              onChange={(e) => { setDocumento(formatarDocumento(e.target.value)); setErro('') }} />
          </label>
        )}
        <p className="dica">
          {brasil
            ? r.inicia
              ? 'Você vai para o Stripe informar o cartão. Nele é feita a primeira cobrança, na data acima.'
              : 'Você vai para o Stripe e escolhe cartão ou boleto. No cartão, a assinatura renova sozinha. O boleto é confirmado em até 3 dias úteis.'
            : 'O pagamento é no cartão, pelo Stripe, em dólar. A assinatura renova sozinha a cada período.'}
        </p>
        <p className="aviso-legal">Ao comprar, você concorda com os <a href="/termos" target="_blank" rel="noreferrer">Termos de uso</a>.</p>
        {erro && <div className="msg err" role="alert">{erro}</div>}
        <div className="modal-acoes">
          <button type="button" onClick={aoFechar}>Fechar</button>
          <button type="submit" className="btn-grad" disabled={indo}>{indo ? 'Abrindo…' : 'Ir para o pagamento'}</button>
        </div>
      </form>
    </Modal>
  )
}

function CartaoVenda({ p, ciclo, moeda, org, aoEscolher }: {
  p: PlanoVenda; ciclo: Ciclo; moeda: Moeda; org: OrgAssinatura; aoEscolher: () => void
}) {
  const r = resumoCompra(p, ciclo, org, moeda)
  const pr = precosEm({ ...p, a_venda: true }, moeda)
  const semAnual = ciclo === 'anual' && pr.anual == null
  const desconto = pr.anual != null && pr.mensal ? Math.round((1 - pr.anual / (pr.mensal * 12)) * 100) : 0
  const agendado = org.troca?.plano_id === p.id && org.troca.ciclo === ciclo
  const rotulo = agendado ? 'Agendado'
    : r.situacao === 'atual' && r.acao !== 'reativar' ? 'Plano atual'
    : { assinar: 'Assinar', mudar: 'Mudar para este', upgrade: 'Fazer upgrade', agendar: 'Mudar no fim do período', reativar: 'Reativar plano' }[r.acao]
  return (
    <li className={'plano' + (r.situacao === 'atual' ? ' assin-este' : '')}>
      <div className="plano-topo">
        <h3>{p.nome}</h3>
        {r.situacao === 'atual' && <span className="tag ok">Seu plano</span>}
      </div>
      {p.descricao && <p className="plano-desc">{p.descricao}</p>}
      {pr.mensal == null ? (
        <div className="plano-preco"><span>Só no Brasil</span></div>
      ) : (
        <div className="plano-preco"><b>{valorEm(moeda, semAnual ? pr.mensal : r.porMes)}</b><span>por mês</span></div>
      )}
      <p className="plano-anual">
        {pr.mensal == null ? '' : semAnual ? 'Só no mensal' : ciclo === 'anual' ? `${valorEm(moeda, r.preco)} cobrados por ano${desconto ? ` (${desconto}% de desconto)` : ''}` : 'Cobrado todo mês'}
      </p>
      {r.bonus > 0 && <p className="assin-bonus">+{numero(r.bonus)} créditos de bônus na primeira assinatura</p>}
      <dl>
        <div><dt>Créditos por mês</dt><dd>{numero(p.creditos)}</dd></div>
        {p.tipo === 'corporativo' && (
          <>
            <div><dt>Usuários incluídos</dt><dd>{numero(p.vagas)}</dd></div>
            <div><dt>Usuário extra</dt><dd>{pr.extra == null ? '—' : `${valorEm(moeda, pr.extra)}/mês`}</dd></div>
          </>
        )}
      </dl>
      {r.bloqueio && r.situacao !== 'atual' && !agendado && <p className="nota">{r.bloqueio}</p>}
      <button type="button" className={r.bloqueio ? '' : 'btn-grad'} disabled={!!r.bloqueio} onClick={aoEscolher}>{rotulo}</button>
    </li>
  )
}

export function Assinatura() {
  const { perfil } = useAuth()
  const [busca, setBusca] = useSearchParams()
  const [planos, setPlanos] = useState<PlanoVenda[] | null>(null)
  const [orgs, setOrgs] = useState<OrgAssinatura[] | null>(null)
  const [erro, setErro] = useState('')
  const [orgId, setOrgId] = useState('')
  const [ciclo, setCiclo] = useState<Ciclo>('mensal')
  const [moeda, setMoeda] = useState<Moeda>(moedaProvavel)
  const [escolhido, setEscolhido] = useState<PlanoVenda | null>(null)
  // volta do gateway: ?pagamento=ok, ?pagamento=creditos ou ?pagamento=cancelado
  const [retorno] = useState(() => busca.get('pagamento'))
  const [ativou, setAtivou] = useState(false)
  const [versao, setVersao] = useState(0)

  const recarregar = () => lerMinhasAssinaturas().then(setOrgs).catch((e) => setErro(e.message))

  useEffect(() => {
    if (retorno) setBusca({}, { replace: true })
    Promise.all([lerPlanosAVenda(), lerMinhasAssinaturas()])
      .then(([p, o]) => {
        setPlanos(p)
        setOrgs(o)
        // começa pela empresa em que a pessoa é gestora; senão, pela conta individual
        setOrgId((o.find((x) => x.tipo === 'corporativo' && x.papel === 'gestor') ?? o.find((x) => x.tipo === 'individual') ?? o[0])?.id ?? '')
      })
      .catch((e) => setErro(e.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // voltando do pagamento pelo botão do navegador, a página pode reaparecer como estava antes: busca tudo de novo
  useEffect(() => {
    const voltar = (e: PageTransitionEvent) => {
      if (!e.persisted) return
      setEscolhido(null)
      recarregar()
      recarregarSaldo()
      setVersao((v) => v + 1)
    }
    window.addEventListener('pageshow', voltar)
    return () => window.removeEventListener('pageshow', voltar)
  }, [])

  // depois de pagar, a confirmação chega pelo gateway: confere a cada 5 s por até 3 minutos
  useEffect(() => {
    if (retorno !== 'ok' || ativou) return
    let n = 0
    const t = setInterval(async () => {
      n++
      const o = await lerMinhasAssinaturas().catch(() => null)
      if (o) setOrgs(o)
      if (o?.some((x) => x.assinatura?.gateway && Date.now() - new Date(x.assinatura.inicio).getTime() < 30 * 60000)) setAtivou(true)
      if (n >= 36) clearInterval(t)
    }, 5000)
    return () => clearInterval(t)
  }, [retorno, ativou])

  const org = orgs?.find((o) => o.id === orgId)
  const lista = planos?.filter((p) => p.tipo === org?.tipo) ?? []
  const outros = planos?.filter((p) => p.tipo !== org?.tipo) ?? []
  const vendeFora = lista.some((p) => p.preco_mensal_usd != null)
  // assinatura paga online continua na mesma moeda
  const moedaFixa = org?.assinatura?.gateway ? org.assinatura.moeda : null
  const moedaTela: Moeda = moedaFixa ?? (vendeFora ? moeda : 'BRL')
  const desconto = maiorDescontoAnual(lista.map((p) => {
    const pr = precosEm({ ...p, a_venda: true }, moedaTela)
    return { preco_mensal: pr.mensal ?? 0, preco_anual: pr.anual }
  }))
  const temAnual = lista.some((p) => precosEm({ ...p, a_venda: true }, moedaTela).anual != null)

  return (
    <div className="card pagina assin-pg">
      <div className="equipe-topo">
        <div>
          <h1>Assinatura</h1>
          <p className="sub">Todas as funções do editor estão em todos os planos. O que muda é a quantidade de créditos por mês.</p>
        </div>
      </div>
      {retorno === 'ok' && (ativou
        ? <div className="msg ok" role="status">Pagamento confirmado. Sua assinatura já está ativa.</div>
        : <div className="msg info" role="status">Recebemos o seu pedido. A assinatura começa assim que o pagamento for confirmado: no cartão, em instantes; no boleto, em até 3 dias úteis.</div>)}
      {retorno === 'creditos' && <div className="msg info" role="status">Recebemos o seu pedido. Os créditos entram assim que o pagamento for confirmado.</div>}
      {retorno === 'cancelado' && <div className="msg info" role="status">O pagamento não foi concluído. Você pode tentar de novo quando quiser.</div>}
      {erro && <div className="msg err" role="alert">{erro}</div>}
      {!orgs && !erro && <p className="nota">Carregando…</p>}

      {orgs && orgs.length > 1 && (
        <div className="seg assin-seg" role="group" aria-label="Assinatura de">
          {orgs.map((o) => (
            <button key={o.id} type="button" className={o.id === orgId ? 'on' : ''} aria-pressed={o.id === orgId} onClick={() => setOrgId(o.id)}>{nomeOrg(o)}</button>
          ))}
        </div>
      )}

      {org && <PedidoAberto org={org} />}
      {org && <PlanoAtual org={org} aoMudar={recarregar} />}

      {org && planos && (
        <section>
          <div className="assin-topo">
            <h2 className="equipe-secao">{org.assinatura ? 'Mudar de plano' : 'Escolha um plano'}</h2>
            <div className="assin-opcoes">
              {vendeFora && !moedaFixa && (
                <div className="seg assin-seg" role="group" aria-label="Onde você está">
                  <button type="button" className={moeda === 'BRL' ? 'on' : ''} aria-pressed={moeda === 'BRL'} onClick={() => setMoeda('BRL')}>Brasil (R$)</button>
                  <button type="button" className={moeda === 'USD' ? 'on' : ''} aria-pressed={moeda === 'USD'} onClick={() => setMoeda('USD')}>Outro país (US$)</button>
                </div>
              )}
              {temAnual && (
                <div className="seg assin-seg" role="group" aria-label="Forma de cobrança">
                  <button type="button" className={ciclo === 'mensal' ? 'on' : ''} aria-pressed={ciclo === 'mensal'} onClick={() => setCiclo('mensal')}>Mensal</button>
                  <button type="button" className={ciclo === 'anual' ? 'on' : ''} aria-pressed={ciclo === 'anual'} onClick={() => setCiclo('anual')}>
                    Anual{desconto ? <span className="assin-economia">até {desconto}% off</span> : null}
                  </button>
                </div>
              )}
            </div>
          </div>
          {lista.length ? (
            <ul className="planos">
              {lista.map((p) => <CartaoVenda key={p.id} p={p} ciclo={ciclo} moeda={moedaTela} org={org} aoEscolher={() => setEscolhido(p)} />)}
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

      {org && org.papel === 'gestor' && <CompraCreditos key={org.id} organizacao={org.id} moeda={moedaTela} atualizar={versao} />}

      {org && <Historico org={org} />}

      {escolhido && org && <Confirmar plano={escolhido} ciclo={ciclo} moeda={moedaTela} org={org} aoFechar={() => setEscolhido(null)} aoAgendar={() => { setEscolhido(null); recarregar() }} />}
    </div>
  )
}
