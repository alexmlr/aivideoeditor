// Cobrança do uso de IA (admin): fator sobre o custo real, valor de 1 crédito e câmbio do dólar (tabela cobranca_config).
// créditos descontados = custo em dólar × câmbio × fator ÷ valor do crédito.
import { useEffect, useState, type FormEvent } from 'react'
import { numeroExato } from '../../lib/creditos'
import { reais } from '../../lib/planos'
import { supabase } from '../../lib/supabase'

export interface ConfigCobranca {
  fator: number
  valor_credito: number
  dolar: number
  atualizado_em: string
}

/** Créditos descontados por R$ 1 de custo real. */
export const creditosPorReal = (c: Pick<ConfigCobranca, 'fator' | 'valor_credito'>) => c.fator / c.valor_credito

/** Quantas vezes o custo real o cliente paga num plano (preço por crédito × fator ÷ valor do crédito). */
export function margemPlano(p: { preco_mensal: number; creditos: number }, c: Pick<ConfigCobranca, 'fator' | 'valor_credito'>): number {
  return ((p.preco_mensal / 100 / p.creditos) * c.fator) / c.valor_credito
}

const campo = (v: number) => String(v).replace('.', ',')
/** Reais com pelo menos duas casas: 0,10 e 5,74. */
const campoReais = (v: number) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4, useGrouping: false })
const lerNumero = (t: string) => {
  const n = Number(t.trim().replace(/^R\$\s*/, '').replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? n : null
}

export function CobrancaIA({ aoCarregar }: { aoCarregar: (c: ConfigCobranca) => void }) {
  const [cfg, setCfg] = useState<ConfigCobranca | null>(null)
  const [fator, setFator] = useState('')
  const [valor, setValor] = useState('')
  const [dolar, setDolar] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null)
  const [ocupado, setOcupado] = useState(false)

  function aplicar(c: ConfigCobranca) {
    setCfg(c)
    setFator(campo(c.fator))
    setValor(campoReais(c.valor_credito))
    setDolar(campoReais(c.dolar))
    aoCarregar(c)
  }

  useEffect(() => {
    supabase.from('cobranca_config').select('fator, valor_credito, dolar, atualizado_em').single()
      .then(({ data, error }) => (error ? setMsg({ ok: false, texto: error.message }) : aplicar(data as ConfigCobranca)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const f = lerNumero(fator)
  const v = lerNumero(valor)
  const d = lerNumero(dolar)
  const valido = f != null && v != null && d != null && f >= 1
  const mudou = cfg && valido && (f !== cfg.fator || v !== cfg.valor_credito || d !== cfg.dolar)

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (!valido) return setMsg({ ok: false, texto: 'Confira os valores: use números como 3, 0,10 e 5,74 (fator a partir de 1).' })
    setOcupado(true)
    setMsg(null)
    const { data, error } = await supabase.from('cobranca_config').update({ fator: f, valor_credito: v, dolar: d })
      .eq('id', true).select('fator, valor_credito, dolar, atualizado_em').single()
    setOcupado(false)
    if (error) return setMsg({ ok: false, texto: error.message })
    aplicar(data as ConfigCobranca)
    setMsg({ ok: true, texto: 'Cobrança salva. Vale para os próximos usos de IA.' })
  }

  const porReal = valido ? creditosPorReal({ fator: f, valor_credito: v }) : null
  return (
    <section className="cob-ia">
      <h2 className="equipe-secao">Cobrança do uso de IA</h2>
      <p className="nota">
        Cada uso de IA desconta créditos pelo custo real: custo em dólar × câmbio × fator ÷ valor do crédito.
        As mudanças valem para os próximos usos.
      </p>
      <form className="cob-form" onSubmit={salvar}>
        <label className="field"><span>Fator sobre o custo</span><input inputMode="decimal" value={fator} onChange={(e) => setFator(e.target.value)} aria-describedby="cob-dica" /></label>
        <label className="field"><span>Valor de 1 crédito (R$)</span><input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} /></label>
        <label className="field"><span>Câmbio (R$ por US$ 1)</span><input inputMode="decimal" value={dolar} onChange={(e) => setDolar(e.target.value)} /></label>
        <button type="submit" className="primary" disabled={!mudou || ocupado}>{ocupado ? 'Salvando…' : 'Salvar'}</button>
      </form>
      {porReal != null && d != null && (
        <p className="nota" id="cob-dica">
          R$ 1,00 de custo = <b>{numeroExato(porReal)} créditos</b> ({reais(Math.round(f! * 100))} para o cliente)
          {' · '}US$ 1,00 de custo = <b>{numeroExato(porReal * d)} créditos</b>
          {' · '}um uso de R$ 0,56 desconta <b>{numeroExato(Math.round(0.56 * porReal * 100) / 100)}</b>.
          {' '}Use um câmbio um pouco acima do atual como folga contra a alta do dólar.
        </p>
      )}
      {msg && <div className={'msg ' + (msg.ok ? 'ok' : 'err')} role={msg.ok ? 'status' : 'alert'}>{msg.texto}</div>}
    </section>
  )
}
