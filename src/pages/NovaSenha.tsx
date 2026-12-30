import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { NovaSenhaForm } from '../auth/NovaSenhaForm'
import { MfaDesafio } from '../auth/MfaDesafio'
import { Logo } from '../components/Logo'
import { RodapeLegal } from '../components/RodapeLegal'

/** Destino do link de "esqueci minha senha": o link já abre uma sessão, aqui a pessoa define a senha nova. */
export function NovaSenha() {
  const { carregando, session, nivel } = useAuth()
  const navegar = useNavigate()

  let conteudo
  if (carregando) conteudo = <span className="lab">Carregando…</span>
  else if (!session)
    conteudo = (
      <>
        <div className="msg err" role="alert">Este link é inválido ou já expirou. Peça um novo.</div>
        <Link to="/recuperar" className="link-sec">Pedir um novo link</Link>
      </>
    )
  // Conta com 2 fatores: o Supabase exige o código antes de trocar a senha.
  else if (nivel?.exigido === 'aal2' && nivel.atual !== 'aal2') conteudo = <MfaDesafio />
  else conteudo = <NovaSenhaForm email={session.user.email} aoConcluir={() => navegar('/', { replace: true })} />

  return (
    <div className="center">
      <div className="card login">
        <Logo />
        <div>
          <h1>Criar nova senha</h1>
          {session && <p className="sub">{session.user.email}</p>}
        </div>
        {conteudo}
      </div>
      <RodapeLegal />
    </div>
  )
}
