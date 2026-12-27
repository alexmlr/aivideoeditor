// Aviso de créditos acabando, no topo das telas da plataforma. No editor, para não mexer no tamanho das janelas, o
// aviso fica no menu da conta (MenuUsuario).
import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { numero, useAvisoSaldo } from '../lib/creditos'

const CHAVE = 'aviso-saldo-fechado'
const hoje = () => new Date().toLocaleDateString('en-CA')

function lerFechado() {
  try {
    return localStorage.getItem(CHAVE)
  } catch {
    return null
  }
}

export function AvisoSaldo() {
  const aviso = useAvisoSaldo()
  const { pathname } = useLocation()
  const [fechado, setFechado] = useState(lerFechado)
  // na própria Assinatura o saldo já está à vista
  if (!aviso || pathname.startsWith('/assinatura')) return null
  const { nivel, org } = aviso
  const marca = org.id + ' ' + hoje()
  // o aviso de saldo baixo pode ser fechado até o dia seguinte; o de saldo zerado fica
  if (nivel === 'baixo' && fechado === marca) return null

  function fechar() {
    try {
      localStorage.setItem(CHAVE, marca)
    } catch {
      // sem armazenamento: vale só até recarregar
    }
    setFechado(marca)
  }

  return (
    <div className={'aviso-saldo ' + nivel} role="status">
      <span>
        {nivel === 'zero'
          ? <><b>Seus créditos acabaram.</b> As funções de IA voltam quando entrarem novos créditos.</>
          : <><b>Seus créditos estão acabando:</b> restam {numero(org.restante)}.</>}
      </span>
      <Link to="/assinatura" className="btn-grad">Adicionar créditos</Link>
      {nivel === 'baixo' && <button type="button" aria-label="Fechar aviso" onClick={fechar}>×</button>}
    </div>
  )
}
