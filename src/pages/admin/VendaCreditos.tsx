// Venda de créditos avulsos (admin, tela Planos): preço do crédito, botões prontos, limites e validade.
import { useEffect, useState, type FormEvent } from 'react'
import { numero } from '../../lib/creditos'
import { creditosPorValor, lerConfigVenda, type ConfigVenda } from '../../lib/creditosVenda'
import { supabase } from '../../lib/supabase'

const campo = (v: number | null) => (v == null ? '' : String(v).replace('.', ','))
const lerPreco = (t: string) => {
  const n = Number(t.trim().replace(',', '.'))
  return t.trim() && Number.isFinite(n) && n > 0 ? n : null
}
const inteiro = (t: string) => (/^\d+$/.test(t.trim()) && Number(t) > 0 ? Number(t) : null)
/** "20, 50, 100" → [20, 50, 100]; null se algo não for um número inteiro ou passar de 8. */
const lista = (t: string) => {
  const l = t.split(/[,;\s]+/).filter(Boolean).map((x) => inteiro(x))
  return l.length <= 8 && l.every((x) => x != null) ? (l as number[]) : null
}

function paraForm(c: ConfigVenda) {
  return {
    ativo: c.ativo, preco_brl: campo(c.preco_brl), preco_usd: campo(c.preco_usd),
    botoes_brl: c.botoes_brl.join(', '), botoes_usd: c.botoes_usd.join(', '),
    minimo_brl: String(c.minimo_brl), minimo_usd: String(c.minimo_usd), maximo: String(c.maximo), validade: campo(c.validade_meses),
  }
}

export function VendaCreditos() {
  const [f, setF] = useState<ReturnType<typeof paraForm> | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null)
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    lerConfigVenda().then((c) => setF(paraForm(c))).catch((e) => setMsg({ ok: false, texto: e.message }))
  }, [])

  const mudar = (k: keyof ReturnType<typeof paraForm>) => (e: { target: { value: string } }) => {
    setF((v) => v && { ...v, [k]: e.target.value })
    setMsg(null)
  }

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (!f) return
    const preco_brl = lerPreco(f.preco_brl)
    const preco_usd = f.preco_usd.trim() ? lerPreco(f.preco_usd) : null
    const botoes_brl = lista(f.botoes_brl)
    const botoes_usd = lista(f.botoes_usd)
    const minimo_brl = inteiro(f.minimo_brl)
    const minimo_usd = inteiro(f.minimo_usd)
    const maximo = inteiro(f.maximo)
    const validade_meses = f.validade.trim() ? inteiro(f.validade) : null
    const erro =
      preco_brl == null ? 'Preço de 1 crédito (R$): use um número como 0,10.'
      : f.preco_usd.trim() && preco_usd == null ? 'Preço de 1 crédito (US$): use um número como 0,018, ou deixe vazio.'
      : !botoes_brl ? 'Botões (R$): até 8 números inteiros, separados por vírgula.'
      : !botoes_usd ? 'Botões (US$): até 8 números inteiros, separados por vírgula.'
      : minimo_brl == null || minimo_brl < 5 ? 'Valor mínimo (R$): número inteiro, a partir de 5.'
      : minimo_usd == null ? 'Valor mínimo (US$): número inteiro, sem centavos.'
      : maximo == null || maximo < minimo_brl ? 'Valor máximo: número inteiro, maior que o mínimo.'
      : f.validade.trim() && validade_meses == null ? 'Validade: número inteiro de meses, ou deixe vazio.'
      : ''
    if (erro || preco_brl == null || minimo_brl == null) return setMsg({ ok: false, texto: erro })
    setOcupado(true)
    const { error } = await supabase.from('creditos_venda_config')
      .update({ ativo: f.ativo, preco_brl, preco_usd, botoes_brl, botoes_usd, minimo_brl, minimo_usd, maximo, validade_meses }).eq('id', true)
    setOcupado(false)
    setMsg(error ? { ok: false, texto: error.message } : { ok: true, texto: 'Venda de créditos salva.' })
  }

  const preco = f ? lerPreco(f.preco_brl) : null
  return (
    <section className="cob-ia">
      <h2 className="equipe-secao">Créditos avulsos</h2>
      <p className="nota">O que o cliente compra a mais, sem mudar de plano: ele digita um valor ou usa um dos botões.</p>
      {f && (
        <form className="venda-form" onSubmit={salvar}>
          <label className="venda-ativo">
            <input type="checkbox" checked={f.ativo} onChange={(e) => setF({ ...f, ativo: e.target.checked })} />
            Vender créditos avulsos
          </label>
          <label className="field"><span>Preço de 1 crédito (R$)</span><input inputMode="decimal" value={f.preco_brl} onChange={mudar('preco_brl')} /></label>
          <label className="field"><span>Botões (R$)</span><input value={f.botoes_brl} onChange={mudar('botoes_brl')} /></label>
          <label className="field"><span>Valor mínimo (R$)</span><input inputMode="numeric" value={f.minimo_brl} onChange={mudar('minimo_brl')} /></label>
          <label className="field"><span>Preço de 1 crédito (US$)</span><input inputMode="decimal" placeholder="não vende fora" value={f.preco_usd} onChange={mudar('preco_usd')} /></label>
          <label className="field"><span>Botões (US$)</span><input value={f.botoes_usd} onChange={mudar('botoes_usd')} /></label>
          <label className="field"><span>Valor mínimo (US$)</span><input inputMode="numeric" value={f.minimo_usd} onChange={mudar('minimo_usd')} /></label>
          <label className="field"><span>Valor máximo</span><input inputMode="numeric" value={f.maximo} onChange={mudar('maximo')} /></label>
          <label className="field"><span>Validade (meses)</span><input inputMode="numeric" placeholder="não vence" value={f.validade} onChange={mudar('validade')} /></label>
          <button type="submit" className="primary" disabled={ocupado}>{ocupado ? 'Salvando…' : 'Salvar'}</button>
        </form>
      )}
      {preco != null && <p className="nota">R$ 100 compram <b>{numero(creditosPorValor(10000, preco))} créditos</b>.</p>}
      {msg && <div className={'msg ' + (msg.ok ? 'ok' : 'err')} role={msg.ok ? 'status' : 'alert'}>{msg.texto}</div>}
    </section>
  )
}
