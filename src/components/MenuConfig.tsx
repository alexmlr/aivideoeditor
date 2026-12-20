// Menu Configurações da barra lateral (só admin): abre e recolhe, e cada admin pode reordenar os itens
// arrastando ou pelas setas. A ordem fica no perfil dele.
import { useEffect, useState, type DragEvent } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { ehAlfabetica, ITENS_CONFIG, mover, ordenar, alfabetica, type ItemConfig } from '../lib/menuConfig'
import { supabase } from '../lib/supabase'
import { Icone } from './Icone'

const CHAVE_ABERTO = 'edv-menu-config'

export function MenuConfig() {
  const { perfil, recarregarPerfil } = useAuth()
  const { pathname } = useLocation()
  const dentro = ITENS_CONFIG.some((i) => pathname.startsWith(i.para))
  const [aberto, setAberto] = useState(() => dentro || localStorage.getItem(CHAVE_ABERTO) === '1')
  const [editando, setEditando] = useState<ItemConfig[] | null>(null)
  const [arrastando, setArrastando] = useState<number | null>(null)
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const itens = ordenar(ITENS_CONFIG, perfil?.ordem_menu)

  // ao entrar numa tela de Configurações por outro caminho (link, endereço), o menu abre
  useEffect(() => {
    if (dentro) setAberto(true)
  }, [dentro])

  function alternar() {
    localStorage.setItem(CHAVE_ABERTO, aberto ? '0' : '1')
    setAberto(!aberto)
    if (aberto) setEditando(null)
  }

  async function concluir() {
    if (!editando) return
    setErro('')
    setSalvando(true)
    const { error } = await supabase.rpc('perfil_definir_ordem_menu', { p_ordem: ehAlfabetica(editando) ? null : editando.map((i) => i.id) })
    setSalvando(false)
    if (error) return setErro('Não foi possível salvar a ordem: ' + error.message)
    setEditando(null)
    recarregarPerfil()
  }

  function soltarSobre(e: DragEvent, i: number) {
    e.preventDefault()
    if (arrastando == null || arrastando === i || !editando) return
    setEditando(mover(editando, arrastando, i))
    setArrastando(i)
  }

  return (
    <div className="menu-config">
      <button type="button" className={'menu-config-topo' + (dentro ? ' dentro' : '')} aria-expanded={aberto} aria-controls="menu-config-itens" onClick={alternar}>
        <Icone n="config" />
        <span>Configurações</span>
        <span className="menu-config-seta"><Icone n="baixo-v" tam={15} /></span>
      </button>
      {aberto && (
        <div id="menu-config-itens" className="menu-config-itens">
          {editando ? (
            <>
              <p className="menu-config-dica">Arraste ou use as setas.</p>
              <ul className="menu-config-ordem" aria-label="Ordem do menu Configurações">
                {editando.map((item, i) => (
                  <li
                    key={item.id}
                    draggable
                    className={arrastando === i ? 'arrastando' : undefined}
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = 'move'
                      e.dataTransfer.setData('text/plain', item.id)
                      setArrastando(i)
                    }}
                    onDragOver={(e) => soltarSobre(e, i)}
                    onDrop={(e) => e.preventDefault()}
                    onDragEnd={() => setArrastando(null)}
                  >
                    <span className="menu-config-alca" aria-hidden="true"><Icone n="alca" tam={16} /></span>
                    <span className="menu-config-nome">{item.nome}</span>
                    <button type="button" aria-label={`Subir ${item.nome}`} disabled={i === 0} onClick={() => setEditando(mover(editando, i, i - 1))}>
                      <Icone n="cima" tam={14} />
                    </button>
                    <button type="button" aria-label={`Descer ${item.nome}`} disabled={i === editando.length - 1} onClick={() => setEditando(mover(editando, i, i + 1))}>
                      <Icone n="baixo" tam={14} />
                    </button>
                  </li>
                ))}
              </ul>
              {erro && <p className="menu-config-erro" role="alert">{erro}</p>}
              <div className="menu-config-acoes">
                <button type="button" className="primary" disabled={salvando} onClick={concluir}>{salvando ? 'Salvando…' : 'Concluir'}</button>
                <button type="button" onClick={() => setEditando(null)}>Cancelar</button>
              </div>
              {!ehAlfabetica(editando) && (
                <button type="button" className="menu-config-link" onClick={() => setEditando(alfabetica(editando))}>Voltar à ordem alfabética</button>
              )}
            </>
          ) : (
            <>
              {itens.map((item) => (
                <NavLink key={item.id} to={item.para}><Icone n={item.icone} />{item.nome}</NavLink>
              ))}
              <button type="button" className="menu-config-link" onClick={() => { setErro(''); setEditando(itens) }}>
                <Icone n="alca" tam={14} />Reordenar
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
