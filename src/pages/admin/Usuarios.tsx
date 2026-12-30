import { useEffect, useState, type FormEvent } from 'react'
import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase, type Perfil, type Papel } from '../../lib/supabase'
import { useAuth } from '../../auth/AuthProvider'
import { Avatar } from '../../components/Avatar'
import { ApagarConta } from './ApagarConta'

interface Credencial {
  email: string
  senha: string
}

async function chamarAdmin(corpo: Record<string, unknown>): Promise<Credencial> {
  const { data, error } = await supabase.functions.invoke('admin-usuarios', { body: corpo })
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const detalhe = await error.context.json().catch(() => null)
      throw new Error(detalhe?.erro ?? error.message)
    }
    throw new Error(error.message)
  }
  return data as Credencial
}

function SenhaGerada({ cred, aoFechar }: { cred: Credencial; aoFechar: () => void }) {
  const [copiado, setCopiado] = useState(false)
  const texto = `Acesso ao Assistente Edição\n${location.origin}\nE-mail: ${cred.email}\nSenha provisória: ${cred.senha}\n(no primeiro acesso você cria a sua senha)`
  return (
    <div className="msg ok gerada" role="status">
      <div>
        <b>Senha provisória de {cred.email}</b>
        <code className="segredo">{cred.senha}</code>
        <span>Ela aparece só agora. No primeiro acesso a pessoa cria a própria senha.</span>
      </div>
      <div className="gerada-acoes">
        <button onClick={() => navigator.clipboard.writeText(texto).then(() => setCopiado(true))}>
          {copiado ? 'Copiado' : 'Copiar acesso'}
        </button>
        <button onClick={aoFechar}>Fechar</button>
      </div>
    </div>
  )
}

export function Usuarios() {
  const { perfil: eu } = useAuth()
  const [perfis, setPerfis] = useState<Perfil[]>([])
  const [erro, setErro] = useState('')
  const [gerada, setGerada] = useState<Credencial | null>(null)
  const [novoEmail, setNovoEmail] = useState('')
  const [novoNome, setNovoNome] = useState('')
  const [novoPapel, setNovoPapel] = useState<Papel>('user')
  const [ocupado, setOcupado] = useState(false)
  const [apagando, setApagando] = useState<Perfil | null>(null)
  const [aviso, setAviso] = useState('')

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

  async function executar(corpo: Record<string, unknown>) {
    setErro('')
    setGerada(null)
    setOcupado(true)
    try {
      setGerada(await chamarAdmin(corpo))
      return true
    } catch (e) {
      setErro((e as Error).message)
      return false
    } finally {
      setOcupado(false)
      carregar()
    }
  }

  async function criar(e: FormEvent) {
    e.preventDefault()
    if (await executar({ acao: 'criar', email: novoEmail, nome: novoNome, role: novoPapel })) {
      setNovoEmail('')
      setNovoNome('')
      setNovoPapel('user')
    }
  }

  return (
    <div className="card pagina">
      <h1>Usuários</h1>
      <p className="sub">Quem pode entrar no app. A conta nova recebe uma senha provisória, trocada no primeiro acesso.</p>

      <form className="nova-conta" onSubmit={criar}>
        <input type="email" placeholder="E-mail" required value={novoEmail} onChange={(e) => setNovoEmail(e.target.value)} />
        <input placeholder="Nome (opcional)" value={novoNome} onChange={(e) => setNovoNome(e.target.value)} />
        <select value={novoPapel} onChange={(e) => setNovoPapel(e.target.value as Papel)}>
          <option value="user">Usuário</option>
          <option value="admin">Administrador</option>
        </select>
        <button className="primary" type="submit" disabled={ocupado}>Criar conta</button>
      </form>

      {gerada && <SenhaGerada cred={gerada} aoFechar={() => setGerada(null)} />}
      {erro && <div className="msg err" role="alert">{erro}</div>}
      {aviso && <div className="msg ok" role="status">{aviso}</div>}
      {apagando && (
        <ApagarConta
          conta={apagando}
          chamar={chamarAdmin}
          aoFechar={() => setApagando(null)}
          aoApagar={(historico) => {
            setAviso(`Conta ${apagando.email} apagada.` + (historico ? ' O histórico financeiro ficou guardado.' : ''))
            setApagando(null)
            setGerada(null)
            carregar()
          }}
        />
      )}

      <table className="lista">
        <thead>
          <tr><th>E-mail</th><th>Papel</th><th>Situação</th><th>Criado em</th><th></th></tr>
        </thead>
        <tbody>
          {perfis.map((p) => {
            const souEu = p.id === eu?.id
            return (
              <tr key={p.id}>
                <td>
                  <div className="pessoa">
                    <Avatar caminho={p.avatar} nome={p.nome} email={p.email} tam={32} />
                    <div>
                      {p.nome ? <><b>{p.nome}</b><br /></> : null}
                      {p.email}{souEu && ' (você)'}
                      {p.trocar_senha && <span className="tag"> senha provisória</span>}
                    </div>
                  </div>
                </td>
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
                <td>
                  {!souEu && (
                    <div className="acoes-conta">
                      <button disabled={ocupado} onClick={() => executar({ acao: 'redefinir', id: p.id })} title="Gera uma senha provisória nova">
                        Senha provisória
                      </button>
                      <button className="btn-perigo" disabled={ocupado} onClick={() => { setAviso(''); setApagando(p) }}>
                        Apagar
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
