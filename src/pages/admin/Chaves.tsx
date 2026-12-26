import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { Gateways } from './Gateways'

export const SERVICOS = [
  { id: 'elevenlabs', nome: 'ElevenLabs', uso: 'transcrição' },
  { id: 'anthropic', nome: 'Anthropic ou OpenRouter', uso: 'decupagem com IA' },
  { id: 'pixabay', nome: 'Pixabay', uso: 'vídeos de banco' },
  { id: 'youtube', nome: 'YouTube Data API', uso: 'vídeos Creative Commons' },
  { id: 'higgsfield', nome: 'Higgsfield (formato ID:SEGREDO)', uso: 'miniaturas com IA' },
  { id: 'google', nome: 'Google (Gemini API)', uso: 'imagens com o Nano Banana 3' },
] as const

export interface StatusChave {
  servico: string
  configurada: boolean
  final: string | null
  atualizada_em: string | null
}

function Linha({ id, nome, uso, status, aoSalvar }: {
  id: string
  nome: string
  uso: string
  status?: StatusChave
  aoSalvar: () => void
}) {
  const [valor, setValor] = useState('')
  const [mostrar, setMostrar] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  async function gravar(novo: string) {
    setErro('')
    setSalvando(true)
    const { error } = await supabase.rpc('chaves_salvar', { p_servico: id, p_valor: novo })
    setSalvando(false)
    if (error) return setErro(error.message)
    setValor('')
    setMostrar(false)
    aoSalvar()
  }

  const configurada = status?.configurada
  const extra = id === 'anthropic' && /^sk-or-/.test(valor.trim()) ? ' · OpenRouter' : ''

  return (
    <div className="chave">
      <div className="chave-topo">
        <span><b>{nome}</b> <span className="uso">· {uso}{extra}</span></span>
        <span className={configurada ? 'estado ok' : 'estado'}>
          {configurada
            ? `configurada · termina em ${status?.final ?? ''} · ${new Date(status!.atualizada_em!).toLocaleDateString('pt-BR')}`
            : 'faltando'}
        </span>
      </div>
      <form className="chave-linha" onSubmit={(e) => { e.preventDefault(); if (valor.trim()) gravar(valor) }}>
        <input
          type={mostrar ? 'text' : 'password'}
          autoComplete="off"
          spellCheck={false}
          placeholder={configurada ? 'Cole uma chave nova para trocar' : 'Cole a chave aqui'}
          value={valor}
          onChange={(e) => setValor(e.target.value)}
        />
        <button type="button" onClick={() => setMostrar(!mostrar)}>{mostrar ? 'Ocultar' : 'Mostrar'}</button>
        <button type="submit" className="primary" disabled={salvando || !valor.trim()}>Salvar</button>
        {configurada && (
          <button type="button" disabled={salvando} onClick={() => gravar('')}>Remover</button>
        )}
      </form>
      {erro && <div className="msg err" role="alert">{erro}</div>}
    </div>
  )
}

export function Chaves() {
  const [status, setStatus] = useState<StatusChave[]>([])
  const [erro, setErro] = useState('')

  async function carregar() {
    const { data, error } = await supabase.rpc('chaves_status')
    if (error) setErro(error.message)
    else setStatus(data as StatusChave[])
  }

  useEffect(() => {
    carregar()
  }, [])

  return (
    <div className="card pagina">
      <h1>Chaves das APIs</h1>
      <p className="sub">
        As chaves ficam criptografadas no servidor e só ele as usa. Depois de salva, uma chave não pode ser vista de novo,
        nem por administradores: para trocar, cole a nova.
      </p>
      {erro && <div className="msg err" role="alert">{erro}</div>}
      <div className="chaves">
        {SERVICOS.map((s) => (
          <Linha key={s.id} {...s} status={status.find((x) => x.servico === s.id)} aoSalvar={carregar} />
        ))}
      </div>
      <Gateways />
    </div>
  )
}
