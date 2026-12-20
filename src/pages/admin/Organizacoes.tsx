// Organizações: o admin da plataforma cria empresas, converte individual em corporativo, define as vagas
// (total de usuários, com o gestor) e troca o gestor. As regras ficam nas funções admin_org_* do banco.
import { useEffect, useState, type FormEvent } from 'react'
import { supabase, type Organizacao, type Perfil } from '../../lib/supabase'
import { Avatar } from '../../components/Avatar'
import { Icone } from '../../components/Icone'
import { Modal } from '../../components/Modal'
import { reais, type Assinatura, type Plano } from '../../lib/planos'
import { AssinaturaModal } from './AssinaturaModal'
import { CreditosModal } from './CreditosModal'

type Filtro = 'todas' | 'corporativo' | 'individual'

const rotulo = (p?: Perfil) => (p ? (p.nome ? `${p.nome} (${p.email})` : p.email) : '')
const porRotulo = (a: Perfil, b: Perfil) => rotulo(a).localeCompare(rotulo(b), 'pt-BR')

function CampoVagas({ valor, min = 1, aoMudar }: { valor: string; min?: number; aoMudar: (v: string) => void }) {
  return (
    <label className="field org-num">
      <span>Vagas (com o gestor)</span>
      <input type="number" required min={min} step={1} value={valor} onChange={(e) => aoMudar(e.target.value)} />
    </label>
  )
}

function EscolherPessoa({ rotulo: texto, valor, pessoas, aoMudar }: {
  rotulo: string
  valor: string
  pessoas: Perfil[]
  aoMudar: (id: string) => void
}) {
  return (
    <label className="field">
      <span>{texto}</span>
      <select required value={valor} onChange={(e) => aoMudar(e.target.value)}>
        <option value="" disabled>Escolha uma conta</option>
        {pessoas.map((p) => <option key={p.id} value={p.id}>{rotulo(p)}</option>)}
      </select>
    </label>
  )
}

function NovaEmpresa({ pessoas, ocupado, erro, aoCriar, aoFechar }: {
  pessoas: Perfil[]
  ocupado: boolean
  erro: string
  aoCriar: (nome: string, gestor: string, vagas: number) => Promise<boolean>
  aoFechar: () => void
}) {
  const [nome, setNome] = useState('')
  const [gestor, setGestor] = useState('')
  const [vagas, setVagas] = useState('5')

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (await aoCriar(nome, gestor, Number(vagas))) aoFechar()
  }

  return (
    <Modal titulo="Criar empresa" aoFechar={aoFechar}>
      <form className="modal-form" onSubmit={enviar}>
        <label className="field">
          <span>Nome da empresa</span>
          <input required maxLength={80} value={nome} onChange={(e) => setNome(e.target.value)} />
        </label>
        <EscolherPessoa rotulo="Gestor" valor={gestor} pessoas={pessoas} aoMudar={setGestor} />
        <CampoVagas valor={vagas} aoMudar={setVagas} />
        {erro && <div className="msg err" role="alert">{erro}</div>}
        <div className="modal-acoes">
          <button type="button" onClick={aoFechar}>Cancelar</button>
          <button className="primary" type="submit" disabled={ocupado}>Criar empresa</button>
        </div>
      </form>
    </Modal>
  )
}

function Detalhe({ org, assina, perfis, pessoas, ocupado, erro, aoSalvar, aoTrocar, aoFechar }: {
  org: Organizacao
  /** Com assinatura, o número de usuários é mudado só no plano. */
  assina: boolean
  perfis: Map<string, Perfil>
  pessoas: Perfil[]
  ocupado: boolean
  erro: string
  aoSalvar: (nome: string, vagas: number) => void
  aoTrocar: (gestor: string) => void
  aoFechar: () => void
}) {
  const individual = org.tipo === 'individual'
  const gestor = org.membros.find((m) => m.papel === 'gestor')?.usuario_id
  const [nome, setNome] = useState(org.nome ?? '')
  const [vagas, setVagas] = useState(String(individual ? 5 : org.vagas))
  const [novoGestor, setNovoGestor] = useState('')
  const [confirmar, setConfirmar] = useState(false)

  return (
    <Modal
      titulo={individual ? 'Converter em empresa' : 'Gerenciar empresa'}
      sub={individual
        ? `A organização de ${rotulo(perfis.get(gestor ?? ''))} vira uma empresa, com a mesma pessoa no papel de gestor. Não há como voltar para individual por aqui.`
        : undefined}
      aoFechar={aoFechar}
    >
      {erro && <div className="msg err" role="alert">{erro}</div>}
      <form className="modal-form" onSubmit={(e) => { e.preventDefault(); aoSalvar(nome, Number(vagas)) }}>
        <label className="field">
          <span>Nome da empresa</span>
          <input required maxLength={80} value={nome} onChange={(e) => setNome(e.target.value)} />
        </label>
        {assina && !individual ? (
          <p className="dica">O número de usuários ({org.vagas}) vem da assinatura. Para mudar, use o botão Plano na lista.</p>
        ) : (
          <CampoVagas valor={vagas} min={org.membros.length} aoMudar={setVagas} />
        )}
        <div className="modal-acoes">
          <button type="button" onClick={aoFechar}>{individual ? 'Cancelar' : 'Fechar'}</button>
          <button className="primary" type="submit" disabled={ocupado}>{individual ? 'Converter' : 'Salvar'}</button>
        </div>
      </form>

      {!individual && (
        <>
          <h3 className="modal-secao">Usuários ({org.membros.length} de {org.vagas})</h3>
          <ul className="pessoas">
            {org.membros.map((m) => {
              const p = perfis.get(m.usuario_id)
              return (
                <li key={m.usuario_id}>
                  <Avatar caminho={p?.avatar} nome={p?.nome} email={p?.email ?? ''} tam={32} />
                  <div><b>{p?.nome || p?.email}</b>{p?.nome && <span>{p.email}</span>}</div>
                  <span className="tag">{m.papel === 'gestor' ? 'Gestor' : 'Editor'}</span>
                </li>
              )
            })}
          </ul>
          <h3 className="modal-secao">Trocar gestor</h3>
          <form className="modal-form" onSubmit={(e) => { e.preventDefault(); setConfirmar(true) }}>
            <EscolherPessoa
              rotulo="Novo gestor"
              valor={novoGestor}
              pessoas={pessoas.filter((p) => p.id !== gestor)}
              aoMudar={(id) => { setNovoGestor(id); setConfirmar(false) }}
            />
            {confirmar ? (
              <div className="org-confirma" role="alert">
                <span>
                  <b>{rotulo(perfis.get(novoGestor))}</b> passa a ser gestor
                  {gestor ? <> e <b>{rotulo(perfis.get(gestor))}</b> vira editor</> : null}.
                </span>
                <div className="modal-acoes">
                  <button type="button" onClick={() => setConfirmar(false)}>Cancelar</button>
                  <button type="button" className="primary" disabled={ocupado} onClick={() => aoTrocar(novoGestor)}>Confirmar troca</button>
                </div>
              </div>
            ) : (
              <div className="modal-acoes">
                <button type="submit" disabled={ocupado || !novoGestor}>Trocar gestor</button>
              </div>
            )}
          </form>
        </>
      )}
    </Modal>
  )
}

export function Organizacoes() {
  const [orgs, setOrgs] = useState<Organizacao[]>([])
  const [perfis, setPerfis] = useState<Map<string, Perfil>>(new Map())
  const [filtro, setFiltro] = useState<Filtro>('todas')
  const [aberta, setAberta] = useState<string | null>(null)
  const [criando, setCriando] = useState(false)
  const [planos, setPlanos] = useState<Plano[]>([])
  const [assinaturas, setAssinaturas] = useState<Map<string, Assinatura>>(new Map())
  const [planoDe, setPlanoDe] = useState<string | null>(null)
  const [creditosDe, setCreditosDe] = useState<string | null>(null)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState(false)

  async function carregar() {
    const [o, p, pl, a] = await Promise.all([
      supabase.from('organizacoes').select('*, membros:organizacao_membros(usuario_id, papel)').order('created_at', { ascending: false }),
      supabase.from('profiles').select('*'),
      supabase.from('planos').select('*').order('preco_mensal'),
      supabase.from('assinaturas').select('*, plano:planos(nome)').is('fim', null),
    ])
    const error = o.error ?? p.error ?? pl.error ?? a.error
    if (error) return setErro(error.message)
    setOrgs(o.data as Organizacao[])
    setPerfis(new Map((p.data as Perfil[]).map((x) => [x.id, x])))
    setPlanos(pl.data as Plano[])
    setAssinaturas(new Map((a.data as Assinatura[]).map((x) => [x.organizacao_id, x])))
  }

  useEffect(() => {
    carregar()
  }, [])

  async function executar(funcao: string, args: Record<string, unknown>, ok: string) {
    setErro('')
    setAviso('')
    setOcupado(true)
    const { error } = await supabase.rpc(funcao, args)
    if (error) setErro(error.message)
    else {
      setAviso(ok)
      setAberta(null)
      setPlanoDe(null)
      await carregar()
    }
    setOcupado(false)
    return !error
  }

  const pessoas = [...perfis.values()].filter((p) => p.ativo).sort(porRotulo)
  const gestorDe = (o: Organizacao) => perfis.get(o.membros.find((m) => m.papel === 'gestor')?.usuario_id ?? '')
  const nomeDe = (o: Organizacao) => o.nome ?? (gestorDe(o)?.nome || gestorDe(o)?.email || 'Sem gestor')
  const abertaOrg = orgs.find((o) => o.id === aberta)
  const planoOrg = orgs.find((o) => o.id === planoDe)
  const creditosOrg = orgs.find((o) => o.id === creditosDe)
  const visiveis = orgs.filter((o) => filtro === 'todas' || o.tipo === filtro)

  return (
    <div className="card pagina">
      <h1>Organizações</h1>
      <p className="sub">
        Toda conta tem uma organização individual. Uma empresa tem um gestor e os usuários que ele adiciona, até o número de vagas.
      </p>

      {criando && (
        <NovaEmpresa
          pessoas={pessoas}
          ocupado={ocupado}
          erro={erro}
          aoCriar={(nome, gestor, vagas) =>
            executar('admin_org_criar', { p_nome: nome, p_gestor: gestor, p_vagas: vagas }, `Empresa "${nome.trim()}" criada.`)}
          aoFechar={() => { setCriando(false); setErro('') }}
        />
      )}

      {abertaOrg && (
        <Detalhe
          key={abertaOrg.id}
          org={abertaOrg}
          assina={assinaturas.has(abertaOrg.id)}
          perfis={perfis}
          pessoas={pessoas}
          ocupado={ocupado}
          erro={erro}
          aoSalvar={(nome, vagas) =>
            executar('admin_org_salvar_empresa', { p_organizacao: abertaOrg.id, p_nome: nome, p_vagas: vagas },
              abertaOrg.tipo === 'individual' ? `"${nome.trim()}" agora é uma empresa.` : 'Alterações salvas.')}
          aoTrocar={(gestor) => executar('admin_org_trocar_gestor', { p_organizacao: abertaOrg.id, p_gestor: gestor }, 'Gestor trocado.')}
          aoFechar={() => { setAberta(null); setErro('') }}
        />
      )}

      {planoOrg && (
        <AssinaturaModal
          key={planoOrg.id}
          org={planoOrg}
          nome={nomeDe(planoOrg)}
          planos={planos}
          atual={assinaturas.get(planoOrg.id)}
          ocupado={ocupado}
          erro={erro}
          aoSalvar={(plano, ciclo, usuarios, preco) =>
            executar('admin_assinatura_salvar',
              { p_organizacao: planoOrg.id, p_plano: plano.id, p_ciclo: ciclo, p_usuarios: usuarios, p_preco: preco },
              `${nomeDe(planoOrg)} está no plano ${plano.nome}.`)}
          aoCancelar={(motivo) =>
            executar('admin_assinatura_cancelar', { p_organizacao: planoOrg.id, p_motivo: motivo }, `Assinatura de ${nomeDe(planoOrg)} cancelada.`)}
          aoFechar={() => { setPlanoDe(null); setErro('') }}
        />
      )}

      {creditosOrg && (
        <CreditosModal key={creditosOrg.id} org={creditosOrg.id} nome={nomeDe(creditosOrg)} perfis={perfis} aoFechar={() => setCreditosDe(null)} />
      )}

      {erro && !criando && !abertaOrg && !planoOrg && <div className="msg err" role="alert">{erro}</div>}
      {aviso && <div className="msg ok" role="status">{aviso}</div>}

      <div className="org-barra">
        <button className="primary org-criar" onClick={() => { setErro(''); setAviso(''); setCriando(true) }}>
          <Icone n="mais" tam={15} />Criar empresa
        </button>
        <select aria-label="Filtrar por tipo" value={filtro} onChange={(e) => setFiltro(e.target.value as Filtro)}>
          <option value="todas">Todas</option>
          <option value="corporativo">Corporativas</option>
          <option value="individual">Individuais</option>
        </select>
      </div>

      <div className="org-rolagem">
        <table className="lista">
          <thead>
            <tr><th>Organização</th><th>Tipo</th><th>Plano</th><th>Gestor</th><th>Usuários</th><th>Criada em</th><th></th></tr>
          </thead>
          <tbody>
            {visiveis.map((o) => {
              const g = gestorDe(o)
              const individual = o.tipo === 'individual'
              const a = assinaturas.get(o.id)
              return (
                <tr key={o.id}>
                  <td><b>{nomeDe(o)}</b></td>
                  <td><span className={'tag' + (individual ? '' : ' admin')}>{individual ? 'Individual' : 'Corporativa'}</span></td>
                  <td>
                    {a ? (
                      <>
                        {a.plano.nome}
                        <small className="org-valor">{a.preco ? `${reais(a.preco)} por ${a.ciclo === 'anual' ? 'ano' : 'mês'}` : 'Cortesia'}</small>
                      </>
                    ) : <span className="org-sem">Sem plano</span>}
                  </td>
                  <td>{g?.email ?? '—'}</td>
                  <td>{o.membros.length} de {o.vagas}</td>
                  <td>{new Date(o.created_at).toLocaleDateString('pt-BR')}</td>
                  <td className="org-botoes">
                    <button onClick={() => { setErro(''); setAviso(''); setPlanoDe(o.id) }}>Plano</button>
                    <button onClick={() => { setErro(''); setAviso(''); setCreditosDe(o.id) }}>Créditos</button>
                    <button onClick={() => { setErro(''); setAviso(''); setAberta(o.id) }}>{individual ? 'Converter' : 'Gerenciar'}</button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {visiveis.length === 0 && !erro && <p className="nota">Nenhuma organização neste filtro.</p>}
    </div>
  )
}
