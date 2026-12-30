// Página do link de convite (/convite#<código>). O código fica depois do # para não ir aos registros do servidor.
// Quem tem conta entra com ela; quem não tem cria nome e senha aqui mesmo.
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { FunctionsHttpError } from '@supabase/supabase-js'
import { useAuth } from '../auth/AuthProvider'
import { problemaSenha, SENHA_MIN, traduzErroAuth } from '../auth/senha'
import { Logo } from '../components/Logo'
import { RodapeLegal } from '../components/RodapeLegal'
import { supabase } from '../lib/supabase'

interface Dados {
  empresa: string
  email: string
  tem_conta: boolean
}

function Quadro({ titulo, sub, children }: { titulo: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="center">
      <div className="card login">
        <Logo />
        <div>
          <h1>{titulo}</h1>
          {sub && <p className="sub">{sub}</p>}
        </div>
        {children}
      </div>
      <RodapeLegal />
    </div>
  )
}

export function Convite() {
  const token = useLocation().hash.slice(1)
  const navigate = useNavigate()
  const { session, carregando, sair } = useAuth()
  const [dados, setDados] = useState<Dados | null>(null)
  const [estado, setEstado] = useState<'lendo' | 'ok' | 'invalido' | 'falha'>('lendo')
  const [nome, setNome] = useState('')
  const [senha, setSenha] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    let vivo = true
    setEstado('lendo')
    supabase.rpc('convite_ver', { p_token: token }).then(({ data, error }) => {
      if (!vivo) return
      const d = (data as Dados[] | null)?.[0] ?? null
      setDados(d)
      setEstado(error ? 'falha' : d ? 'ok' : 'invalido')
    })
    return () => {
      vivo = false
    }
  }, [token])

  /** Faz os passos com o botão travado; um erro (texto) para tudo e aparece no formulário. */
  async function tentar(passos: () => Promise<string | void>) {
    setErro('')
    setOcupado(true)
    const falha = await passos().catch((e: Error) => traduzErroAuth(e.message))
    setOcupado(false)
    if (falha) setErro(falha)
    else navigate('/equipe', { replace: true })
  }

  async function aceitar() {
    const { error } = await supabase.rpc('convite_aceitar', { p_token: token })
    return error?.message
  }

  async function login(email: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha })
    return error ? traduzErroAuth(error.message) : undefined
  }

  function entrar(e: FormEvent) {
    e.preventDefault()
    tentar(async () => (await login(dados!.email)) ?? (await aceitar()))
  }

  function criarConta(e: FormEvent) {
    e.preventDefault()
    const problema = problemaSenha(senha, confirmar, dados!.email)
    if (problema) return setErro(problema)
    tentar(async () => {
      const { error } = await supabase.functions.invoke('convite-conta', { body: { token, nome, senha } })
      if (error) {
        const detalhe = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null
        return detalhe?.erro ?? traduzErroAuth(error.message)
      }
      return login(dados!.email)
    })
  }

  if (estado === 'lendo' || carregando) return <div className="center lab">Carregando…</div>
  if (estado === 'falha') {
    return (
      <Quadro titulo="Não foi possível abrir o convite" sub="Confira sua internet e tente de novo.">
        <button onClick={() => location.reload()}>Tentar de novo</button>
      </Quadro>
    )
  }
  if (!dados) {
    return (
      <Quadro titulo="Convite inválido" sub="Este link já foi usado, venceu ou foi trocado. Peça um link novo ao gestor da empresa.">
        <Link to="/" className="link-sec">Ir para o app</Link>
      </Quadro>
    )
  }

  const titulo = `Convite para ${dados.empresa}`
  const msgErro = erro && <div className="msg err" role="alert">{erro}</div>

  if (session && !ocupado && session.user.email?.toLowerCase() !== dados.email) {
    return (
      <Quadro titulo={titulo} sub={<>O convite é para <b>{dados.email}</b>, mas você entrou como <b>{session.user.email}</b>.</>}>
        <button className="primary" onClick={sair}>Sair e usar a conta convidada</button>
        <Link to="/" className="link-sec">Continuar na conta atual</Link>
      </Quadro>
    )
  }

  if (session) {
    return (
      <Quadro titulo={titulo} sub={<>Você entra na equipe como editor, com a conta <b>{dados.email}</b>.</>}>
        {msgErro}
        <button className="primary" disabled={ocupado} onClick={() => tentar(aceitar)}>{ocupado ? 'Entrando…' : 'Entrar na equipe'}</button>
      </Quadro>
    )
  }

  const campoEmail = (
    <label className="field">
      <span className="lab">E-mail</span>
      <input type="email" autoComplete="username" readOnly value={dados.email} />
    </label>
  )

  if (dados.tem_conta) {
    return (
      <Quadro titulo={titulo} sub="Você já tem conta. Entre com a sua senha para aceitar.">
        <form className="form-coluna" onSubmit={entrar}>
          {campoEmail}
          <label className="field">
            <span className="lab">Senha</span>
            <input type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
          </label>
          {msgErro}
          <button className="primary" type="submit" disabled={ocupado}>{ocupado ? 'Entrando…' : 'Entrar na equipe'}</button>
        </form>
        <Link to="/recuperar" className="link-sec">Esqueci minha senha</Link>
      </Quadro>
    )
  }

  return (
    <Quadro titulo={titulo} sub="Crie a sua conta para entrar na equipe.">
      <form className="form-coluna" onSubmit={criarConta}>
        {campoEmail}
        <label className="field">
          <span className="lab">Seu nome</span>
          <input autoComplete="name" required maxLength={80} value={nome} onChange={(e) => setNome(e.target.value)} />
        </label>
        <label className="field">
          <span className="lab">Senha</span>
          <input type="password" autoComplete="new-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
        </label>
        <label className="field">
          <span className="lab">Repita a senha</span>
          <input type="password" autoComplete="new-password" required value={confirmar} onChange={(e) => setConfirmar(e.target.value)} />
        </label>
        <p className="dica">Pelo menos {SENHA_MIN} caracteres, com letras e números.</p>
        {msgErro}
        <button className="primary" type="submit" disabled={ocupado}>{ocupado ? 'Criando a conta…' : 'Criar conta e entrar'}</button>
      </form>
    </Quadro>
  )
}
