import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthProvider'
import { MfaCadastro } from './auth/MfaCadastro'
import { MfaDesafio } from './auth/MfaDesafio'
import { NovaSenhaForm } from './auth/NovaSenhaForm'
import { EditorLayout } from './components/Layout'
import { PlataformaLayout } from './components/PlataformaLayout'
import { Inicio } from './pages/Inicio'
import { Logo } from './components/Logo'
import { Login } from './pages/Login'
import { Recuperar } from './pages/Recuperar'
import { NovaSenha } from './pages/NovaSenha'
import { AvisoConexao } from './editor/AvisoConexao'
import { ChatEdicao } from './editor/ChatEdicao'
import { Upload } from './editor/Upload'
import { Cortes } from './editor/Cortes'
import { Audio } from './editor/Audio'
import { Inserts } from './editor/Inserts'
import { Exportacao } from './editor/Exportacao'
import './editor/editor.css'
import { Conta } from './pages/Conta'
import { Assinatura } from './pages/Assinatura'
import { Convite } from './pages/Convite'
import { Equipe } from './pages/Equipe'
import { Analytics } from './pages/admin/analytics/Analytics'
import { Planos } from './pages/admin/Planos'
import { Usuarios } from './pages/admin/Usuarios'
import { Chaves } from './pages/admin/Chaves'
import { Organizacoes } from './pages/admin/Organizacoes'
import { Geral } from './pages/admin/Geral'
import { Termos } from './pages/admin/Termos'
import { Legal } from './pages/Legal'
import { ExigeAceite } from './auth/ExigeAceite'

function Etapa({ titulo, sub, children }: { titulo: string; sub?: string; children: ReactNode }) {
  const { sair } = useAuth()
  return (
    <div className="center">
      <div className="card login">
        <Logo />
        <div>
          <h1>{titulo}</h1>
          {sub && <p className="sub">{sub}</p>}
        </div>
        {children}
        <button className="link-sec" onClick={sair}>Sair</button>
      </div>
    </div>
  )
}

function Protegido({ children, soAdmin = false }: { children: ReactNode; soAdmin?: boolean }) {
  const { carregando, session, perfil, erroPerfil, nivel, recarregarPerfil } = useAuth()
  if (carregando) return <div className="center lab">Carregando…</div>
  if (!session) return <Navigate to="/login" replace />
  if (erroPerfil) {
    return (
      <Etapa titulo="Não foi possível carregar sua conta">
        <div className="msg err" role="alert">{erroPerfil}</div>
        <button onClick={() => location.reload()}>Tentar de novo</button>
      </Etapa>
    )
  }
  if (!perfil?.ativo) {
    return <Etapa titulo="Acesso bloqueado" sub="Sua conta não está liberada. Fale com o administrador." >{null}</Etapa>
  }
  // Conta com Authenticator cadastrado: a senha sozinha não basta.
  if (nivel?.exigido === 'aal2' && nivel.atual !== 'aal2') {
    return (
      <Etapa titulo="Verificação em 2 etapas" sub="Digite o código de 6 dígitos que aparece no Authenticator.">
        <MfaDesafio />
      </Etapa>
    )
  }
  // Administrador sem Authenticator: cadastro obrigatório antes de qualquer outra coisa.
  if (perfil.role === 'admin' && nivel?.atual !== 'aal2') {
    return (
      <Etapa titulo="Ative a verificação em 2 etapas" sub="Obrigatória para administradores. Leva 1 minuto.">
        <MfaCadastro aoConcluir={() => {}} />
      </Etapa>
    )
  }
  if (perfil.trocar_senha) {
    return (
      <Etapa titulo="Crie a sua senha" sub="Sua conta foi criada com uma senha provisória. Escolha uma senha só sua.">
        <NovaSenhaForm email={session.user.email} aoConcluir={recarregarPerfil} />
      </Etapa>
    )
  }
  if (soAdmin && perfil.role !== 'admin') return <Navigate to="/" replace />
  return children
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/recuperar" element={<Recuperar />} />
          <Route path="/nova-senha" element={<NovaSenha />} />
          <Route path="/convite" element={<Convite />} />
          <Route path="/termos" element={<Legal tipo="termos" />} />
          <Route path="/privacidade" element={<Legal tipo="privacidade" />} />
          <Route element={<Protegido><ExigeAceite><PlataformaLayout /></ExigeAceite></Protegido>}>
            <Route path="/" element={<Inicio />} />
            <Route path="/conta" element={<Conta />} />
            <Route path="/assinatura" element={<Assinatura />} />
            <Route path="/equipe" element={<Equipe />} />
            <Route path="/admin/analytics/:aba?" element={<Protegido soAdmin><Analytics /></Protegido>} />
            <Route path="/admin/usuarios" element={<Protegido soAdmin><Usuarios /></Protegido>} />
            <Route path="/admin/organizacoes" element={<Protegido soAdmin><Organizacoes /></Protegido>} />
            <Route path="/admin/planos" element={<Protegido soAdmin><Planos /></Protegido>} />
            <Route path="/admin/chaves" element={<Protegido soAdmin><Chaves /></Protegido>} />
            <Route path="/admin/geral" element={<Protegido soAdmin><Geral /></Protegido>} />
            <Route path="/admin/termos" element={<Protegido soAdmin><Termos /></Protegido>} />
          </Route>
          <Route path="/admin" element={<Navigate to="/admin/usuarios" replace />} />
          <Route element={<Protegido><ExigeAceite><EditorLayout /><ChatEdicao /><AvisoConexao /></ExigeAceite></Protegido>}>
            <Route path="/editor" element={<Upload />} />
            <Route path="/cortes" element={<Cortes />} />
            <Route path="/audio" element={<Audio />} />
            <Route path="/validacao" element={<Navigate to="/cortes" replace />} />
            <Route path="/inserts" element={<Inserts />} />
            {/* o Motion entrou em Mídias, Trilha Sonora, Efeitos e Motion */}
            <Route path="/motion" element={<Navigate to="/inserts" replace />} />
            <Route path="/exportacao" element={<Exportacao />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
