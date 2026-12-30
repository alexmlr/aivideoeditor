// Créditos avulsos, na tela Assinatura: valor livre ou um dos botões prontos, e as compras já feitas.
import { useEffect, useState, type FormEvent } from 'react'
import { dataCurta, numero } from '../lib/creditos'
import { comprarCreditos, creditosPorValor, lerCompras, lerConfigVenda, lerValor, type Compra, type ConfigVenda } from '../lib/creditosVenda'
import { documentoValido, formatarDocumento } from '../lib/documento'
import { valorEm, type Moeda } from '../lib/planos'

const SITUACAO: Record<Compra['situacao'], string> = { aberto: 'Aguardando pagamento', pago: 'Pago', cancelado: 'Cancelada', estornado: 'Estornada' }

export function CompraCreditos({ organizacao, moeda, atualizar }: {
  organizacao: string
  moeda: Moeda
  /** Muda quando é preciso reler as compras (por exemplo, voltando do pagamento). */
  atualizar: number
}) {
  const [cfg, setCfg] = useState<ConfigVenda | null>(null)
  const [compras, setCompras] = useState<Compra[]>([])
  const [texto, setTexto] = useState('')
  const [documento, setDocumento] = useState('')
  const [erro, setErro] = useState('')
  const [indo, setIndo] = useState(false)

  useEffect(() => {
    // sem a configuração, o bloco não aparece
    lerConfigVenda().then(setCfg).catch(() => setCfg(null))
  }, [])
  useEffect(() => {
    lerCompras(organizacao).then(setCompras).catch(() => setCompras([]))
  }, [organizacao, atualizar])
  useEffect(() => {
    setTexto('')
    setErro('')
  }, [moeda])

  const brasil = moeda === 'BRL'
  const preco = cfg ? (brasil ? cfg.preco_brl : cfg.preco_usd) : null
  if (!cfg?.ativo || preco == null) return null
  const botoes = brasil ? cfg.botoes_brl : cfg.botoes_usd
  const minimo = brasil ? cfg.minimo_brl : cfg.minimo_usd
  const centavos = lerValor(texto)
  const creditos = centavos ? creditosPorValor(centavos, preco) : 0

  async function pagar(e: FormEvent) {
    e.preventDefault()
    setErro('')
    if (!centavos || centavos < minimo * 100 || centavos > cfg!.maximo * 100) {
      return setErro(`Informe um valor entre ${valorEm(moeda, minimo * 100)} e ${valorEm(moeda, cfg!.maximo * 100)}.`)
    }
    if (brasil && !documentoValido(documento)) return setErro('Informe um CPF ou CNPJ válido.')
    setIndo(true)
    try {
      window.location.href = await comprarCreditos(organizacao, centavos, moeda, brasil ? documento : undefined)
    } catch (e) {
      setErro((e as Error).message)
      setIndo(false)
    }
  }

  return (
    <section className="avulsos" id="creditos" aria-labelledby="avulsos-titulo">
      <h2 className="equipe-secao" id="avulsos-titulo">Créditos avulsos</h2>
      <p className="nota">
        Compre créditos a mais sem mudar de plano.
        {cfg.validade_meses ? ` Eles valem por ${cfg.validade_meses} ${cfg.validade_meses === 1 ? 'mês' : 'meses'}.` : ' Eles não vencem.'}
      </p>
      <form className="avulsos-form" onSubmit={pagar}>
        <div className="avulsos-botoes" role="group" aria-label="Valores prontos">
          {botoes.map((v) => (
            <button key={v} type="button" className={centavos === v * 100 ? 'on' : ''} aria-pressed={centavos === v * 100}
              onClick={() => { setTexto(String(v)); setErro('') }}>
              <b>{valorEm(moeda, v * 100)}</b>
              <span>{numero(creditosPorValor(v * 100, preco))} créditos</span>
            </button>
          ))}
        </div>
        <div className="avulsos-campos">
          <label className="field">
            <span>Ou digite o valor ({brasil ? 'R$' : 'US$'})</span>
            <input inputMode="decimal" autoComplete="off" placeholder={`mínimo ${minimo}`} value={texto}
              onChange={(e) => { setTexto(e.target.value); setErro('') }} />
          </label>
          {brasil && (
            <label className="field">
              <span>CPF ou CNPJ de quem paga</span>
              <input inputMode="numeric" autoComplete="off" placeholder="000.000.000-00" value={documento}
                onChange={(e) => { setDocumento(formatarDocumento(e.target.value)); setErro('') }} />
            </label>
          )}
          <button type="submit" className="btn-grad" disabled={indo || !creditos}>
            {indo ? 'Abrindo…' : creditos ? `Comprar ${numero(creditos)} créditos` : 'Comprar créditos'}
          </button>
        </div>
      </form>
      <p className="aviso-legal">Ao comprar, você concorda com os <a href="/termos" target="_blank" rel="noreferrer">Termos de uso</a>.</p>
      {erro && <div className="msg err" role="alert">{erro}</div>}
      {!!compras.length && (
        <ul className="assin-historico avulsos-lista">
          {compras.map((c) => (
            <li key={c.id}>
              <span>{dataCurta(c.criado_em)}</span>
              <div>
                <b>{numero(c.creditos)} créditos</b> · {valorEm(c.moeda, c.valor)} · {SITUACAO[c.situacao]}
                {c.situacao === 'aberto' && c.url && <small><a href={c.url}>Pagar agora</a></small>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
