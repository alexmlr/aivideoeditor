// Planos: o admin cria e edita os pacotes à venda. Todas as funcionalidades estão em todos os planos; o que muda é a
// quantidade de créditos por mês e, no corporativo, o número de usuários. A tabela planos só é acessível ao admin.
import { useEffect, useState, type FormEvent } from 'react'
import { Icone } from '../../components/Icone'
import { Modal } from '../../components/Modal'
import { descontoAnual, dolares, paraCampo, paraCentavos, reais, type Plano } from '../../lib/planos'
import { supabase } from '../../lib/supabase'
import { CobrancaIA, margemPlano, type ConfigCobranca } from './CobrancaIA'
import { LimitesIA } from './LimitesIA'
import { VendaCreditos } from './VendaCreditos'

const num = (v: number) => v.toLocaleString('pt-BR')
const GRUPOS = [
  { tipo: 'individual', titulo: 'Individuais', vazio: 'Nenhum plano individual ainda.' },
  { tipo: 'corporativo', titulo: 'Corporativos', vazio: 'Nenhum plano corporativo ainda.' },
] as const

function mensagem(e: { code?: string; message: string }) {
  if (e.code === '23503') return 'Este plano já teve assinaturas e não pode ser excluído. Para parar de oferecer, tire de venda.'
  return e.code === '23505' ? 'Já existe um plano desse tipo com esse nome.' : e.message
}

function CartaoPlano({ p, cfg, aoEditar }: { p: Plano; cfg: ConfigCobranca | null; aoEditar: () => void }) {
  const desconto = descontoAnual(p)
  return (
    <li className={'plano' + (p.a_venda ? '' : ' rascunho')}>
      <div className="plano-topo">
        <h3>{p.nome}</h3>
        <span className={'tag' + (p.a_venda ? ' ok' : '')}>{p.a_venda ? 'À venda' : 'Fora de venda'}</span>
      </div>
      {p.descricao && <p className="plano-desc">{p.descricao}</p>}
      <div className="plano-preco"><b>{reais(p.preco_mensal)}</b><span>por mês</span></div>
      <p className="plano-anual">
        {p.preco_anual == null ? 'Sem opção anual' : `ou ${reais(p.preco_anual)} por ano${desconto ? ` (${desconto}% de desconto)` : ''}`}
      </p>
      <dl>
        <div><dt>Créditos por mês</dt><dd>{num(p.creditos)}</dd></div>
        <div><dt>Bônus na primeira compra</dt><dd>{p.bonus_creditos ? `+${num(p.bonus_creditos)}` : '—'}</dd></div>
        {p.tipo === 'corporativo' && (
          <>
            <div><dt>Usuários, com o gestor</dt><dd>{num(p.vagas)}</dd></div>
            <div><dt>Usuário extra, por mês</dt><dd>{p.preco_vaga_extra == null ? '—' : reais(p.preco_vaga_extra)}</dd></div>
          </>
        )}
        <div><dt>Fora do Brasil</dt><dd>{p.preco_mensal_usd == null ? 'Não vendido' : `${dolares(p.preco_mensal_usd)}/mês`}</dd></div>
        <div><dt>Preço por crédito</dt><dd>{reais(p.preco_mensal / p.creditos)}</dd></div>
        {cfg && p.preco_mensal > 0 && (
          <div><dt>Margem sobre o custo da IA</dt><dd>{margemPlano(p, cfg).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}×</dd></div>
        )}
      </dl>
      <button onClick={aoEditar} aria-label={`Editar o plano ${p.nome}`}>Editar</button>
    </li>
  )
}

type Dados = Omit<Plano, 'id'>

function Formulario({ plano, ocupado, erro, aoSalvar, aoExcluir, aoFechar }: {
  plano: Plano | null
  ocupado: boolean
  erro: string
  aoSalvar: (d: Dados) => void
  aoExcluir: () => void
  aoFechar: () => void
}) {
  const [tipo, setTipo] = useState<Plano['tipo']>(plano?.tipo ?? 'individual')
  const [nome, setNome] = useState(plano?.nome ?? '')
  const [descricao, setDescricao] = useState(plano?.descricao ?? '')
  const [mensal, setMensal] = useState(paraCampo(plano?.preco_mensal ?? null))
  const [anual, setAnual] = useState(paraCampo(plano?.preco_anual ?? null))
  const [creditos, setCreditos] = useState(plano ? String(plano.creditos) : '')
  const [bonus, setBonus] = useState(String(plano?.bonus_creditos || ''))
  const [vagas, setVagas] = useState(String(plano?.tipo === 'corporativo' ? plano.vagas : 5))
  const [extra, setExtra] = useState(paraCampo(plano?.preco_vaga_extra ?? null))
  const [mensalUsd, setMensalUsd] = useState(paraCampo(plano?.preco_mensal_usd ?? null))
  const [anualUsd, setAnualUsd] = useState(paraCampo(plano?.preco_anual_usd ?? null))
  const [extraUsd, setExtraUsd] = useState(paraCampo(plano?.preco_vaga_extra_usd ?? null))
  const [aVenda, setAVenda] = useState(plano?.a_venda ?? false)
  const [invalido, setInvalido] = useState('')
  const [confirmar, setConfirmar] = useState(false)
  const empresa = tipo === 'corporativo'

  const cMensal = paraCentavos(mensal)
  const cAnual = paraCentavos(anual)
  const desconto = cMensal != null && cAnual != null ? descontoAnual({ preco_mensal: cMensal, preco_anual: cAnual }) : 0

  function enviar(e: FormEvent) {
    e.preventDefault()
    const cExtra = paraCentavos(extra)
    if (cMensal == null) return setInvalido('Preço mensal inválido. Use o formato 49,90.')
    if (anual.trim() && cAnual == null) return setInvalido('Preço anual inválido. Use o formato 499,00 ou deixe vazio.')
    if (empresa && extra.trim() && cExtra == null) return setInvalido('Preço do usuário extra inválido. Use o formato 29,90 ou deixe vazio.')
    const uMensal = paraCentavos(mensalUsd)
    const uAnual = paraCentavos(anualUsd)
    const uExtra = paraCentavos(extraUsd)
    if (mensalUsd.trim() && uMensal == null) return setInvalido('Preço mensal em dólar inválido. Use o formato 9,90 ou deixe vazio.')
    if (!mensalUsd.trim() && (anualUsd.trim() || extraUsd.trim())) return setInvalido('Para vender fora do Brasil, preencha primeiro o preço mensal em dólar.')
    if (anualUsd.trim() && uAnual == null) return setInvalido('Preço anual em dólar inválido. Use o formato 99,00 ou deixe vazio.')
    if (empresa && extraUsd.trim() && uExtra == null) return setInvalido('Preço do usuário extra em dólar inválido. Use o formato 4,90 ou deixe vazio.')
    setInvalido('')
    aoSalvar({
      tipo,
      nome: nome.trim(),
      descricao: descricao.trim() || null,
      preco_mensal: cMensal,
      preco_anual: anual.trim() ? cAnual : null,
      creditos: Number(creditos),
      bonus_creditos: Number(bonus || 0),
      vagas: empresa ? Number(vagas) : 1,
      preco_vaga_extra: empresa && extra.trim() ? cExtra : null,
      preco_mensal_usd: mensalUsd.trim() ? uMensal : null,
      preco_anual_usd: mensalUsd.trim() && anualUsd.trim() ? uAnual : null,
      preco_vaga_extra_usd: empresa && mensalUsd.trim() && extraUsd.trim() ? uExtra : null,
      a_venda: aVenda,
    })
  }

  return (
    <Modal titulo={plano ? 'Editar plano' : 'Criar plano'} aoFechar={aoFechar}>
      <form className="modal-form" onSubmit={enviar}>
        <label className="field">
          <span>Nome do plano</span>
          <input required maxLength={40} value={nome} onChange={(e) => setNome(e.target.value)} />
        </label>
        <label className="field">
          <span>Para quem</span>
          <select value={tipo} onChange={(e) => setTipo(e.target.value as Plano['tipo'])}>
            <option value="individual">Individual (1 pessoa)</option>
            <option value="corporativo">Corporativo (empresa com equipe)</option>
          </select>
        </label>
        <label className="field">
          <span>Descrição curta (opcional)</span>
          <input maxLength={160} value={descricao} onChange={(e) => setDescricao(e.target.value)} />
        </label>
        <div className="plano-campos">
          <label className="field">
            <span>Preço por mês (R$)</span>
            <input required inputMode="decimal" placeholder="49,90" value={mensal} onChange={(e) => setMensal(e.target.value)} />
          </label>
          <label className="field">
            <span>Preço por ano (R$, opcional)</span>
            <input inputMode="decimal" placeholder="499,00" value={anual} onChange={(e) => setAnual(e.target.value)} />
          </label>
        </div>
        {cMensal != null && cAnual != null && (
          <p className="dica">
            No anual, sai por {reais(cAnual / 12)} por mês{desconto ? `, ${desconto}% de desconto.` : ', sem desconto em relação ao mensal.'}
          </p>
        )}
        <div className="plano-campos">
          <label className="field">
            <span>Créditos por mês</span>
            <input type="number" required min={1} max={100000000} step={1} value={creditos} onChange={(e) => setCreditos(e.target.value)} />
          </label>
          <label className="field">
            <span>Bônus na primeira compra</span>
            <input type="number" min={0} max={100000000} step={1} placeholder="0" value={bonus} onChange={(e) => setBonus(e.target.value)} />
          </label>
        </div>
        {empresa && (
          <>
            <div className="plano-campos">
              <label className="field">
                <span>Usuários, com o gestor</span>
                <input type="number" required min={1} max={10000} step={1} value={vagas} onChange={(e) => setVagas(e.target.value)} />
              </label>
              <label className="field">
                <span>Usuário extra por mês (R$)</span>
                <input inputMode="decimal" placeholder="não vende" value={extra} onChange={(e) => setExtra(e.target.value)} />
              </label>
            </div>
            <p className="dica">Os créditos são da empresa toda, divididos entre os usuários.</p>
          </>
        )}
        <fieldset className="plano-usd">
          <legend>Fora do Brasil, em dólar (opcional)</legend>
          <div className="plano-campos">
            <label className="field">
              <span>Por mês (US$)</span>
              <input inputMode="decimal" placeholder="não vende" value={mensalUsd} onChange={(e) => setMensalUsd(e.target.value)} />
            </label>
            <label className="field">
              <span>Por ano (US$)</span>
              <input inputMode="decimal" placeholder="sem anual" value={anualUsd} onChange={(e) => setAnualUsd(e.target.value)} />
            </label>
          </div>
          {empresa && (
            <label className="field">
              <span>Usuário extra por mês (US$)</span>
              <input inputMode="decimal" placeholder="não vende" value={extraUsd} onChange={(e) => setExtraUsd(e.target.value)} />
            </label>
          )}
          <p className="dica">Clientes de fora pagam no cartão, pelo Stripe, em dólar. Sem preço em dólar, o plano só é vendido no Brasil.</p>
        </fieldset>
        <label className="plano-venda">
          <input type="checkbox" checked={aVenda} onChange={(e) => setAVenda(e.target.checked)} />
          <span>À venda</span>
        </label>
        {(invalido || erro) && <div className="msg err" role="alert">{invalido || erro}</div>}
        {confirmar ? (
          <div className="org-confirma" role="alert">
            <span>Excluir o plano <b>{plano?.nome}</b>? Não dá para desfazer.</span>
            <div className="modal-acoes">
              <button type="button" onClick={() => setConfirmar(false)}>Cancelar</button>
              <button type="button" className="perigo" disabled={ocupado} onClick={aoExcluir}>Excluir plano</button>
            </div>
          </div>
        ) : (
          <div className="modal-acoes">
            {plano && <button type="button" className="plano-excluir" onClick={() => setConfirmar(true)}>Excluir</button>}
            <button type="button" onClick={aoFechar}>Cancelar</button>
            <button className="primary" type="submit" disabled={ocupado}>{plano ? 'Salvar' : 'Criar plano'}</button>
          </div>
        )}
      </form>
    </Modal>
  )
}

export function Planos() {
  const [planos, setPlanos] = useState<Plano[] | null>(null)
  const [aberto, setAberto] = useState<Plano | 'novo' | null>(null)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [cfg, setCfg] = useState<ConfigCobranca | null>(null)
  const [ocupado, setOcupado] = useState(false)

  async function carregar() {
    const { data, error } = await supabase.from('planos').select('*').order('preco_mensal').order('created_at')
    if (error) setErro(error.message)
    else setPlanos(data as Plano[])
  }

  useEffect(() => {
    carregar()
  }, [])

  function abrir(p: Plano | 'novo') {
    setErro('')
    setAviso('')
    setAberto(p)
  }

  // .select() confirma que a linha mudou: a RLS ignora em silêncio uma edição sem permissão
  async function executar(consulta: PromiseLike<{ data: unknown[] | null; error: { code?: string; message: string } | null }>, ok: string) {
    setErro('')
    setOcupado(true)
    const { data, error } = await consulta
    if (error) setErro(mensagem(error))
    else if (!data?.length) setErro('O plano não foi alterado. Atualize a página e tente de novo.')
    else {
      setAviso(ok)
      setAberto(null)
      await carregar()
    }
    setOcupado(false)
  }

  const editando = aberto && aberto !== 'novo' ? aberto : null

  return (
    <div className="card pagina">
      <div className="equipe-topo">
        <div>
          <h1>Planos</h1>
          <p className="sub">Todas as funcionalidades estão em todos os planos. O que muda é a quantidade de créditos e, nas empresas, de usuários.</p>
        </div>
        <button className="primary org-criar" onClick={() => abrir('novo')}><Icone n="mais" tam={15} />Criar plano</button>
      </div>

      {erro && !aberto && <div className="msg err" role="alert">{erro}</div>}
      {aviso && <div className="msg ok" role="status">{aviso}</div>}

      {aberto && (
        <Formulario
          plano={editando}
          ocupado={ocupado}
          erro={erro}
          aoSalvar={(d) =>
            editando
              ? executar(supabase.from('planos').update(d).eq('id', editando.id).select('id'), `Plano "${d.nome}" salvo.`)
              : executar(supabase.from('planos').insert(d).select('id'), `Plano "${d.nome}" criado.`)}
          aoExcluir={() =>
            editando && executar(supabase.from('planos').delete().eq('id', editando.id).select('id'), `Plano "${editando.nome}" excluído.`)}
          aoFechar={() => { setAberto(null); setErro('') }}
        />
      )}

      {planos && GRUPOS.map((g) => {
        const lista = planos.filter((p) => p.tipo === g.tipo)
        return (
          <section key={g.tipo}>
            <h2 className="equipe-secao">{g.titulo}</h2>
            {lista.length ? (
              <ul className="planos">{lista.map((p) => <CartaoPlano key={p.id} p={p} cfg={cfg} aoEditar={() => abrir(p)} />)}</ul>
            ) : (
              <div className="vazio"><p>{g.vazio}</p></div>
            )}
          </section>
        )
      })}
      {!planos && !erro && <p className="nota">Carregando…</p>}
      <VendaCreditos />

      <CobrancaIA aoCarregar={setCfg} />
      <LimitesIA />
      <p className="nota">
        Os planos à venda aparecem para os clientes na tela Assinatura. Os créditos do plano expiram a cada renovação mensal; os de bônus, não.
      </p>
    </div>
  )
}
