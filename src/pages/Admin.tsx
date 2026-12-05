import { useEffect, useState } from 'react'
import { supabase, type Perfil, type Papel } from '../lib/supabase'
import { useAuth } from '../auth/AuthProvider'

export function Admin() {
  const { perfil: eu } = useAuth()
  const [perfis, setPerfis] = useState<Perfil[]>([])
  const [erro, setErro] = useState('')

  async function carregar() {
    const { data, error } = await supabase.from('profiles').select('*').order('created_at')
    if (error) setErro(error.message)
    else setPerfis(data as Perfil[])
  }

  useEffect(() => {
    carregar()
  }, [])

  async function alterar(id: string, mudanca: Partial<Pick<Perfil, 'role' | 'ativo'>>) {
    setErro('')
    const { error } = await supabase.from('profiles').update(mudanca).eq('id', id)
    if (error) setErro(error.message)
    carregar()
  }

  return (
    <main className="page">
      <div className="card">
        <h1>Usuários</h1>
        <p className="sub">Quem pode entrar no app. Contas novas são criadas pelo painel do Supabase por enquanto.</p>
        {erro && <div className="msg err" role="alert">{erro}</div>}
        <table className="lista">
          <thead>
            <tr><th>E-mail</th><th>Papel</th><th>Situação</th><th>Criado em</th></tr>
          </thead>
          <tbody>
            {perfis.map((p) => {
              const souEu = p.id === eu?.id
              return (
                <tr key={p.id}>
                  <td>{p.email}{souEu && ' (você)'}</td>
                  <td>
                    <select value={p.role} disabled={souEu} onChange={(e) => alterar(p.id, { role: e.target.value as Papel })}>
                      <option value="user">Usuário</option>
                      <option value="admin">Administrador</option>
                    </select>
                  </td>
                  <td>
                    <button disabled={souEu} onClick={() => alterar(p.id, { ativo: !p.ativo })}>
                      {p.ativo ? 'Ativo' : 'Bloqueado'}
                    </button>
                  </td>
                  <td>{new Date(p.created_at).toLocaleDateString('pt-BR')}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </main>
  )
}
