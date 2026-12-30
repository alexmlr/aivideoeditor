// Limite de pedidos à IA por conta (admin): quantos por minuto e em 24 horas (tabela ia_limites_config). Não vale para administradores.
import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase'

interface Limites {
  por_minuto: number
  por_dia: number
}

const inteiro = (t: string, max: number) => {
  const n = Number(t.trim())
  return Number.isInteger(n) && n >= 1 && n <= max ? n : null
}

export function LimitesIA() {
  const [atual, setAtual] = useState<Limites | null>(null)
  const [minuto, setMinuto] = useState('')
  const [dia, setDia] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null)
  const [ocupado, setOcupado] = useState(false)

  function aplicar(l: Limites) {
    setAtual(l)
    setMinuto(String(l.por_minuto))
    setDia(String(l.por_dia))
  }

  useEffect(() => {
    supabase.from('ia_limites_config').select('por_minuto, por_dia').single()
      .then(({ data, error }) => (error ? setMsg({ ok: false, texto: error.message }) : aplicar(data as Limites)))
  }, [])

  const m = inteiro(minuto, 10000)
  const d = inteiro(dia, 1000000)
  const mudou = atual && m != null && d != null && (m !== atual.por_minuto || d !== atual.por_dia)

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (m == null || d == null) return setMsg({ ok: false, texto: 'Use números inteiros a partir de 1.' })
    setOcupado(true)
    setMsg(null)
    const { data, error } = await supabase.from('ia_limites_config').update({ por_minuto: m, por_dia: d })
      .eq('id', true).select('por_minuto, por_dia').single()
    setOcupado(false)
    if (error) return setMsg({ ok: false, texto: error.message })
    aplicar(data as Limites)
    setMsg({ ok: true, texto: 'Limites salvos. Valem para os próximos pedidos.' })
  }

  return (
    <section className="cob-ia">
      <h2 className="equipe-secao">Limite de pedidos à IA</h2>
      <p className="nota">
        Quantas vezes cada conta pode chamar a IA. Quem passa do limite espera, sem ser cobrado. Não vale para administradores.
      </p>
      <form className="cob-form" onSubmit={salvar}>
        <label className="field"><span>Pedidos por minuto</span><input inputMode="numeric" value={minuto} onChange={(e) => setMinuto(e.target.value)} /></label>
        <label className="field"><span>Pedidos em 24 horas</span><input inputMode="numeric" value={dia} onChange={(e) => setDia(e.target.value)} /></label>
        <button type="submit" className="primary" disabled={!mudou || ocupado}>{ocupado ? 'Salvando…' : 'Salvar'}</button>
      </form>
      {msg && <div className={'msg ' + (msg.ok ? 'ok' : 'err')} role={msg.ok ? 'status' : 'alert'}>{msg.texto}</div>}
    </section>
  )
}
