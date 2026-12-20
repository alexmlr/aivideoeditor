import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { iniciarSite } from './lib/site'
import { aplicarTemaSalvo } from './lib/tema'
import './styles/theme.css'
import './styles/plataforma.css'

aplicarTemaSalvo()
iniciarSite()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
