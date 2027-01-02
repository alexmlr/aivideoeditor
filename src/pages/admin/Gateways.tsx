import { useEffect, useState } from 'react'
import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabase'

type Ambiente = 'teste' | 'producao'

interface Status {
  gateway: string
  ambiente: Ambiente
  conta: string | null
  chave_final: string
  conectado_em: string
  ultimo_aviso: string | null
  ultimo_erro: boolean
  assinaturas: number
}

const GATEWAYS = [
  { id: 'asaas', nome: 'Asaas', uso: 'Desligado: o Stripe cobra também no Brasil. Fica para assinaturas antigas', dica: 'No Asaas: Integrações → Chaves de API.', exemplo: '$aact_…' },
  { id: 'stripe', nome: 'Stripe', uso: 'Brasil (reais) e outros países (dólar)', dica: 'No Stripe: Developers → API keys → Secret key.', exemplo: 'sk_…' },
] as const

const quando = (d: string) => new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

/** O ambiente que o começo da chave indica (o servidor confere de novo). */
function ambienteDaChave(chave: string): Ambiente | null {
  if (/^(\$aact_prod_|(sk|rk)_live_)/.test(chave)) return 'producao'
  if (/^(\$aact_hmlg_|(sk|rk)_test_)/.test(chave)) return 'teste'
  return null
}

async function chamar(corpo: Record<string, unknown>) {
  const { error } = await supabase.functions.invoke('gateways', { body: corpo })
  if (!error) return
  let msg = 'Não foi possível falar com o servidor. Tente de novo.'
  if (error instanceof FunctionsHttpError) {
    try {
      msg = (await error.context.json()).erro ?? msg
    } catch {
      // resposta sem JSON
    }
  }
  throw new Error(msg)
}

function Cartao({ id, nome, uso, dica, exemplo, status, aoMudar }: (typeof GATEWAYS)[number] & {
  status?: Status
  aoMudar: () => Promise<void>
}) {
  const [chave, setChave] = useState('')
  const [ambiente, setAmbiente] = useState<Ambiente>('teste')
  const [trocando, setTrocando] = useState(false)
  const [confirmando, setConfirmando] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')

  async function executar(corpo: Record<string, unknown>) {
    setErro('')
    setOcupado(true)
    try {
      await chamar({ ...corpo, gateway: id })
      setChave('')
      setTrocando(false)
      setConfirmando(false)
      await aoMudar()
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  function digitar(v: string) {
    setChave(v)
    setErro('')
    const a = ambienteDaChave(v.trim())
    if (a) setAmbiente(a)
  }

  return (
    <div className="gw">
      <div className="gw-topo">
        <div>
          <h3>{nome}</h3>
          <span>{uso}</span>
        </div>
        <span className={status ? (status.ambiente === 'producao' ? 'gw-selo ok' : 'gw-selo teste') : 'gw-selo'}>
          {status ? (status.ambiente === 'producao' ? 'Conectado · produção' : 'Conectado · teste') : 'Não conectado'}
        </span>
      </div>

      {status && (
        <dl className="gw-dados">
          <div><dt>Conta</dt><dd>{status.conta ?? '—'}</dd></div>
          <div><dt>Chave</dt><dd>termina em {status.chave_final}</dd></div>
          <div><dt>Conectado em</dt><dd>{quando(status.conectado_em)}</dd></div>
          <div>
            <dt>Último aviso</dt>
            <dd className={status.ultimo_erro ? 'gw-falhou' : ''}>
              {status.ultimo_aviso ? quando(status.ultimo_aviso) + (status.ultimo_erro ? ' · com erro' : '') : 'nenhum ainda'}
            </dd>
          </div>
        </dl>
      )}

      {(!status || trocando) && (
        <form
          className="gw-form"
          onSubmit={(e) => {
            e.preventDefault()
            if (chave.trim()) executar({ acao: 'conectar', ambiente, chave: chave.trim() })
          }}
        >
          <div className="seg assin-seg" role="group" aria-label={`Ambiente do ${nome}`}>
            <button type="button" className={ambiente === 'teste' ? 'on' : ''} aria-pressed={ambiente === 'teste'} onClick={() => setAmbiente('teste')}>Teste</button>
            <button type="button" className={ambiente === 'producao' ? 'on' : ''} aria-pressed={ambiente === 'producao'} onClick={() => setAmbiente('producao')}>Produção</button>
          </div>
          <input
            type="password"
            autoComplete="off"
            spellCheck={false}
            aria-label={`Chave secreta do ${nome}`}
            placeholder={`Cole a chave secreta (${exemplo})`}
            value={chave}
            onChange={(e) => digitar(e.target.value)}
          />
          <small>{dica}</small>
          <div className="gw-botoes">
            <button type="submit" className="btn-grad" disabled={ocupado || !chave.trim()}>{ocupado ? 'Conectando…' : 'Conectar'}</button>
            {trocando && <button type="button" disabled={ocupado} onClick={() => { setTrocando(false); setChave(''); setErro('') }}>Voltar</button>}
          </div>
        </form>
      )}

      {status && !trocando && !confirmando && (
        <div className="gw-botoes">
          <button type="button" onClick={() => setTrocando(true)}>Trocar chave</button>
          <button type="button" onClick={() => setConfirmando(true)}>Desconectar</button>
        </div>
      )}

      {confirmando && (
        <div className="org-confirma" role="alert">
          <span>
            Desconectar o {nome}? O pagamento por ele deixa de funcionar.
            {!!status?.assinaturas && (
              <b> Há {status.assinaturas} {status.assinaturas === 1 ? 'assinatura ativa' : 'assinaturas ativas'} nele: a plataforma deixa de receber os pagamentos e não consegue cancelar.</b>
            )}
          </span>
          <div className="gw-botoes">
            <button type="button" className="primary" disabled={ocupado} onClick={() => executar({ acao: 'desconectar' })}>{ocupado ? 'Desconectando…' : 'Desconectar'}</button>
            <button type="button" disabled={ocupado} onClick={() => setConfirmando(false)}>Voltar</button>
          </div>
        </div>
      )}

      {erro && <div className="msg err" role="alert">{erro}</div>}
    </div>
  )
}

export function Gateways() {
  const [status, setStatus] = useState<Status[] | null>(null)
  const [erro, setErro] = useState('')

  async function carregar() {
    const { data, error } = await supabase.rpc('gateways_status')
    if (error) return setErro(error.message)
    setErro('')
    setStatus(data as Status[])
  }

  useEffect(() => {
    carregar()
  }, [])

  return (
    <section className="gws" aria-labelledby="gws-titulo">
      <h2 id="gws-titulo">Gateways de pagamento</h2>
      <p className="sub">
        Recebem as assinaturas dos clientes. Cole a chave secreta da sua conta e clique em Conectar: a plataforma confere a
        chave e cadastra sozinha o aviso de pagamento (webhook).
      </p>
      {erro && <div className="msg err" role="alert">{erro}</div>}
      {status && (
        <div className="gw-grade">
          {GATEWAYS.map((g) => (
            <Cartao key={g.id} {...g} status={status.find((s) => s.gateway === g.id)} aoMudar={carregar} />
          ))}
        </div>
      )}
    </section>
  )
}
