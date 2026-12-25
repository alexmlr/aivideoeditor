// Créditos de uma organização (admin): saldo por origem, lançar (dar ou tirar, sempre com motivo) e o extrato.
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Modal } from '../../components/Modal'
import { dataCurta, lerSaldos, numero, numeroExato, ORIGENS, recarregarSaldo, type Movimento, type SaldoOrg } from '../../lib/creditos'
import { supabase, type Perfil } from '../../lib/supabase'

const TIPOS: Record<Movimento['tipo'], string> = { entrada: 'Entrada', uso: 'Uso', expiracao: 'Expirou', ajuste: 'Retirada' }

export function CreditosModal({ org, nome, perfis, aoFechar }: {
  org: string
  nome: string
  perfis: Map<string, Perfil>
  aoFechar: () => void
}) {
  const [saldo, setSaldo] = useState<SaldoOrg | null>(null)
  const [extrato, setExtrato] = useState<Movimento[] | null>(null)
  const [acao, setAcao] = useState<'dar' | 'tirar'>('dar')
  const [qtd, setQtd] = useState('')
  const [validade, setValidade] = useState('')
  const [motivo, setMotivo] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null)

  const carregar = useCallback(async () => {
    try {
      // o saldo vem primeiro: ele lança renovações e expirações pendentes, que entram no extrato
      setSaldo((await lerSaldos(org))[0] ?? null)
      const { data, error } = await supabase.from('creditos_movimentos').select('*').eq('organizacao_id', org)
        .order('criado_em', { ascending: false }).order('id', { ascending: false }).limit(200)
      if (error) throw error
      setExtrato(data as Movimento[])
    } catch (e) {
      setMsg({ ok: false, texto: (e as Error).message })
    }
  }, [org])

  useEffect(() => {
    carregar()
  }, [carregar])

  async function lancar(e: FormEvent) {
    e.preventDefault()
    const n = Number(qtd)
    if (!Number.isInteger(n) || n <= 0) return setMsg({ ok: false, texto: 'Informe um número inteiro de créditos.' })
    setMsg(null)
    setOcupado(true)
    const { error } = await supabase.rpc('admin_creditos_lancar', {
      p_organizacao: org,
      p_quantidade: acao === 'dar' ? n : -n,
      p_expira: acao === 'dar' && validade ? validade : null,
      p_motivo: motivo,
    })
    setOcupado(false)
    if (error) return setMsg({ ok: false, texto: error.message === 'Saldo insuficiente.' ? 'O saldo não tem créditos suficientes para tirar.' : error.message })
    setMsg({ ok: true, texto: `${numero(n)} ${n === 1 ? 'crédito' : 'créditos'} ${acao === 'dar' ? 'lançados' : 'retirados'}.` })
    setQtd('')
    setValidade('')
    setMotivo('')
    await carregar()
    recarregarSaldo()
  }

  const amanha = new Date(Date.now() + 86400000).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
  const autor = (id: string | null) => (id ? perfis.get(id)?.nome || perfis.get(id)?.email || 'Conta excluída' : 'Sistema')

  return (
    <Modal titulo="Créditos" sub={nome} aoFechar={aoFechar}>
      {saldo ? (
        <div className="cred-resumo">
          <div className="cred-saldo"><b>{numero(saldo.restante)}</b><span>créditos para usar</span></div>
          <ul>
            <li><span>Do plano</span><b>{numero(saldo.plano)}</b></li>
            <li><span>Bônus</span><b>{numero(saldo.bonus)}</b></li>
            <li><span>Lançados pelo admin</span><b>{numero(saldo.manual)}</b></li>
          </ul>
          <p className="dica">
            {saldo.renova_em
              ? `Renova em ${dataCurta(saldo.renova_em)} com ${numero(saldo.creditos_mes ?? 0)} créditos; os do plano que sobrarem expiram nesse dia.`
              : 'Sem assinatura ativa: não há renovação.'}
            {saldo.manual_expira_em && ` Há créditos lançados que vencem em ${dataCurta(saldo.manual_expira_em)}.`}
          </p>
        </div>
      ) : !msg && <p className="nota">Carregando…</p>}

      <form className="modal-form cred-form" onSubmit={lancar}>
        <h3 className="modal-secao">Lançar créditos</h3>
        <div className="plano-campos">
          <label className="field">
            <span>Ação</span>
            <select value={acao} onChange={(e) => setAcao(e.target.value as 'dar' | 'tirar')}>
              <option value="dar">Dar créditos</option>
              <option value="tirar">Tirar créditos</option>
            </select>
          </label>
          <label className="field">
            <span>Quantidade</span>
            <input type="number" required min={1} max={100000000} step={1} value={qtd} onChange={(e) => setQtd(e.target.value)} />
          </label>
          {acao === 'dar' && (
            <label className="field">
              <span>Válidos até (opcional)</span>
              <input type="date" min={amanha} value={validade} onChange={(e) => setValidade(e.target.value)} />
            </label>
          )}
        </div>
        <label className="field">
          <span>Motivo</span>
          <input required maxLength={200} value={motivo} placeholder={acao === 'dar' ? 'Ex.: compensação pela falha de 12/01' : 'Ex.: lançamento em dobro'} onChange={(e) => setMotivo(e.target.value)} />
        </label>
        <p className="dica">
          {acao === 'dar'
            ? validade ? 'Os créditos vencem no fim do dia escolhido.' : 'Sem data, os créditos não vencem.'
            : 'Sai primeiro dos créditos que vencem antes.'}
        </p>
        {msg && <div className={'msg ' + (msg.ok ? 'ok' : 'err')} role={msg.ok ? 'status' : 'alert'}>{msg.texto}</div>}
        <div className="modal-acoes">
          <button type="button" onClick={aoFechar}>Fechar</button>
          <button className="primary" type="submit" disabled={ocupado}>{ocupado ? 'Lançando…' : acao === 'dar' ? 'Dar créditos' : 'Tirar créditos'}</button>
        </div>
      </form>

      <h3 className="modal-secao">Extrato</h3>
      {extrato?.length ? (
        <ul className="assin-historico cred-extrato">
          {extrato.map((m) => (
            <li key={m.id}>
              <span>{dataCurta(m.criado_em)}</span>
              <div>
                <b>{m.descricao || TIPOS[m.tipo]}</b>
                <small>{TIPOS[m.tipo]}{m.origem && ` · ${ORIGENS[m.origem]}`}{m.autor_id && ` · por ${autor(m.autor_id)}`}</small>
              </div>
              <b className={'cred-qtd' + (m.quantidade < 0 ? ' neg' : '')}>{m.quantidade > 0 ? '+' : '−'}{numeroExato(Math.abs(m.quantidade))}</b>
            </li>
          ))}
        </ul>
      ) : extrato && <p className="nota">Nenhum movimento ainda. Os créditos entram quando a organização tem um plano ou recebe um lançamento.</p>}
    </Modal>
  )
}
