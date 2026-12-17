// Assinatura de uma organização: o admin atribui um plano, muda (plano, ciclo, usuários, valor) ou cancela, e vê o
// histórico. As regras e o registro do histórico ficam no banco (admin_assinatura_* e assinatura_eventos).
import { useEffect, useState, type FormEvent } from 'react'
import { Modal } from '../../components/Modal'
import { descreverEvento, paraCampo, paraCentavos, precoTabela, reais, type Assinatura, type Ciclo, type EventoAssinatura, type Plano } from '../../lib/planos'
import { supabase, type Organizacao } from '../../lib/supabase'

const dia = (d: string) => new Date(d).toLocaleDateString('pt-BR')

export function AssinaturaModal({ org, nome, planos, atual, ocupado, erro, aoSalvar, aoCancelar, aoFechar }: {
  org: Organizacao
  nome: string
  planos: Plano[]
  atual?: Assinatura
  ocupado: boolean
  erro: string
  aoSalvar: (plano: Plano, ciclo: Ciclo, usuarios: number, preco: number) => void
  aoCancelar: (motivo: string) => void
  aoFechar: () => void
}) {
  const empresa = org.tipo === 'corporativo'
  const opcoes = planos.filter((p) => p.tipo === org.tipo)
  // uma individual convertida em empresa pode ter ficado com um plano individual: aí é preciso escolher outro
  const inicial = opcoes.find((p) => p.id === atual?.plano_id)
  const [planoId, setPlanoId] = useState(inicial?.id ?? '')
  const [ciclo, setCiclo] = useState<Ciclo>(inicial && atual ? atual.ciclo : 'mensal')
  const [usuarios, setUsuarios] = useState(String(inicial && atual ? atual.usuarios : org.vagas))
  const [valor, setValor] = useState(inicial && atual ? paraCampo(atual.preco) : '')
  const [invalido, setInvalido] = useState('')
  const [cancelando, setCancelando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [eventos, setEventos] = useState<EventoAssinatura[]>([])
  const plano = opcoes.find((p) => p.id === planoId)

  useEffect(() => {
    supabase.from('assinatura_eventos').select('*').eq('organizacao_id', org.id).order('id', { ascending: false })
      .then(({ data }) => setEventos((data ?? []) as EventoAssinatura[]))
  }, [org.id])

  /** Qualquer mudança de plano, ciclo ou usuários refaz o valor pela tabela; cortesia (0) continua cortesia. */
  function mudar(p: Plano | undefined, c: Ciclo, u: string) {
    const cicloOk = c === 'anual' && p?.preco_anual == null ? 'mensal' : c
    setPlanoId(p?.id ?? '')
    setCiclo(cicloOk)
    setUsuarios(u)
    if (p && digitado !== 0) setValor(paraCampo(precoTabela(p, cicloOk, Number(u) || 1)))
  }

  function enviar(e: FormEvent) {
    e.preventDefault()
    const centavos = paraCentavos(valor)
    if (!plano) return
    if (centavos == null) return setInvalido('Valor inválido. Use o formato 49,90, ou 0 para cortesia.')
    setInvalido('')
    aoSalvar(plano, ciclo, empresa ? Number(usuarios) : 1, centavos)
  }

  const tabela = plano ? precoTabela(plano, ciclo, Number(usuarios) || 1) : null
  const digitado = paraCentavos(valor)
  const extras = plano && empresa ? Math.max(0, Number(usuarios) - plano.vagas) : 0

  return (
    <Modal
      titulo="Plano do cliente"
      sub={atual ? `${nome} assina o ${atual.plano.nome} desde ${dia(atual.inicio)}.` : `${nome} ainda não tem plano.`}
      aoFechar={aoFechar}
    >
      {opcoes.length === 0 ? (
        <div className="vazio"><p>Crie primeiro um plano {empresa ? 'corporativo' : 'individual'} na tela Planos.</p></div>
      ) : (
        <form className="modal-form" onSubmit={enviar}>
          <label className="field">
            <span>Plano</span>
            <select
              required
              value={planoId}
              onChange={(e) => {
                const p = opcoes.find((x) => x.id === e.target.value)
                mudar(p, ciclo, String(empresa && p ? Math.max(p.vagas, org.membros.length) : 1))
              }}
            >
              <option value="" disabled>Escolha um plano</option>
              {opcoes.map((p) => <option key={p.id} value={p.id}>{p.nome}{p.a_venda ? '' : ' (fora de venda)'}</option>)}
            </select>
          </label>
          <div className="plano-campos">
            <label className="field">
              <span>Cobrança</span>
              <select value={ciclo} disabled={!plano} onChange={(e) => mudar(plano, e.target.value as Ciclo, usuarios)}>
                <option value="mensal">Mensal</option>
                <option value="anual" disabled={plano?.preco_anual == null}>Anual</option>
              </select>
            </label>
            {empresa && (
              <label className="field">
                <span>Usuários, com o gestor</span>
                <input type="number" required min={org.membros.length || 1} max={10000} step={1} value={usuarios} disabled={!plano}
                  onChange={(e) => mudar(plano, ciclo, e.target.value)} />
              </label>
            )}
          </div>
          <label className="field">
            <span>Valor cobrado por {ciclo === 'anual' ? 'ano' : 'mês'} (R$)</span>
            <input required inputMode="decimal" value={valor} disabled={!plano} onChange={(e) => setValor(e.target.value)} />
          </label>
          {plano && tabela != null && (
            <p className="dica">
              {digitado === 0
                ? 'Cortesia: o cliente usa o plano, mas não conta como receita.'
                : digitado === tabela ? 'Valor de tabela' : `O valor de tabela é ${reais(tabela)}`}
              {digitado !== 0 && extras > 0 && (
                plano.preco_vaga_extra == null
                  ? `. Este plano não tem preço para os ${extras} usuários além dos ${plano.vagas} incluídos`
                  : `, com ${extras} ${extras === 1 ? 'usuário extra' : 'usuários extras'}`
              )}
              {digitado !== 0 && '.'}
            </p>
          )}
          {(invalido || erro) && <div className="msg err" role="alert">{invalido || erro}</div>}
          {cancelando ? (
            <div className="org-confirma" role="alert">
              <label className="field">
                <span>Motivo do cancelamento (opcional)</span>
                <input maxLength={200} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
              </label>
              <span>A assinatura termina agora. As contas e os dados do cliente continuam.</span>
              <div className="modal-acoes">
                <button type="button" onClick={() => setCancelando(false)}>Voltar</button>
                <button type="button" className="perigo" disabled={ocupado} onClick={() => aoCancelar(motivo)}>Cancelar assinatura</button>
              </div>
            </div>
          ) : (
            <div className="modal-acoes">
              {atual && <button type="button" className="plano-excluir" onClick={() => setCancelando(true)}>Cancelar assinatura</button>}
              <button type="button" onClick={aoFechar}>Fechar</button>
              <button className="primary" type="submit" disabled={ocupado || !plano}>{atual ? 'Salvar' : 'Atribuir plano'}</button>
            </div>
          )}
        </form>
      )}

      {eventos.length > 0 && (
        <>
          <h3 className="modal-secao">Histórico</h3>
          <ul className="assin-historico">
            {eventos.map((e) => (
              <li key={e.id}>
                <span>{dia(e.criado_em)}</span>
                <div><b>{descreverEvento(e).replaceAll('R$ ', 'R$\u00a0')}</b>{e.motivo && <small>Motivo: {e.motivo}</small>}</div>
              </li>
            ))}
          </ul>
        </>
      )}
    </Modal>
  )
}
