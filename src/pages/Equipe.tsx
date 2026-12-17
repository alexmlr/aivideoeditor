// Equipe da empresa: todos os membros veem quem faz parte; só o gestor remove pessoas.
import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { Avatar } from '../components/Avatar'
import { Modal } from '../components/Modal'
import { useEmpresas, type MinhaEmpresa } from '../lib/empresas'
import { supabase } from '../lib/supabase'

interface Membro {
  usuario_id: string
  nome: string | null
  email: string
  avatar: string | null
  ativo: boolean
  papel: 'gestor' | 'editor'
  entrou_em: string
}

function Membros({ empresa }: { empresa: MinhaEmpresa }) {
  const { perfil } = useAuth()
  const [membros, setMembros] = useState<Membro[] | null>(null)
  const [remover, setRemover] = useState<Membro | null>(null)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const gestor = empresa.papel === 'gestor'

  const carregar = useCallback(async () => {
    const { data, error } = await supabase.rpc('equipe_listar', { p_organizacao: empresa.id })
    if (error) setErro(error.message)
    else setMembros(data as Membro[])
  }, [empresa.id])

  useEffect(() => {
    carregar()
  }, [carregar])

  async function confirmar(m: Membro) {
    setErro('')
    setOcupado(true)
    const { error } = await supabase.rpc('equipe_remover', { p_organizacao: empresa.id, p_usuario: m.usuario_id })
    if (error) setErro(error.message)
    else {
      setRemover(null)
      setAviso(`${m.nome || m.email} saiu da equipe.`)
      await carregar()
    }
    setOcupado(false)
  }

  return (
    <>
      {erro && !remover && <div className="msg err" role="alert">{erro}</div>}
      {aviso && <div className="msg ok" role="status">{aviso}</div>}

      {membros && (
        <div className="equipe-vagas">
          <span><b>{membros.length}</b> de <b>{empresa.vagas}</b> vagas em uso</span>
          <progress max={empresa.vagas} value={membros.length} aria-label="Vagas em uso" />
        </div>
      )}
      {!membros && !erro && <p className="nota">Carregando…</p>}

      <ul className="pessoas">
        {membros?.map((m) => (
          <li key={m.usuario_id}>
            <Avatar caminho={m.avatar} nome={m.nome} email={m.email} tam={36} />
            <div>
              <b>{m.nome || m.email}{m.usuario_id === perfil?.id && ' (você)'}</b>
              <span>{m.nome ? `${m.email} · ` : ''}na equipe desde {new Date(m.entrou_em).toLocaleDateString('pt-BR')}</span>
            </div>
            {!m.ativo && <span className="tag bloq">Bloqueado</span>}
            <span className={'tag' + (m.papel === 'gestor' ? ' admin' : '')}>{m.papel === 'gestor' ? 'Gestor' : 'Editor'}</span>
            {gestor && m.papel !== 'gestor' && (
              <button aria-label={`Remover ${m.nome || m.email}`} onClick={() => { setErro(''); setAviso(''); setRemover(m) }}>Remover</button>
            )}
          </li>
        ))}
      </ul>

      {remover && (
        <Modal titulo="Remover da equipe" aoFechar={() => { setRemover(null); setErro('') }}>
          <p className="modal-texto">
            <b>{remover.nome || remover.email}</b> perde o acesso à empresa <b>{empresa.nome}</b>, e a vaga fica livre.
            A conta individual da pessoa continua funcionando.
          </p>
          {erro && <div className="msg err" role="alert">{erro}</div>}
          <div className="modal-acoes">
            <button type="button" onClick={() => { setRemover(null); setErro('') }}>Cancelar</button>
            <button type="button" className="perigo" disabled={ocupado} onClick={() => confirmar(remover)}>Remover</button>
          </div>
        </Modal>
      )}
    </>
  )
}

export function Equipe() {
  const { empresas, erro } = useEmpresas()
  const [escolhida, setEscolhida] = useState('')
  const empresa = empresas?.find((e) => e.id === escolhida) ?? empresas?.[0]

  return (
    <div className="card pagina">
      <div className="equipe-topo">
        <div>
          <h1>Equipe</h1>
          <p className="sub">
            {!empresa
              ? 'As pessoas da sua empresa.'
              : empresa.papel === 'gestor'
                ? `Quem faz parte de ${empresa.nome}. Você é o gestor e pode remover pessoas.`
                : `Quem faz parte de ${empresa.nome}.`}
          </p>
        </div>
        {empresas && empresas.length > 1 && (
          <label className="field">
            <span>Empresa</span>
            <select value={empresa?.id} onChange={(e) => setEscolhida(e.target.value)}>
              {empresas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
            </select>
          </label>
        )}
      </div>
      {erro && <div className="msg err" role="alert">{erro}</div>}
      {empresa ? <Membros key={empresa.id} empresa={empresa} /> : empresas && (
        <div className="vazio"><p>Você ainda não faz parte de nenhuma empresa. Sua conta é individual.</p></div>
      )}
    </div>
  )
}
