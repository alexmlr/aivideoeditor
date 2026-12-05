import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthProvider'
import { Layout } from './components/Layout'
import { Login } from './pages/Login'
import { Home } from './pages/Home'
import { Admin } from './pages/Admin'

function Protegido({ children, soAdmin = false }: { children: ReactNode; soAdmin?: boolean }) {
  const { carregando, session, perfil, erroPerfil, sair } = useAuth()
  if (carregando) return <div className="center lab">Carregando…</div>
  if (!session) return <Navigate to="/login" replace />
  if (erroPerfil) {
    return (
      <div className="center">
        <div className="card login">
          <h1>Não foi possível carregar sua conta</h1>
          <div className="msg err" role="alert">{erroPerfil}</div>
          <button onClick={() => location.reload()}>Tentar de novo</button>
          <button onClick={sair}>Sair</button>
        </div>
      </div>
    )
  }
  if (!perfil?.ativo) {
    return (
      <div className="center">
        <div className="card login">
          <h1>Acesso bloqueado</h1>
          <p className="sub">Sua conta não está liberada. Fale com o administrador.</p>
          <button onClick={sair}>Sair</button>
        </div>
      </div>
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
          <Route element={<Protegido><Layout /></Protegido>}>
            <Route path="/" element={<Home />} />
            <Route path="/admin" element={<Protegido soAdmin><Admin /></Protegido>} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
